import { useEffect, useState } from 'react'
import TitleBar from './components/TitleBar'
import Sidebar from './components/Sidebar'
import PlaylistView from './components/PlaylistView'
import PlayerBar from './components/PlayerBar'
import SettingsView from './components/SettingsView'
import { useLibrary } from './hooks/useLibrary'
import { usePlayer } from './hooks/usePlayer'
import { useBackground } from './hooks/useBackground'
import { useNotifications } from './hooks/useNotifications'
import { useTray } from './hooks/useTray'
import { titleFromUrl } from './lib/util'
import { hideSplash } from './lib/splash'
import { THEMES, applyTheme } from './lib/themes'
import { effectiveEffects } from './lib/effects'
import { fileToCover } from './lib/background'
import { pickImageFile } from './lib/pickImage'
import { Image as ImageIcon, Pencil, RotateCcw, Share2, Trash2 } from 'lucide-react'
import { applyZoom } from './lib/zoom'
import { LangContext, translate } from './lib/i18n'
import { LATEST } from './lib/changelog'
import ChangelogModal from './components/ChangelogModal'
import ThemesView from './components/ThemesView'
import HelpView from './components/HelpView'
import ContextMenu, { type MenuItem } from './components/ContextMenu'
import PlaylistDetailsModal from './components/PlaylistDetailsModal'
import type { Page } from './components/TitleBar'

