import type { Snapshot } from '../../../../docs/app/account.js'
import { useEffect, useState } from 'react'
import type { Library, ListeningAnalytics, ListeningTrack, Playlist, Settings, Track, TrackRef } from '../types'
import { uid } from '../lib/util'
import { DEFAULT_SETTINGS } from '../lib/themes'

const EMPTY_ANALYTICS: ListeningAnalytics = { usageMs: 0, musicMs: 0, tracks: {} }

const defaultLibrary = (): Library => ({
  likedUrls: [],
  playlists: [{ id: uid(), name: 'My Music', tracks: [] }],
  volume: 80,
  settings: DEFAULT_SETTINGS
})

function normalize(data: Library | null): Library {
  if (!data || !Array.isArray(data.playlists) || data.playlists.length === 0) return defaultLibrary()
  return {
    recentTracks: (Array.isArray(data.recentTracks) ? data.recentTracks : [])
      .filter((entry) => typeof entry?.url === 'string' && typeof entry.plId === 'string').slice(0, 20),
    listeningHistory: (Array.isArray(data.listeningHistory) ? data.listeningHistory : [])
      .filter(entry => typeof entry?.url === 'string' && typeof entry.plId === 'string' &&
        Number.isFinite(entry.playedAt) && entry.playedAt > 0).slice(0,500),
    analytics: data.analytics ?? EMPTY_ANALYTICS,
    likedUrls: Array.isArray(data.likedUrls) ? data.likedUrls : [],
    volume: typeof data.volume === 'number' ? data.volume : 80,
    settings: { ...DEFAULT_SETTINGS, ...(data.settings ?? {}) },
    playlists: data.playlists.map((p) => ({
      ...p,
      id: p.id || uid(),
      name: p.name || 'Playlist',
      tracks: Array.isArray(p.tracks) ? p.tracks : []
    }))
  }
}

