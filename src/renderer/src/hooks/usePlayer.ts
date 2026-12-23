import { useCallback, useRef, useState } from 'react'
import { loadWidgetApi, type SCStatic, type SCWidget } from '../lib/soundcloud'
import { hiRes } from '../lib/util'
import { soundCloudWidgetTarget } from '../lib/links'
import type { Playlist, RepeatMode, TrackRef } from '../types'

export interface Now {
  title: string
  artist: string
  art: string
  /** Link zum Titel auf SoundCloud */
  url?: string
}

export interface Current {
  plId: string
  idx: number
}

interface Deck {
  widget: SCWidget | null
  /** Lautstärke-Anteil dieses Decks (0 bis 1), wird beim Crossfade überblendet */
  gain: number
  /** Deck wird leise geladen und erst nach dem Laden gestartet (Crossfade) */
  manualStart: boolean
}

interface PendingFade {
  from: number
  to: number
  seconds: number
  outgoingEndsAt?: number
}

interface QueuedTrack extends TrackRef {
  id: number
}

interface Preload {
  queueId?: number
  plId: string
  idx: number
  deck: number
  /** Der nächste Titel ist geladen und wartet pausiert auf seinen Einsatz */
  ready: boolean
}

/** Index des nächsten Titels, null = Ende der Liste (ohne Wiederholung). */
type ShuffleMode = 'off' | 'random' | 'smart'
function pickNext(cur: number, tracks: Playlist['tracks'], shuffle: ShuffleMode, repeat: RepeatMode, auto: boolean, heard: Set<string>): number | null {
  const len = tracks.length
  if (len === 0) return null
  if (auto && repeat === 'one') return cur
  if (shuffle === 'smart' && len > 1) {
    const current = tracks[cur]
    if (current) heard.add(current.url)
    const candidates = tracks.map((_, i) => i).filter(i => tracks[i].url !== current?.url)
    if (!candidates.length) return cur
    let fresh = candidates.filter(i => !heard.has(tracks[i].url))
    if (!fresh.length) {
      heard.clear()
      if (current) heard.add(current.url)
      fresh = candidates
    }
    const artist = current?.artist?.trim().toLowerCase()
    const varied = fresh.filter(i => tracks[i].artist?.trim().toLowerCase() !== artist)
    const pool = varied.length ? varied : fresh
    return pool[Math.floor(Math.random() * pool.length)]
  }
  if (shuffle === 'random' && len > 1) {
    let n = cur
    while (n === cur) n = Math.floor(Math.random() * len)
    return n
  }
  const n = cur + 1
  if (n >= len) return auto && repeat === 'off' ? null : 0
  return n
}

const embedUrl = (url: string, autoPlay: boolean): string =>
  `https://w.soundcloud.com/player/?url=${encodeURIComponent(soundCloudWidgetTarget(url))}&auto_play=${autoPlay}&single_active=false&hide_related=true&visual=false`

/**
 * Steuert zwei (unsichtbare) SoundCloud-Widgets ("Decks"). Normalerweise spielt nur eines.
 *
 * Crossfade (wie bei Spotify): Der nächste Titel wird schon während des laufenden vorgeladen (pausiert,
 * Lautstärke 0). Genau X Sekunden vor dem Ende startet er, und beide Titel laufen gleichzeitig: der alte
 * blendet aus, der neue ein ("Equal-Power", die Gesamtlautstärke bleibt gleich). Die Player dürfen sich dafür
 * nicht gegenseitig pausieren (SoundCloud-Parameter single_active=false). Ist der nächste Titel noch nicht
 * geladen, greift ein Ersatzweg mit gemessener Ladezeit.
 *
 * Lautstärke: Die Widgets setzen ihre Lautstärke gern selbst zurück (neuer Titel, Pause). Deshalb wird
 * sie bei jedem Start und regelmäßig während der Wiedergabe geprüft und korrigiert.
 */