export default function App() {
  const lib = useLibrary()
  const lang = lib.settings.language
  const fx = effectiveEffects(lib.settings)
  const theme = THEMES[lib.settings.theme] ?? THEMES.default
  const player = usePlayer(lib.playlists, lib.volume, fx.crossfade ? lib.settings.crossfade : 0)
  const bg = useBackground(fx.images)
  // Fensterhintergrund: ein eigenes Bild geht vor dem Hintergrund des Themes
  const customBg = fx.images ? bg.image : null
  const themeBg = fx.images ? (theme.background ?? null) : null
  const bgUrl = customBg ?? themeBg
  const bgOpacity = customBg ? 1 - lib.settings.bgTransparency / 100 : 0.9
  const [viewId, setViewId] = useState('')
  const [page, setPage] = useState<Page>('library')
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null)
  const [details, setDetails] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [showChangelog, setShowChangelog] = useState(false)

  const active = lib.playlists.find((p) => p.id === viewId) ?? lib.playlists[0]
  const cur = player.current

  const togglePlay = (): void => {
    if (cur) player.toggle()
    else if (active) void player.playTrack(active.id, 0)
  }

  // System Tray (Menü, Tooltip mit dem laufenden Titel) und Desktop-Benachrichtigungen
  const nowLabel = player.now
    ? `${player.now.title}${player.now.artist ? ' – ' + player.now.artist : ''}`
    : 'Sync'
  useTray(
    {
      show: translate(lang, 'trayShow'),
      playPause: translate(lang, 'trayPlayPause'),
      next: translate(lang, 'next'),
      prev: translate(lang, 'previous'),
      quit: translate(lang, 'trayQuit')
    },
    { toggle: togglePlay, next: player.next, prev: player.prev },
    nowLabel
  )
  useNotifications(lib.settings.notifications, player.now, player.playing)

  // Eigener Hintergrund und Fenster-Transparenz
  useEffect(() => {
    document.documentElement.dataset.bg = bgUrl ? 'on' : 'off'
  }, [bgUrl])
  useEffect(() => {
    document.documentElement.style.opacity = String(1 - lib.settings.windowTransparency / 100)
  }, [lib.settings.windowTransparency])

  // Hinweis-Meldung (Toast) nach kurzer Zeit ausblenden
  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 2400)
    return () => window.clearTimeout(id)
  }, [toast])

  // Standard-Rechtsklickmenü des Browsers aus (außer in Textfeldern), wir haben eigene Menüs
  useEffect(() => {
    const block = (e: MouseEvent): void => {
      if ((e.target as HTMLElement).closest('input, textarea')) return
      e.preventDefault()
    }
    window.addEventListener('contextmenu', block)
    return () => window.removeEventListener('contextmenu', block)
  }, [])

  // Startbild ausblenden, sobald die Bibliothek geladen ist. Danach das Changelog zeigen, falls neu.
  useEffect(() => {
    if (!lib.ready) return
    let cancelled = false
    void hideSplash().then(() => {
      if (!cancelled && lib.settings.seenChangelog !== LATEST.id) setShowChangelog(true)
    })
    return () => {
      cancelled = true
    }
  }, [lib.ready])

  const closeChangelog = (): void => {
    setShowChangelog(false)
    if (lib.settings.seenChangelog !== LATEST.id) lib.updateSettings({ seenChangelog: LATEST.id })
  }

  // Theme, Modus, Cursor und Glow anwenden
  useEffect(() => {
    applyTheme(lib.settings)
  }, [lib.settings])

  // GUI-Zoom und Sprache anwenden
  useEffect(() => {
    if (lib.ready) void applyZoom(lib.settings.zoom)
  }, [lib.ready, lib.settings.zoom])

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  useEffect(() => {
    document.title = player.now?.title ? `${player.now.title} · Sync` : 'Sync'
  }, [player.now])

  // Leertaste = Play/Pause (außer beim Tippen in einem Textfeld)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const el = e.target as HTMLElement
      if (
        showChangelog ||
        details !== null ||
        menu !== null ||
        e.code !== 'Space' ||
        el.tagName === 'TEXTAREA' ||
        (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'text')
      )
        return
      e.preventDefault()
      togglePlay()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!lib.ready || !active) return <div className="boot" />

  const addPlaylist = (): string => {
    const id = lib.addPlaylist(translate(lang, 'newPlaylistName'))
    setViewId(id)
    setPage('library')
    return id
  }

  const removePlaylist = (id: string): void => {
    if (lib.playlists.length <= 1) return
    player.onPlaylistRemoved(id)
    lib.removePlaylist(id)
  }

  const addTrack = async (url: string): Promise<void> => {
    const plId = active.id
    const info = await window.api.trackInfo(url).catch(() => null)
    lib.addTrack(plId, {
      url,
      title: info?.title || titleFromUrl(url),
      artist: info?.artist ?? '',
      thumb: info?.thumb ?? ''
    })
  }

  const setVolume = (v: number): void => {
    lib.setVolume(v)
    player.setVolume(v)
  }

  // Eigenes Cover des laufenden Titels geht vor dem SoundCloud-Cover
  const curTrack = cur ? lib.playlists.find((p) => p.id === cur.plId)?.tracks[cur.idx] : undefined
  const art = curTrack?.cover || player.now?.art
  const nowShown = player.now ? { ...player.now, art: art ?? '' } : null
  const playingHere = cur?.plId === active.id
  const detailsPl = details ? lib.playlists.find((p) => p.id === details) : undefined

  const askCover = async (plId: string, index: number): Promise<void> => {
    const file = await pickImageFile()
    if (!file) return
    try {
      lib.updateTrack(plId, index, { cover: await fileToCover(file) })
    } catch {
      setToast(translate(lang, 'bgFailed'))
    }
  }

  const openTrackMenu = (plId: string, index: number, x: number, y: number): void => {
    const track = lib.playlists.find((p) => p.id === plId)?.tracks[index]
    if (!track) return
    const items: MenuItem[] = [
      { id: 'cover', label: translate(lang, 'ctxChangeCover'), icon: ImageIcon, onClick: () => void askCover(plId, index) }
    ]
    if (track.cover) {
      items.push({
        id: 'reset',
        label: translate(lang, 'ctxResetCover'),
        icon: RotateCcw,
        onClick: () => lib.updateTrack(plId, index, { cover: undefined })
      })
    }
    setMenu({ x, y, items })
  }

  const sharePlaylist = async (id: string): Promise<void> => {
    const pl = lib.playlists.find((p) => p.id === id)
    if (!pl) return
    const lines = [`${pl.name} (Sync)`]
    if (pl.description) lines.push(pl.description)
    lines.push('')
    pl.tracks.forEach((t, i) => lines.push(`${i + 1}. ${t.title}${t.artist ? ' – ' + t.artist : ''}`, `   ${t.url}`))
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      setToast(translate(lang, 'sharedCopied'))
    } catch {
      setToast(translate(lang, 'shareFailed'))
    }
  }

  const openPlaylistMenu = (id: string, x: number, y: number): void => {
    setMenu({
      x,
      y,
      items: [
        { id: 'edit', label: translate(lang, 'ctxEditDetails'), icon: Pencil, onClick: () => setDetails(id) },
        { id: 'share', label: translate(lang, 'ctxShare'), icon: Share2, onClick: () => void sharePlaylist(id) },
        {
          id: 'delete',
          label: translate(lang, 'ctxDelete'),
          icon: Trash2,
          danger: true,
          disabled: lib.playlists.length <= 1,
          onClick: () => removePlaylist(id)
        }
      ]
    })
  }

  return (
    <LangContext.Provider value={lang}>
    <div className="app">
      <div className="app-bg" style={bgUrl ? { backgroundImage: `url("${bgUrl}")`, opacity: bgOpacity } : undefined} />
      {fx.snow && theme.id === 'winter' && <div className="snow" />}
      <TitleBar page={page} onSelectPage={setPage} closeToTray={lib.settings.closeToTray} />
      <div className="content">
        <Sidebar
          playlists={lib.playlists}
          activeId={page === 'library' ? active.id : ''}
          onSelect={(id) => {
            setViewId(id)
            setPage('library')
          }}
          onAdd={addPlaylist}
          onRename={lib.renamePlaylist}
          onRemove={removePlaylist}
          onContext={openPlaylistMenu}
        />
        <main className="panel main">
          <div
            className="main-bg"
            style={art ? { backgroundImage: `url("${art.replace(/"/g, '%22')}")` } : undefined}
          />
          <div className="main-tint" />
          {page === 'themes' ? (
            <ThemesView settings={lib.settings} onChange={lib.updateSettings} />
          ) : page === 'help' ? (
            <HelpView />
          ) : page === 'settings' ? (
            <SettingsView
              settings={lib.settings}
              onChange={lib.updateSettings}
              onShowChangelog={() => setShowChangelog(true)}
              background={bg.image}
              onChooseBackground={bg.choose}
              onClearBackground={bg.clear}
            />
          ) : (
          <PlaylistView
            key={active.id}
            playlist={active}
            currentIndex={playingHere ? (cur?.idx ?? null) : null}
            playing={player.playing}
            onPlayAll={() => (playingHere ? player.toggle() : void player.playTrack(active.id, 0))}
            onPlayTrack={(i) => void player.playTrack(active.id, i)}
            onAddTrack={addTrack}
            onTrackContext={(i, x, y) => openTrackMenu(active.id, i, x, y)}
            onRemoveTrack={(i) => {
              player.onTrackRemoved(active.id, i)
              lib.removeTrack(active.id, i)
            }}
          />
          )}
        </main>
      </div>
      <PlayerBar
        now={nowShown}
        playing={player.playing}
        position={player.position}
        duration={player.duration}
        volume={lib.volume}
        shuffle={player.shuffle}
        repeat={player.repeat}
        onToggle={togglePlay}
        onPrev={player.prev}
        onNext={player.next}
        onSeek={player.seek}
        onShuffle={player.toggleShuffle}
        onRepeat={player.cycleRepeat}
        onVolume={setVolume}
        onCoverContext={(e) => {
          if (!cur) return
          e.preventDefault()
          openTrackMenu(cur.plId, cur.idx, e.clientX, e.clientY)
        }}
      />
      <iframe ref={player.frameRefs[0]} className="sc-frame" title="SoundCloud-Audio A" allow="autoplay" />
      <iframe ref={player.frameRefs[1]} className="sc-frame" title="SoundCloud-Audio B" allow="autoplay" />
      {showChangelog && <ChangelogModal entry={LATEST} onClose={closeChangelog} />}
      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />}
      {detailsPl && (
        <PlaylistDetailsModal
          playlist={detailsPl}
          onSave={(patch) => lib.updatePlaylist(detailsPl.id, patch)}
          onClose={() => setDetails(null)}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
      <div className="window-glow" aria-hidden="true" />
    </div>
    </LangContext.Provider>
  )
}
