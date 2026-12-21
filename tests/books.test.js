import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { bookshelf } from '../desktop/books.js'
import { chapters } from '../desktop/pdf.js'
import { library } from '../desktop/cards.js'

function fixture() {
  const pages = ['Alpha', 'Beta'].map((t) => 'BT /F1 14 Tf 50 500 Td (' + t + ') Tj ET')
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R /Outlines 8 0 R >>',
    '<< /Type /Pages /Count 2 /Kids [3 0 R 4 0 R] >>',
    ...[5, 6].map(
      (id) =>
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 7 0 R >> >> /Contents ' +
        id +
        ' 0 R >>',
    ),
    ...pages.map((text) => '<< /Length ' + text.length + ' >>\nstream\n' + text + '\nendstream'),
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Outlines /First 9 0 R /Last 10 0 R /Count 2 >>',
    '<< /Title (First) /Parent 8 0 R /Next 10 0 R /Dest [3 0 R /Fit] >>',
    '<< /Title (Second) /Parent 8 0 R /Prev 9 0 R /Dest [4 0 R /Fit] >>',
  ]
  let pdf = '%PDF-1.4\n',
    xref = 'xref\n0 11\n0000000000 65535 f \n'
  objects.forEach((obj, i) => {
    xref += String(pdf.length).padStart(10, '0') + ' 00000 n \n'
    pdf += i + 1 + ' 0 obj\n' + obj + '\nendobj\n'
  })
  return pdf + xref + 'trailer\n<< /Size 11 /Root 1 0 R >>\nstartxref\n' + pdf.length + '\n%%EOF'
}

test('PDF bookmarks delimit local text and removing a book revokes lookup', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'books-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const books = bookshelf(dir, join(dir, 'cache'))
  assert.deepEqual(await books.list(), [])
  const file = join(dir, 'Demo.PDF')
  await writeFile(file, fixture())
  let entry
  for (let i = 0; i < 100; i++) {
    ;[entry] = await books.list()
    if (entry.doc || entry.error) break
    await delay(100)
  }
  assert.ok(entry.doc, entry.error)
  assert.deepEqual(
    entry.doc.chapters.map((n) => n.title),
    ['First', 'Second'],
  )
  const query = { revision: entry.doc.revision, topic: entry.doc.chapters[1] }
  assert.equal(await books.source(query), 'Beta')
  await rm(file)
  assert.deepEqual(await books.list(), [])
  await assert.rejects(books.source(query))
})

test('fallback preserves page coverage', () => {
  const parts = chapters(['Intro', 'Chapter 1', 'more', 'Chapter 2'], new Map())
  assert.deepEqual(
    parts.map((p) => p.text),
    ['Intro', 'Chapter 1\n\nmore', 'Chapter 2'],
  )
  assert.deepEqual(
    chapters(Array(41).fill('a'), new Map()).map((p) => p.end),
    [20, 40, 41],
  )
})

test('book compression targets one eighth and caches the result', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'cards-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const calls = []
  const ai = {
    account: async () => true,
    generate: async (data) => {
      calls.push(data)
      return [{ title: 'A', paragraphs: ['Test.'], code: '' }]
    },
  }
  const lib = library(dir, ai, undefined, { source: async () => 'word '.repeat(800) })
  const query = {
    id: 'book',
    revision: 'abc',
    topic: { url: 'book:abc/1', title: 'A' },
    limit: 8,
    index: 0,
  }
  await lib.cards(query)
  await lib.cards(query)
  assert.deepEqual(
    calls.map((c) => c.targetWords),
    [100],
  )
})
