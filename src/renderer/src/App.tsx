import AccountHub from './components/AccountHub'
import MiniPlayer from './components/MiniPlayer'
import PlaylistOrganizer from './components/PlaylistOrganizer'
import { readPlayback, savePlayback, type PlaybackState } from './lib/playbackBookmark'
import { useMemo, useEffect, useRef, useState } from 'react'
import TitleBar from './components/TitleBar'
import Sidebar from './components/Sidebar'
import SoundCloudLikesView from './components/SoundCloudLikesView'
import { SOUNDCLOUD_LIKES_ID } from './lib/soundcloudLikes'
import HomeView from './components/HomeView'
import SakuraPetals from './components/SakuraPetals'
import FullscreenView from './components/FullscreenView'
import TrackBrowser from './components/TrackBrowser'
import type { Track, TrackRef } from './types'
import PlaylistView from './components/PlaylistView'
import PlayerBar from './components/PlayerBar'
import SettingsView from './components/SettingsView'
import { useLibrary } from './hooks/useLibrary'
import { useListeningAnalytics } from './hooks/useListeningAnalytics'
import { useConnectedLikes } from './hooks/useConnectedLikes'
import { usePlayer } from './hooks/usePlayer'
import { useBackground } from './hooks/useBackground'
import { useDiscordPresence } from './hooks/useDiscordPresence'
import { useNotifications } from './hooks/useNotifications'
import { useTray } from './hooks/useTray'
import { titleFromUrl } from './lib/util'
import { hideSplash } from './lib/splash'
import { THEMES, applyTheme } from './lib/themes'
import { effectiveEffects } from './lib/effects'
import { fileToCover } from './lib/background'
import { pickImageFile } from './lib/pickImage'
import { Radio, ExternalLink, Heart, UserRound, Download, ListMusic, ListPlus, Image as ImageIcon, Pencil, Plus, RotateCcw, Share2, Trash2 } from 'lucide-react'
import { invoke } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { DOWNLOAD_PAGE, SC_LINK, artistUrl, openUrl, isSoundCloudSet, resolveSoundCloudLink } from './lib/links'
import { fetchSoundCloudSet, type ImportProgress } from './lib/soundcloudImport'
import { useSmoothScroll } from './hooks/useSmoothScroll'
import QuitConfirmModal from './components/QuitConfirmModal'
import ImportPlaylistModal from './components/ImportPlaylistModal'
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
  const favorites = useMemo(() => {
    const byUrl = new Map<string, Track>()
    for (const p of lib.playlists) for (const t of p.tracks) byUrl.set(t.url, t)
    const tracks = [...new Set(lib.likedUrls)].map((url) => byUrl.get(url) ??
      { url, title: lib.analytics.tracks[url]?.title || url.split('?')[0].split('/').pop() || 'SoundCloud',
        artist: lib.analytics.tracks[url]?.artist || '', thumb: '' })
    return { id: 'favorites', name: translate(lang, 'favorites'), tracks }
  }, [lib.playlists, lib.likedUrls, lang])
  const playable = useMemo(() => [...lib.playlists, favorites], [lib.playlists, favorites])
  const cloudLikes = useConnectedLikes()
  const cloudTracks = cloudLikes.signedIn && cloudLikes.page?.connected ? cloudLikes.page.tracks : undefined
  const playerLists = useMemo(() => cloudTracks
    ? [...playable, { id: SOUNDCLOUD_LIKES_ID, name: 'SoundCloud Likes', tracks: cloudTracks }]
    : playable, [playable, cloudTracks])
  const player = usePlayer(playerLists, lib.volume, fx.crossfade ? lib.settings.crossfade : 0)
  const bg = useBackground(fx.images)
  // Fensterhintergrund: ein eigenes Bild geht vor dem Hintergrund des Themes
  const customBg = fx.images ? bg.image : null
  const themeBg = fx.images ? (theme.background ?? null) : null
  const bgUrl = customBg ?? themeBg
  const [reduceMotion, setReduceMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const onChange = () => setReduceMotion(media.matches)
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [])
  const bgVideo = themeBg && !customBg && fx.animations && !reduceMotion ? theme.backgroundVideo : undefined
  const bgOpacity = customBg ? 1 - lib.settings.bgTransparency / 100 : 0.9
  const [viewId, setViewId] = useState('')
  const [page, setPage] = useState<Page>('home')
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null)
  const [details, setDetails] = useState<string | null>(null)
  const [fullscreen, setFullscreen] = useState(false)
  type MiniWindow = [number, number, boolean, boolean]
  const [mini, setMini] = useState<MiniWindow | null>(null)
  const [pinned, setPinned] = useState(false)
  const resizingMini = useRef(false)
  const [organizer, setOrganizer] = useState<{ id: string; tracks: Track[] } | null>(null)
  const [savedPlayback] = useState(readPlayback)
  const bookmark = useRef<PlaybackState>(savedPlayback)
  const queueRestored = useRef(false)
  const started = useRef(false)
  const changingFullscreen = useRef(false)
  const [quitOpen, setQuitOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [browser, setBrowser] = useState<'search' | 'queue' | 'history' | null>(null)
  const [undo, setUndo] = useState<{ plId: string; index: number; track: Track } | null>(null)
  const importing = useRef(false)
  const [importProgress, setImportProgress] = useState<ImportProgress | null>(null)
  const progressText = importProgress && translate(lang, 'importProgress', { n: importProgress.loaded, total: importProgress.total })
  const [toast, setToast] = useState<string | null>(null)
  const [downloadNotice, setDownloadNotice] = useState<number | null>(null)
  const [downloadNoticeLeaving, setDownloadNoticeLeaving] = useState(false)
  const [showChangelog, setShowChangelog] = useState(false)

  const active = playable.find((p) => p.id === viewId) ?? lib.playlists[0]
  const cur = player.current
  const previousCloudTracks = useRef(cloudTracks)
  useEffect(() => {
    const previous = previousCloudTracks.current
    previousCloudTracks.current = cloudTracks
    if (previous && cur?.plId === SOUNDCLOUD_LIKES_ID &&
      previous[cur.idx]?.url !== cloudTracks?.[cur.idx]?.url) {
      player.onPlaylistRemoved(SOUNDCLOUD_LIKES_ID)
    }
  }, [cloudTracks, cur])

  if (cur) started.current = true
  const savedTrack = savedPlayback.track
  const resumePlaylist = !started.current && savedTrack ? playable.find(p => p.id === savedTrack.plId && p.tracks.some(t => t.url === savedTrack.url)) : undefined
  const resumeIndex = resumePlaylist?.tracks.findIndex(t => t.url === savedTrack?.url) ?? -1
  const resumeTrack = resumePlaylist?.tracks[resumeIndex]
  useEffect(() => {
    if (!lib.ready || queueRestored.current) return
    queueRestored.current = true
    player.restoreQueue(savedPlayback.queue)
  }, [lib.ready])
  useEffect(() => {
    if (!lib.ready) return
    const track = cur && playerLists.find(p => p.id === cur.plId)?.tracks[cur.idx]
    bookmark.current = {
      track: cur && track
        ? { plId: cur.plId, url: track.url, position: player.position, duration: player.duration }
        : resumeTrack ? savedTrack : null,
      queue: player.queue.map(({plId,url}) => ({plId,url}))
    }
  }, [lib.ready, cur, playerLists, player.position, player.duration, player.queue, resumeTrack, savedTrack])
  useEffect(() => {
    if (!lib.ready) return
    const persist = () => savePlayback(bookmark.current)
    const timer = window.setInterval(persist, 4000)
    const onVisibility = () => { if (document.hidden) persist() }
    window.addEventListener('pagehide',persist)
    document.addEventListener('visibilitychange',onVisibility)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('pagehide',persist)
      document.removeEventListener('visibilitychange',onVisibility)
    }
  }, [lib.ready])
  useEffect(() => {
    if (lib.ready && queueRestored.current) savePlayback(bookmark.current)
  }, [lib.ready, player.playing, player.queue])

  const togglePlay = (): void => {
    if (cur) player.toggle()
    else if (resumePlaylist && savedTrack) void player.playTrack(resumePlaylist.id,resumeIndex,false,
      savedTrack.duration > 0 && savedTrack.position >= savedTrack.duration ? 0 : savedTrack.position)
    else if (player.queue.length) player.next()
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
    {
      toggle: togglePlay, next: player.next, prev: player.prev,
      play: () => { if (!player.playing) togglePlay() },
      pause: () => { if (player.playing) player.toggle() }
    },
    nowLabel
  )
  const mediaTitle = player.now?.title
  const mediaArtist = player.now?.artist
  useEffect(() => {
    void invoke('set_media_track', { track: mediaTitle ? {
      title: mediaTitle, artist: mediaArtist ?? '', playing: player.playing
    } : null }).catch(() => undefined)
  }, [mediaTitle, mediaArtist, player.playing])
  useDiscordPresence(lib.settings.discordPresence, player.playing, player.now, player.position, player.duration)
  useNotifications(lib.settings.notifications, player.now, player.playing)
  useSmoothScroll(lib.settings.smoothScroll)

  const recordTrack = useRef(lib.recordTrack)
  recordTrack.current = lib.recordTrack
  useEffect(() => {
    if (player.lastPlayed) recordTrack.current(player.lastPlayed)
  }, [player.lastPlayed])

  useEffect(() => {
    if (!undo) return
    const id = window.setTimeout(() => setUndo(null), 8000)
    return () => window.clearTimeout(id)
  }, [undo])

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

  useEffect(() => {
    if (downloadNotice === null) return
    let timer: number | undefined
    const pause = () => window.clearTimeout(timer)
    const show = () => {
      pause()
      setDownloadNoticeLeaving(false)
      timer = window.setTimeout(() => {
        setDownloadNoticeLeaving(true)
        timer = window.setTimeout(() => setDownloadNotice(null), 240)
      }, 3960)
    }
    if (document.hasFocus()) show()
    window.addEventListener('focus', show)
    window.addEventListener('blur', pause)
    return () => {
      pause()
      window.removeEventListener('focus', show)
      window.removeEventListener('blur', pause)
    }
  }, [downloadNotice])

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

  const toggleMini = async (): Promise<void> => {
    if (resizingMini.current || fullscreen) return
    resizingMini.current = true
    try {
      const restore = await invoke<MiniWindow | null>('mini_player_window',{restore:mini})
      setMini(restore)
      setPinned(restore?.[3] ?? false)
    } catch { setToast(lang === 'de' ? 'Mini-Player konnte nicht umgeschaltet werden.' : 'Could not switch mini-player mode.') }
    finally { resizingMini.current = false }
  }
  const togglePin = async (): Promise<void> => {
    try {
      await invoke('pin_mini_player',{enabled:!pinned})
      setPinned(!pinned)
    } catch { setToast(lang === 'de' ? 'Fenster konnte nicht angeheftet werden.' : 'Could not pin the window.') }
  }

  const changeFullscreen = async (enabled: boolean): Promise<void> => {
    if (changingFullscreen.current || mini) return
    changingFullscreen.current = true
    try {
      await getCurrentWindow().setFullscreen(enabled)
      setFullscreen(enabled)
    } catch {
      setToast(translate(lang, 'fullscreenFailed'))
    } finally {
      changingFullscreen.current = false
    }
  }

  // Leertaste = Play/Pause (außer beim Tippen in einem Textfeld)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const el = e.target as HTMLElement
      if (organizer && e.key === 'Escape') { setOrganizer(null); return }
      const dialogOpen = organizer !== null || showChangelog || details !== null || menu !== null || quitOpen || importOpen || browser !== null
      if (!e.repeat && !dialogOpen && (e.key === 'F11' || (fullscreen && e.key === 'Escape'))) {
        e.preventDefault()
        void changeFullscreen(!fullscreen)
        return
      }
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k' &&
          !showChangelog && details === null && !quitOpen && !importOpen) {
        e.preventDefault()
        setMenu(null)
        setBrowser('search')
        return
      }
      if (
        browser !== null ||
        organizer !== null ||
        showChangelog ||
        details !== null ||
        menu !== null ||
        quitOpen ||
        importOpen ||
        e.code !== 'Space' ||
        (fullscreen && !!el.closest('button, input, [role="slider"]')) ||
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

  const statsTrack = player.playing && player.lastPlayed?.plId === cur?.plId
    ? playerLists.find((p) => p.id === cur?.plId)?.tracks[cur?.idx ?? -1]
    : undefined
  const confirmedTrack = statsTrack?.url === player.lastPlayed?.url ? statsTrack : undefined
  useListeningAnalytics(lib.ready, confirmedTrack?.url, confirmedTrack?.title, confirmedTrack?.artist, lib.recordListening)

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

  const addTrack = async (input: string): Promise<boolean> => {
    const url = await resolveSoundCloudLink(input)
    if (isSoundCloudSet(url)) {
      await importSet(url)
      return false
    }
    const plId = active.id
    if (active.tracks.some(track => track.url === url)) return false
    const info = await window.api.trackInfo(url).catch(() => null)
    lib.addTrack(plId, {
      url,
      title: info?.title || titleFromUrl(url),
      artist: info?.artist ?? '',
      thumb: info?.thumb ?? ''
    })
    return true
  }

  const setVolume = (v: number): void => {
    lib.setVolume(v)
    player.setVolume(v)
  }

  // Eigenes Cover des laufenden Titels geht vor dem SoundCloud-Cover
  const curTrack = cur ? playerLists.find((p) => p.id === cur.plId)?.tracks[cur.idx] : undefined
  const art = curTrack?.cover || player.now?.art
  const nowShown = player.now ? { ...player.now, art: art ?? '' }
    : resumeTrack ? {title:resumeTrack.title,artist:resumeTrack.artist,art:resumeTrack.cover || resumeTrack.thumb,url:resumeTrack.url} : null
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

  const enqueueNext = (entry: TrackRef): void => {
    player.playNext(entry)
    setToast(translate(lang, 'queuedNext'))
  }

  const toggleTrackLike = (url: string): void => {
    const index = favorites.tracks.findIndex((t) => t.url === url)
    if (index >= 0) player.onTrackRemoved(favorites.id, index)
    lib.toggleLike(url)
  }

  const startArtistRadio = (plId: string, index: number, track: Track): void => {
    const source = artistUrl(track.url)?.toLowerCase()
    if (!source) return
    const seen = new Set([track.url])
    const matches: TrackRef[] = []
    for (const playlist of playable) {
      for (const candidate of playlist.tracks) {
        if (seen.has(candidate.url) || artistUrl(candidate.url)?.toLowerCase() !== source) continue
        seen.add(candidate.url)
        matches.push({plId:playlist.id,url:candidate.url})
      }
    }
    if (!matches.length) {
      setToast(translate(lang,'artistRadioEmpty'))
      return
    }
    for (let i=matches.length-1;i>0;i--) {
      const j = Math.floor(Math.random()*(i+1))
      ;[matches[i],matches[j]] = [matches[j],matches[i]]
    }
    player.queueRadio(matches)
    void player.playTrack(plId,index)
    setToast(translate(lang,'artistRadioStarted'))
  }

  const openTrackMenu = (plId: string, index: number, x: number, y: number): void => {
    const track = playable.find((p) => p.id === plId)?.tracks[index]
    if (!track) return
    const artist = artistUrl(track.url)
    const items: MenuItem[] = [
      { id: 'playlist', label: translate(lang, 'addToList'), icon: ListMusic, onClick: () => choosePlaylist(track, x, y) },
      { id: 'like', label: translate(lang, lib.likedUrls.includes(track.url) ? 'unlikeTrack' : 'likeTrack'), icon: Heart, onClick: () => toggleTrackLike(track.url) },
      { id: 'queue', label: translate(lang, 'addToQueue'), icon: ListPlus, onClick: () => {
        player.addToQueue({ plId, url: track.url })
        setToast(translate(lang, 'queuedTrack'))
      } },
      { id: 'radio', label: translate(lang, 'artistRadio'), icon: Radio, disabled: !artist, onClick: () => startArtistRadio(plId,index,track) },
      { id: 'share', label: translate(lang, 'ctxShare'), icon: Share2, onClick: () => void shareTrack(track.url) },
      { id: 'artist', label: translate(lang, 'openArtist'), icon: UserRound, dividerBefore: true, disabled: !artist, onClick: () => openUrl(artist) },
      { id: 'song', label: translate(lang, 'openSong'), icon: ExternalLink, onClick: () => openUrl(track.url) }
    ]
    if (plId !== favorites.id) {
      items.push({ id: 'cover', label: translate(lang, 'ctxChangeCover'), icon: ImageIcon, dividerBefore: true, onClick: () => void askCover(plId, index) })
    }
    if (track.cover && plId !== favorites.id) {
      items.push({
        id: 'reset',
        label: translate(lang, 'ctxResetCover'),
        icon: RotateCcw,
        onClick: () => lib.updateTrack(plId, index, { cover: undefined })
      })
    }
    setMenu({ x, y, items })
  }

  const shareTrack = async (url: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(url)
      setToast(translate(lang, 'linkCopied'))
    } catch {
      setToast(translate(lang, 'shareFailed'))
    }
  }

  const downloadTrack = async (url: string): Promise<void> => {
    if (!SC_LINK.test(url) || isSoundCloudSet(url)) return
    let copied = false
    try {
      await navigator.clipboard.writeText(url)
      copied = true
    } catch {
      // KlickAud remains usable if the clipboard is unavailable.
    }
    try {
      await invoke('open_url', { url: DOWNLOAD_PAGE })
      if (copied) {
        setDownloadNoticeLeaving(false)
        setDownloadNotice(Date.now())
      } else setToast(translate(lang, 'shareFailed'))
    } catch {
      setToast(translate(lang, 'downloadPageFailed'))
    }
  }

  const choosePlaylist = (track: Track, x: number, y: number): void => {
    setMenu({
      x, y,
      items: [
        {
          id: 'create', label: translate(lang, 'ctxCreatePlaylist'), icon: Plus,
          onClick: () => {
            const id = addPlaylist()
            lib.addTrack(id, track)
            setDetails(id)
          }
        },
        ...lib.playlists.map((p) => ({
          id: p.id, label: p.name, icon: ListMusic,
          disabled: p.tracks.some((item) => item.url === track.url),
          onClick: () => {
            lib.addTrack(p.id, track)
            setToast(translate(lang, 'addedToList', { name: p.name }))
          }
        }))
      ]
    })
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

  const changePlaylistCover = async (id: string): Promise<void> => {
    const file = await pickImageFile()
    if (!file) return
    try {
      lib.updatePlaylist(id, { cover: await fileToCover(file) })
    } catch {
      setToast(translate(lang, 'bgFailed'))
    }
  }

  const importSet = async (input: string): Promise<void> => {
    if (importing.current) throw new Error('An import is already in progress')
    importing.current = true
    try {
      const url = await resolveSoundCloudLink(input)
      if (!isSoundCloudSet(url)) throw new Error('Expected a SoundCloud playlist')
      const [{ tracks, total }, info] = await Promise.all([
        fetchSoundCloudSet(url, setImportProgress), window.api.trackInfo(url).catch(() => null)
      ])
      const id = lib.importPlaylist(info?.title || translate(lang, 'importedPlaylistName'), tracks, url)
      setViewId(id)
      setPage('library')
      setImportOpen(false)
      const n = tracks.length
      setToast(n < total ? translate(lang, 'importPartial', { n, total, missing: total - n })
        : n === 1 ? translate(lang, 'importedTracksOne') : translate(lang, 'importedTracks', { n }))
    } finally {
      importing.current = false
      setImportProgress(null)
    }
  }

  const openLibraryMenu = (x: number, y: number): void => {
    setMenu({
      x,
      y,
      items: [
        {
          id: 'create',
          label: translate(lang, 'ctxCreatePlaylist'),
          icon: Plus,
          onClick: () => {
            const id = lib.addPlaylist(translate(lang, 'newPlaylistName'))
            setViewId(id)
            setPage('library')
            setDetails(id) // gleich Name und Cover vergeben
          }
        },
        {
          id: 'import',
          label: translate(lang, 'ctxImportPlaylist'),
          icon: Download,
          onClick: () => setImportOpen(true)
        }
      ]
    })
  }

  const openPlaylistMenu = (id: string, x: number, y: number): void => {
    const pl = lib.playlists.find((p) => p.id === id)
    const items: MenuItem[] = [
      { id: 'cover', label: translate(lang, 'ctxChangePlaylistCover'), icon: ImageIcon, onClick: () => void changePlaylistCover(id) }
    ]
    if (pl?.cover) {
      items.push({
        id: 'resetcover',
        label: translate(lang, 'ctxResetCover'),
        icon: RotateCcw,
        onClick: () => lib.updatePlaylist(id, { cover: undefined })
      })
    }
    items.push(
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
    )
    setMenu({ x, y, items })
  }

  return (
    <LangContext.Provider value={lang}>
    <div className={mini ? "app app-mini" : fullscreen ? "app app-fullscreen" : "app"}>
      <div className="app-bg" style={bgUrl ? { backgroundImage: `url("${bgUrl}")`, opacity: bgOpacity } : undefined}>
        {bgVideo && <video className="app-bg-video" src={bgVideo} autoPlay loop muted playsInline aria-hidden="true" />}
      </div>
      {fx.snow && theme.id === 'winter' && <div className="snow" />}
      {!fullscreen && !mini && <TitleBar
        page={page}
        onSelectPage={setPage}
        minimizeToTray={lib.settings.minimizeToTray}
        onRequestClose={() => setQuitOpen(true)}
      />}
      {fullscreen && (
        <FullscreenView title={nowShown?.title} artist={nowShown?.artist} artwork={nowShown?.art}
          showBackdrop={fx.coverBg} onExit={() => void changeFullscreen(false)} />
      )}
      <div className="content" hidden={fullscreen || !!mini}>
        <Sidebar favorites={favorites}
          playlists={lib.playlists}
          activeId={page === 'library' ? (viewId === SOUNDCLOUD_LIKES_ID ? viewId : active.id) : ''}
          onSelect={(id) => {
            setViewId(id)
            setPage('library')
          }}
          onAdd={addPlaylist}
          onRename={lib.renamePlaylist}
          onRemove={removePlaylist}
          onContext={openPlaylistMenu}
          onEmptyContext={openLibraryMenu}
        />
        <main className="panel main">
          <div
            className="main-bg"
            style={art ? { backgroundImage: `url("${art.replace(/"/g, '%22')}")` } : undefined}
          />
          <div className="main-tint" />
          {page === 'home' ? (
            <HomeView playlists={playable} history={lib.recentTracks} analytics={lib.analytics} onSearch={() => setBrowser('search')} onHistory={() => setBrowser('history')}
              onPlay={(id, index) => void player.playTrack(id, index)} onContext={openPlaylistMenu} onSelect={(id) => {
              setViewId(id)
              setPage('library')
            }} />
          ) : page === 'themes' ? (
            <ThemesView settings={lib.settings} onChange={lib.updateSettings} />
          ) : page === 'help' ? (
            <HelpView />
          ) : page === 'account' ? (
            <AccountHub library={lib} lang={lang} soundCloud={cloudLikes} onOpenPlaylist={(id) => {
              setViewId(id)
              setPage('library')
            }} />
          ) : page === 'settings' ? (
            <SettingsView
              onEditAccount={() => setPage('account')}
              settings={lib.settings}
              onChange={lib.updateSettings}
              onShowChangelog={() => setShowChangelog(true)}
              background={bg.image}
              onChooseBackground={bg.choose}
              onClearBackground={bg.clear}
            />
          ) : viewId === SOUNDCLOUD_LIKES_ID ? (
            <SoundCloudLikesView account={cloudLikes} onOpenAccount={() => setPage('account')}
              currentIndex={cur?.plId === SOUNDCLOUD_LIKES_ID ? cur.idx : null}
              playing={player.playing} onToggle={player.toggle}
              onPlay={(index) => void player.playTrack(SOUNDCLOUD_LIKES_ID, index)} />
          ) : (
          <PlaylistView
            key={active.id}
            playlist={active}
            likedUrls={lib.likedUrls}
            onLike={toggleTrackLike}
            onDownload={downloadTrack}
            onChoosePlaylist={choosePlaylist}
            currentIndex={playingHere ? (cur?.idx ?? null) : null}
            playing={player.playing}
            onOrganize={active.id === favorites.id ? undefined : () => setOrganizer({id:active.id,tracks:active.tracks})}
            onPlayAll={() => (playingHere ? player.toggle() : void player.playTrack(active.id, 0))}
            onPlayTrack={(i) => void player.playTrack(active.id, i)}
            onAddTrack={addTrack}
            importProgress={importOpen ? null : progressText}
            onTrackContext={(i, x, y) => openTrackMenu(active.id, i, x, y)}
            onImported={(n) => setToast(n === 1 ? translate(lang, 'importedOne') : translate(lang, 'importedMany', { n }))}
            onRemoveTrack={(i) => {
              const track = active.tracks[i]
              if (!track) return
              player.onTrackRemoved(active.id, i)
              lib.removeTrack(active.id, i)
              setUndo({ plId: active.id, index: i, track })
            }}
          />
          )}
        </main>
      </div>
      {mini ? <MiniPlayer track={nowShown} playing={player.playing} pinned={pinned}
        onToggle={togglePlay} onPrev={player.prev} onNext={player.next}
        onExpand={() => void toggleMini()} onPin={() => void togglePin()} /> : <PlayerBar
        onToggleMini={() => void toggleMini()}
        now={nowShown}
        fullscreen={fullscreen}
        snowDrifts={theme.id === 'winter' && fx.snowDrifts}
        onToggleFullscreen={() => void changeFullscreen(!fullscreen)}
        playing={player.playing}
        position={player.position || (!cur && resumeTrack ? savedTrack?.position ?? 0 : 0)}
        duration={player.duration || (!cur && resumeTrack ? savedTrack?.duration ?? 0 : 0)}
        volume={lib.volume}
        shuffle={player.shuffle}
        repeat={player.repeat}
        onToggle={togglePlay}
        onPrev={player.prev}
        onNext={player.next}
        queueCount={player.queue.length}
        onShowQueue={() => setBrowser('queue')}
        onSeek={player.seek}
        onShuffle={player.toggleShuffle}
        onRepeat={player.cycleRepeat}
        onVolume={setVolume}
        onCoverContext={(e) => {
          if (!cur) return
          e.preventDefault()
          openTrackMenu(cur.plId, cur.idx, e.clientX, e.clientY)
        }}
      />}
      <iframe ref={player.frameRefs[0]} className="sc-frame" title="SoundCloud-Audio A" allow="autoplay" />
      <iframe ref={player.frameRefs[1]} className="sc-frame" title="SoundCloud-Audio B" allow="autoplay" />
      {theme.id === 'sakura' && lib.settings.sakuraPetals && fx.animations && <SakuraPetals />}
      {theme.id === 'winter' && <div className="frost" />}
      {fx.snow && theme.id === 'winter' && <div className="snow-front" />}
      {showChangelog && <ChangelogModal entry={LATEST} onClose={closeChangelog} />}
      {organizer && active.id === organizer.id && active.tracks === organizer.tracks &&
        <PlaylistOrganizer playlist={active} de={lang === 'de'} onPlay={(index) => void player.playTrack(active.id, index)} onClose={() => setOrganizer(null)} onSave={(order) => {
          player.onTrackOrderChanged(active.id,order)
          lib.organizeTracks(active.id,order)
          setOrganizer(null)
        }} />}
      {menu && <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />}
      {detailsPl && (
        <PlaylistDetailsModal
          playlist={detailsPl}
          onSave={(patch) => lib.updatePlaylist(detailsPl.id, patch)}
          onClose={() => setDetails(null)}
        />
      )}
      {browser && <TrackBrowser key={browser} mode={browser} playlists={browser === 'search' ? lib.playlists : playerLists} queue={player.queue}
        history={lib.listeningHistory} onMove={player.moveQueued} onClear={player.clearQueue}
        onPlay={(id, index) => void player.playTrack(id, index)} onQueue={enqueueNext} onRemove={player.removeQueued}
        onClose={() => setBrowser(null)} />}
      {importOpen && <ImportPlaylistModal progress={progressText} onImport={importSet} onClose={() => setImportOpen(false)} />}
      {quitOpen && <QuitConfirmModal onConfirm={() => { savePlayback(bookmark.current); void invoke('quit_app') }} onCancel={() => setQuitOpen(false)} />}
      {downloadNotice !== null && (
        <div key={downloadNotice} className={`toast toast-download${downloadNoticeLeaving ? ' leaving' : ''}`} role="status">
          <span className="tb-dot" aria-hidden="true" />
          {translate(lang, 'linkCopied')}
        </div>
      )}
      {(undo || toast) && (
        <div className="toast" role="status">
          <span className="toast-dot" />
          {undo ? translate(lang, 'trackRemoved') : toast}
          {undo && <button className="link" onClick={() => {
            player.onTrackRestored(undo.plId, undo.index)
            lib.restoreTrack(undo.plId, undo.index, undo.track)
            setUndo(null)
          }}>{translate(lang, 'undo')}</button>}
        </div>
      )}
      <div className="window-glow" aria-hidden="true" />
    </div>
    </LangContext.Provider>
  )
}
