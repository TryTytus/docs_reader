import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  MantineProvider,
  Modal,
  Loader,
  Button,
  Menu,
  TextInput,
  NumberInput,
  SegmentedControl,
  createTheme,
} from '@mantine/core'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Clock3,
  Ellipsis,
  Eye,
  EyeOff,
  Minus,
  FolderOpen,
  Flame,
  LibraryBig,
  ListFilter,
  LogOut,
  PanelLeft,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Settings,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import '@mantine/core/styles.css'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import './styles.css'
import pg from '../data/postgresql.json'
import py from '../data/python.json'
import pyLibrary from '../data/python-library.json'
import {
  formatProgress,
  indexTree,
  studyTopics,
  topicKey,
  topicProgress,
  topicValue,
} from '../desktop/tree.js'
import apache from '../data/apache.json'
import php from '../data/php.json'
import { Landscape } from './Landscape'
import { Reader } from './Reader'
import { starter } from './samples'

const originals = [pg, py, pyLibrary, apache, php]
const api = window.reader
const theme = createTheme({
  fontFamily: 'Inter Variable, sans-serif',
  primaryColor: 'teal',
  defaultRadius: 'md',
  primaryShade: 8,
})
const localDay = () => new Date().toLocaleDateString('sv-SE')
const count = (n, one, few, many) =>
  n + ' ' + (n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && ![12, 13, 14].includes(n % 100) ? few : many)
const sample = (t) => (t.url.startsWith(pg.url) ? starter[t.url.slice(pg.url.length)] : null)
const initial = {
  docs: originals,
  active: pg.url,
  done: {},
  progress: {},
  hidden: {},
  showHidden: {},
  libraryVersion: 2,
  saved: {},
  history: [],
  positions: {},
  goal: 5,
  limit: 15,
  days: {},
}
function restore() {
  const data = JSON.parse(localStorage.getItem('docpath') || 'null')
  if (!data) return initial
  const docs = data.docs
    .map((d) => {
      const bundled = originals.find((o) => o.url === (typeof d === 'string' ? d : d.url))
      if (typeof d === 'string') return bundled
      if (data.libraryVersion || !bundled || d.id !== bundled.id) return d
      const known = new Set(studyTopics(bundled).map((node) => node.url))
      const extra = studyTopics(d).filter((node) => !known.has(node.url))
      if (!extra.length && !d.revision) return bundled
      const chapters = extra.length
        ? [...bundled.chapters, { title: 'Wcześniej zapisane tematy', topics: extra }]
        : bundled.chapters
      return { ...bundled, revision: d.revision, chapters }
    })
    .filter(Boolean)
  if (!data.libraryVersion && !docs.some((d) => d.url === pyLibrary.url)) {
    const pythonIndex = docs.findIndex((d) => d.url === py.url)
    docs.splice(pythonIndex < 0 ? docs.length : pythonIndex + 1, 0, pyLibrary)
  }
  return {
    ...initial,
    ...data,
    libraryVersion: initial.libraryVersion,
    docs: docs.length ? docs : originals,
  }
}
function persist(s) {
  localStorage.setItem(
    'docpath',
    JSON.stringify({ ...s, docs: s.docs.map((d) => (originals.includes(d) ? d.url : d)) }),
  )
}
function Logo({ doc, size = 21 }) {
  return doc.id === 'custom' || doc.id === 'book' ? (
    <BookOpen size={size} />
  ) : (
    <img
      width={size}
      height={size}
      src={'./icons/' + (doc.id === 'python-library' ? 'python' : doc.id) + '.svg'}
      alt=""
    />
  )
}
function Brand() {
  return (
    <div className="brand">
      <svg width="35" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path fill="#0b8876" d="M2 5Q10 4 17 10V33Q10 27 2 28Z" />
        <path fill="#36b6a2" d="M19 11L30 3V24L19 32Z" />
        <path fill="#09685f" d="M19 32L32 23V7L35 6V28Q26 28 19 33Z" />
        <path d="M5 23C17 24 6 16 15 16" stroke="white" strokeWidth="2" strokeLinecap="round" />
      </svg>
      Docpath
    </div>
  )
}
function Mark({ active, label, toggle }) {
  return (
    <button
      aria-pressed={!!active}
      aria-label={label}
      title={label}
      onClick={toggle}
      className={'icon ' + (active ? 'marked' : '')}
    >
      <Bookmark size={17} fill={active ? 'currentColor' : 'none'} />
    </button>
  )
}
const statuses = ['Wszystkie stany', 'Do przeczytania', 'Ukończone']

