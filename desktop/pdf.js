import { parentPort, workerData } from 'node:worker_threads'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { readFile, mkdir, writeFile, rename } from 'node:fs/promises'
import { join } from 'node:path'

const heading = /^(?:chapter|rozdział)\s+(?:\d+|[ivxlcdm]+)\b/iu

async function bookmarks(pdf, items, starts) {
  for (const item of items) {
    const title = item.title.trim()
    let page
    try {
      const dest = typeof item.dest === 'string' ? await pdf.getDestination(item.dest) : item.dest
      if (dest) page = Number.isInteger(dest[0]) ? dest[0] : await pdf.getPageIndex(dest[0])
    } catch {
      /* Ignore broken destinations. */
    }
    if (title && page >= 0 && page < pdf.numPages && !starts.has(page)) starts.set(page, title)
    if (page == null || !title || /^(part|część|book|księga)\b/i.test(title) || items.length === 1)
      await bookmarks(pdf, item.items, starts)
  }
}

export function chapters(pages, starts) {
  if (starts.size < 2) {
    const detected = new Map()
    pages.forEach((text, i) => {
      const lines = text.split('\n', 4)
      const title = lines.find((line) => line.length < 150 && heading.test(line))
      if (title && !detected.has(title)) detected.set(title, i)
    })
    if (detected.size >= 2) starts = new Map([...detected].map(([title, i]) => [i, title]))
  }
  if (starts.size < 2 && pages.length > 20) {
    starts = new Map()
    for (let i = 0; i < pages.length; i += 20)
      starts.set(i, 'Strony ' + (i + 1) + '–' + Math.min(i + 20, pages.length))
  }
  if (!starts.has(0)) starts.set(0, starts.size ? 'Początek książki' : 'Cała książka')
  const order = [...starts.keys()].sort((a, b) => a - b)
  return order.flatMap((first, i) => {
    const end = order[i + 1] ?? pages.length
    const text = pages.slice(first, end).join('\n\n').trim()
    return text ? [{ title: starts.get(first), first: first + 1, end, text }] : []
  })
}

async function extract({ file, dir, url }) {
  const task = getDocument({
    data: new Uint8Array(await readFile(file)),
    isEvalSupported: false,
    verbosity: 0,
  })
  try {
    const pdf = await task.promise
    const starts = new Map()
    await bookmarks(pdf, (await pdf.getOutline().catch(() => null)) || [], starts)
    const pages = []
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n)
      const { items } = await page.getTextContent()
      let text = '',
        y
      for (const item of items) {
        if (!item.str) continue
        if (y != null && Math.abs(y - item.transform[5]) > item.height * 0.55) text += '\n'
        text += item.str
        y = item.transform[5]
        if (item.hasEOL) {
          text += '\n'
          y = undefined
        }
      }
      pages.push(
        text
          .replace(/[ \t]+/g, ' ')
          .replace(/ *\n */g, '\n')
          .trim(),
      )
      page.cleanup()
    }
    const parts = chapters(pages, starts)
    if (!parts.length) throw Error('Brak tekstu w PDF. Skany wymagają OCR.')
    await mkdir(dir, { recursive: true })
    const nodes = []
    for (const { text, ...node } of parts) {
      await writeFile(join(dir, node.first + '.txt'), text)
      nodes.push({ ...node, url: url + '/' + node.first })
    }
    await writeFile(join(dir, 'index.tmp'), JSON.stringify(nodes))
    await rename(join(dir, 'index.tmp'), join(dir, 'index.json'))
    return nodes
  } finally {
    await task.destroy()
  }
}
if (parentPort) parentPort.postMessage(await extract(workerData))
