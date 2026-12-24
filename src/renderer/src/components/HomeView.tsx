import { useMemo } from 'react'
import { ArrowUpRight, AudioLines, Clock3, Cloud, Headphones, MessageCircle, Music, Play, Search } from 'lucide-react'
import type { ListeningAnalytics, Playlist, TrackRef } from '../types'
import { useLang, useT } from '../lib/i18n'
import { LATEST } from '../lib/changelog'
import { openUrl } from '../lib/links'
import { ChangelogContent } from './ChangelogModal'

interface Props {
  playlists: Playlist[]
  history: TrackRef[]
  analytics: ListeningAnalytics
  onSearch: () => void
  onHistory: () => void
  onPlay: (plId: string, index: number) => void
  onSelect: (id: string) => void
  onContext: (id: string, x: number, y: number) => void
}

export default function HomeView({ playlists, history, analytics, onSearch, onHistory, onPlay, onSelect, onContext }: Props) {
  const t = useT()
  const lang = useLang()
  const topTrack = useMemo(() => {
    let best: ListeningAnalytics['tracks'][string] | undefined
    for (const track of Object.values(analytics.tracks)) {
      if (!best || track.ms > best.ms) best = track
    }
    return best
  }, [analytics.tracks])
  const usageMinutes = Math.floor(analytics.usageMs / 60_000)
  const hours = Math.floor(usageMinutes / 60)
  const minutes = usageMinutes % 60
  const formatMinutes = (n: number) => new Intl.NumberFormat(lang, { style: 'unit', unit: 'minute', unitDisplay: 'short' }).format(n)
  const usage = hours ? new Intl.NumberFormat(lang, { style: 'unit', unit: 'hour', unitDisplay: 'short' }).format(hours) + ' ' + formatMinutes(minutes) : formatMinutes(minutes)
  const recent = useMemo(
    () => playlists.filter((p) => p.id !== 'favorites').sort((a, b) => (b.modifiedAt ?? 0) - (a.modifiedAt ?? 0)),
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
            <button key={p.id} className="home-tile glass-track" onClick={() => onSelect(p.id)}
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
      <section className="home-history">
        <div className="history-heading"><h2>{t('recentlyPlayed')}</h2><button className="browser-clear" type="button" onClick={onHistory}>{t('historyTitle')}</button></div>
        <ul className="home-history-list">
          {listened.map(({ playlist, index, track }) => (
            <li key={track.url}>
              <button className="home-history-track glass-track" onDoubleClick={() => onPlay(playlist.id, index)}
                onClick={(event) => { if (event.detail === 0) onPlay(playlist.id, index) }}>
                <span className="home-history-art" aria-hidden="true">
                  {track.cover || track.thumb ? <img src={track.cover || track.thumb} alt="" loading="lazy" /> : <Music size={16} />}
                </span>
                <span className="home-history-meta">
                  <strong title={track.title}>{track.title}</strong>
                  {track.artist && <small>{track.artist}</small>}
                </span>
                <Play className="home-history-play" size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="home-analytics" aria-labelledby="home-analytics-title">
        <h2 id="home-analytics-title">Analytics</h2>
        <dl className="home-analytics-grid">
          <div className="home-stat">
            <dt><Clock3 size={15} aria-hidden="true" />{t('analyticsUsage')}</dt>
            <dd>{usage}</dd>
          </div>
          <div className="home-stat">
            <dt><AudioLines size={15} aria-hidden="true" />{t('analyticsTopTrack')}</dt>
            <dd title={topTrack?.title}>{topTrack?.title ?? '—'}</dd>
            {topTrack?.artist && <dd className="home-stat-artist">{topTrack.artist}</dd>}
          </div>
          <div className="home-stat">
            <dt><Headphones size={15} aria-hidden="true" />{t('analyticsMusic')}</dt>
            <dd>{new Intl.NumberFormat(lang).format(Math.floor(analytics.musicMs / 60_000))}</dd>
          </div>
        </dl>
      </section>
      <h2 className="home-news">{t('newsHeading')}</h2>
      <section className="changelog home-log">
        <ChangelogContent entry={LATEST} inline />
      </section>
      <button className="home-profile glass-track" onClick={() => openUrl("https://soundcloud.com/kuscheltierfriedhof")}>
        <span className="home-profile-icon"><Cloud size={19} aria-hidden="true" /></span>
        <span className="home-profile-text">
          <strong>Check my music out</strong>
          <small>soundcloud.com/kuscheltierfriedhof</small>
        </span>
        <ArrowUpRight className="home-profile-arrow" size={17} aria-hidden="true" />
      </button>
    </div>
  )
}
