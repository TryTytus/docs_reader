const { contextBridge, ipcRenderer } = require('electron')
const bridge = { mac: process.platform === 'darwin' }
for (const key of [
  'books',
  'openBooks',
  'account',
  'login',
  'cancelLogin',
  'logout',
  'external',
  'source',
  'cards',
  'index',
]) {
  bridge[key] = async (args) => {
    const result = await ipcRenderer.invoke(key, args)
    if (result.error) throw Error(result.error)
    return result.value
  }
}
for (const key of ['loginResult', 'indexProgress']) {
  bridge[key] = (fn) => {
    const listener = (_, value) => fn(value)
    ipcRenderer.on(key, listener)
    return () => ipcRenderer.removeListener(key, listener)
  }
}
contextBridge.exposeInMainWorld('reader', bridge)
