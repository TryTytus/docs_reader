import { load } from 'cheerio'
import { setTimeout as delay } from 'node:timers/promises'
import { download } from './download.js'

export const presets = [
  { id: 'postgresql', name: 'PostgreSQL', version: '19', url: 'https://www.postgresql.org/docs/19/' },
  { id: 'python', name: 'Python', version: '3', url: 'https://docs.python.org/3/contents.html' },
  {
    id: 'apache',
    name: 'Apache HTTP Server',
    version: '2.4',
    url: 'https://httpd.apache.org/docs/2.4/en/sitemap.html',
  },
  { id: 'php', name: 'PHP', version: '', url: 'https://www.php.net/manual/en/index.php' },
]
const clean = (str) => str.replace(/\s+/g, ' ').trim()
function links($, elements, base, seen = new Set()) {
  const items = []
  elements.each((_, el) => {
    const href = $(el).attr('href')
    const title = clean($(el).text())
    if (!href || !title || !URL.canParse(href, base)) return
    const url = new URL(href, base)
    url.hash = ''
    if (url.origin !== new URL(base).origin || url.username || url.password || seen.has(url.href)) return
    seen.add(url.href)
    items.push({ title, url: url.href })
  })
  return items
}
function group(title, topics, extra = {}) {
  return { title, topics, ...extra }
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
    const topics = links(page, page('.toc .sect1 a, .toc .refentrytitle a, .toc .sect2 a'), item.url)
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
    let topics = links($, $(el).find(children), base, seen)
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
  const groups = []
  const seen = new Set([base])
  let title = 'Spis treści',
    items = []
  root.find('h2,h3,a[href]').each((_, node) => {
    if ($(node).is('h2,h3')) {
      if (items.length) groups.push(group(title, items))
      title = clean($(node).text()) || 'Spis treści'
      items = []
    } else if (!/\.(pdf|zip|gz|png|jpg|svg|txt|xml|json)(?:[?#]|$)/i.test($(node).attr('href'))) {
      items.push(...links($, $(node), base, seen))
    }
  })
  if (items.length) groups.push(group(title, items))
  return groups
}

export function phpChildren(html, url) {
  const $ = load(html)
  return links($, $('#layout-content .chunklist a'), url, new Set([url]))
}

async function php($, base, report, get) {
  const list = grouped($, base, '#index > ul.chunklist > li', '> a', 'ul a')
  const seen = new Set(list.flatMap((c) => c.topics.map((t) => t.url)))
  const total = seen.size
  let i = 0
  for (const chapter of list) {
    const topics = []
    for (const t of chapter.topics) {
      report(++i, total)
      const page = await get(t.url)
      const children = phpChildren(page.html, page.url).filter((child) => !seen.has(child.url))
      if (!children.length) topics.push(t)
      for (const child of children) {
        seen.add(child.url)
        topics.push({ ...child, title: t.title + ' · ' + child.title })
      }
      if (get === download) await delay(400)
    }
    chapter.topics = topics
  }
  return list
}

export const adapters = {
  postgresql: {
    index: postgres,
    body: 'div.sect1,div.sect2,div.chapter,div.refentry,div.appendix,div.preface,div.bibliography,div.index,div.reference',
  },
  python: {
    index: ($, base) =>
      grouped($, base, '.toctree-wrapper li.toctree-l1', '> a', 'ul a.reference.internal'),
    body: 'div.body,main',
  },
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
  if (chapters.flatMap((c) => c.topics).length > 10000)
    throw Error('Wybierz mniejszą część dokumentacji (do 10 000 stron).')
  return { ...doc, url, chapters }
}

export function extract(id, html) {
  const $ = load(html)
  const main = $(adapters[id].body).first()
  const root = main.length ? main : $('body')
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

export async function readPage(id, topic, get = download) {
  let children = []
  const parts = []
  for (const url of [topic.intro, topic.url].filter(Boolean)) {
    const page = await get(url)
    if (id === 'php') children = phpChildren(page.html, page.url)
    const text = extract(id, page.html)
    if (text) parts.push(text)
  }
  const result = parts.join('\n\n')
  if (!result) throw Error('Brak treści na stronie.')
  return { text: result, children }
}
export async function readTopic(id, topic, get) {
  return (await readPage(id, topic, get)).text
}
