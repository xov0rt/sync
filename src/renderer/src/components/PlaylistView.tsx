import { useState } from 'react'
import { Link, Music, Pause, Play, Plus, X } from 'lucide-react'
import type { Playlist } from '../types'
import { useT } from '../lib/i18n'
import { artistUrl, openUrl } from '../lib/links'

const SC_LINK = /^https:\/\/(www\.|m\.)?soundcloud\.com\/\S+$/i

interface Props {
  playlist: Playlist
  /** Index des laufenden Titels in dieser Playlist, sonst null. */
  currentIndex: number | null
  playing: boolean
  onPlayAll: () => void
  onPlayTrack: (index: number) => void
  onAddTrack: (url: string) => Promise<void>
  onRemoveTrack: (index: number) => void
  /** Rechtsklick auf das Cover eines Titels */
  onTrackContext: (index: number, x: number, y: number) => void
}

export default function PlaylistView({
  playlist,
  currentIndex,
  playing,
  onPlayAll,
  onPlayTrack,
  onAddTrack,
  onRemoveTrack,
  onTrackContext
}: Props) {
  const tr = useT()
  const [url, setUrl] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (): Promise<void> => {
    const link = url.trim()
    if (!SC_LINK.test(link)) {
      setStatus(tr('badLink'))
      return
    }
    setBusy(true)
    setStatus(tr('loadingInfo'))
    try {
      await onAddTrack(link)
      setUrl('')
      setStatus('')
    } finally {
      setBusy(false)
    }
  }

  const isPlayingHere = playing && currentIndex !== null

  return (
    <div className="main-scroll">
      <div className="hero">
        <div className="hero-ic">
          {playlist.cover ? <img src={playlist.cover} alt="" /> : <Music size={72} strokeWidth={1.25} />}
        </div>
        <div className="hero-text">
          <div className="kicker">{tr('playlistKicker')}</div>
          <h1 className="pl-title">{playlist.name}</h1>
          {playlist.description && <div className="pl-desc">{playlist.description}</div>}
          <div className="pl-meta">
            {playlist.tracks.length === 1 ? tr('tracksOne', { n: 1 }) : tr('tracksMany', { n: playlist.tracks.length })}
          </div>
        </div>
      </div>

      <div className="addrow">
        <button
          className="play-big"
          onClick={onPlayAll}
          aria-label={isPlayingHere ? tr('pause') : tr('play')}
          title={isPlayingHere ? tr('pause') : tr('play')}
        >
          {isPlayingHere ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
        </button>
        <div className="url-wrap">
          <Link className="url-ic" size={18} strokeWidth={1.75} />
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
        {status && <span className="status">{status}</span>}
      </div>

      <div className="tracks">
        {playlist.tracks.length === 0 && <div className="empty">{tr('emptyPlaylist')}</div>}
        {playlist.tracks.map((track, i) => {
          const cur = currentIndex === i
          const cover = track.cover || track.thumb
          return (
            <div key={`${track.url}-${i}`} className={`row${cur ? ' cur' : ''}`} onClick={() => onPlayTrack(i)}>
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
                title={tr('ctxChangeCover')}
                onContextMenu={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  onTrackContext(i, e.clientX, e.clientY)
                }}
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
                    e.stopPropagation()
                    openUrl(track.url)
                  }}
                >
                  {track.title}
                </button>
                <button
                  className="t-link t-artist"
                  onClick={(e) => {
                    e.stopPropagation()
                    openUrl(artistUrl(track.url) ?? track.url)
                  }}
                >
                  {track.artist || 'SoundCloud'}
                </button>
              </div>
              <button
                className="icon-btn row-del"
                title={tr('removeTrack')}
                aria-label={tr('removeTrack')}
                onClick={(e) => {
                  e.stopPropagation()
                  onRemoveTrack(i)
                }}
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
