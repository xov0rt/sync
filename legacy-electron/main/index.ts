import { app, BrowserWindow, ipcMain, Menu, net, shell } from 'electron'
import { promises as fs } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

interface Track { url: string; title: string; artist: string; thumb: string }
interface Playlist { id: string; name: string; tracks: Track[] }
interface Library { playlists: Playlist[]; volume: number }

const APP_ID = 'com.cloudplayer.app'
const SC_URL = /^https:\/\/(www\.|m\.)?soundcloud\.com\/\S+$/i
const libraryFile = (): string => join(app.getPath('userData'), 'library.json')
// Datei der früheren Python-Version: wird beim ersten Start automatisch übernommen
const legacyFile = join(homedir(), '.soundcloud_player.json')

function titleFromUrl(url: string): string {
  try {
    return new URL(url).pathname.split('/').filter(Boolean).join(' / ').replace(/-/g, ' ')
  } catch {
    return url
  }
}

function normalize(data: unknown): Library | null {
  if (Array.isArray(data)) {
    const tracks = data
      .filter((u): u is string => typeof u === 'string')
      .map((url) => ({ url, title: titleFromUrl(url), artist: '', thumb: '' }))
    return { playlists: [{ id: 'alt', name: 'Meine Musik', tracks }], volume: 80 }
  }
  if (data && typeof data === 'object' && Array.isArray((data as Library).playlists)) {
    return data as Library
  }
  return null
}

ipcMain.handle('library:load', async (): Promise<Library | null> => {
  for (const file of [libraryFile(), legacyFile]) {
    try {
      const lib = normalize(JSON.parse(await fs.readFile(file, 'utf-8')))
      if (lib) return lib
    } catch {
      /* nächste Quelle probieren */
    }
  }
  return null
})

ipcMain.handle('library:save', async (_e, lib: unknown): Promise<boolean> => {
  const data = normalize(lib)
  if (!data) return false
  try {
    await fs.mkdir(app.getPath('userData'), { recursive: true })
    await fs.writeFile(libraryFile(), JSON.stringify(data, null, 2), 'utf-8')
    return true
  } catch {
    return false
  }
})

// Titel, Künstler und Cover über SoundClouds oEmbed (im Hauptprozess, damit kein CORS stört)
ipcMain.handle('track:info', async (_e, url: unknown) => {
  if (typeof url !== 'string' || !SC_URL.test(url)) return null
  try {
    const res = await net.fetch(
      'https://soundcloud.com/oembed?format=json&url=' + encodeURIComponent(url),
      { signal: AbortSignal.timeout(8000) }
    )
    if (!res.ok) return null
    const d = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string }
    const artist = d.author_name ?? ''
    let title = d.title ?? ''
    if (artist && title.endsWith(` by ${artist}`)) title = title.slice(0, -(artist.length + 4))
    return { title, artist, thumb: d.thumbnail_url ?? '' }
  } catch {
    return null
  }
})

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 980,
    minHeight: 620,
    show: false,
    title: 'CloudPlayer',
    backgroundColor: '#09090b',
    autoHideMenuBar: true,
    // Eigene Titelleiste: Windows-Buttons (Minimieren, Maximieren, Schließen) bleiben
    // erhalten, werden aber in den App-Farben dargestellt.
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#09090b', symbolColor: '#c084fc', height: 40 },
    ...(app.isPackaged ? {} : { icon: join(__dirname, '../../build/icon.png') }),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      autoplayPolicy: 'no-user-gesture-required'
    }
  })

  win.once('ready-to-show', () => win.show())

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e) => e.preventDefault())

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }
  return win
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0]
    if (win) {
      if (win.isMinimized()) win.restore()
      win.focus()
    }
  })

  app.whenReady().then(() => {
    app.setAppUserModelId(APP_ID)
    if (app.isPackaged) Menu.setApplicationMenu(null)
    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
