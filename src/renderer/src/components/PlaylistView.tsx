import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Download, Heart, ListPlus, Link, Music, Pause, Play, Plus, X } from 'lucide-react'
import type { Playlist, Track } from '../types'
import { useT } from '../lib/i18n'
import { artistUrl, openUrl, isSoundCloudSet, platform, SC_LINK } from '../lib/links'

export function SourceTag({ name }: { name: string }) {
  if (!name) return null
  return (
    <span className="source-tag" data-source={name} title={name}>
      {name === 'SoundCloud' ? (
        <svg width="16" height="8" viewBox="0 0 44 22" role="img" aria-label="SoundCloud" fill="currentColor">
          <path d="M22 2.2A11 11 0 0 1 38 12a5 5 0 1 1 1 10H22Z" />
          <path d="M1 15v4m3-7v9m3-10v10m3-13v13m3-15v15m3-16v16m3-17v17"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      ) : name}
    </span>
  )
}

interface Props {
  playlist: Playlist
  likedUrls: string[]
  onLike: (url: string) => void
  onDownload: (url: string) => void
  onChoosePlaylist: (track: Track, x: number, y: number) => void
  /** Index des laufenden Titels in dieser Playlist, sonst null. */
  currentIndex: number | null
  playing: boolean
  onOrganize?: () => void
  onPlayAll: () => void
  onPlayTrack: (index: number) => void
  importProgress: string | null
  onAddTrack: (url: string) => Promise<boolean>
  onRemoveTrack: (index: number) => void
  /** Rechtsklick auf das Cover eines Titels */
  onTrackContext: (index: number, x: number, y: number) => void
  /** Anzahl erfolgreich eingefügter Links */
  onImported: (count: number) => void
}

export default function PlaylistView({
  playlist, likedUrls, onLike, onDownload, onChoosePlaylist,
  currentIndex,
  playing,
  onOrganize,
  onPlayAll,
  onPlayTrack,
  onAddTrack,
  importProgress,
  onRemoveTrack,
  onTrackContext,
  onImported
}: Props) {
  const tr = useT()
  // Die Fortschrittsanzeige aktualisiert App häufig. Nur die Aktionen müssen aktuell bleiben.
  const handlers = { onPlayTrack, onRemoveTrack, onTrackContext, onChoosePlaylist, onLike, onDownload }
  const actions = useRef(handlers)
  useLayoutEffect(() => { actions.current = handlers })
  const [url, setUrl] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (): Promise<void> => {
    // Mehrere Links auf einmal sind erlaubt (getrennt durch Leerzeichen, Komma oder Zeilenumbruch)
    const links = url
      .split(/[\s,;]+/)
      .map((l) => l.trim())
      .filter(Boolean)
    const valid = Array.from(new Set(links.filter((l) => SC_LINK.test(l))))
    if (valid.length === 0) {
      const name = platform(links[0])
      setStatus(name && name !== 'SoundCloud' ? tr('unsupportedSource', { name }) : tr('badLink'))
      return
    }
    setBusy(true)
    setStatus(tr('loadingInfo'))
    let added = 0
    try {
      const failed = links.filter((link) => !SC_LINK.test(link))
      for (const link of valid) {
        try {
          if (await onAddTrack(link)) added++
        } catch {
          failed.push(link)
        }
      }
      setUrl(failed.join(' '))
      setStatus(failed.length ? tr('importFailed') : '')
    } finally {
      setBusy(false)
    }
    if (added > 0) onImported(added)
  }

  const favorites = playlist.id === 'favorites'
  const preview = url.trim().split(/[\s,;]+/, 1)[0]
  const source = preview ? platform(preview) : ''
  const isPlayingHere = playing && currentIndex !== null

  return (
    <div className="main-scroll">
      <div className="hero">
        <div className="hero-ic">
          {favorites ? <Heart className="like-heart" size={64} fill="currentColor" /> : playlist.cover ? <img src={playlist.cover} alt="" /> : <Music size={72} strokeWidth={1.25} />}
        </div>
        <div className="hero-text">
          <div className="kicker">{tr('playlistKicker')}</div>
          <h1 className="pl-title">{playlist.name}</h1>
          {playlist.description && <div className="pl-desc">{playlist.description}</div>}
          <div className="pl-meta">
            {playlist.sourceUrl && <SourceTag name={platform(playlist.sourceUrl)} />}
            {playlist.tracks.length === 1 ? tr('tracksOne', { n: 1 }) : tr('tracksMany', { n: playlist.tracks.length })}
          </div>
        </div>
      </div>

      <div className="addrow">
        <button
          className="play-big" disabled={!playlist.tracks.length}
          onClick={onPlayAll}
          aria-label={isPlayingHere ? tr('pause') : tr('play')}
          title={isPlayingHere ? tr('pause') : tr('play')}
        >
          {isPlayingHere ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
        </button>
        {!favorites && <>
        <div className="url-wrap">
          <Link className="url-ic" size={18} strokeWidth={1.75} />
          <SourceTag name={source} />
          <input
            className="url-input"
            value={url}
            placeholder={tr('urlPlaceholder')}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Enter' && !busy) void submit()
            }}
          />
        </div>
        <button className="add-btn" onClick={() => void submit()} disabled={busy}>
          <Plus size={16} strokeWidth={2} />
          <span>{tr('add')}</span>
        </button>
        </>}
        {(importProgress || status) && <span className="status" role="status">{importProgress || status}</span>}
      </div>

      {onOrganize && playlist.tracks.length > 0 && <button className="organize-open" type="button" onClick={onOrganize}>
        <ListPlus size={16}/> {tr('organizePlaylist')}
      </button>}
      <TrackList playlist={playlist} likedUrls={likedUrls} currentIndex={currentIndex}
        playing={playing} actions={actions} />
    </div>
  )
}

