import { load } from 'cheerio'
import { setTimeout as delay } from 'node:timers/promises'
import { studyTopics } from './tree.js'
import { download } from './download.js'

export const presets = [
  { id: 'postgresql', name: 'PostgreSQL', version: '19', url: 'https://www.postgresql.org/docs/19/' },
  { id: 'python', name: 'Python', version: '3', url: 'https://docs.python.org/3/contents.html' },
  {
    id: 'python-library',
    name: 'Python Library Reference',
    version: '3.15',
    url: 'https://docs.python.org/3.15/library/',
  },
  {
    id: 'apache',
    name: 'Apache HTTP Server',
    version: '2.4',
    url: 'https://httpd.apache.org/docs/2.4/en/sitemap.html',
  },
  { id: 'php', name: 'PHP', version: '', url: 'https://www.php.net/manual/en/index.php' },
]
const clean = (str) => str.replace(/\s+/g, ' ').trim()
function links($, elements, base, seen = new Set(), anchors = false) {
  const items = []
  elements.each((_, el) => {
    const href = $(el).attr('href')
    const title = clean($(el).text())
    if (!href || !title || !URL.canParse(href, base)) return
    const url = new URL(href, base)
    if (!anchors) url.hash = ''
    if (url.origin !== new URL(base).origin || url.username || url.password || seen.has(url.href)) return
    seen.add(url.href)
    items.push({ title, url: url.href })
  })
  return items
}
function group(title, topics, extra = {}) {
  return { title, topics, ...extra }
}

// A page can be readable itself and have its own outline.
function listTree($, lists, base, seen = new Set([base])) {
  return lists
    .children('li')
    .toArray()
    .flatMap((element) => {
      const row = $(element)
      const label = row
        .find('a[href]')
        .filter((_, a) => $(a).closest('li')[0] === element)
        .first()
      const sublists = row
        .find('ul, ol')
        .filter((_, list) => $(list).parents('li').first()[0] === element)
      const item = links($, label, base, seen, true)[0]
      const topics = listTree($, sublists, base, seen)
      if (!item) {
        const heading = row.clone()
        heading.find('ul, ol').remove()
        const title = clean(heading.text())
        return title && topics.length ? [group(title, topics)] : topics
      }
      if (/\.(pdf|zip|gz|png|jpg|svg|txt|xml|json)$/i.test(new URL(item.url).pathname)) return topics
      return [topics.length ? { ...item, topics } : item]
    })
}

function tocLists($, root) {
  return root.find('ul, ol').filter((_, list) => !$(list).parentsUntil(root[0], 'ul, ol').length)
}

function definitionTree($, lists, base, seen) {
  return lists
    .children('dt')
    .toArray()
    .flatMap((element) => {
      const row = $(element)
      const item = links($, row.find('a'), base, seen, true)[0]
      const topics = definitionTree($, row.next('dd').children('dl'), base, seen)
      if (!item) return topics
      return [topics.length ? { ...item, topics } : item]
    })
}

function sphinx($, base) {
  return listTree($, $('.toctree-wrapper > ul'), base)
}

async function pythonLibrary($, base, _report, get) {
  // The library homepage lists the modules. The versioned master TOC also lists their subheadings.
  const detailed = await get(new URL('../contents.html', base).href).catch(() => null)
  if (!detailed) return sphinx($, base)
  const contents = load(detailed.html)
  const root = contents('.toctree-wrapper > ul > li')
    .filter((_, element) => {
      return contents(element).children('a').attr('href') === 'library/index.html'
    })
    .first()
  const topics = listTree(contents, root.children('ul'), detailed.url)
  return topics.length ? topics : sphinx($, base)
}

async function postgres($, base, report, get) {
  const list = []
  let part = 'Wstęp'
  for (const el of $('.book > .toc dt > span, .toc > dl > dt > span').toArray()) {
    const item = links($, $(el).children('a'), base)[0]
    if (!item) continue
    if ($(el).hasClass('part')) {
      part = item.title
      continue
    }
    if (!$(el).is('.chapter,.reference,.appendix,.preface,.bibliography,.index')) continue
    list.push({ ...item, part: $(el).is('.bibliography,.index') ? 'Materiały dodatkowe' : part })
  }
  // Start with the numbered tutorial, keep the preface accessible in the index.
  if (list[0]?.part === 'Wstęp') list.push(list.shift())
  const chapters = []
  for (const item of list) {
    report(chapters.length + 1, list.length)
    const page = load((await get(item.url)).html)
    const toc = page('.toc > dl').first()
    const topics = toc.length
      ? definitionTree(page, toc, item.url, new Set([item.url]))
      : links(page, page('.toc .sect1 a, .toc .refentrytitle a, .toc .sect2 a'), item.url)
    if (topics.length) topics[0].intro = item.url
    else topics.push({ title: item.title, url: item.url })
    chapters.push(group(item.title, topics, { part: item.part }))
    if (get === download) await delay(320)
  }
  return chapters
}

