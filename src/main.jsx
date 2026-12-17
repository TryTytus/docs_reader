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
import apache from '../data/apache.json'
import php from '../data/php.json'
import { Landscape } from './Landscape'
import { Reader } from './Reader'
import { starter } from './samples'

const originals = [pg, py, apache, php]
const api = window.reader
const theme = createTheme({
  fontFamily: 'Inter Variable, sans-serif',
  primaryColor: 'teal',
  defaultRadius: 'md',
  primaryShade: 8,
})
const localDay = () => new Date().toLocaleDateString('sv-SE')
const flat = (d) => d.chapters.flatMap((c) => c.topics)
const count = (n, one, few, many) =>
  n + ' ' + (n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && ![12, 13, 14].includes(n % 100) ? few : many)
const sample = (t) => (t.url.startsWith(pg.url) ? starter[t.url.slice(pg.url.length)] : null)
const initial = {
  docs: originals,
  active: pg.url,
  done: {},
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
  return {
    ...initial,
    ...data,
    docs: data.docs
      .map((d) => (typeof d === 'string' ? originals.find((o) => o.url === d) : d))
      .filter(Boolean),
  }
}
function persist(s) {
  localStorage.setItem(
    'docpath',
    JSON.stringify({ ...s, docs: s.docs.map((d) => (originals.includes(d) ? d.url : d)) }),
  )
}
function Logo({ doc, size = 21 }) {
  return doc.id === 'custom' ? (
    <BookOpen size={size} />
  ) : (
    <img width={size} height={size} src={'./icons/' + doc.id + '.svg'} alt="" />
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
function Roadmap({ doc, state, patch, read, toggleSaved, filter, setFilter, expanded, setExpanded }) {
  const topics = flat(doc)
  const done = topics.filter((t) => state.done[t.url]).length
  const ratio = (done / topics.length) * 100
  const active = state.history.find((x) => x.doc === doc.url && !state.done[x.url])
  const next = topics.find((t) => t.url === active?.url) || topics.find((t) => !state.done[t.url])
  const displayed = doc.chapters
    .map((c, i) => ({
      ...c,
      i,
      rows: c.topics.filter(
        (t) => filter === 'Wszystkie' || (filter === 'Ukończone') === !!state.done[t.url],
      ),
    }))
    .filter((c) => c.rows.length)
  const open = displayed.some((c) => expanded.includes(c.i))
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
          <div className="meta">
            {count(doc.chapters.length, 'rozdział', 'rozdziały', 'rozdziałów')}
            <i />
            {count(topics.length, 'temat', 'tematy', 'tematów')}
          </div>
          <div className="progress">
            <div>
              <div style={{ width: ratio + '%' }} />
            </div>
            <b>{ratio.toLocaleString('pl', { maximumFractionDigits: 1 })}%</b>
          </div>
          <button className="primary" onClick={() => read(next || topics[0])}>
            {!next ? 'Powtórz materiał' : active || done ? 'Kontynuuj naukę' : 'Rozpocznij naukę'}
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
              {filter}
              <ChevronDown size={14} />
            </button>
          </Menu.Target>
          <Menu.Dropdown>
            {['Wszystkie', 'Do przeczytania', 'Ukończone'].map((f) => (
              <Menu.Item
                key={f}
                onClick={() => setFilter(f)}
                rightSection={filter === f && <Check size={15} />}
              >
                {f}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>
        <button
          className="minor square"
          title={open ? 'Zwiń wszystko' : 'Rozwiń wszystko'}
          aria-label={open ? 'Zwiń wszystko' : 'Rozwiń wszystko'}
          onClick={() => setExpanded(open ? [] : displayed.map((c) => c.i))}
        >
          {open ? <ChevronsDownUp size={17} /> : <ChevronsUpDown size={17} />}
        </button>
      </div>
      {!displayed.length && <p className="empty">Brak tematów dla tego filtra.</p>}
      {displayed.map(({ title, i, part, topics, rows }, idx) => {
        const isOpen = expanded.includes(i)
        const num = topics.filter((t) => state.done[t.url]).length
        const isNext = topics.includes(next)
        const complete = num === topics.length
        const badge = doc.id === 'postgresql' ? title.match(/^([0-9A-Z]+)\. /)?.[1] || '•' : i + 1
        return (
          <React.Fragment key={i}>
            {part && part !== displayed[idx - 1]?.part && (
              <div className="section-title">{part.replace(/^([IVX]+)\. /, 'Część $1 · ')}</div>
            )}
            <section className={'chapter ' + (isOpen ? 'expanded ' : '') + (isNext ? 'current' : '')}>
              <div className="chapter-head">
                <button
                  className={'chapter-check ' + (complete ? 'complete' : '')}
                  title={
                    complete ? 'Cofnij ukończenie rozdziału' : 'Oznacz cały rozdział jako ukończony'
                  }
                  onClick={() => {
                    const done = { ...state.done }
                    topics.forEach((t) => (done[t.url] = !complete))
                    patch({ done })
                  }}
                >
                  {complete ? <Check size={18} /> : badge}
                </button>
                <button
                  className="chapter-toggle"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setExpanded(isOpen ? expanded.filter((v) => v !== i) : [...expanded, i])
                  }
                >
                  <strong>{doc.id === 'postgresql' ? title.replace(/^[0-9A-Z]+\. /, '') : title}</strong>
                  <span className="space" />
                  <span className="fraction">
                    {num} / {topics.length}
                  </span>
                  <ChevronDown size={18} className={isOpen ? 'rotate' : ''} />
                </button>
              </div>
              {isOpen && (
                <div className="rows">
                  {rows.map((t) => {
                    const checked = !!state.done[t.url]
                    const number = t.title.match(/^[\dA-Z]+(?:\.\d+)+\./)?.[0]
                    return (
                      <div
                        key={t.url}
                        className={'topic ' + (checked ? 'checked ' : '') + (t === next ? 'next' : '')}
                      >
                        <button
                          className="check"
                          role="checkbox"
                          aria-label={'Ukończono ' + t.title}
                          aria-checked={checked}
                          onClick={() => patch({ done: { ...state.done, [t.url]: !checked } })}
                        >
                          {checked && <Check size={14} />}
                        </button>
                        <button className="topic-link" onClick={() => read(t)}>
                          {number && <span className="number">{number.slice(0, -1)}</span>}
                          <span>{t.title.slice(number?.length || 0).trim()}</span>
                          <div className="space" />
                          {t === next && <b className="now">{active ? 'W trakcie' : 'Zacznij tutaj'}</b>}
                        </button>
                        <Mark
                          label={state.saved[t.url] ? 'Usuń zakładkę' : 'Dodaj zakładkę'}
                          active={state.saved[t.url]}
                          toggle={() => toggleSaved(t)}
                        />
                        <button className="icon" title="Czytaj temat" onClick={() => read(t)}>
                          <ChevronRight size={17} />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          </React.Fragment>
        )
      })}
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
    const latest = s.history.find((h) => h.doc === current.url && !s.done[h.url])
    const match = current.chapters.findIndex((c) =>
      c.topics.some((t) => (latest ? t.url === latest.url : !s.done[t.url])),
    )
    return [Math.max(0, match)]
  })
  const [filter, setFilter] = useState('Wszystkie')
  const [topic, select] = useState(null)
  const [auth, setAuth] = useState(null)
  const [waiting, wait] = useState(false)
  const [busy, work] = useState('')
  const [error, warn] = useState('')
  const [day, today] = useState(localDay)
  const scroll = useRef(null)
  const position = useRef(0)
  const doc = s.docs.find((d) => d.url === s.active) || s.docs[0]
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
    setFilter('Wszystkie')
    const recent = s.history.find((h) => h.doc === d.url && !s.done[h.url])
    const first = d.chapters.findIndex((c) =>
      c.topics.some((t) => (recent ? t.url === recent.url : !s.done[t.url])),
    )
    setExpanded([Math.max(0, first)])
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
    if (d.url !== doc.url) {
      setExpanded([d.chapters.findIndex((c) => c.topics.includes(t))])
      position.current = 0
      setFilter('Wszystkie')
    }
    patch((prev) => ({
      active: d.url,
      history: [{ doc: d.url, url: t.url }, ...prev.history.filter((x) => x.url !== t.url)].slice(
        0,
        100,
      ),
    }))
    select(t)
    show('')
    scroll.current.scrollTop = 0
  }
  const back = () => {
    select(null)
    requestAnimationFrame(() => (scroll.current.scrollTop = position.current))
  }
  const toggleSaved = (t) => patch({ saved: { ...s.saved, [t.url]: !s.saved[t.url] } })
  const external = (url) =>
    api ? api.external(url).catch((e) => warn(e.message)) : window.open(url, '_blank', 'noopener')
  const library = s.docs.flatMap((d) => flat(d).map((t) => ({ t, d })))
  const matches =
    modal === 'Historia'
      ? s.history
          .map((h) => library.find(({ t, d }) => t.url === h.url && d.url === h.doc))
          .filter(Boolean)
      : modal === 'Zakładki'
        ? library.filter(({ t }) => s.saved[t.url])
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
              <span>{d.id === 'apache' ? 'Apache HTTP' : d.name}</span>
              {d.version && <small>{d.version}</small>}
            </button>
          ))}
          <button className="add" onClick={() => show('Dodaj dokumentację')}>
            <Plus />
            Dodaj dokumentację
          </button>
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
        </header>
        <div className="scroll" ref={scroll}>
          <div className="content">
            {topic ? (
              <Reader
                key={topic.url}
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
                  <Mark active={s.saved[topic.url]} label="Zakładka" toggle={() => toggleSaved(topic)} />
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