export function usePlayer(playlists: Playlist[], volume: number, crossfade: number) {
  const frame0 = useRef<HTMLIFrameElement>(null)
  const frame1 = useRef<HTMLIFrameElement>(null)
  const decks = useRef<Deck[]>([
    { widget: null, gain: 1, manualStart: false },
    { widget: null, gain: 1, manualStart: false }
  ])
  const active = useRef(0)
  const fadeTimer = useRef<number | null>(null)
  const fadeDone = useRef<(() => void) | null>(null)
  const pendingFade = useRef<PendingFade | null>(null)
  const preload = useRef<Preload | null>(null)
  const pendingTimer = useRef<number | null>(null)
  const loadStartedAt = useRef(0)
  const latency = useRef(1500) // gemessene Ladezeit des nächsten Titels in ms
  const lastVolCheck = useRef(0)
  const durRef = useRef(0)
  const triggered = useRef(false) // Crossfade für den laufenden Titel schon ausgelöst
  const isSet = useRef(false) // laufender Titel ist ein Set (dort kein Crossfade)

  const [current, setCurrent] = useState<Current | null>(null)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)
  const [shuffle, setShuffle] = useState<ShuffleMode>('off')
  const heard = useRef(new Set<string>())
  const heardList = useRef('')
  const [repeat, setRepeat] = useState<RepeatMode>('off')
  const [lastPlayed, setLastPlayed] = useState<TrackRef | null>(null)
  const [queue, setQueue] = useState<QueuedTrack[]>([])
  const queueRef = useRef<QueuedTrack[]>([])
  const queueId = useRef(0)
  const updateQueue = (entries: QueuedTrack[]): void => {
    queueRef.current = entries
    setQueue(entries)
  }
  const [now, setNow] = useState<Now | null>(null)

  // Aktueller Zustand für Widget-Callbacks, die nur einmal gebunden werden
  const live = useRef({ playlists, current, shuffle, repeat, volume, crossfade, playing })
  live.current = { playlists, current, shuffle, repeat, volume, crossfade, playing }

  const resumeSeek = useRef<{ deck: number; position: number } | null>(null)
  const lastRecordedLoad = useRef(-1)
  const advanceRef = useRef<(auto: boolean, early?: boolean) => void>(() => {})

  const applyVolume = (i: number): void => {
    const d = decks.current[i]
    d.widget?.setVolume(Math.round(live.current.volume * d.gain))
  }

  /** Beendet einen laufenden Crossfade sofort (altes Deck wird angehalten). */
  const finishFade = (): void => {
    if (fadeTimer.current !== null) {
      window.clearInterval(fadeTimer.current)
      fadeTimer.current = null
    }
    const done = fadeDone.current
    fadeDone.current = null
    done?.()
  }

  const crossfadeTo = (from: number, to: number, seconds: number): void => {
    finishFade()
    const start = performance.now()
    const ms = seconds * 1000
    fadeDone.current = () => {
      const f = decks.current[from]
      f.widget?.pause()
      f.gain = 1
      decks.current[to].gain = 1
      applyVolume(to)
      preloadNext()
    }
    fadeTimer.current = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - start) / ms)
      // Equal-Power: beide Titel zusammen klingen die ganze Zeit gleich laut
      decks.current[from].gain = Math.cos((p * Math.PI) / 2)
      decks.current[to].gain = Math.sin((p * Math.PI) / 2)
      applyVolume(from)
      applyVolume(to)
      if (p >= 1) finishFade()
    }, 50)
  }

  /** Der neue Titel spielt jetzt: Überblenden starten. */
  const startPendingFade = (): void => {
    if (pendingTimer.current !== null) {
      window.clearTimeout(pendingTimer.current)
      pendingTimer.current = null
    }
    const p = pendingFade.current
    pendingFade.current = null
    if (!p) return
    const seconds = p.outgoingEndsAt === undefined
      ? p.seconds
      : Math.max(0.05, Math.min(p.seconds, (p.outgoingEndsAt - performance.now()) / 1000))
    crossfadeTo(p.from, p.to, seconds)
  }

  /** Wartender Crossfade wird abgebrochen: der alte Titel stoppt. */
  const settlePending = (): void => {
    if (pendingTimer.current !== null) {
      window.clearTimeout(pendingTimer.current)
      pendingTimer.current = null
    }
    const p = pendingFade.current
    pendingFade.current = null
    if (p) {
      const old = decks.current[p.from]
      old.widget?.pause()
      old.gain = 1
    }
  }

  /** Verwirft den vorgeladenen Titel (z. B. nach manuellem Wechsel). */
  const discardPreload = (): void => {
    const pl = preload.current
    preload.current = null
    if (pl && pl.deck !== active.current) {
      const d = decks.current[pl.deck]
      d.widget?.pause()
      d.gain = 1
      d.manualStart = false
    }
  }

  const nextQueued = () => {
    for (const entry of queueRef.current) {
      const playlist = live.current.playlists.find((p) => p.id === entry.plId)
      const idx = playlist?.tracks.findIndex((t) => t.url === entry.url) ?? -1
      if (idx >= 0) return { plId: entry.plId, idx, queueId: entry.id }
    }
    return null
  }

  const consumeQueue = (id: number): void => {
    const index = queueRef.current.findIndex((entry) => entry.id === id)
    if (index >= 0) updateQueue(queueRef.current.slice(index + 1))
  }

  /** Lädt den nächsten Titel pausiert und leise auf dem freien Deck vor. */
  const preloadNext = (): void => {
    const { playlists, current, shuffle, repeat, crossfade } = live.current
    if (crossfade <= 0 || !current || preload.current || fadeTimer.current !== null || pendingFade.current) return
    const queued = nextQueued()
    const plId = queued?.plId ?? current.plId
    const list = playlists.find((p) => p.id === plId)?.tracks ?? []
    const idx = queued?.idx ?? pickNext(current.idx, list, shuffle, repeat, true, heard.current)
    if (idx === null) return
    const track = list[idx]
    const deckIdx = 1 - active.current
    const pl: Preload = { plId, idx, deck: deckIdx, ready: false, queueId: queued?.queueId }
    preload.current = pl
    void loadWidgetApi()
      .then((SC) => {
        if (preload.current !== pl) return
        const frame = (deckIdx === 0 ? frame0 : frame1).current
        if (!frame) {
          preload.current = null
          return
        }
        const deck = decks.current[deckIdx]
        deck.gain = 0
        deck.manualStart = false
        if (!deck.widget) {
          frame.src = embedUrl(track.url, false)
          deck.widget = SC.Widget(frame)
          bind(deckIdx, deck.widget, SC)
        } else {
          deck.widget.load(soundCloudWidgetTarget(track.url), {
            auto_play: false,
            single_active: false,
            hide_related: true,
            visual: false,
            callback: () => {
              if (preload.current === pl) {
                pl.ready = true
                applyVolume(deckIdx)
              }
            }
          })
        }
      })
      .catch(() => {
        if (preload.current === pl) preload.current = null
      })
  }

  /** Startet den vorgeladenen Titel sofort und überblendet. */
  const startPreloaded = (remainingMs: number): void => {
    const pl = preload.current
    if (!pl) return
    preload.current = null
    const track = live.current.playlists.find((p) => p.id === pl.plId)?.tracks[pl.idx]
    const deck = decks.current[pl.deck]
    if (!track || !deck.widget) return
    if (pl.queueId !== undefined) consumeQueue(pl.queueId)
    live.current.current = { plId: pl.plId, idx: pl.idx }
    const prev = active.current
    active.current = pl.deck
    triggered.current = false
    isSet.current = false
    durRef.current = 0
    setCurrent({ plId: pl.plId, idx: pl.idx })
    setPosition(0)
    setDuration(0)
    setNow({ title: track.title, artist: track.artist, art: track.thumb, url: track.url })
    deck.gain = 0
    deck.manualStart = false
    applyVolume(pl.deck)
    loadStartedAt.current = performance.now()
    pendingFade.current = {
      from: prev, to: pl.deck, seconds: live.current.crossfade,
      outgoingEndsAt: loadStartedAt.current + remainingMs
    }
    pendingTimer.current = window.setTimeout(startPendingFade, Math.max(50, remainingMs))
    deck.widget.play()
  }

  const startManual = (i: number): void => {
    const d = decks.current[i]
    if (!d.widget || !d.manualStart) return
    d.manualStart = false
    applyVolume(i)
    d.widget.play()
  }

  const bind = (i: number, w: SCWidget, SC: SCStatic): void => {
    const E = SC.Widget.Events
    w.bind(E.READY, () => {
      const pre = preload.current
      if (pre && pre.deck === i) {
        // Vorgeladener Titel: leise bereithalten, gestartet wird erst zum Crossfade-Zeitpunkt
        pre.ready = true
        applyVolume(i)
        return
      }
      applyVolume(i)
      startManual(i)
    })
    w.bind(E.PLAY, () => {
      if (i !== active.current) return
      setPlaying(true)
      const current = live.current.current
      const track = live.current.playlists.find((p) => p.id === current?.plId)?.tracks[current?.idx ?? -1]
      if (current && track) {
        if (heardList.current !== current.plId) heard.current.clear()
        heardList.current = current.plId
        heard.current.add(track.url)
        if (lastRecordedLoad.current !== loadStartedAt.current) {
          lastRecordedLoad.current = loadStartedAt.current
          setLastPlayed({ plId: current.plId, url: track.url })
        }
      }
      applyVolume(i) // Widgets setzen die Lautstärke gern zurück
      const p = pendingFade.current
      if (p && p.to === i) {
        const measured = performance.now() - loadStartedAt.current
        latency.current = Math.min(4000, Math.max(400, latency.current * 0.5 + measured * 0.5))
        startPendingFade()
      }
      w.getCurrentSound((s) => {
        if (!s) return
        durRef.current = s.duration || 0
        setDuration(s.duration || 0)
        setNow({
          title: s.title,
          artist: s.user?.username ?? '',
          art: hiRes(s.artwork_url ?? s.user?.avatar_url ?? ''),
          url: s.permalink_url
        })
      })
      w.getSounds((list) => {
        isSet.current = list.length > 1
        if (!isSet.current) preloadNext()
      })
    })
    w.bind(E.PAUSE, () => {
      if (i === active.current) setPlaying(false)
    })
    w.bind(E.PLAY_PROGRESS, (e) => {
      if (i !== active.current) return
      const resume = resumeSeek.current
      if (resume?.deck === i) {
        resumeSeek.current = null
        w.seekTo(resume.position)
        setPosition(resume.position)
        return
      }
      setPosition(e.currentPosition)
      const total = durRef.current || (e.relativePosition > 0 ? e.currentPosition / e.relativePosition : 0)
      setDuration((d) => d || total)

      // Lautstärke regelmäßig prüfen und bei Abweichung korrigieren
      const t = performance.now()
      if (t - lastVolCheck.current > 1500 && fadeTimer.current === null && !pendingFade.current) {
        lastVolCheck.current = t
        const want = Math.round(live.current.volume * decks.current[i].gain)
        w.getVolume((v) => {
          if (Math.abs(v - want) > 1) w.setVolume(want)
        })
      }

      // Crossfade: Startet genau X Sekunden vor dem Ende (Spotify). Ohne vorgeladenen Titel etwas früher.
      const cf = live.current.crossfade
      if (cf > 0 && !triggered.current && !isSet.current && total > 0 && e.currentPosition > 1500) {
        if (!preload.current) preloadNext()
        const fast = !!preload.current && preload.current.ready
        const lead = fast ? cf * 1000 : cf * 1000 + latency.current + 200
        if (total > lead * 1.4 && e.currentPosition >= total - lead) {
          triggered.current = true
          if (fast) {
            startPreloaded(total - e.currentPosition)
          } else {
            discardPreload()
            advanceRef.current(true, true)
          }
        }
      }
    })
    w.bind(E.FINISH, () => {
      if (i !== active.current) return
      // Bei Sets läuft das Widget selbst zum nächsten Titel weiter
      w.getSounds((list) =>
        w.getCurrentSoundIndex((idx) => {
          if (i !== active.current || (list.length > 1 && idx < list.length - 1)) return
          advanceRef.current(true)
        })
      )
    })
  }

  const playTrack = useCallback(async (plId: string, idx: number, automaticFade = false, resumeAt = 0): Promise<void> => {
    const track = live.current.playlists.find((p) => p.id === plId)?.tracks[idx]
    if (!track) return
    resumeSeek.current = null
    live.current.current = { plId, idx }
    setCurrent({ plId, idx })
    setPosition(resumeAt)
    setDuration(0)
    setNow({ title: track.title, artist: track.artist, art: track.thumb, url: track.url })
    triggered.current = false
    isSet.current = false
    durRef.current = 0
    try {
      const SC = await loadWidgetApi()
      const cf = live.current.crossfade
      settlePending()
      discardPreload()
      const prev = active.current
      const fading = automaticFade && cf > 0 && live.current.playing && decks.current[prev].widget !== null
      finishFade()
      const next = fading ? 1 - prev : prev
      const frame = (next === 0 ? frame0 : frame1).current
      if (!frame) return
      active.current = next
      if (resumeAt > 0) resumeSeek.current = { deck: next, position: resumeAt }
      const deck = decks.current[next]
      deck.gain = fading ? 0 : 1
      deck.manualStart = fading
      loadStartedAt.current = performance.now()
      if (fading) {
        // Der alte Titel läuft weiter, bis der neue wirklich spielt (PLAY-Ereignis). Erst dann wird überblendet.
        pendingFade.current = { from: prev, to: next, seconds: cf }
        pendingTimer.current = window.setTimeout(startPendingFade, 8000) // Sicherheitsnetz
      }
      if (!deck.widget) {
        frame.src = embedUrl(track.url, !fading)
        deck.widget = SC.Widget(frame)
        bind(next, deck.widget, SC)
      } else {
        deck.widget.load(soundCloudWidgetTarget(track.url), {
          auto_play: !fading,
          single_active: false,
          hide_related: true,
          visual: false,
          callback: () => (fading ? startManual(next) : applyVolume(next))
        })
      }
      if (!fading) decks.current[1 - next].widget?.pause()
    } catch (err) {
      console.error(err)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const advance = useCallback(
    (auto: boolean, early = false): void => {
      const { playlists, current, shuffle, repeat } = live.current
      const queued = nextQueued()
      if (queued) {
        consumeQueue(queued.queueId)
        void playTrack(queued.plId, queued.idx, auto && early)
        return
      }
      if (!current) return
      const tracks = playlists.find((p) => p.id === current.plId)?.tracks ?? []
      const next = pickNext(current.idx, tracks, shuffle, repeat, auto, heard.current)
      if (next === null) {
        if (auto && !early) setPlaying(false) // beim frühen Crossfade-Start läuft der Titel noch zu Ende
        return
      }
      void playTrack(current.plId, next, auto && early)
    },
    [playTrack]
  )
  advanceRef.current = advance

  const prev = useCallback((): void => {
    const w = decks.current[active.current].widget
    const c = live.current.current
    if (!w || !c) return
    w.getPosition((pos) => {
      const len = live.current.playlists.find((p) => p.id === c.plId)?.tracks.length ?? 0
      if (pos > 3000 || len === 0) w.seekTo(0)
      else void playTrack(c.plId, (c.idx - 1 + len) % len)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playTrack])

  const stop = useCallback((): void => {
    settlePending()
    finishFade()
    discardPreload()
    decks.current.forEach((d) => {
      d.widget?.pause()
      d.gain = 1
    })
    live.current.current = null
    setCurrent(null)
    setNow(null)
    setPlaying(false)
    setPosition(0)
    setDuration(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return {
    frameRefs: [frame0, frame1] as const,
    current,
    playing,
    position,
    duration,
    shuffle,
    repeat,
    now,
    lastPlayed,
    queue,
    playNext: (entry: TrackRef) => {
      discardPreload()
      updateQueue([{ ...entry, id: ++queueId.current }, ...queueRef.current])
    },
    addToQueue: (entry: TrackRef) => {
      if (!queueRef.current.length) discardPreload()
      updateQueue([...queueRef.current, { ...entry, id: ++queueId.current }])
    },
    removeQueued: (id: number) => {
      discardPreload()
      updateQueue(queueRef.current.filter((entry) => entry.id !== id))
    },
    moveQueued: (id: number, targetIndex: number) => {
      const entries = [...queueRef.current]
      const from = entries.findIndex(entry => entry.id === id)
      if (from < 0 || targetIndex < 0 || targetIndex >= entries.length || from === targetIndex) return
      entries.splice(targetIndex, 0, ...entries.splice(from, 1))
      discardPreload()
      updateQueue(entries)
    },
    clearQueue: () => {
      discardPreload()
      updateQueue([])
    },
    queueRadio: (entries: TrackRef[]) => {
      discardPreload()
      updateQueue([...entries.map(entry => ({...entry,id:++queueId.current})),...queueRef.current])
    },
    restoreQueue: (entries: TrackRef[]) => {
      const valid = entries.filter(entry => live.current.playlists.some(p => p.id === entry.plId &&
        p.tracks.some(t => t.url === entry.url)))
      updateQueue(valid.map(entry => ({...entry,id:++queueId.current})))
    },
    onTrackOrderChanged: (plId: string, order: number[]) => {
      discardPreload()
      const current = live.current.current
      const original = live.current.playlists.find(p => p.id === plId)?.tracks ?? []
      const urls = new Set(order.map(index => original[index]?.url))
      updateQueue(queueRef.current.filter(entry => entry.plId !== plId || urls.has(entry.url)))
      if (current?.plId !== plId) return
      const idx = order.indexOf(current.idx)
      if (idx === -1) stop()
      else {
        const next = { plId, idx }
        live.current.current = next
        setCurrent(next)
      }
    },
    playTrack,
    toggle: () => {
      settlePending()
      finishFade()
      const d = decks.current[active.current]
      d.gain = 1
      applyVolume(active.current)
      d.widget?.toggle()
    },
    next: () => advance(false),
    prev,
    seek: (ms: number) => {
      resumeSeek.current = null
      decks.current[active.current].widget?.seekTo(ms)
      setPosition(ms)
    },
    setVolume: (v: number) => {
      live.current.volume = v
      applyVolume(0)
      applyVolume(1)
    },
    toggleShuffle: () => {
      discardPreload()
      heard.current.clear()
      setShuffle((s) => s === 'off' ? 'random' : s === 'random' ? 'smart' : 'off')
    },
    cycleRepeat: () => {
      discardPreload()
      setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))
    },
    onTrackRemoved: (plId: string, i: number) => {
      const c = live.current.current
      discardPreload()
      const tracks = live.current.playlists.find((p) => p.id === plId)?.tracks ?? []
      const removed = tracks[i]
      if (removed && !tracks.some((track, index) => index !== i && track.url === removed.url)) {
        updateQueue(queueRef.current.filter((entry) => entry.plId !== plId || entry.url !== removed.url))
      }
      if (!c || c.plId !== plId) return
      if (i === c.idx) stop()
      else if (i < c.idx) {
        live.current.current = { plId, idx: c.idx - 1 }
        setCurrent(live.current.current)
      }
    },
    onTrackRestored: (plId: string, index: number) => {
      discardPreload()
      const c = live.current.current
      if (c?.plId === plId && c.idx >= index) {
        live.current.current = { plId, idx: c.idx + 1 }
        setCurrent(live.current.current)
      }
    },
    onPlaylistRemoved: (plId: string) => {
      discardPreload()
      updateQueue(queueRef.current.filter((entry) => entry.plId !== plId))
      if (live.current.current?.plId === plId) stop()
    }
  }
}
