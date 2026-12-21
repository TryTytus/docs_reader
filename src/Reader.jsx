import React, { useEffect, useState } from 'react'
import { Loader } from '@mantine/core'
import {
  formatProgress,
  attachTopics,
  indexTree,
  studyTopics,
  topicKey,
  topicProgress,
} from '../desktop/tree.js'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  Copy,
  FileText,
  Layers3,
  Settings2,
  Sparkles,
} from 'lucide-react'

function Snippet({ code }) {
  const [copied, mark] = useState(false)
  return (
    <div className="snippet">
      <button
        title="Kopiuj kod"
        onClick={async () => {
          await navigator.clipboard.writeText(code)
          mark(true)
          setTimeout(() => mark(false), 1800)
        }}
      >
        {copied ? <Check size={17} /> : <Copy size={17} />}
      </button>
      <pre>{code}</pre>
    </div>
  )
}
function paragraph(text, index) {
  return (
    <p key={index}>{text.split('`').map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part))}</p>
  )
}
export function Reader({
  doc,
  topic,
  s,
  patch,
  read,
  login,
  waiting,
  auth,
  show,
  api,
  localDay,
  scroll,
  back,
  bookmark,
  sample,
}) {
  const book = doc.id === 'book'
  const [original, view] = useState(book)
  const [retry, again] = useState(0)
  const [result, set] = useState()
  const [error, warn] = useState('')
  const [useAI, generate] = useState(false)
  const [summary, summarize] = useState(false)
  const demo = sample && !useAI
  const progressKey = topicKey(doc, topic.url)
  const legacyKey = topic.url + '|' + (demo ? 'sample' : s.limit) + '|' + (doc.revision || 0)
  const key = doc.id === 'python-library' ? doc.url + '|' + legacyKey : legacyKey
  const [part, pos] = s.positions[key] || [0, 0]
  const entries = indexTree(doc, s.hidden).entries
  const topics = entries
    .filter((entry) => entry.node.url && (!entry.hidden || s.showHidden[doc.url]))
    .map((entry) => entry.node)
  const currentIndex = entries.findIndex((entry) => entry.node.url === topic.url)
  const next = entries.slice(currentIndex + 1).find((entry) => entry.node.url && !entry.hidden)?.node
  function move(p, i, finish = false) {
    patch((prev) => {
      const changes = { positions: { ...prev.positions, [key]: [p, i] } }
      if (finish) {
        const day = localDay()
        changes.days = {
          ...prev.days,
          [day]: { ...prev.days[day], [key + '|' + part + '|' + index]: true },
        }
        if (last) changes.done = { ...prev.done, [progressKey]: true }
        else {
          const fraction = (part + (index + 1) / result.cards.length) / result.total
          changes.progress = {
            ...prev.progress,
            [progressKey]: Math.max(prev.progress[progressKey] || 0, fraction * 100),
          }
        }
      }
      return changes
    })
    scroll.current.scrollTop = 0
  }
  useEffect(() => {
    let ignore = false
    set(undefined)
    warn('')
    const query = { summary, id: doc.id, topic, revision: doc.revision, limit: s.limit, index: part }
    async function run() {
      if (!original && demo) return { cards: sample, total: 1 }
      if (!api) throw Error('Uruchom aplikację desktopową, aby pobierać treści.')
      return original ? api.source(query) : api.cards(query)
    }
    run()
      .then((data) => {
        if (ignore) return
        if (data?.children) {
          patch((prev) => ({
            docs: prev.docs.map((document) => {
              if (document.url !== doc.url || document.revision !== doc.revision) return document
              const existing = new Set(studyTopics(document).map((node) => node.url))
              function newTopics(nodes) {
                return nodes.flatMap((node) => {
                  if (existing.has(node.url)) return []
                  existing.add(node.url)
                  return [{ ...node, topics: newTopics(node.topics || []) }]
                })
              }
              const extra = newTopics(data.children)
              if (!extra.length) return document
              return { ...document, chapters: attachTopics(document.chapters, topic.url, extra) }
            }),
          }))
        }
        set(data)
      })
      .catch((e) => {
        if (!ignore) warn(e.message)
      })
    return () => {
      ignore = true
    }
  }, [key, original, part, auth, retry, summary])
  const index = pos === -1 ? (result?.cards?.length || 1) - 1 : pos
  const card = result?.cards?.[index]
  const lastInPart = index === result?.cards?.length - 1
  const last = lastInPart && part === result?.total - 1
  return (
    <div className="reader">
      <button className="return" onClick={back}>
        <ArrowLeft size={16} /> Ścieżka nauki
      </button>
      <div className="reader-title">
        <h2>{topic.title}</h2>
        <span className="fraction" aria-label="Postęp tematu">
          {formatProgress(topicProgress(doc, s, topic.url))}
        </span>
      </div>
      <div className="tools">
        <button className={!original ? 'active' : ''} onClick={() => view(false)}>
          {book ? <Sparkles size={16} /> : <Layers3 size={16} />}
          {book ? 'Kompresuj informacje' : 'Karty'}
        </button>
        <button className={original ? 'active' : ''} onClick={() => view(true)}>
          <FileText size={16} />
          Tekst źródłowy
        </button>
        <span className="space" />
        {bookmark}
        <button className="icon" title="Ustawienia kart" onClick={() => show('Ustawienia')}>
          <Settings2 size={17} />
        </button>
      </div>
      {book && original && (
        <p className="book-note">
          Po kliknięciu „Kompresuj informacje” ChatGPT opracuje tekst po polsku, fragment po fragmencie.
          Cel to około ⅛ długości oryginału, z zachowaniem kluczowych faktów i zależności.
        </p>
      )}
      {error ? (
        <div className="empty">
          <p>{error}</p>
          <button className="minor" onClick={() => again(retry + 1)}>
            Spróbuj ponownie
          </button>
        </div>
      ) : result === undefined ? (
        <div className="empty">
          <Loader size="sm" />
          <p>
            {original ? 'Pobieranie tekstu…' : book ? 'Kompresowanie tekstu…' : 'Przygotowywanie kart…'}
          </p>
        </div>
      ) : original ? (
        <pre className="source">{typeof result === 'string' ? result : ''}</pre>
      ) : result?.children ? (
        <section className="subtopics">
          <h2>Podtematy</h2>
          <button className="return" onClick={() => summarize(true)}>
            <Sparkles size={16} /> Przygotuj karty ze strony zbiorczej
          </button>
          {result.children
            .map((child) => topics.find((node) => node.url === child.url))
            .filter(Boolean)
            .map((child) => (
              <button key={child.url} onClick={() => read(child)}>
                {child.title}
                <ArrowRight size={15} />
              </button>
            ))}
        </section>
      ) : result === null ? (
        <div className="gate">
          <Sparkles size={29} />
          <h2>Przygotuj karty z ChatGPT</h2>
          <p>
            Po zalogowaniu Codex opracuje bieżący fragment po polsku, do {s.limit} zdań na kartę. Kolejne
            fragmenty wyślemy w miarę czytania. Gotowe karty zapiszemy na tym urządzeniu.
          </p>
          <button className="primary" onClick={waiting ? () => show('Ustawienia') : login}>
            {waiting ? 'Dokończ logowanie w przeglądarce' : 'Zaloguj się do ChatGPT'}
            <ArrowRight size={17} />
          </button>
        </div>
      ) : (
        card && (
          <>
            <article>
              <div className="eyebrow">
                <Layers3 size={17} /> Karta {index + 1} z {result.cards.length}
                {result.total > 1 && ' · Fragment ' + (part + 1) + ' z ' + result.total}
                <span className="space" />
                {demo ? 'Zestaw startowy' : 'ChatGPT'}
              </div>
              <h1>{card.title}</h1>
              {card.paragraphs.map(paragraph)}
              {card.code && <Snippet code={card.code} />}
            </article>
            <div className="actions">
              <button
                className="minor"
                disabled={!part && !index}
                onClick={() => (index ? move(part, index - 1) : move(part - 1, -1))}
              >
                <ChevronLeft size={16} /> Poprzednia
              </button>
              <span className="space" />
              <button
                className="primary"
                onClick={() => {
                  if (last) {
                    move(0, 0, true)
                    if (next) read(next)
                    else back()
                  } else if (lastInPart) move(part + 1, 0, true)
                  else move(part, index + 1, true)
                }}
              >
                <Check size={17} />
                {last
                  ? next
                    ? 'Ukończ i przejdź dalej'
                    : 'Ukończ temat'
                  : lastInPart
                    ? 'Następny fragment'
                    : 'Następna karta'}
                <ArrowRight size={17} />
              </button>
            </div>
            {demo && (
              <button className="return" onClick={() => generate(true)}>
                <Sparkles size={16} /> Przygotuj własny zestaw z ChatGPT
              </button>
            )}
          </>
        )
      )}
    </div>
  )
}
