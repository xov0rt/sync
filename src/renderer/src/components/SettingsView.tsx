import { useRef, useState } from 'react'
import {
  ArrowLeftRight,
  Bell,
  Radio,
  Cpu,
  Gauge,
  Image as ImageIcon,
  Languages,
  Monitor,
  Mouse,
  MousePointer2,
  ScrollText,
  Sparkles,
  Terminal,
  ZoomIn
} from 'lucide-react'
import { useT, type Key, type Lang } from '../lib/i18n'
import { Head, SliderRow, Switch } from './SettingsParts'
import ResourceMonitor from './ResourceMonitor'
import type { Settings } from '../types'

interface Props {
  onEditAccount: () => void
  settings: Settings
  onChange: (patch: Partial<Settings>) => void
  onShowChangelog: () => void
  background: string | null
  onChooseBackground: (file: File) => Promise<void>
  onClearBackground: () => Promise<void>
}

const ZOOMS = [0.8, 0.9, 1, 1.1, 1.2]
const LANGUAGES: { id: Lang; label: string }[] = [
  { id: 'de', label: 'Deutsch' },
  { id: 'en', label: 'English' },
  { id: 'zh', label: '中文' },
  { id: 'ru', label: 'Русский' },
  { id: 'fr', label: 'Français' }
]

type RamField = 'ramImages' | 'ramBlur' | 'ramCoverBg' | 'ramAnimations' | 'snow' | 'snowDrifts'
const RAM_ITEMS: { field: RamField; name: Key; hint: Key }[] = [
  { field: 'ramImages', name: 'ramImages', hint: 'ramImagesHint' },
  { field: 'ramBlur', name: 'ramBlur', hint: 'ramBlurHint' },
  { field: 'ramCoverBg', name: 'ramCoverBg', hint: 'ramCoverBgHint' },
  { field: 'ramAnimations', name: 'ramAnimations', hint: 'ramAnimationsHint' },
  { field: 'snow', name: 'snow', hint: 'snowHint' },
  { field: 'snowDrifts', name: 'snowDrifts', hint: 'snowDriftsHint' }
]

