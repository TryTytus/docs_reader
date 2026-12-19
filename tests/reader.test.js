import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { secureURL, publicAddress } from '../desktop/download.js'
import { extract, readIndex, presets, phpChildren, readTopic } from '../desktop/adapters.js'
import { validate, splitText, library } from '../desktop/cards.js'
import { Codex, executable } from '../desktop/codex.js'
import { studyTopics, indexTree, topicKey, topicProgress } from '../desktop/tree.js'
import { starter } from '../src/samples.js'

async function temp(t) {
  const dir = await mkdtemp(join(tmpdir(), 'docpath-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return dir
}
test('Publiczny HTTPS i filtrowanie adresów po DNS', () => {
  for (const ip of ['127.0.0.1', '192.168.10.1', '::ffff:10.1.2.3', '::1', '169.254.169.254'])
    assert.equal(publicAddress(ip), false)
  for (const url of [
    'file:///tmp',
    'http://example.org',
    'https://[::1]',
    'https://user@example.com',
    'https://127.1/',
    'https://localhost',
  ])
    assert.throws(() => secureURL(url))
  assert.equal(secureURL('https://docs.python.org/').hostname, 'docs.python.org')
})
test('Indeks PostgreSQL i tekst wprowadzenia, deduplikacja odnośników, białe znaki w SQL', async () => {
  const base = 'https://www.postgresql.org/docs/19/'
  const pages = {
    '': '<div class="book"><div class="toc"><dl><dt><span class="part"><a href="part.html">I. Tutorial</a></span></dt><dt><span class="chapter"><a href="chapter.html">1. Chapter</a></span></dt></dl></div></div>',
    'chapter.html':
      '<div class="chapter"><p>Intro</p><div class="toc"><span class="sect1"><a href="first.html">1.1. First</a><a href="first.html#abc">Other</a></span></div></div>',
    'first.html':
      '<div class="sect1"><style>Ignore</style><p>Text</p><pre>SELECT 1\n  FROM t;</pre><script>JS</script></div>',
  }
  const get = async (url) => ({ url, html: pages[url.slice(base.length)] })
  const doc = await readIndex(presets[0], undefined, get)
  assert.equal(doc.chapters[0].part, 'I. Tutorial')
  assert.equal(doc.chapters[0].topics.length, 1)
  const text = await readTopic(doc.id, doc.chapters[0].topics[0], get)
  assert.match(text, /Intro\n\nText\n+SELECT 1\n  FROM t;/)
  assert.doesNotMatch(text, /Ignore|JS|Other/)
})
test('Własna dokumentacja zachowuje kolejność i domenę', async () => {
  const url = 'https://example.org/'
  const doc = await readIndex({ id: 'custom', url }, undefined, async () => ({
    url,
    html: '<main><h2>Start</h2><a href="a">A</a><a href="a#1">AA</a><a href="//other.com/">X</a><h2>End</h2><a href="b">B</a></main>',
  }))
  assert.deepEqual(
    doc.chapters.map((c) => c.title),
    ['Start', 'End'],
  )
  assert.deepEqual(
    doc.chapters.flatMap((c) => c.topics.map((t) => t.title)),
    ['A', 'B'],
  )
  assert.equal(extract('custom', '<main><nav>Bad</nav>Good</main>'), 'Good')
  assert.equal(
    phpChildren(
      '<div id="layout-content"><ul class="chunklist"><li><a href="a.php">A</a></li></ul></div>',
      url,
    )[0].url,
    url + 'a.php',
  )
})
test('Indeksy startowe mają unikalne, bezpieczne adresy', async () => {
  for (const doc of presets) {
    const data = JSON.parse(await readFile('data/' + doc.id + '.json', 'utf8'))
    assert.equal(doc.url, data.url)
    const urls = studyTopics(data).map((t) => secureURL(t.url).href)
    assert.ok(urls.length > 10)
    assert.equal(urls.length, new Set(urls).size)
    if (doc.id === 'postgresql') assert(urls.includes(doc.url + 'sql-select.html'))
  }
})
test('Podział nie traci zawartości ani nie przecina par UTF-16', () => {
  const text = ('a'.repeat(39) + '😀\n\n' + 'b'.repeat(78) + ' koniec. ').repeat(35)
  const chunks = splitText(text, 40)
  assert.equal(chunks.join(''), text)
  assert(chunks.every((s) => s.length <= 40 && s.isWellFormed()))
})
test('Odrzucenie zbyt długich i niekompletnych kart', () => {
  const card = { title: 'A', paragraphs: ['To jest zdanie. '.repeat(31)], code: '' }
  assert.throws(() => validate([card], 30))
  assert.throws(() => validate([], 8))
  Object.values(starter).forEach((cards) => validate(cards, 8))
})
test('Codex inicjuje logowanie w osobnym profilu i pozwala je anulować', async (t) => {
  const service = new Codex(executable(process.cwd()), await temp(t))
  try {
    assert.equal(await service.account(), null)
    assert.match(await service.login(), /^https:\/\/(auth.openai.com|chatgpt.com)\//)
    await service.cancelLogin()
    assert.equal(await service.account(), null)
  } finally {
    service.close()
  }
})
test('Bez sesji nie pobieramy ani nie wysyłamy treści', async (t) => {
  const lib = library(await temp(t), { account: async () => null })
  assert.equal(await lib.cards({ index: 0, limit: 8, topic: { url: 'invalid' } }), null)
})
test('Długi temat pobiera się raz, nowe fragmenty AI dopiero po przejściu dalej', async (t) => {
  const dir = await temp(t)
  const requests = []
  let reads = 0
  const ai = {
    account: async () => true,
    generate: async (data) => {
      requests.push(data)
      return starter['tutorial-install.html']
    },
  }
  const load = async () => {
    reads++
    return { text: 'test '.repeat(1850) }
  }
  const lib = library(dir, ai, load)
  const query = {
    id: 'python',
    topic: { title: 'X', url: 'https://example.com/doc' },
    limit: 8,
    index: 0,
  }
  const [one, two] = await Promise.all([lib.cards(query), lib.cards(query)])
  assert.deepEqual(one, two)
  assert.equal(one.total, 2)
  assert.equal(requests.length, 1)
  await lib.cards({ ...query, index: 1 })
  assert.equal(reads, 1)
  assert.equal(requests.length, 2)
  assert.equal(requests.map((r) => r.text).join(''), 'test '.repeat(1850))
  const offline = library(dir, { account: async () => null })
  assert.deepEqual(await offline.cards(query), one)
  assert.equal(await offline.cards({ ...query, limit: 30 }), null)
})
test('Odpowiedź Codex trafia do właściwego wątku dopiero po zakończeniu tury', async () => {
  const server = new Codex('/unused', '/unused')
  server.account = async () => true
  server.request = async (method, params) => {
    if (method === 'thread/start') return { thread: { id: 'A' } }
    if (method === 'turn/start') {
      assert.equal(params.outputSchema.type, 'object')
      server.receive({
        method: 'item/completed',
        params: {
          threadId: 'A',
          item: {
            type: 'agentMessage',
            text: JSON.stringify({ cards: starter['tutorial-install.html'] }),
          },
        },
      })
      server.receive({
        method: 'turn/completed',
        params: { threadId: 'A', turn: { status: 'completed' } },
      })
    }
  }
  assert.deepEqual(await server.generate({ text: 'Test' }), starter['tutorial-install.html'])
  assert.equal(server.turns.size, 0)
})
test('Zagnieżdżony spis zachowuje kotwice i tekst wybranej sekcji', async () => {
  const url = 'https://example.org/'
  const doc = await readIndex({ id: 'custom', url }, undefined, async () => ({
    url,
    html: '<nav><ul><li><a href="guide.html">Guide</a><ul><li><a href="guide.html#start">Start</a><ol><li><a href="guide.html#example">Example</a></li></ol></li><li><a href="guide.html#more">More</a></li></ul></li></ul></nav>',
  }))
  const [guide, start, example, more] = studyTopics(doc)
  assert.equal(guide.topics[0].topics[0], example)
  assert.equal(guide.topics[1], more)
  const html =
    '<main><section><h1>Guide</h1><p>Overview</p><section id="start"><h2>Start</h2><p>Instructions</p><section id="example"><h3>Example</h3><p>Example body</p></section></section><section id="more"><h2>More</h2><p>More body</p></section></section></main>'
  const get = async (value) => ({ html, url: value })
  assert.equal(await readTopic(doc.id, start, get), 'Start\nInstructions')
  assert.equal(await readTopic(doc.id, guide, get), 'Guide\nOverview')
  assert.equal(await readTopic(doc.id, example, get), 'Example\nExample body')
  const hidden = { [topicKey(doc, start.url)]: true }
  assert.deepEqual(studyTopics(doc, hidden), [guide, more])
  const entries = indexTree(doc, hidden).entries
  assert.equal(entries.find((entry) => entry.node === example).hidden, true)
})
test('Osobne postępy obu dokumentacji Python z zachowaniem starszych zapisów', () => {
  const python = presets.find((doc) => doc.id === 'python')
  const reference = presets.find((doc) => doc.id === 'python-library')
  const url = reference.url + 're.html#special-characters'
  const state = { done: { [url]: true }, progress: { [topicKey(reference, url)]: 25 } }
  assert.equal(topicProgress(python, state, url), 100)
  assert.equal(topicProgress(reference, state, url), 25)
})
