import { useEffect, useState } from 'react'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { CircleHelp, Copy, Minus, Palette, Settings as SettingsIcon, Square, X, type LucideIcon } from 'lucide-react'
import { useT } from '../lib/i18n'

export type Page = 'library' | 'settings' | 'help' | 'themes'

interface Props {
  page: Page
  onSelectPage: (page: Page) => void
  /** Schließen-Button versteckt das Fenster im Tray statt die App zu beenden */
  closeToTray: boolean
}

/** Eigene Titelleiste: Name und Tabs (Einstellungen, Help, Themes) links, Fensterbuttons rechts. */
export default function TitleBar({ page, onSelectPage, closeToTray }: Props) {
  const t = useT()
  const [maximized, setMaximized] = useState(false)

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
    { id: 'settings', icon: SettingsIcon, label: t('settings') },
    { id: 'help', icon: CircleHelp, label: t('help') },
    { id: 'themes', icon: Palette, label: t('themes') }
  ]

  return (
    <header className="titlebar" data-tauri-drag-region>
      <span className="tb-name">
        <b>Sync</b>
      </span>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          className={`tb-tab${page === tab.id ? ' active' : ''}`}
          onClick={() => onSelectPage(page === tab.id ? 'library' : tab.id)}
          aria-pressed={page === tab.id}
        >
          <tab.icon size={15} strokeWidth={1.75} />
          <span>{tab.label}</span>
        </button>
      ))}
      <div className="wc">
        <button className="wc-btn" onClick={() => void win.minimize()} title={t('minimize')} aria-label={t('minimize')}>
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
        <button
          className="wc-btn close"
          onClick={() => void (closeToTray ? win.hide() : win.close())}
          title={t('close')}
          aria-label={t('close')}
        >
          <X size={17} strokeWidth={1.75} />
        </button>
      </div>
    </header>
  )
}