export default function SettingsView({
  onEditAccount,
  settings,
  onChange,
  onShowChangelog,
  background,
  onChooseBackground,
  onClearBackground
}: Props) {
  const t = useT()
  const fileRef = useRef<HTMLInputElement>(null)
  const [bgError, setBgError] = useState(false)

  return (
    <div className="main-scroll settings">
      <h1 className="set-title">{t('settings')}</h1>
      <section className="set-card settings-account-link">
        <h2>Account</h2>
        <button type="button" onClick={onEditAccount} aria-label="Edit account">Edit</button>
      </section>

      <section className="set-card">
        <Head icon={Languages} title={t('language')} hint={t('languageHint')} />
        <div className="seg" role="group" aria-label={t('language')}>
          {LANGUAGES.map((l) => (
            <button key={l.id} className={settings.language === l.id ? 'on' : ''} onClick={() => onChange({ language: l.id })}>
              {l.label}
            </button>
          ))}
        </div>
      </section>

      <section className="set-card">
        <Head icon={Terminal} title={t('startupStyle')} hint={t('startupStyleHint')} />
        <div className="seg" role="group" aria-label={t('startupStyle')}>
          <button className={settings.startupStyle === 'terminal' ? 'on' : ''}
            aria-pressed={settings.startupStyle === 'terminal'} onClick={() => onChange({ startupStyle: 'terminal' })}>
            {t('startupTerminal')}
          </button>
          <button className={settings.startupStyle === 'splash' ? 'on' : ''}
            aria-pressed={settings.startupStyle === 'splash'} onClick={() => onChange({ startupStyle: 'splash' })}>
            {t('startupSplash')}
          </button>
          <button type="button" className={settings.startupStyle === 'none' ? 'on' : ''}
            aria-pressed={settings.startupStyle === 'none'} onClick={() => onChange({ startupStyle: 'none' })}>
            {t('startupNone')}
          </button>
        </div>
      </section>

      <section className="set-card">
        <Head icon={ZoomIn} title={t('zoom')} hint={t('zoomHint')} />
        <div className="seg" role="group" aria-label={t('zoom')}>
          {ZOOMS.map((z) => (
            <button key={z} className={settings.zoom === z ? 'on' : ''} onClick={() => onChange({ zoom: z })}>
              {z === 1 ? t('zoomNormal') : `${Math.round(z * 100)}%`}
            </button>
          ))}
        </div>
      </section>

      <section className="set-card">
        <Head icon={ArrowLeftRight} title={t('crossfade')} hint={t('crossfadeHint')} />
        <SliderRow
          label={t('crossfade')}
          value={settings.crossfade}
          max={5}
          display={settings.crossfade === 0 ? t('crossfadeOff') : t('seconds', { n: settings.crossfade })}
          onChange={(v) => onChange({ crossfade: v })}
        />
      </section>

      <section className="set-card">
        <Head icon={ImageIcon} title={t('background')} hint={t('backgroundHint')} />
        <div className="bg-row">
          <div className="bg-prev" style={background ? { backgroundImage: `url("${background}")` } : undefined}>
            {!background && <ImageIcon size={22} strokeWidth={1.5} />}
          </div>
          <div className="bg-actions">
            <button className="modal-ok" onClick={() => fileRef.current?.click()}>
              {t('chooseFile')}
            </button>
            {background && (
              <button className="ghost-btn" onClick={() => void onClearBackground()}>
                {t('removeBg')}
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              onChooseBackground(file).then(
                () => setBgError(false),
                () => setBgError(true)
              )
            }}
          />
        </div>
        {bgError && <p className="set-hint err">{t('bgFailed')}</p>}
        <SliderRow
          label={t('bgTransparency')}
          value={settings.bgTransparency}
          max={100}
          display={`${settings.bgTransparency}%`}
          onChange={(v) => onChange({ bgTransparency: v })}
        />
        <SliderRow
          label={t('windowTransparency')}
          value={settings.windowTransparency}
          max={60}
          display={`${settings.windowTransparency}%`}
          onChange={(v) => onChange({ windowTransparency: v })}
        />
      </section>

      <section className="set-card">
        <div className="set-row">
          <Head icon={MousePointer2} title={t('cursor')} hint={t('cursorHint')} />
          <Switch on={settings.customCursor} label={t('cursor')} onToggle={() => onChange({ customCursor: !settings.customCursor })} />
        </div>
      </section>

      <section className="set-card">
        <div className="set-row">
          <Head icon={Sparkles} title={t('glow')} hint={t('glowHint')} />
          <Switch on={settings.windowGlow} label={t('glow')} onToggle={() => onChange({ windowGlow: !settings.windowGlow })} />
        </div>
      </section>

      <section className="set-card">
        <div className="set-row">
          <Head icon={Mouse} title={t('smoothScroll')} hint={t('smoothScrollHint')} />
          <Switch on={settings.smoothScroll} label={t('smoothScroll')} onToggle={() => onChange({ smoothScroll: !settings.smoothScroll })} />
        </div>
      </section>

      <section className="set-card">
        <div className="set-row">
          <Head icon={Radio} title="Discord Rich Presence" hint={t('discordHint')} />
          <Switch on={settings.discordPresence} label="Discord Rich Presence" onToggle={() => onChange({ discordPresence: !settings.discordPresence })} />
        </div>
      </section>

      <section className="set-card">
        <div className="set-row">
          <Head icon={Bell} title={t('notifications')} hint={t('notificationsHint')} />
          <Switch on={settings.notifications} label={t('notifications')} onToggle={() => onChange({ notifications: !settings.notifications })} />
        </div>
      </section>

      <section className="set-card">
        <div className="set-row">
          <Head icon={Monitor} title={t('tray')} hint={t('trayHint')} />
          <Switch on={settings.minimizeToTray} label={t('tray')} onToggle={() => onChange({ minimizeToTray: !settings.minimizeToTray })} />
        </div>
      </section>

      <section className="set-card">
        <Head icon={Cpu} title={t('resources')} hint={t('resourcesHint')} />
        <ResourceMonitor />
      </section>

      <section className="set-card">
        <div className="set-row">
          <Head icon={Gauge} title={t('lowRam')} hint={t('lowRamHint')} />
          <Switch on={settings.lowRam} label={t('lowRam')} onToggle={() => onChange({ lowRam: !settings.lowRam })} />
        </div>
        <div className="ram-list">
          {RAM_ITEMS.map((item) => (
            <div className="ram-item" key={item.field}>
              <div>
                <div className="ram-name">{t(item.name)}</div>
                <div className="ram-sub">{t(item.hint)}</div>
              </div>
              <Switch
                on={!settings.lowRam && settings[item.field]}
                disabled={settings.lowRam}
                label={t(item.name)}
                onToggle={() => {
                  const patch: Partial<Settings> = {}
                  patch[item.field] = !settings[item.field]
                  onChange(patch)
                }}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="set-card">
        <div className="set-row">
          <Head icon={ScrollText} title={t('changelog')} hint={t('changelogHint')} />
          <button className="modal-ok" onClick={onShowChangelog}>
            {t('show')}
          </button>
        </div>
      </section>
    </div>
  )
}