export function useLibrary() {
  const [lib, setLib] = useState<Library | null>(null)

  useEffect(() => {
    let alive = true
    window.api
      .loadLibrary()
      .catch(() => null)
      .then((data) => {
        if (alive) setLib(normalize(data))
      })
    return () => {
      alive = false
    }
  }, [])

  // Änderungen kurz gesammelt speichern
  useEffect(() => {
    if (!lib) return
    const t = setTimeout(() => void window.api.saveLibrary(lib), 300)
    return () => clearTimeout(t)
  }, [lib])

  const update = (fn: (l: Library) => Library): void => setLib((l) => (l ? fn(l) : l))

  return {
    likedUrls: lib?.likedUrls ?? [],
    recentTracks: lib?.recentTracks ?? [],
    listeningHistory: lib?.listeningHistory ?? [],
    analytics: lib?.analytics ?? EMPTY_ANALYTICS,
    recordListening: (elapsed: number, track: ListeningTrack | null) => update((l) => {
      const totals = l.analytics ?? EMPTY_ANALYTICS
      const tracks = track
        ? { ...totals.tracks, [track.url]: { title: track.title, artist: track.artist, ms: (totals.tracks[track.url]?.ms ?? 0) + elapsed } }
        : totals.tracks
      return { ...l, analytics: {
        usageMs: totals.usageMs + elapsed,
        musicMs: totals.musicMs + (track ? elapsed : 0),
        tracks
      } }
    }),
    recordTrack: (entry: TrackRef) => update((l) => {
      const history = l.recentTracks ?? []
      return { ...l,
        recentTracks: [entry, ...history.filter(item => item.url !== entry.url)].slice(0,20),
        listeningHistory: [{...entry,playedAt:Date.now()},...(l.listeningHistory ?? [])].slice(0,500)
      }
    }),
    restoreTrack: (plId: string, index: number, track: Track) => update((l) => ({
      ...l, playlists: l.playlists.map((p) => p.id === plId
        ? { ...p, modifiedAt: Date.now(), tracks: [...p.tracks.slice(0, index), track, ...p.tracks.slice(index)] }
        : p)
    })),
    toggleLike: (url: string) => update((l) => {
      const likes = l.likedUrls ?? []
      return { ...l, likedUrls: likes.includes(url) ? likes.filter((u) => u !== url) : [...likes, url] }
    }),
    mergeCloud: (cloud: Snapshot) => update(l => {
      const playlists = [...l.playlists]
      const songs = new Map(cloud.tracks.map(t => [t.url, {url:t.url,title:t.title,artist:t.artist,thumb:''}]))
      for (const list of cloud.lists) {
        const index = playlists.findIndex(p => p.id === list.id)
        const existing = playlists[index]
        const seen = new Set(existing?.tracks.map(t => t.url))
        const tracks = list.urls.flatMap(url => !seen.has(url) && songs.has(url) ? [songs.get(url)!] : [])
        if (!existing) playlists.push({id:list.id,name:list.name,tracks})
        else if (tracks.length) playlists[index] = {...existing,tracks:[...existing.tracks,...tracks]}
      }
      const assigned = new Set(playlists.flatMap(p => p.tracks.map(t => t.url)))
      const loose = [...songs.values()].filter(t => !assigned.has(t.url))
      if (loose.length) {
        const i = playlists.findIndex(p => p.id === 'sync-mobile-library')
        if (i < 0) playlists.push({id:'sync-mobile-library',name:'sync mobile',tracks:loose})
        else playlists[i] = {...playlists[i],tracks:[...playlists[i].tracks,...loose]}
      }
      const favorites = cloud.tracks.filter(t => t.favorite).map(t => t.url)
      return {...l,playlists,likedUrls:[...new Set([...(l.likedUrls ?? []),...favorites])]}
    }),
    ready: lib !== null,
    playlists: lib?.playlists ?? [],
    volume: lib?.volume ?? 80,
    settings: lib?.settings ?? DEFAULT_SETTINGS,
    updateSettings: (patch: Partial<Settings>) =>
      update((l) => ({ ...l, settings: { ...(l.settings ?? DEFAULT_SETTINGS), ...patch } })),
    setVolume: (volume: number) => update((l) => ({ ...l, volume })),
    addPlaylist: (name: string): string => {
      const id = uid()
      update((l) => ({
        ...l,
        playlists: [...l.playlists, { id, name, modifiedAt: Date.now(), tracks: [] }]
      }))
      return id
    },
    renamePlaylist: (id: string, name: string) =>
      update((l) => ({ ...l, playlists: l.playlists.map((p) => (p.id === id ? { ...p, modifiedAt: Date.now(), name } : p)) })),
    importPlaylist: (name: string, tracks: Track[], sourceUrl: string): string => {
      const id = uid()
      update((l) => ({ ...l, playlists: [...l.playlists, { id, name, sourceUrl, modifiedAt: Date.now(), tracks: [...new Map(tracks.map(t => [t.url,t])).values()].map((t) => ({ ...t, fromSet: true })) }] }))
      return id
    },
    updatePlaylist: (id: string, patch: Partial<Pick<Playlist, 'name' | 'description' | 'cover'>>) =>
      update((l) => ({ ...l, playlists: l.playlists.map((p) => (p.id === id ? { ...p, modifiedAt: Date.now(), ...patch } : p)) })),
    updateTrack: (plId: string, index: number, patch: Partial<Track>) =>
      update((l) => ({
        ...l,
        playlists: l.playlists.map((p) =>
          p.id === plId ? { ...p, modifiedAt: Date.now(), tracks: p.tracks.map((t, i) => (i === index ? { ...t, ...patch } : t)) } : p
        )
      })),
    removePlaylist: (id: string) =>
      update((l) => ({ ...l, playlists: l.playlists.filter((p) => p.id !== id) })),
    addTrack: (plId: string, track: Track) =>
      update((l) => ({
        ...l,
        playlists: l.playlists.map((p) => (p.id === plId && !p.tracks.some(t => t.url === track.url) ? { ...p, modifiedAt: Date.now(), tracks: [...p.tracks, track] } : p))
      })),
    organizeTracks: (plId: string, order: number[]) => update(l => ({
      ...l,
      playlists: l.playlists.map(p => p.id === plId
        ? { ...p, modifiedAt: Date.now(), tracks: order.map(index => p.tracks[index]).filter(Boolean) }
        : p)
    })),
    removeTrack: (plId: string, index: number) =>
      update((l) => ({
        ...l,
        playlists: l.playlists.map((p) =>
          p.id === plId ? { ...p, modifiedAt: Date.now(), tracks: p.tracks.filter((_, i) => i !== index) } : p
        )
      }))
  }
}
