import { useEffect, useMemo, useRef, useState } from 'react'
import { ListPlus, Play, X } from 'lucide-react'
import type { Playlist, TrackRef } from '../types'
import { useT } from '../lib/i18n'

interface Props {
  mode: 'search' | 'queue'
  playlists: Playlist[]
  queue: (TrackRef & { id: number })[]
  onPlay: (plId: string, index: number) => void
  onQueue: (track: TrackRef) => void
  onRemove: (id: number) => void
  onClose: () => void
}

export default function TrackBrowser({ mode, playlists, queue, onPlay, onQueue, onRemove, onClose }: Props) {
  const t = useT()
  const [query, setQuery] = useState('')
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (mode === 'queue') closeRef.current?.focus()
  }, [mode])
  const results = useMemo(() => {
    if (mode === 'queue') return queue.flatMap((entry) => {
      const playlist = playlists.find((p) => p.id === entry.plId)
      const index = playlist?.tracks.findIndex((track) => track.url === entry.url) ?? -1
      return playlist && index >= 0 ? [{ key: entry.id, queueId: entry.id, playlist, index }] : []
    })
    const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean)
    const matches: { key: string; queueId?: number; playlist: Playlist; index: number }[] = []
    if (!terms.length) return matches
    for (const playlist of playlists) {
      for (const [index, track] of playlist.tracks.entries()) {
        const name = (track.title + ' ' + track.artist).toLocaleLowerCase()
        if (terms.every((term) => name.includes(term))) matches.push({ key: playlist.id + ':' + index, playlist, index })
        if (matches.length === 60) return matches
      }
    }
    return matches
  }, [mode, query, playlists, queue])

  const play = (result: typeof results[number]) => {
    if (result.queueId !== undefined) onRemove(result.queueId)
    onPlay(result.playlist.id, result.index)
    onClose()
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal track-browser" role="dialog" aria-modal="true" aria-labelledby="track-browser-title"
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }}>
        <button ref={closeRef} className="modal-x" onClick={onClose} aria-label={t('close')}><X size={18} /></button>
        <h2 id="track-browser-title">{t(mode === 'search' ? 'trackSearch' : 'playQueue')}</h2>
        {mode === 'search' && (
          <label className="field">
            <input autoFocus type="search" value={query} aria-label={t('searchPlaceholder')} placeholder={t('searchPlaceholder')}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) play(results[0]) }} />
          </label>
        )}
        {results.length === 0 && (mode === 'queue' || query.trim()) && (
          <p className="set-hint">{t(mode === 'search' ? 'searchEmpty' : 'queueEmpty')}</p>
        )}
        <ul className="browser-list">
          {results.map((result) => {
            const { playlist, index, queueId } = result
            const track = playlist.tracks[index]
            return (
              <li key={result.key}>
                <button className="browser-track" onClick={() => play(result)}>
                  <Play size={16} /><span><strong>{track.title}</strong><small>{track.artist} · {playlist.name}</small></span>
                </button>
                {queueId !== undefined ? (
                  <button className="icon-btn" onClick={() => onRemove(queueId)} aria-label={t('removeTrack')} title={t('removeTrack')}><X size={16} /></button>
                ) : (
                  <button className="icon-btn" onClick={() => onQueue({ plId: playlist.id, url: track.url })}
                    aria-label={t('playNextTrack')} title={t('playNextTrack')}><ListPlus size={16} /></button>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
