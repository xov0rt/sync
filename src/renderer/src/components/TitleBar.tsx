import { currentProfile } from '../../../../docs/app/account.js'
import { useEffect, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { CircleHelp, House, Library, Copy, ChevronsDown, Minus, Palette, Settings as SettingsIcon, Square, X, type LucideIcon } from 'lucide-react'
import { useT } from '../lib/i18n'
import { APP_VERSION } from '../lib/changelog'

export type Page = 'home' | 'library' | 'settings' | 'help' | 'themes' | 'account'

const displayOrder = ['user', 'time', 'date'] as const

function TitleInfo({ user }: { user: string }) {
  const [index, setIndex] = useState(0)
  const [now, setNow] = useState(() => new Date())
  const mode = displayOrder[index]

  useEffect(() => {
    const next = window.setTimeout(() => {
      setNow(new Date())
      setIndex((i) => (i + 1) % displayOrder.length)
    }, mode === 'user' ? 30000 : 15000)
    return () => window.clearTimeout(next)
  }, [mode])

  useEffect(() => {
    if (mode !== 'time') return
    const tick = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(tick)
  }, [mode])

  const text = mode === 'user' ? 'c:/' + user
    : mode === 'time' ? now.toLocaleTimeString('de-DE')
    : now.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })

  return <span className="tb-pc"><span key={mode}>{text}</span></span>
}

interface Props {
  page: Page
  onSelectPage: (page: Page) => void
  /** Zusätzlichen Tray-Button anzeigen */
  minimizeToTray: boolean
  /** X geklickt: Rückfrage zum Beenden */
  onRequestClose: () => void
}

/**
 * Titelleiste: atmender Punkt und Version links, Tabs, in der Mitte Benutzername, Uhrzeit und Datum,
 * rechts die Fensterbuttons. Ist ein Tab offen, zeigen die anderen nur ihr Icon.
 */
export default function TitleBar({ page, onSelectPage, minimizeToTray, onRequestClose }: Props) {
  const t = useT()
  const [profile, setProfile] = useState(currentProfile)
  useEffect(() => {
    const update = () => setProfile(currentProfile())
    window.addEventListener('sync-profile',update)
    return () => window.removeEventListener('sync-profile',update)
  },[])
  const [maximized, setMaximized] = useState(false)
  const [user, setUser] = useState('user')

  useEffect(() => {
    invoke<string>('get_username')
      .then((name) => setUser(name.toLowerCase()))
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    const win = getCurrentWindow()
    const sync = (): void => void win.isMaximized().then(setMaximized)
    sync()
    const unlisten = win.onResized(sync)
    return () => {
      void unlisten.then((off) => off())
    }
  }, [])

  const win = getCurrentWindow()
  const tabs: { id: Page; icon: LucideIcon; label: string }[] = [
    { id: 'home', icon: House, label: t('home') },
    { id: 'library', icon: Library, label: t('library') },
    { id: 'settings', icon: SettingsIcon, label: t('settings') },
    { id: 'help', icon: CircleHelp, label: t('help') },
    { id: 'themes', icon: Palette, label: t('themes') }
  ]

  return (
    <header className="titlebar has-active" data-tauri-drag-region>
      <span className="tb-dot" />
      <span className="tb-version">{APP_VERSION}</span>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          className={`tb-tab${page === tab.id ? ' active' : ''}`}
          onClick={() => onSelectPage(page === tab.id && tab.id !== 'home' ? 'library' : tab.id)}
          aria-label={tab.label}
          aria-pressed={page === tab.id}
          title={tab.label}
        >
          <tab.icon size={15} strokeWidth={1.75} />
          <span>{tab.label}</span>
        </button>
      ))}
      <TitleInfo user={user} />
      <div className="wc">
        <button className="tb-account" onClick={() => onSelectPage('account')} aria-label="sync account">
          {profile?.avatar ? <img src={profile.avatar} alt="" referrerPolicy="no-referrer" /> :
            <span className="tb-account-initial" aria-hidden="true">{profile?.name?.slice(0,1).toUpperCase() || '○'}</span>}
          <span className="tb-account-name">{profile?.name || 'Account'}</span>
        </button>
        {minimizeToTray && (
          <button className="wc-btn" onClick={() => void win.hide()} title={t('tray')} aria-label={t('tray')}>
            <ChevronsDown size={16} strokeWidth={1.75} />
          </button>
        )}
        <button
          className="wc-btn"
          onClick={() => void win.minimize()}
          title={t('minimize')}
          aria-label={t('minimize')}
        >
          <Minus size={16} strokeWidth={1.75} />
        </button>
        <button
          className="wc-btn"
          onClick={() => void win.toggleMaximize()}
          title={maximized ? t('restore') : t('maximize')}
          aria-label={maximized ? t('restore') : t('maximize')}
        >
          {maximized ? <Copy size={14} strokeWidth={1.75} /> : <Square size={13} strokeWidth={1.75} />}
        </button>
        <button className="wc-btn close" onClick={onRequestClose} title={t('close')} aria-label={t('close')}>
          <X size={17} strokeWidth={1.75} />
        </button>
      </div>
    </header>
  )
}
