import { useEffect } from 'react'
import { ExternalLink, Heart, Music, Pause, Play, RefreshCw } from 'lucide-react'
import { useLang, useT } from '../lib/i18n'
import { SourceTag } from './PlaylistView'
import { artistUrl, openUrl } from '../lib/links'
import type { useConnectedLikes } from '../hooks/useConnectedLikes'

interface Props {
  account: ReturnType<typeof useConnectedLikes>
  currentIndex: number | null
  playing: boolean
  onPlay: (index: number) => void
  onToggle: () => void
  onOpenAccount: () => void
}

export default function SoundCloudLikesView({account, currentIndex, playing, onPlay, onToggle, onOpenAccount}: Props) {
  const t = useT()
  const de = useLang() === 'de'

  const connected = account.signedIn && account.page?.connected ? account.page : null
  const shownTracks = connected?.tracks ?? []

  useEffect(() => {
    if (account.signedIn && !connected?.tracks.length) void account.refresh()
  }, [account.signedIn])

  const accountError = account.error === '503'
    ? (de ? 'Die SoundCloud-Anbindung ist noch nicht konfiguriert.' : 'The SoundCloud connection is not configured.')
    : account.error === '412' ? (de ? 'Bitte verbinde SoundCloud erneut.' : 'Please reconnect SoundCloud.')
    : account.error === '409' ? (de ? 'Die Sitzung wird gerade aktualisiert. Bitte erneut versuchen.' : 'The connection is being refreshed. Try again.')
    : account.error === '429' ? (de ? 'SoundCloud begrenzt gerade Anfragen. Bitte später erneut versuchen.' : 'SoundCloud is rate limiting requests. Try again later.')
    : (de ? 'SoundCloud konnte nicht verbunden oder geladen werden.' : 'Could not connect to SoundCloud or load likes.')


  return (
    <div className="main-scroll cloud-likes-view">
      <div className="hero">
        <div className="hero-ic"><Heart className="like-heart" size={64} fill="currentColor" aria-hidden="true" /></div>
        <div className="hero-text">
          <div className="kicker"><SourceTag name="SoundCloud" /></div>
          <h1 className="pl-title">SoundCloud Likes</h1>
          {connected && <div className="pl-meta">{connected.name} · {t(shownTracks.length === 1 ? 'tracksOne' : 'tracksMany',{n:shownTracks.length})}</div>}
        </div>
      </div>
      {!connected && !account.busy && <div className="cloud-likes-connect-hint">
        <p className="set-hint">{de ? 'Verbinde SoundCloud in deinem Account, um deine Likes hier zu sehen.' : 'Connect SoundCloud in your account to see your likes here.'}</p>
        <button type="button" className="modal-ok" onClick={onOpenAccount}>{de ? 'Zum Account' : 'Open account'}</button>
      </div>}
      {connected && <div className="addrow">
        <button type="button" className="play-big" disabled={!shownTracks.length}
          onClick={() => currentIndex === null ? onPlay(0) : onToggle()}
          title={t(currentIndex !== null && playing ? 'pause' : 'play')}
          aria-label={t(currentIndex !== null && playing ? 'pause' : 'play')}>
          {currentIndex !== null && playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
        </button>
        <button type="button" className="play-big" disabled={account.busy} onClick={() => void account.refresh()} title={t('cloudLikesRefresh')} aria-label={t('cloudLikesRefresh')}>
          <RefreshCw size={19} />
        </button>
      </div>}
      {account.busy && <p className="set-hint" role="status">{t('loadingInfo')}</p>}
      {account.error && <p className="set-hint" role="status">{accountError}</p>}
      {connected && !account.busy && !account.error && !shownTracks.length && <p className="empty" role="status">
        {de ? 'SoundCloud hat für dieses Konto keine Titel zurückgegeben.' : 'SoundCloud returned no tracks for this account.'}
      </p>}
        {connected?.cursor && <button type="button" className="cloud-likes-source" disabled={account.busy}
          onClick={() => void account.refresh(connected.cursor!)}>{de ? 'Weitere Titel laden' : 'Load more tracks'}</button>}
        <div className="tracks" aria-label="SoundCloud Likes">
          {shownTracks.map((track,index) => (
            <div key={track.url} className={'row glass-track cloud-liked-row' + (currentIndex === index ? ' cur' : '')}
              onDoubleClick={(event) => {
                if (!(event.target as Element).closest('.track-actions, .t-artist')) onPlay(index)
              }}>
              <div className="num">{index+1}</div>
              <div className="cover-wrap">
                {track.thumb ? <img className="cover" src={track.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" />
                  : <div className="cover ph"><Music size={20} aria-hidden="true"/></div>}
              </div>
              <div className="tt">
                <button className="t-link t-title" type="button" onClick={(event) => { if (event.detail === 0) onPlay(index) }}>{track.title}</button>
                <div className="track-meta">
                  <button className="t-link t-artist" type="button" onClick={() => openUrl(artistUrl(track.url) ?? track.url)}>{track.artist || 'SoundCloud'}</button>
                  <span className="kind-tag">SONG</span>
                  <SourceTag name="SoundCloud" />
                </div>
              </div>
              <div className="track-actions cloud-liked-actions">
                <button className="icon-btn" type="button" onClick={() => openUrl(track.url)} title={t('openSong')} aria-label={t('openSong')}>
                  <ExternalLink size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
    </div>
  )
}
