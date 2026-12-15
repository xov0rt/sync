import { useEffect, useState } from 'react'
import type { Library, Playlist, Settings, Track } from '../types'
import { uid } from '../lib/util'
import { DEFAULT_SETTINGS } from '../lib/themes'

const defaultLibrary = (): Library => ({
  playlists: [{ id: uid(), name: 'Meine Musik', tracks: [] }],
  volume: 80,
  settings: DEFAULT_SETTINGS
})

function normalize(data: Library | null): Library {
  if (!data || !Array.isArray(data.playlists) || data.playlists.length === 0) return defaultLibrary()
  return {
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
        playlists: [...l.playlists, { id, name, tracks: [] }]
      }))
      return id
    },
    renamePlaylist: (id: string, name: string) =>
      update((l) => ({ ...l, playlists: l.playlists.map((p) => (p.id === id ? { ...p, name } : p)) })),
    updatePlaylist: (id: string, patch: Partial<Pick<Playlist, 'name' | 'description' | 'cover'>>) =>
      update((l) => ({ ...l, playlists: l.playlists.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
    updateTrack: (plId: string, index: number, patch: Partial<Track>) =>
      update((l) => ({
        ...l,
        playlists: l.playlists.map((p) =>
          p.id === plId ? { ...p, tracks: p.tracks.map((t, i) => (i === index ? { ...t, ...patch } : t)) } : p
        )
      })),
    removePlaylist: (id: string) =>
      update((l) => ({ ...l, playlists: l.playlists.filter((p) => p.id !== id) })),
    addTrack: (plId: string, track: Track) =>
      update((l) => ({
        ...l,
        playlists: l.playlists.map((p) => (p.id === plId ? { ...p, tracks: [...p.tracks, track] } : p))
      })),
    removeTrack: (plId: string, index: number) =>
      update((l) => ({
        ...l,
        playlists: l.playlists.map((p) =>
          p.id === plId ? { ...p, tracks: p.tracks.filter((_, i) => i !== index) } : p
        )
      }))
  }
}
