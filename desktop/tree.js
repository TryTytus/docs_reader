export function topicKey(doc, url) {
  return JSON.stringify([doc.url, url])
}

export function topicValue(doc, values, url) {
  const value = values[topicKey(doc, url)]
  return value ?? (doc.id === 'python-library' ? undefined : values[url])
}

export function topicProgress(doc, state, url) {
  const checked = topicValue(doc, state.done, url)
  return checked ? 100 : state.progress[topicKey(doc, url)] || 0
}

export function indexTree(doc, hidden = {}) {
  const entries = []
  function visit(nodes, parent = null) {
    return nodes.map((node) => {
      const key = node.url
        ? topicKey(doc, node.url)
        : JSON.stringify([parent?.key || doc.url, node.part || '', node.title])
      const entry = {
        node,
        key,
        parent,
        hidden: !!hidden[key] || !!parent?.hidden,
        directlyHidden: !!hidden[key],
      }
      entries.push(entry)
      entry.children = visit(node.topics || [], entry)
      return entry
    })
  }
  const chapters = []
  for (const chapter of doc.chapters) {
    if (!chapter.part) chapters.push(chapter)
    else if (chapters.at(-1)?.partGroup && chapters.at(-1).title === chapter.part) {
      chapters.at(-1).topics.push(chapter)
    } else {
      chapters.push({ title: chapter.part, partGroup: true, topics: [chapter] })
    }
  }
  return { roots: visit(chapters), entries }
}

export function studyTopics(doc, hidden = {}) {
  return indexTree(doc, hidden)
    .entries.filter((entry) => entry.node.url && !entry.hidden)
    .map((entry) => entry.node)
}

export function attachTopics(nodes, url, topics) {
  return nodes.map((node) => {
    if (node.url === url) return { ...node, topics: [...(node.topics || []), ...topics] }
    if (node.topics) return { ...node, topics: attachTopics(node.topics, url, topics) }
    return node
  })
}

const percent = new Intl.NumberFormat('pl', { maximumFractionDigits: 1 })
export function formatProgress(value) {
  return percent.format(Math.floor(value * 10) / 10) + '%'
}