function grouped($, base, selector, heading, children) {
  const seen = new Set()
  const chapters = []
  $(selector).each((_, el) => {
    const title = clean($(el).find(heading).first().text())
    let topics = listTree($, tocLists($, $(el)), base, seen)
    if (!topics.length) topics = links($, $(el).find(children), base, seen)
    if (!topics.length) topics = links($, $(el).find(heading).first(), base, seen)
    if (title && topics.length) chapters.push(group(title, topics))
  })
  return chapters
}

function generic($, base) {
  const candidates = [
    '.toctree-wrapper',
    '.toc',
    'nav[aria-label*="sidebar" i]',
    'aside',
    '[role="navigation"]',
    'nav',
    'main',
    'article',
    'body',
  ]
  const root = candidates.map((selector) => $(selector)).find((el) => el.find('a[href]').length > 1)
  if (!root) return []
  const nested = root.find('li ul, li ol').length
  if (nested) {
    const tree = listTree($, tocLists($, root.first()), base)
    if (tree.length) return tree
  }
  const definitions = definitionTree(
    $,
    root.find('dl').filter((_, list) => !$(list).parents('dl').length),
    base,
    new Set([base]),
  )
  if (definitions.some((item) => item.topics?.length)) return definitions
  const groups = []
  const headings = [{ level: 1, topics: groups }]
  const seen = new Set([base])
  root.find('h2,h3,h4,h5,h6,a[href]').each((_, node) => {
    if ($(node).is('h2,h3,h4,h5,h6')) {
      const level = Number(node.name[1])
      while (headings.at(-1).level >= level) headings.pop()
      const heading = { level, ...group(clean($(node).text()) || 'Spis treści', []) }
      headings.at(-1).topics.push(heading)
      headings.push(heading)
    } else if (!/\.(pdf|zip|gz|png|jpg|svg|txt|xml|json)(?:[?#]|$)/i.test($(node).attr('href'))) {
      headings.at(-1).topics.push(...links($, $(node), base, seen))
    }
  })
  function prune(nodes) {
    return nodes.flatMap(({ level, ...node }) => {
      if (!node.topics) return [node]
      const topics = prune(node.topics)
      return topics.length ? [{ ...node, topics }] : []
    })
  }
  return prune(groups)
}

export function phpChildren(html, url) {
  const $ = load(html)
  const lists = $('#layout-content .chunklist').filter(
    (_, list) => !$(list).parents('.chunklist').length,
  )
  return listTree($, lists, url)
}

async function php($, base, report, get) {
  const chapters = listTree($, $('#index > ul.chunklist'), base)
  const entries = studyTopics({ url: base, chapters })
  const leaves = entries.filter((entry) => !entry.topics?.length)
  const seen = new Set(entries.map((entry) => entry.url))
  for (const [i, leaf] of leaves.entries()) {
    report(i + 1, leaves.length)
    const page = await get(leaf.url)
    const children = phpChildren(page.html, page.url)
    function addNew(nodes) {
      return nodes.flatMap((node) => {
        if (seen.has(node.url)) return addNew(node.topics || [])
        seen.add(node.url)
        return [{ ...node, topics: addNew(node.topics || []) }]
      })
    }
    const topics = addNew(children)
    if (topics.length) leaf.topics = topics
    if (get === download) await delay(400)
  }
  return chapters
}

export const adapters = {
  postgresql: {
    index: postgres,
    body: 'div.sect1,div.sect2,div.chapter,div.refentry,div.appendix,div.preface,div.bibliography,div.index,div.reference',
  },
  python: { index: sphinx, body: 'div.body,main' },
  'python-library': { index: pythonLibrary, body: 'div.body,main' },
  php: { index: php, body: '#layout-content, #manual, .refentry, .chapter, .book' },
  apache: {
    index: ($, base) => grouped($, base, '#page-content .section', 'h2', 'li a'),
    body: '#page-content',
  },
  custom: {
    index: generic,
    body: 'article, main, [role=main], .content, #content, .document, .markdown-body',
  },
}

export async function readIndex(doc, report = () => {}, get = download) {
  const { html, url } = await get(doc.url)
  const chapters = await adapters[doc.id].index(load(html), url, report, get)
  if (!chapters.length) throw Error('Nie wykryto spisu treści. Sprawdź adres strony lub dodaj adapter.')
  if (studyTopics({ ...doc, chapters }).length > 20000)
    throw Error('Wybierz mniejszą część dokumentacji (do 20 000 tematów).')
  return { ...doc, url, chapters }
}

export function extract(id, html, url, omitted = []) {
  const $ = load(html)
  const main = $(adapters[id].body).first()
  let root = main.length ? main : $('body')
  function fragment(value) {
    const hash = new URL(value).hash.slice(1)
    try {
      return decodeURIComponent(hash)
    } catch {
      return hash
    }
  }
  const anchor =
    url && new URL(url).hash
      ? root
          .find('[id], a[name]')
          .filter((_, node) => (node.attribs.id ?? node.attribs.name) === fragment(url))
          .first()
      : $()
  if (anchor.length) {
    const section = anchor.closest(
      'section, div.sect1, div.sect2, div.sect3, div.sect4, div.sect5, div.section, div.refsect1, div.refsect2, div.refsect3, dt',
    )
    if (section.is('dt')) {
      root = $('<div>').append(section.clone(), section.next('dd').clone())
    } else if (section.length) {
      root = section
    } else if (anchor.is('h1,h2,h3,h4,h5,h6')) {
      const level = Number(anchor[0].name[1])
      const end = Array.from({ length: level }, (_, i) => 'h' + (i + 1)).join(',')
      root = $('<div>').append(anchor.clone(), anchor.nextUntil(end).clone())
    }
  }
  const omittedIds = new Set(omitted.map(fragment))
  root
    .find('[id], a[name]')
    .filter((_, node) => omittedIds.has(node.attribs.id ?? node.attribs.name))
    .each((_, element) => {
      const section = $(element)
      if (section.is('dt')) section.next('dd').remove()
      if (section.is('h1,h2,h3,h4,h5,h6')) {
        const level = Number(section[0].name[1])
        const end = Array.from({ length: level }, (_, i) => 'h' + (i + 1)).join(',')
        section.nextUntil(end).remove()
      }
      section.remove()
    })
  root
    .find(
      'script,style,noscript,svg,form,nav,header nav,footer,aside,.toc,.toctree-wrapper,.navheader,.navfooter,.headerlink,.id_link,.related,.sidebar,.up,.top,.toplang,.bottomlang,.lang,.available,.menu,#quickview,.sect1 > .titlepage .id_link,.manualnavbar,#usernotes,.verbar',
    )
    .remove()
  root
    .find('pre')
    .each((_, node) => $(node).replaceWith($('<span>').text('\n\n' + $(node).text() + '\n\n')))
  root.find('td,th').append(' | ')
  root.find('p,h1,h2,h3,h4,h5,li,tr,dt,dd,div,section,br').after('\n')
  return root
    .text()
    .replace(/\xa0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n(?:\s*\n)+/g, '\n\n')
    .trim()
}

export function childSections(topic) {
  if (!topic.topics?.length) return []
  const location = new URL(topic.url)
  location.hash = ''
  return studyTopics({ url: topic.url, chapters: topic.topics })
    .map((child) => child.url)
    .filter((url) => url.startsWith(location.href + '#'))
}

export async function readPage(id, topic, get = download) {
  let children = []
  const parts = []
  for (const url of [topic.intro, topic.url].filter(Boolean)) {
    const page = await get(url)
    if (id === 'php') children = phpChildren(page.html, page.url)
    const hash = new URL(url).hash
    const address = new URL(page.url)
    address.hash = hash
    const omitted = url === topic.url ? childSections(topic) : []
    const text = extract(id, page.html, address.href, omitted)
    if (text) parts.push(text)
  }
  const result = parts.join('\n\n')
  if (!result) throw Error('Brak treści na stronie.')
  return { text: result, children }
}
export async function readTopic(id, topic, get) {
  return (await readPage(id, topic, get)).text
}
