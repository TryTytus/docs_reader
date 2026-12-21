import { bookshelf } from './books.js'
import { app, BrowserWindow, ipcMain, shell, session } from 'electron'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Codex, executable } from './codex.js'
import { presets, readIndex } from './adapters.js'
import { secureURL } from './download.js'
import { library } from './cards.js'

const dev = !app.isPackaged && process.argv.includes('--dev')
const entry = dev
  ? 'http://127.0.0.1:5173/'
  : pathToFileURL(join(app.getAppPath(), 'dist/index.html')).href
let win, ai
function notify(event, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(event, payload)
}
function handle(channel, fn) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (event.senderFrame !== win?.webContents.mainFrame || event.senderFrame.url !== entry)
      throw Error('Nieznane źródło')
    try {
      return { value: await fn(...args) }
    } catch (e) {
      return { error: e.message }
    }
  })
}
function createWindow() {
  win = new BrowserWindow({
    width: 1320,
    height: 890,
    minWidth: 840,
    minHeight: 620,
    backgroundColor: '#ffffff',
    show: false,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 18, y: 19 },
    webPreferences: {
      preload: join(import.meta.dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event) => event.preventDefault())
  win.once('ready-to-show', () => win.show())
  win.loadURL(entry)
}
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) =>
    callback(false),
  )
  const dir = app.getPath('userData')
  const binary = app.isPackaged
    ? join(process.resourcesPath, process.platform === 'win32' ? 'codex.exe' : 'codex')
    : executable(app.getAppPath())
  ai = new Codex(binary, join(dir, 'ai'), (success) => notify('loginResult', success))
  const folder = join(
    app.isPackaged ? join(app.getPath('documents'), 'Docpath') : app.getAppPath(),
    'books',
  )
  const books = bookshelf(folder, join(dir, 'books'))
  handle('books', books.list)
  handle('openBooks', async () => {
    await books.list()
    const error = await shell.openPath(folder)
    if (error) throw Error(error)
  })
  const lib = library(join(dir, 'cache'), ai, undefined, books)
  handle('account', () => ai.account())
  handle('login', async () => shell.openExternal(await ai.login()))
  handle('cancelLogin', () => ai.cancelLogin())
  handle('logout', () => ai.logout())
  handle('external', (url) => shell.openExternal(secureURL(url).href))
  handle('source', lib.source)
  handle('cards', lib.cards)
  handle('index', async ({ id, url, name }) => {
    const preset = presets.find((p) => p.id === id)
    const doc = preset || {
      id: 'custom',
      name: String(name).trim().slice(0, 80),
      url: secureURL(url).href,
    }
    return {
      ...(await readIndex(doc, (i, total) => notify('indexProgress', { i, total }))),
      revision: Date.now(),
    }
  })
  createWindow()
  app.on('activate', () => {
    if (!BrowserWindow.getAllWindows().length) createWindow()
  })
})
app.on('window-all-closed', () => app.quit())
app.on('before-quit', () => ai?.close())
