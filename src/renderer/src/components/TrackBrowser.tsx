import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, GripVertical, ListPlus, Play, X } from 'lucide-react'
import type { Playlist, TrackRef } from '../types'
import { useLang, useT } from '../lib/i18n'

interface Props {
  mode: 'search' | 'queue' | 'history'
  playlists: Playlist[]
  queue: (TrackRef & { id: number })[]
  onPlay: (plId: string, index: number) => void
  onQueue: (track: TrackRef) => void
  onRemove: (id: number) => void
  onMove: (id: number, index: number) => void
  onClear: () => void
  history: (TrackRef & { playedAt: number })[]
  onClose: () => void
}

export default function TrackBrowser({ mode, playlists, queue, onPlay, onQueue, onRemove, onMove, onClear, history, onClose }: Props) {
  const t = useT()
  const lang = useLang()
  const [period, setPeriod] = useState('historyAll')
  const dragged = useRef<number | null>(null)
  const [query, setQuery] = useState('')
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (mode !== 'search') closeRef.current?.focus()
  }, [mode])
  const results = useMemo<{ key: string | number; queueId?: number; playlist: Playlist; index: number; playedAt?: number }[]>(() => {
    if (mode === 'queue') return queue.flatMap((entry) => {
      const playlist = playlists.find((p) => p.id === entry.plId)
      const index = playlist?.tracks.findIndex((track) => track.url === entry.url) ?? -1
      return playlist && index >= 0 ? [{ key: entry.id, queueId: entry.id, playlist, index }] : []
    })
    if (mode === 'history') {
      const now = new Date()
      const cutoff = period === 'historyToday' ? new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime()
        : period === 'historyWeek' ? now.getTime() - 7 * 86400000
        : period === 'historyMonth' ? now.getTime() - 30 * 86400000 : 0
      return history.flatMap((entry, order) => {
        if (entry.playedAt < cutoff) return []
        const playlist = playlists.find(p => p.id === entry.plId && p.tracks.some(t => t.url === entry.url))
          ?? playlists.find(p => p.tracks.some(t => t.url === entry.url))
        const index = playlist?.tracks.findIndex(t => t.url === entry.url) ?? -1
        return playlist && index >= 0 ? [{ key:order,playlist,index,playedAt:entry.playedAt }] : []
      })
    }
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
  }, [mode, query, playlists, queue, period, history])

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
        <h2 id="track-browser-title">{t(mode === 'search' ? 'trackSearch' : mode === 'history' ? 'historyTitle' : 'playQueue')}</h2>
        {mode === 'search' && (
          <label className="field">
            <input autoFocus type="search" value={query} aria-label={t('searchPlaceholder')} placeholder={t('searchPlaceholder')}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) play(results[0]) }} />
          </label>
        )}
        {mode === 'history' && <div className="seg browser-filters">
          {(['historyAll','historyToday','historyWeek','historyMonth'] as const).map(key =>
            <button type="button" className={period === key ? 'on' : ''} key={key} aria-pressed={period === key}
              onClick={() => setPeriod(key)}>{t(key)}</button>)}
        </div>}
        {mode === 'queue' && queue.length > 0 && <button className="browser-clear" type="button" onClick={onClear}>{t('clearQueue')}</button>}
        {results.length === 0 && (mode !== 'search' || query.trim()) && (
          <p className="set-hint">{t(mode === 'search' ? 'searchEmpty' : mode === 'history' ? 'historyEmpty' : 'queueEmpty')}</p>
        )}
        <ul className="browser-list">
          {results.map((result) => {
            const { playlist, index, queueId } = result
            const track = playlist.tracks[index]
            const queueIndex = queueId === undefined ? -1 : queue.findIndex(entry => entry.id === queueId)
            return (
              <li key={result.key} onDragOver={event => {
                if (queueIndex >= 0 && dragged.current !== null) event.preventDefault()
              }} onDrop={event => {
                if (queueIndex < 0 || dragged.current === null) return
                event.preventDefault()
                onMove(dragged.current,queueIndex)
                dragged.current = null
              }}>
                {queueId !== undefined && <span className="organizer-grip" draggable onDragStart={event => {
                  dragged.current = queueId
                  event.dataTransfer.setData('text/plain',String(queueId))
                  event.dataTransfer.effectAllowed = 'move'
                }} onDragEnd={() => { dragged.current = null }}><GripVertical size={16} aria-hidden="true"/></span>}
                <button className="browser-track" onDoubleClick={() => play(result)}
                  onClick={(event) => { if (event.detail === 0) play(result) }}>
                  <Play size={16} /><span><strong>{track.title}</strong><small>{track.artist} · {result.playedAt ? new Date(result.playedAt).toLocaleString(lang,{dateStyle:'short',timeStyle:'short'}) : playlist.name}</small></span>
                </button>
                {queueId !== undefined ? (
                  <>
                    <button className="icon-btn" type="button" disabled={queueIndex <= 0} onClick={() => onMove(queueId,queueIndex-1)} aria-label={t('queueMoveUp')} title={t('queueMoveUp')}><ArrowUp size={16}/></button>
                    <button className="icon-btn" type="button" disabled={queueIndex >= queue.length-1} onClick={() => onMove(queueId,queueIndex+1)} aria-label={t('queueMoveDown')} title={t('queueMoveDown')}><ArrowDown size={16}/></button>
                    <button className="icon-btn" onClick={() => onRemove(queueId)} aria-label={t('removeTrack')} title={t('removeTrack')}><X size={16} /></button>
                  </>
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
