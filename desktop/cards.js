import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { childSections, readPage } from './adapters.js'

export function splitText(text, limit = 6500) {
  const chunks = []
  let start = 0
  while (start < text.length) {
    let end = start + limit
    if (end < text.length) {
      const cut = ['\n\n', '\n', '. ', ' ']
        .map((mark) => text.lastIndexOf(mark, end - 2) + mark.length)
        .find((i) => i > start + limit / 2)
      if (cut) end = cut
      if (/[\uD800-\uDBFF]/.test(text[end - 1])) end--
    }
    chunks.push(text.slice(start, end))
    start = end
  }
  return chunks
}
const segmenter = new Intl.Segmenter('pl', { granularity: 'sentence' })
export function validate(cards, limit) {
  if (
    !Array.isArray(cards) ||
    !cards.length ||
    cards.some(
      (c) =>
        !c.title?.trim() ||
        !Array.isArray(c.paragraphs) ||
        !c.paragraphs.length ||
        typeof c.code !== 'string' ||
        c.paragraphs.some((p) => typeof p !== 'string' || !p.trim()) ||
        c.paragraphs.reduce(
          (n, p) => n + [...segmenter.segment(p.replace(/`[^`]*`/g, 'kod'))].length,
          0,
        ) > limit,
    )
  )
    throw Error('Karty nie spełniają limitu lub są niepełne. Spróbuj ponownie.')
  return cards
}

export function library(cache, ai, fetchPage = readPage, books) {
  const pending = new Map()
  async function remember(key, fn) {
    const file = join(cache, createHash('sha256').update(JSON.stringify(key)).digest('hex') + '.json')
    if (pending.has(file)) return pending.get(file)
    const result = (async () => {
      try {
        return JSON.parse(await readFile(file, 'utf8'))
      } catch (e) {
        if (e.code !== 'ENOENT') throw e
      }
      const value = await fn()
      if (value != null) {
        await mkdir(cache, { recursive: true })
        const temp = file + randomUUID()
        await writeFile(temp, JSON.stringify(value))
        await rename(temp, file)
      }
      return value
    })()
    pending.set(file, result)
    try {
      return await result
    } finally {
      pending.delete(file)
    }
  }
  function page({ id, topic, revision }) {
    const key = ['page', id, topic.url, topic.intro, revision]
    const sections = childSections(topic)
    if (sections.length || id === 'php') key.push(sections)
    return remember(key, () => fetchPage(id, topic))
  }
  async function source(query) {
    if (query.id === 'book') return books.source(query)
    return (await page(query)).text
  }
  async function cards(query) {
    const { index, limit, topic, revision } = query
    if (![8, 15, 30].includes(limit) || !Number.isInteger(index) || index < 0)
      throw Error('Niepoprawne ustawienia.')
    if (query.id === 'php' && !query.summary) {
      const { children } = await page(query)
      if (children.length) return { children }
    }
    const book = query.id === 'book'
    const key = [book ? 'compress-v1' : 'cards-v1', query.id, topic.url, revision, limit, index]
    const sections = childSections(topic)
    if (sections.length) key.push(sections)
    return remember(key, async () => {
      if (!(await ai.account())) return null
      const parts = splitText(await source(query), book ? 24000 : 6500)
      if (index >= parts.length) throw Error('Nie znaleziono fragmentu.')
      const data = {
        title: topic.title,
        maxSentences: limit,
        part: index + 1,
        total: parts.length,
        text: parts[index],
      }
      if (book) data.targetWords = Math.max(1, Math.round(data.text.trim().split(/\s+/u).length / 8))
      const result = validate(await ai.generate(data), limit)
      return { cards: result, total: parts.length }
    })
  }
  return { source, cards }
}
