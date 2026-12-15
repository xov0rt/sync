import { useCallback, useRef, useState } from 'react'
import { loadWidgetApi, type SCStatic, type SCWidget } from '../lib/soundcloud'
import { hiRes } from '../lib/util'
import type { Playlist, RepeatMode } from '../types'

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

const embedUrl = (url: string, autoPlay: boolean): string =>
  `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&auto_play=${autoPlay}&hide_related=true&visual=false`

/**
 * Steuert zwei (unsichtbare) SoundCloud-Widgets ("Decks"). Normalerweise spielt nur eines.
 * Für den Crossfade startet der nächste Titel auf dem anderen Deck, während das erste ausblendet.
 * Die gesamte Oberfläche bleibt eigenes React-UI, die Widgets liefern nur Ton und Metadaten.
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
  const triggered = useRef(false) // Crossfade für den laufenden Titel schon ausgelöst
  const isSet = useRef(false) // laufender Titel ist ein Set (dort kein Crossfade)

  const [current, setCurrent] = useState<Current | null>(null)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [duration, setDuration] = useState(0)
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState<RepeatMode>('off')
  const [now, setNow] = useState<Now | null>(null)

  // Aktueller Zustand für Widget-Callbacks, die nur einmal gebunden werden
  const live = useRef({ playlists, current, shuffle, repeat, volume, crossfade, playing })
  live.current = { playlists, current, shuffle, repeat, volume, crossfade, playing }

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
    }
    fadeTimer.current = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - start) / ms)
      decks.current[from].gain = 1 - p
      decks.current[to].gain = p
      applyVolume(from)
      applyVolume(to)
      if (p >= 1) finishFade()
    }, 60)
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
      applyVolume(i)
      startManual(i)
    })
    w.bind(E.PLAY, () => {
      if (i !== active.current) return
      setPlaying(true)
      w.getCurrentSound((s) => {
        if (!s) return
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
      })
    })
    w.bind(E.PAUSE, () => {
      if (i === active.current) setPlaying(false)
    })
    w.bind(E.PLAY_PROGRESS, (e) => {
      if (i !== active.current) return
      setPosition(e.currentPosition)
      const total = e.relativePosition > 0 ? e.currentPosition / e.relativePosition : 0
      setDuration((d) => d || total)
      const cf = live.current.crossfade
      if (cf > 0 && !triggered.current && !isSet.current && total > 0) {
        if (e.currentPosition > 1500 && e.currentPosition >= total - cf * 1000 - 300) {
          triggered.current = true
          advanceRef.current(true, true)
        }
      }
    })
    w.bind(E.FINISH, () => {
      if (i !== active.current) return
      // Bei Sets läuft das Widget selbst zum nächsten Titel weiter
      w.getSounds((list) =>
        w.getCurrentSoundIndex((idx) => {
          if (list.length > 1 && idx < list.length - 1) return
          advanceRef.current(true)
        })
      )
    })
  }

  const playTrack = useCallback(async (plId: string, idx: number): Promise<void> => {
    const track = live.current.playlists.find((p) => p.id === plId)?.tracks[idx]
    if (!track) return
    setCurrent({ plId, idx })
    setPosition(0)
    setDuration(0)
    setNow({ title: track.title, artist: track.artist, art: track.thumb, url: track.url })
    triggered.current = false
    isSet.current = false
    try {
      const SC = await loadWidgetApi()
      const cf = live.current.crossfade
      const prev = active.current
      const fading = cf > 0 && live.current.playing && decks.current[prev].widget !== null
      finishFade()
      const next = fading ? 1 - prev : prev
      const frame = (next === 0 ? frame0 : frame1).current
      if (!frame) return
      active.current = next
      const deck = decks.current[next]
      deck.gain = fading ? 0 : 1
      deck.manualStart = fading
      if (!deck.widget) {
        frame.src = embedUrl(track.url, !fading)
        deck.widget = SC.Widget(frame)
        bind(next, deck.widget, SC)
      } else if (fading) {
        deck.widget.load(track.url, {
          auto_play: false,
          hide_related: true,
          visual: false,
          callback: () => startManual(next)
        })
      } else {
        deck.widget.load(track.url, { auto_play: true, hide_related: true, visual: false })
      }
      if (fading) crossfadeTo(prev, next, cf)
      else decks.current[1 - next].widget?.pause()
    } catch (err) {
      console.error(err)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const advance = useCallback(
    (auto: boolean, early = false): void => {
      const { playlists, current, shuffle, repeat } = live.current
      if (!current) return
      const list = playlists.find((p) => p.id === current.plId)?.tracks ?? []
      if (list.length === 0) return
      if (auto && repeat === 'one') {
        void playTrack(current.plId, current.idx)
        return
      }
      let next = 0
      if (shuffle && list.length > 1) {
        do {
          next = Math.floor(Math.random() * list.length)
        } while (next === current.idx)
      } else {
        next = current.idx + 1
        if (next >= list.length) {
          if (auto && repeat === 'off') {
            if (!early) setPlaying(false) // beim frühen Crossfade-Start läuft der Titel noch zu Ende
            return
          }
          next = 0
        }
      }
      void playTrack(current.plId, next)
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
    finishFade()
    decks.current.forEach((d) => d.widget?.pause())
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
    playTrack,
    toggle: () => {
      finishFade()
      decks.current[active.current].widget?.toggle()
    },
    next: () => advance(false),
    prev,
    seek: (ms: number) => {
      decks.current[active.current].widget?.seekTo(ms)
      setPosition(ms)
    },
    setVolume: (v: number) => {
      live.current.volume = v
      applyVolume(0)
      applyVolume(1)
    },
    toggleShuffle: () => setShuffle((s) => !s),
    cycleRepeat: () => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off')),
    onTrackRemoved: (plId: string, i: number) => {
      const c = live.current.current
      if (!c || c.plId !== plId) return
      if (i === c.idx) stop()
      else if (i < c.idx) setCurrent({ plId, idx: c.idx - 1 })
    },
    onPlaylistRemoved: (plId: string) => {
      if (live.current.current?.plId === plId) stop()
    }
  }
}