function resumeEntry(doc, state, entries) {
  const available = entries.filter(({ node, hidden }) => node.url && !hidden)
  const pending = available.filter(({ node }) => topicProgress(doc, state, node.url) < 100)
  const recent = state.history.find(
    ({ doc: url, url: topic }) => url === doc.url && pending.some(({ node }) => node.url === topic),
  )
  return pending.find(({ node }) => node.url === recent?.url) || pending[0] || available[0]
}

function expandTo(entry) {
  const keys = []
  for (let parent = entry?.parent; parent; parent = parent.parent) keys.push(parent.key)
  return keys
}

function Roadmap({ doc, state, patch, read, toggleSaved, filter, setFilter, expanded, setExpanded }) {
  const { roots, entries } = indexTree(doc, state.hidden)
  const showHidden = !!state.showHidden[doc.url]
  const current = resumeEntry(doc, state, entries)
  const totals = new Map()
  function measure(entry) {
    if (entry.hidden && !showHidden) return []
    const own = entry.node.url ? [entry.node.url] : []
    const urls = [...own, ...entry.children.flatMap(measure)]
    totals.set(entry.key, {
      urls,
      value: urls.length
        ? urls.reduce((sum, url) => sum + topicProgress(doc, state, url), 0) / urls.length
        : 0,
    })
    return urls
  }
  const topics = roots.flatMap(measure)
  const ratio = topics.length
    ? topics.reduce((sum, url) => sum + topicProgress(doc, state, url), 0) / topics.length
    : 0
  function matching(entry) {
    if (!totals.has(entry.key)) return false
    const { value } = totals.get(entry.key)
    if (filter === statuses[0]) return true
    if (
      entry.node.url &&
      (filter === 'Ukończone') === (topicProgress(doc, state, entry.node.url) === 100)
    )
      return true
    return (filter === 'Ukończone' && value === 100) || entry.children.some(matching)
  }
  const displayed = roots.filter(matching)
  const branches = entries.filter((entry) => entry.children.length && matching(entry))
  const open = branches.some((entry) => expanded.includes(entry.key))
  function mark(urls, complete) {
    patch((prev) => {
      const done = { ...prev.done }
      const progress = { ...prev.progress }
      for (const url of urls) {
        const key = topicKey(doc, url)
        done[key] = complete
        delete progress[key]
      }
      return { done, progress }
    })
  }
  function toggle(entry) {
    setExpanded((prev) =>
      prev.includes(entry.key) ? prev.filter((key) => key !== entry.key) : [...prev, entry.key],
    )
  }
  function render(entry, depth = 0) {
    const { node, key, directlyHidden, hidden, children } = entry
    const { urls, value } = totals.get(key)
    const isOpen = expanded.includes(key)
    const name = node.partGroup ? node.title.replace(/^([IVX]+)\. /, 'Część $1 · ') : node.title
    const checked = value === 100
    const label = directlyHidden ? 'Pokaż ' : 'Ukryj '
    const visibility = (
      <button
        className="icon visibility"
        title={label + name}
        aria-label={label + name}
        onClick={() => patch((prev) => ({ hidden: { ...prev.hidden, [key]: !directlyHidden } }))}
      >
        {directlyHidden ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    )
    const completion = (
      <button
        className={'check ' + (checked ? 'complete' : '')}
        role="checkbox"
        aria-label={'Ukończono ' + name}
        aria-checked={checked ? true : value > 0 ? 'mixed' : false}
        title={checked ? 'Cofnij ukończenie' : 'Oznacz jako ukończone'}
        disabled={!urls.length}
        onClick={() => mark(urls, !checked)}
      >
        {checked ? <Check size={14} /> : value > 0 ? <Minus size={13} /> : null}
      </button>
    )
    if (children.length)
      return (
        <section key={key} className={'chapter tree-branch ' + (hidden ? 'is-hidden' : '')}>
          <div className="chapter-head">
            {completion}
            <button className="chapter-toggle" aria-expanded={isOpen} onClick={() => toggle(entry)}>
              <ChevronDown size={16} className={isOpen ? '' : 'closed-branch'} />
              <strong>{name}</strong>
            </button>
            <span className="fraction" aria-label={'Ukończono ' + formatProgress(value)}>
              {formatProgress(value)}
            </span>
            {node.url && (
              <button
                className="icon"
                title={'Czytaj ' + name}
                aria-label={'Czytaj ' + name}
                onClick={() => read(node)}
              >
                <BookOpen size={16} />
              </button>
            )}
            {visibility}
          </div>
          {isOpen && (
            <div className="rows tree-children" data-deep={depth >= 6}>
              {children.filter(matching).map((child) => render(child, depth + 1))}
            </div>
          )}
        </section>
      )
    const saved = !!topicValue(doc, state.saved, node.url)
    return (
      <div
        key={key}
        className={
          'topic tree-leaf ' +
          (checked ? 'checked ' : '') +
          (entry === current ? 'next ' : '') +
          (hidden ? 'is-hidden' : '')
        }
      >
        {completion}
        <button className="topic-link" onClick={() => read(node)}>
          {name}
          {node.first && (
            <small className="pages">
              s. {node.first}
              {node.end !== node.first && '–' + node.end}
            </small>
          )}
        </button>
        <span className="fraction" aria-label={'Ukończono ' + formatProgress(value)}>
          {formatProgress(value)}
        </span>
        <Mark
          label={saved ? 'Usuń zakładkę' : 'Dodaj zakładkę'}
          active={saved}
          toggle={() => toggleSaved(node)}
        />
        {visibility}
      </div>
    )
  }
  return (
    <>
      <section className="banner">
        <Landscape />
        <div className="hero">
          <h1>
            <Logo doc={doc} size={44} />
            <span>{doc.name}</span>
            {doc.version && <b>{doc.version}</b>}
          </h1>
          <div className="meta">{count(topics.length, 'temat', 'tematy', 'tematów')}</div>
          <div className="progress">
            <div>
              <div style={{ width: ratio + '%' }} />
            </div>
            <b>{formatProgress(ratio)}</b>
          </div>
          <button className="primary" disabled={!current} onClick={() => read(current.node)}>
            {current && topicProgress(doc, state, current.node.url) === 100
              ? 'Powtórz materiał'
              : ratio || state.history.some((item) => item.doc === doc.url)
                ? 'Kontynuuj naukę'
                : 'Rozpocznij naukę'}
            <ArrowRight size={18} />
          </button>
        </div>
      </section>
      <div className="heading">
        <h2>Ścieżka nauki</h2>
        <span className="space" />
        <Menu position="bottom-end" shadow="sm">
          <Menu.Target>
            <button className="minor">
              <ListFilter size={16} />
              {showHidden ? 'Wszystkie' : 'Tylko widoczne'}
              <ChevronDown size={14} />
            </button>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Label>Widoczność</Menu.Label>
            {[false, true].map((value) => (
              <Menu.Item
                key={String(value)}
                rightSection={value === showHidden && <Check size={15} />}
                onClick={() =>
                  patch((prev) => ({ showHidden: { ...prev.showHidden, [doc.url]: value } }))
                }
              >
                {value ? 'Wszystkie' : 'Tylko widoczne'}
              </Menu.Item>
            ))}
            <Menu.Divider />
            <Menu.Label>Postęp</Menu.Label>
            {statuses.map((status) => (
              <Menu.Item
                key={status}
                rightSection={filter === status && <Check size={15} />}
                onClick={() => setFilter(status)}
              >
                {status}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
        <button
          className="minor square"
          aria-label={open ? 'Zwiń wszystko' : 'Rozwiń wszystko'}
          title={open ? 'Zwiń wszystko' : 'Rozwiń wszystko'}
          onClick={() => setExpanded(open ? [] : branches.map((entry) => entry.key))}
        >
          {open ? <ChevronsDownUp size={17} /> : <ChevronsUpDown size={17} />}
        </button>
      </div>
      {!displayed.length && <p className="empty">Brak tematów dla wybranych filtrów.</p>}
      <div className="roadmap-tree">{displayed.map((entry) => render(entry))}</div>
    </>
  )
}

function App() {
  const [s, set] = useState(restore)
  const [modal, show] = useState('')
  const [query, search] = useState('')
  const [collapsed, collapse] = useState(false)
  const [expanded, setExpanded] = useState(() => {
    const current = s.docs.find((d) => d.url === s.active) || s.docs[0]
    return expandTo(resumeEntry(current, s, indexTree(current, s.hidden).entries))
  })
  const [filter, setFilter] = useState(statuses[0])
  const [topic, select] = useState(null)
  const [auth, setAuth] = useState(null)
  const [waiting, wait] = useState(false)
  const [busy, work] = useState('')
  const [error, warn] = useState('')
  const [day, today] = useState(localDay)
  const scroll = useRef(null)
  const position = useRef(0)
  const [files, setFiles] = useState([])
  const books = files.flatMap((file) => (file.doc ? [file.doc] : []))
  const sources = [...s.docs, ...books]
  const doc = sources.find((d) => d.url === s.active) || s.docs[0]
  useEffect(() => {
    if (!api?.books) return
    let cancelled = false,
      timer,
      previous
    async function refresh() {
      try {
        const list = await api.books()
        const serialized = JSON.stringify(list)
        if (!cancelled && serialized !== previous) {
          previous = serialized
          setFiles(list)
        }
      } catch (e) {
        if (!cancelled) warn(e.message)
      }
      if (!cancelled) timer = setTimeout(refresh, 2500)
    }
    refresh()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [])
  useEffect(() => {
    if (topic?.url.startsWith('book:') && !topic.url.startsWith(doc.url + '/')) select(null)
  }, [doc.url])
  const patch = (changes) =>
    set((prev) => ({ ...prev, ...(typeof changes === 'function' ? changes(prev) : changes) }))
  useEffect(() => {
    try {
      persist(s)
    } catch {
      warn('Nie udało się zapisać danych na dysku.')
    }
  }, [s])
  useEffect(() => {
    const key = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        search('')
        show('Szukaj')
      }
    }
    const clock = setInterval(() => today(localDay()), 30000)
    window.addEventListener('keydown', key)
    const update = () =>
      api
        ?.account()
        .then(setAuth)
        .catch((e) => warn(e.message))
    const result = api?.loginResult((success) => {
      wait(false)
      if (success) update()
      else warn('Logowanie nie zostało zakończone.')
    })
    const progress = api?.indexProgress(({ i, total }) =>
      work('Pobieranie rozdziałów ' + i + ' / ' + total),
    )
    if (api) update()
    return () => {
      result?.()
      progress?.()
      clearInterval(clock)
      window.removeEventListener('keydown', key)
    }
  }, [])
  const daily = Object.keys(s.days[day] || {}).length
  const login = async () => {
    if (!api) return warn('Logowanie jest dostępne w aplikacji desktopowej.')
    try {
      wait(true)
      await api.login()
    } catch (e) {
      warn(e.message)
      wait(false)
    }
  }
  function change(d, changes = {}) {
    patch({ active: d.url, ...changes })
    select(null)
    show('')
    setFilter(statuses[0])
    setExpanded(expandTo(resumeEntry(d, s, indexTree(d, s.hidden).entries)))
    scroll.current.scrollTop = 0
    position.current = 0
  }
  async function load(data) {
    if (!api) return warn('Pobieranie jest dostępne w aplikacji desktopowej.')
    work('Pobieranie spisu treści…')
    try {
      const known = originals.find((o) => data.url === o.url)
      const updated = await api.index({ url: data.url, id: known?.id || data.id, name: data.name })
      const docs = s.docs.filter((d) => d.url !== updated.url && d.url !== data.url)
      docs.splice(
        Math.max(
          0,
          s.docs.findIndex((d) => d.url === data.url),
        ),
        0,
        updated,
      )
      change(updated, { docs })
    } catch (e) {
      warn(e.message)
    } finally {
      work('')
    }
  }
  const read = (t, d = doc) => {
    if (!topic) position.current = scroll.current.scrollTop
    const path = expandTo(indexTree(d).entries.find((entry) => entry.node.url === t.url))
    setExpanded((prev) => (d.url === doc.url ? [...new Set([...prev, ...path])] : path))
    if (d.url !== doc.url) {
      position.current = 0
      setFilter(statuses[0])
    }
    patch((prev) => ({
      active: d.url,
      history: [
        { doc: d.url, url: t.url },
        ...prev.history.filter((x) => x.url !== t.url || x.doc !== d.url),
      ].slice(0, 100),
    }))
    select(t)
    show('')
    scroll.current.scrollTop = 0
  }
  const back = () => {
    select(null)
    requestAnimationFrame(() => (scroll.current.scrollTop = position.current))
  }
  const toggleSaved = (t) =>
    patch((prev) => ({
      saved: { ...prev.saved, [topicKey(doc, t.url)]: !topicValue(doc, prev.saved, t.url) },
    }))
  const external = (url) =>
    api ? api.external(url).catch((e) => warn(e.message)) : window.open(url, '_blank', 'noopener')
  const library = sources.flatMap((d) =>
    studyTopics(d, s.showHidden[d.url] ? {} : s.hidden).map((t) => ({ t, d })),
  )
  const matches =
    modal === 'Historia'
      ? s.history
          .map((h) => library.find(({ t, d }) => t.url === h.url && d.url === h.doc))
          .filter(Boolean)
      : modal === 'Zakładki'
        ? library.filter(({ t, d }) => topicValue(d, s.saved, t.url))
        : modal === 'Szukaj'
          ? library
              .filter(({ t, d }) =>
                (d.name + ' ' + t.title).toLowerCase().includes(query.trim().toLowerCase()),
              )
              .slice(0, 80)
          : []
  const title = waiting ? 'Dokończ w przeglądarce' : auth ? 'Konto ChatGPT' : 'Zaloguj się do ChatGPT'
  return (
    <div className={'app ' + (collapsed ? 'collapsed ' : '') + (api?.mac ? 'mac' : '')}>
      <aside>
        <div className="side-head">
          <Brand />
        </div>
        <nav>
          <button
            className="finder"
            onClick={() => {
              search('')
              show('Szukaj')
            }}
          >
            <Search />
            Szukaj…
            <span className="space" />
            <kbd>{api?.mac ? '⌘' : 'Ctrl'} K</kbd>
          </button>
          <button onClick={() => show('Zakładki')}>
            <Bookmark />
            Zakładki
          </button>
          <button onClick={() => show('Historia')}>
            <Clock3 />
            Historia
          </button>
        </nav>
        <div className="side-rule" />
        <div className="label">Dokumentacje</div>
        <nav className="docs">
          {s.docs.map((d) => (
            <button
              key={d.url}
              onClick={() => change(d)}
              className={doc.url === d.url ? 'selected' : ''}
            >
              <Logo doc={d} />
              <span className="doc-name" title={d.name}>
                {d.id === 'apache' ? 'Apache HTTP' : d.id === 'python-library' ? 'Python' : d.name}
                {d.id === 'python-library' && <span className="doc-subtitle">Library Reference</span>}
              </span>
              {d.version && <small>{d.version}</small>}
            </button>
          ))}
          <button className="add" onClick={() => show('Dodaj dokumentację')}>
            <Plus />
            Dodaj dokumentację
          </button>
          {api?.books && (
            <>
              <div className="label book-label">Książki</div>
              {files.map(({ name, doc: book, error }) =>
                book ? (
                  <button
                    key={book.url}
                    className={doc.url === book.url ? 'selected' : ''}
                    onClick={() => change(book)}
                  >
                    <BookOpen />
                    <span title={name}>{book.name}</span>
                    <small>PDF</small>
                  </button>
                ) : (
                  <div key={name} className="book-status" title={error || name}>
                    {error ? 'Błąd importu' : 'Importowanie'} · {name}
                    {error && <div>{error}</div>}
                  </div>
                ),
              )}
              <button
                className="add"
                onClick={() => api.openBooks().catch((e) => warn(e.message))}
                title="Skopiuj pliki PDF do folderu books"
              >
                <FolderOpen />
                Otwórz folder books
              </button>
            </>
          )}
        </nav>
        <div className="space" />
        <button className="goal" onClick={() => show('Cel dzienny')}>
          <div className="ring" style={{ '--angle': Math.min(daily / s.goal, 1) * 360 + 'deg' }}>
            <Flame size={21} stroke="#ed8839" fill="#ffb258" />
          </div>
          <div>
            <strong>Cel dzienny</strong>
            <small>
              {daily} z {count(s.goal, 'karty', 'kart', 'kart')}
            </small>
          </div>
          <span className="space" />
          <Settings2 size={16} />
        </button>
        <nav className="bottom">
          <button onClick={() => show('Ustawienia')}>
            <Settings />
            Ustawienia
          </button>
          <button className="auth" onClick={auth || waiting ? () => show('Ustawienia') : login}>
            {waiting ? <Loader size={16} /> : <Sparkles />}
            <span>{title}</span>
          </button>
        </nav>
      </aside>
      <main>
        <header>
          <button
            className="icon"
            aria-label="Przełącz panel boczny"
            onClick={() => collapse(!collapsed)}
          >
            <PanelLeft size={18} />
          </button>
          <div className="sep" />
          <LibraryBig size={16} />
          Biblioteka
          <ChevronRight size={14} />
          <button className="crumb" onClick={topic ? back : () => change(doc)}>
            {doc.name}
          </button>
          {topic && (
            <>
              <ChevronRight size={14} />
              <span className="truncate">{topic.title}</span>
            </>
          )}
          <span className="space" />
          {doc.id === 'book' ? (
            <button className="external" onClick={() => api.openBooks().catch((e) => warn(e.message))}>
              Folder books <FolderOpen size={16} />
            </button>
          ) : (
            <>
              <button className="external" onClick={() => external(topic?.url || doc.url)}>
                Dokumentacja <ArrowUpRight size={16} />
              </button>
              <Menu position="bottom-end" shadow="sm">
                <Menu.Target>
                  <button className="icon" aria-label="Opcje dokumentacji">
                    <Ellipsis size={19} />
                  </button>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Item
                    disabled={!!busy}
                    leftSection={<RefreshCw size={15} />}
                    onClick={() => load(doc)}
                  >
                    Odśwież spis treści
                  </Menu.Item>
                  <Menu.Item leftSection={<Settings size={15} />} onClick={() => show('Ustawienia')}>
                    Ustawienia kart
                  </Menu.Item>
                  <Menu.Item
                    disabled={s.docs.length === 1}
                    color="red"
                    leftSection={<Trash2 size={15} />}
                    onClick={() => show('Usuń dokumentację')}
                  >
                    Usuń z biblioteki
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </>
          )}
        </header>
        <div className="scroll" ref={scroll}>
          <div className="content">
            {topic && (doc.id === 'book' || !topic.url.startsWith('book:')) ? (
              <Reader
                key={topicKey(doc, topic.url)}
                {...{
                  doc,
                  topic,
                  back,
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
                }}
                sample={sample(topic)}
                bookmark={
                  <Mark
                    active={topicValue(doc, s.saved, topic.url)}
                    label="Zakładka"
                    toggle={() => toggleSaved(topic)}
                  />
                }
              />
            ) : (
              <Roadmap
                {...{
                  doc,
                  state: s,
                  patch,
                  read,
                  toggleSaved,
                  filter,
                  setFilter,
                  expanded,
                  setExpanded,
                }}
              />
            )}
          </div>
        </div>
      </main>
      <Modal
        opened={!!modal}
        onClose={() => show('')}
        title={modal}
        centered
        size={['Historia', 'Szukaj', 'Zakładki'].includes(modal) ? 570 : 430}
      >
        {modal === 'Szukaj' && (
          <TextInput
            data-autofocus
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Wyszukaj temat we wszystkich dokumentacjach"
            leftSection={<Search size={16} />}
          />
        )}
        {['Historia', 'Szukaj', 'Zakładki'].includes(modal) && (
          <div className="matches">
            {!matches.length && (
              <p>
                {modal === 'Zakładki'
                  ? 'Kliknij ikonę zakładki przy temacie, żeby go tutaj zapisać.'
                  : modal === 'Historia'
                    ? 'Tutaj pojawią się ostatnio otwarte tematy.'
                    : 'Nie znaleziono tematów.'}
              </p>
            )}
            {matches.map(({ t, d }) => (
              <button key={d.url + t.url} onClick={() => read(t, d)}>
                <Logo doc={d} />
                <span>
                  {t.title}
                  <small>{d.name}</small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        )}
        {modal === 'Dodaj dokumentację' && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              load(Object.fromEntries(new FormData(e.target)))
            }}
          >
            {originals
              .filter((o) => !s.docs.some((d) => d.url === o.url))
              .map((o) => (
                <button
                  type="button"
                  className="restore"
                  key={o.url}
                  onClick={() => change(o, { docs: [...s.docs, o] })}
                >
                  <Logo doc={o} />
                  {o.name}
                  <Plus size={16} />
                </button>
              ))}
            <TextInput
              label="Nazwa"
              name="name"
              required
              maxLength={80}
              placeholder="np. Django"
              pattern=".*\S.*"
            />
            <TextInput
              label="Adres spisu treści"
              name="url"
              required
              type="url"
              placeholder="https://…"
              description="Do importu potrzebny jest publiczny spis HTML z linkami w tej samej domenie."
            />
            <Button type="submit" loading={!!busy}>
              Pobierz spis treści
            </Button>
          </form>
        )}
        {modal === 'Usuń dokumentację' && (
          <>
            <p>Usunąć {doc.name} z biblioteki? Zachowamy postępy i karty na tym urządzeniu.</p>
            <Button
              color="red"
              onClick={() => {
                const docs = s.docs.filter((d) => d !== doc)
                change(docs[0], { docs })
              }}
            >
              Usuń z biblioteki
            </Button>
          </>
        )}
        {modal === 'Cel dzienny' && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              patch({ goal: Number(new FormData(e.target).get('goal')) })
              show('')
            }}
          >
            <NumberInput
              name="goal"
              label="Ile kart chcesz przeczytać dziennie?"
              defaultValue={s.goal}
              min={1}
              max={100}
              allowDecimal={false}
              required
            />
            <p>
              Liczymy każdą ukończoną kartę raz dziennie. Samo odhaczenie tematu nie zwiększa wyniku.
            </p>
            <Button type="submit">Zapisz cel</Button>
          </form>
        )}
        {modal === 'Ustawienia' && (
          <>
            <h4>Maksymalna liczba zdań na karcie</h4>
            <SegmentedControl
              fullWidth
              value={String(s.limit)}
              data={['8', '15', '30']}
              onChange={(v) => patch({ limit: Number(v) })}
            />
            <p>
              Zmiana limitu tworzy osobny zestaw kart przy otwarciu tematu. Karty startowe zachowują swój
              podział.
            </p>
            <h4>ChatGPT {auth?.plan}</h4>
            {auth ? (
              <>
                <p>{auth.email}</p>
                <Button
                  leftSection={<LogOut size={15} />}
                  variant="light"
                  onClick={() =>
                    api
                      .logout()
                      .then(() => setAuth(null))
                      .catch((e) => warn(e.message))
                  }
                >
                  Wyloguj
                </Button>
              </>
            ) : (
              <>
                <p>
                  Po zalogowaniu otwarcie tematu wysyła potrzebny fragment do Codex w ramach limitu
                  Twojego planu ChatGPT. Sesja zostaje na tym urządzeniu.
                </p>
                <Button
                  onClick={
                    waiting
                      ? () => {
                          wait(false)
                          api.cancelLogin().catch((e) => warn(e.message))
                        }
                      : login
                  }
                >
                  {waiting ? 'Anuluj logowanie' : title}
                </Button>
              </>
            )}
          </>
        )}
      </Modal>
      {busy && (
        <div className="toast">
          <Loader size={16} />
          {busy}
        </div>
      )}
      {error && (
        <div role="alert" className="toast issue">
          {error}
          <button onClick={() => warn('')}>
            <X size={18} />
          </button>
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(
  <MantineProvider theme={theme}>
    <App />
  </MantineProvider>,
)
