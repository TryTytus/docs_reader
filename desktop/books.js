import { Worker } from 'node:worker_threads'
import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, stat, access } from 'node:fs/promises'
import { join } from 'node:path'

async function index(record) {
  try {
    const nodes = JSON.parse(await readFile(join(record.dir, 'index.json'), 'utf8'))
    for (const node of nodes) await access(join(record.dir, node.first + '.txt'))
    return nodes
  } catch {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./pdf.js', import.meta.url), { workerData: record })
      worker.once('message', resolve)
      worker.once('error', reject)
      worker.once('exit', () => reject(Error('Przerwano import PDF.')))
    })
  }
}

export function bookshelf(folder, cache) {
  const records = new Map()
  let queue = Promise.resolve()
  async function list() {
    await mkdir(folder, { recursive: true })
    const files = (await readdir(folder, { withFileTypes: true }))
      .filter((f) => f.isFile() && /\.pdf$/i.test(f.name))
      .map((f) => f.name)
      .sort()
    for (const name of records.keys()) if (!files.includes(name)) records.delete(name)
    for (const name of files) {
      const file = join(folder, name)
      const info = await stat(file).catch(() => null)
      if (!info) continue
      const revision = createHash('sha256')
        .update(JSON.stringify([name, info.size, info.mtimeMs, info.ctimeMs]))
        .digest('hex')
      if (records.get(name)?.revision === revision) continue
      const url = 'book:' + revision
      const record = { file, revision, url, dir: join(cache, revision) }
      records.set(name, record)
      queue = queue.then(async () => {
        if (records.get(name) !== record) return
        try {
          const chapters = await index(record)
          record.doc = { id: 'book', url, revision, chapters, name: name.slice(0, -4), version: 'PDF' }
        } catch (e) {
          record.error = e.message || 'Nie udało się odczytać PDF.'
        }
      })
    }
    return [...records].map(([name, { doc, error }]) => ({ name, doc, error }))
  }
  async function source({ revision, topic }) {
    const record = [...records.values()].find((r) => r.revision === revision)
    const node = record?.doc?.chapters.find((c) => c.url === topic.url)
    if (!node) throw Error('Rozdział jest niedostępny.')
    return readFile(join(record.dir, node.first + '.txt'), 'utf8')
  }
  return { list, source }
}
