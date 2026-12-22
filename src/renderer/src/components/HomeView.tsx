import { useMemo } from 'react'
import { MessageCircle, Music, Play, Search } from 'lucide-react'
import type { Playlist, TrackRef } from '../types'
import { useT } from '../lib/i18n'
import { LATEST } from '../lib/changelog'
import { openUrl } from '../lib/links'
import { ChangelogContent } from './ChangelogModal'

interface Props {
  playlists: Playlist[]
  history: TrackRef[]
  onSearch: () => void
  onPlay: (plId: string, index: number) => void
  onSelect: (id: string) => void
  onContext: (id: string, x: number, y: number) => void
}

export default function HomeView({ playlists, history, onSearch, onPlay, onSelect, onContext }: Props) {
  const t = useT()
  const recent = useMemo(
    () => [...playlists].sort((a, b) => (b.modifiedAt ?? 0) - (a.modifiedAt ?? 0)),
    [playlists]
  )
  const listened = useMemo(() => history.flatMap((entry) => {
    const playlist = playlists.find((item) => item.id === entry.plId) ?? playlists.find((p) => p.tracks.some((t) => t.url === entry.url))
    const index = playlist?.tracks.findIndex((track) => track.url === entry.url) ?? -1
    return playlist && index >= 0 ? [{ playlist, index, track: playlist.tracks[index] }] : []
  }).slice(0, 6), [history, playlists])
  return (
    <div className="main-scroll home">
      <div className="home-heading">
        <h1>{t('yourPlaylists')}</h1>
        <div className="home-actions">
          <button className="icon-btn" onClick={onSearch} title={t('trackSearch') + ' (Ctrl+K)'} aria-label={t('trackSearch')}><Search size={18} /></button>
        <button className="discord-btn" onClick={() => openUrl('https://discord.gg/vYraAw9NqH')}>
          <MessageCircle size={14} /> Discord
        </button>
        </div>
      </div>
      <div className="home-grid">
        {recent.map((p) => {
          const cover = p.cover || p.tracks[0]?.cover || p.tracks[0]?.thumb
          const n = p.tracks.length
          return (
            <button key={p.id} className="home-tile" onClick={() => onSelect(p.id)}
              onContextMenu={(e) => {
                e.preventDefault()
                onContext(p.id, e.clientX, e.clientY)
              }}>
              <span className="home-art">
                {cover ? <img src={cover} loading="lazy" alt="" /> : <Music size="38%" strokeWidth={1.4} />}
              </span>
              <strong title={p.name}>{p.name}</strong>
              <span className="pl-count">{t(n === 1 ? 'tracksOne' : 'tracksMany', { n })}</span>
            </button>
          )
        })}
      </div>
      {listened.length > 0 && (
        <section className="home-history">
          <h2>{t('recentlyPlayed')}</h2>
          <ul className="browser-list">
            {listened.map(({ playlist, index, track }) => (
              <li key={track.url}>
                <button className="browser-track" onClick={() => onPlay(playlist.id, index)}>
                  <Play size={16} /><span><strong>{track.title}</strong><small>{track.artist}</small></span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <h2 className="home-news">{t('newsHeading')}</h2>
      <section className="modal changelog home-log">
        <ChangelogContent entry={LATEST} inline />
      </section>
    </div>
  )
}
