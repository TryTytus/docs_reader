import { studyTopics } from '../desktop/tree.js'
import { writeFile } from 'node:fs/promises'
import { readIndex, readTopic, presets } from '../desktop/adapters.js'
for (const preset of presets) {
  if (process.argv[2] && process.argv[2] !== '--save' && process.argv[2] !== preset.id) continue
  const doc = await readIndex(preset, (i, n) => process.stdout.write('\r' + i + '/' + n))
  const topics = studyTopics(doc)
  const first = await readTopic(doc.id, topics[0])
  console.log(doc.id, doc.chapters.length, topics.length, first.length, first.slice(0, 160))
  if (process.argv.includes('--save')) await writeFile('data/' + doc.id + '.json', JSON.stringify(doc))
}
