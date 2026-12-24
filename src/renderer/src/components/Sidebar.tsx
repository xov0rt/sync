import { useRef, useState } from 'react'
import { Cloud, Heart, Library, Music, Plus, Trash2 } from 'lucide-react'
import { SOUNDCLOUD_LIKES_ID } from '../lib/soundcloudLikes'
import type { Playlist } from '../types'
import { useT } from '../lib/i18n'

interface Props {
  favorites: Playlist
  playlists: Playlist[]
  activeId: string
  onSelect: (id: string) => void
  onAdd: () => string
  onRename: (id: string, name: string) => void
  onRemove: (id: string) => void
  /** Rechtsklick auf eine Playlist */
  onContext: (id: string, x: number, y: number) => void
  /** Rechtsklick auf freien Platz in der Bibliothek */
  onEmptyContext: (x: number, y: number) => void
}

export default function Sidebar({ favorites, playlists, activeId, onSelect, onAdd, onRename, onRemove, onContext, onEmptyContext }: Props) {
  const t = useT()
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const cancelled = useRef(false)

  const startEdit = (p: Playlist): void => {
    cancelled.current = false
    setEditing(p.id)
    setDraft(p.name)
  }

  const commit = (): void => {
    if (cancelled.current) {
      cancelled.current = false
      return
    }
    const name = draft.trim()
    if (editing && name) onRename(editing, name)
    setEditing(null)
  }

  const addPlaylist = (): void => {
    const id = onAdd()
    cancelled.current = false
    setEditing(id)
    setDraft(t('newPlaylistName'))
  }

  const tile = (p: Playlist) =>
    p.cover ? (
      <img className="pl-ic pl-cover" src={p.cover} alt="" />
    ) : (
      <div className="pl-ic">
        <Music size={20} strokeWidth={1.75} />
      </div>
    )

  return (
    <aside
      className="panel sidebar"
      onContextMenu={(e) => {
        e.preventDefault()
        onEmptyContext(e.clientX, e.clientY)
      }}
    >
      <div className="lib-head">
        <span className="lib-title">
          <Library size={18} strokeWidth={1.75} />
          {t('library')}
        </span>
        <button className="icon-btn add-pl" onClick={addPlaylist} title={t('newPlaylistName')} aria-label={t('newPlaylistName')}>
          <Plus size={18} strokeWidth={2} />
        </button>
      </div>

      <nav className="pl-list">
        <button className={activeId === favorites.id ? 'pl active' : 'pl'} onClick={() => onSelect(favorites.id)}>
          <span className="pl-ic"><Heart className="like-heart" size={18} fill="currentColor" /></span>
          <span className="pl-text">
            <span className="pl-name">{favorites.name}</span>
            <span className="pl-count">{t(favorites.tracks.length === 1 ? 'tracksOne' : 'tracksMany', { n: favorites.tracks.length })}</span>
          </span>
        </button>
        <button type="button" className={activeId === SOUNDCLOUD_LIKES_ID ? 'pl active' : 'pl'} onClick={() => onSelect(SOUNDCLOUD_LIKES_ID)}>
          <span className="pl-ic cloud-likes-icon"><Cloud size={19} aria-hidden="true"/></span>
          <span className="pl-text"><span className="pl-name">SoundCloud Likes</span></span>
        </button>
        {playlists.map((p) => (
          <div
            key={p.id}
            className={`pl${p.id === activeId ? ' active' : ''}`}
            onClick={() => onSelect(p.id)}
            onDoubleClick={() => startEdit(p)}
            onContextMenu={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onContext(p.id, e.clientX, e.clientY)
            }}
          >
            {tile(p)}
            {editing === p.id ? (
              <input
                className="pl-input"
                autoFocus
                value={draft}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  e.stopPropagation()
                  if (e.key === 'Enter') e.currentTarget.blur()
                  if (e.key === 'Escape') {
                    cancelled.current = true
                    setEditing(null)
                  }
                }}
              />
            ) : (
              <>
                <div className="pl-text">
                  <div className="pl-name">{p.name}</div>
                  <div className="pl-count">
                    {p.tracks.length === 1 ? t('tracksOne', { n: 1 }) : t('tracksMany', { n: p.tracks.length })}
                  </div>
                </div>
                {playlists.length > 1 && (
                  <button
                    className="icon-btn pl-del"
                    title={t('deletePlaylist')}
                    aria-label={t('deletePlaylist')}
                    onClick={(e) => {
                      e.stopPropagation()
                      onRemove(p.id)
                    }}
                  >
                    <Trash2 size={16} strokeWidth={1.75} />
                  </button>
                )}
              </>
            )}
          </div>
        ))}
      </nav>
    </aside>
  )
}