type TrackActions = Pick<Props, 'onPlayTrack' | 'onRemoveTrack' | 'onTrackContext' | 'onChoosePlaylist' | 'onLike' | 'onDownload'>
type ListProps = Pick<Props, 'playlist' | 'likedUrls' | 'currentIndex' | 'playing'> & {
  actions: { readonly current: TrackActions }
}

const TrackList = memo(function TrackList({ playlist, likedUrls, currentIndex, playing, actions }: ListProps) {
  const tr = useT()
  const likes = useMemo(() => new Set(likedUrls), [likedUrls])
  const tags = useMemo(() => playlist.tracks.map((track) => ({
    name: platform(track.url),
    canDownload: SC_LINK.test(track.url) && !isSoundCloudSet(track.url),
    kind: track.fromSet || isSoundCloudSet(track.url) ? 'PLAYLIST' : 'SONG'
  })), [playlist.tracks])

  return (
    <div className="tracks">
      {playlist.tracks.length === 0 && <div className="empty">{tr(playlist.id === 'favorites' ? 'emptyFavorites' : 'emptyPlaylist')}</div>}
      {playlist.tracks.map((track, i) => {
        const liked = likes.has(track.url)
        const { name, kind, canDownload } = tags[i]
        const cur = currentIndex === i
        const cover = track.cover || track.thumb
        return (
          <div key={`${track.url}-${i}`} className={`row glass-track${cur ? ' cur' : ''}`} onDoubleClick={(event) => {
            if (!(event.target as Element).closest('.track-actions, .t-artist')) actions.current.onPlayTrack(i)
          }} onContextMenu={(e) => {
            e.preventDefault()
            e.stopPropagation()
            actions.current.onTrackContext(i, e.clientX, e.clientY)
          }}>
            <div className="num">
              {cur && playing ? (
                <span className="eq">
                  <i />
                  <i />
                  <i />
                </span>
              ) : (
                i + 1
              )}
            </div>
            <div
              className="cover-wrap"
              title={playlist.id === 'favorites' ? undefined : tr('ctxChangeCover')}
            >
              {cover ? (
                <img className="cover" src={cover} alt="" loading="lazy" />
              ) : (
                <div className="cover ph">
                  <Music size={20} strokeWidth={1.75} />
                </div>
              )}
            </div>
            <div className="tt">
              <button
                className="t-link t-title"
                onClick={(e) => {
                  if (e.detail === 0) actions.current.onPlayTrack(i)
                }}
              >
                {track.title}
              </button>
              <div className="track-meta">
                <button
                  className="t-link t-artist"
                  onClick={(e) => {
                    e.stopPropagation()
                    openUrl(artistUrl(track.url) ?? track.url)
                  }}
                >
                  {track.artist || name}
                </button>
                <span className="kind-tag">{kind}</span>
                <SourceTag name={name} />
                {liked && playlist.id !== 'favorites' && (
                  <span className="source-tag like-heart" title={tr('favorites')}><Heart size={10} fill="currentColor" /></span>
                )}
              </div>
            </div>
            <div className="track-actions" onClick={(e) => e.stopPropagation()}>
              <button className="icon-btn" aria-pressed={liked} title={tr(liked ? 'unlikeTrack' : 'likeTrack')}
                aria-label={tr('likeTrack')} onClick={() => actions.current.onLike(track.url)}>
                <Heart size={16} fill={liked ? 'currentColor' : 'none'} />
              </button>
              <button className="icon-btn" title={tr('addToList')} aria-label={tr('addToList')}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect()
                  actions.current.onChoosePlaylist(track, rect.left, rect.bottom)
                }}>
                <ListPlus size={18} />
              </button>
              {canDownload && (
                <button className="icon-btn track-download" title={tr('downloadTrack')} aria-label={tr('downloadTrack')}
                  onClick={() => actions.current.onDownload(track.url)}>
                  <Download size={12} strokeWidth={1.5} absoluteStrokeWidth aria-hidden="true" />
                </button>
              )}
              {playlist.id !== 'favorites' && <button
                className="icon-btn row-del"
                title={tr('removeTrack')}
                aria-label={tr('removeTrack')}
                onClick={(e) => {
                  e.stopPropagation()
                  actions.current.onRemoveTrack(i)
                }}
              >
                <X size={16} strokeWidth={1.75} />
              </button>}
            </div>
          </div>
        )
      })}
    </div>
  )
})
