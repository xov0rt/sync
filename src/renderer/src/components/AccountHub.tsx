import { ArrowUpRight, Heart, LibraryBig, Music2 } from 'lucide-react'
import Account from './Account'
import SoundCloudAccount from './SoundCloudAccount'
import type { useLibrary } from '../hooks/useLibrary'
import type { useConnectedLikes } from '../hooks/useConnectedLikes'
import type { Language } from '../types'

interface Props {
  library: ReturnType<typeof useLibrary>
  lang: Language
  soundCloud: ReturnType<typeof useConnectedLikes>
  onOpenPlaylist: (id: string) => void
}

export default function AccountHub({ library, lang, soundCloud, onOpenPlaylist }: Props) {
  const de = lang === 'de'
  const { playlists, likedUrls } = library
  const tracks = new Set(playlists.flatMap(playlist => playlist.tracks.map(track => track.url)))
  const recent = [...playlists].sort((a,b) => (b.modifiedAt ?? 0) - (a.modifiedAt ?? 0)).slice(0,4)
  const number = new Intl.NumberFormat(lang)

  return (
    <div className="main-scroll account-hub">
      <h1 className="set-title">{de ? 'Dein Konto' : 'Your account'}</h1>
      <div className="account-hub-grid">
        <div className="account-connections">
          <Account library={library} lang={lang} />
          <SoundCloudAccount de={de} account={soundCloud} />
        </div>
        <section className="set-card account-library">
          <h2>{de ? 'Deine Bibliothek' : 'Your library'}</h2>
          <div className="account-stats">
            <div><LibraryBig size={18} /><strong>{number.format(playlists.length)}</strong><span>Playlists</span></div>
            <div><Music2 size={18} /><strong>{number.format(tracks.size)}</strong><span>{de ? 'Titel' : 'Tracks'}</span></div>
            <button type="button" className="glass-track" onClick={() => onOpenPlaylist('favorites')}>
              <Heart size={18} /><strong>{number.format(new Set(likedUrls).size)}</strong><span>{de ? 'Favoriten' : 'Favorites'}</span>
            </button>
          </div>
          {recent.length > 0 && <>
            <h3>{de ? 'Deine Playlists' : 'Your playlists'}</h3>
            <div className="account-playlists">
              {recent.map(playlist => (
                <button key={playlist.id} type="button" className="glass-track" onClick={() => onOpenPlaylist(playlist.id)}>
                  {playlist.cover ? <img src={playlist.cover} alt="" /> : <Music2 size={17} aria-hidden="true" />}
                  <span>{playlist.name}</span><ArrowUpRight size={16} aria-hidden="true" />
                </button>
              ))}
            </div>
          </>}
        </section>
      </div>
    </div>
  )
}
