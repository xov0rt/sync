import { Moon, Palette, Snowflake, Sun } from 'lucide-react'
import { COLOR_THEMES, SPECIAL_THEMES, THEMES, type ThemeDef } from '../lib/themes'
import { useT, type Key } from '../lib/i18n'
import { Head, Switch } from './SettingsParts'
import type { Settings, ThemeId } from '../types'

interface Props {
  settings: Settings
  onChange: (patch: Partial<Settings>) => void
}

const THEME_KEYS: Record<ThemeId, { name: Key; desc: Key }> = {
  default: { name: 'themeDefault', desc: 'themeDefaultDesc' },
  bw: { name: 'themeBw', desc: 'themeBwDesc' },
  slopify: { name: 'themeSlopify', desc: 'themeSlopifyDesc' },
  winter: { name: 'themeWinter', desc: 'themeWinterDesc' }
}

export default function ThemesView({ settings, onChange }: Props) {
  const t = useT()

  const card = (th: ThemeDef) => {
    const pal = THEMES[th.id][settings.mode]
    const preview = th.background
      ? { backgroundImage: `url("${th.background}")`, backgroundSize: 'cover', backgroundPosition: 'center', border: `1px solid ${pal.line}` }
      : { background: pal.bg, border: `1px solid ${pal.line}` }
    return (
      <button
        key={th.id}
        className={`theme-card${settings.theme === th.id ? ' active' : ''}`}
        onClick={() => onChange({ theme: th.id })}
        aria-pressed={settings.theme === th.id}
      >
        <span className="theme-prev" style={preview}>
          <i style={{ background: `linear-gradient(135deg, ${pal.primary}, ${pal.accent2})` }} />
          <b style={{ background: pal.muted }} />
        </span>
        <div className="theme-name">{t(THEME_KEYS[th.id].name)}</div>
        <div className="theme-sub">{t(THEME_KEYS[th.id].desc)}</div>
      </button>
    )
  }

  return (
    <div className="main-scroll settings">
      <h1 className="set-title">{t('themes')}</h1>

      <section className="set-card">
        <Head icon={Palette} title={t('themesColor')} hint={t('themesColorHint')} />
        <div className="theme-grid">{COLOR_THEMES.map(card)}</div>
      </section>

      <section className="set-card">
        <Head icon={Snowflake} title={t('themesSpecial')} hint={t('themesSpecialHint')} />
        <div className="special-row">
          <div className="theme-grid special-grid">{SPECIAL_THEMES.map(card)}</div>
          <div className="special-opt">
            <div className="special-opt-text">
              <div className="theme-name">{t('snow')}</div>
              <div className="theme-sub">{t('snowHint')}</div>
            </div>
            <Switch on={settings.snow} label={t('snow')} onToggle={() => onChange({ snow: !settings.snow })} />
          </div>
        </div>
      </section>

      <section className="set-card">
        <Head icon={Moon} title={t('mode')} hint={t('modeHint')} />
        <div className="seg" role="group" aria-label={t('mode')}>
          <button className={settings.mode === 'dark' ? 'on' : ''} onClick={() => onChange({ mode: 'dark' })}>
            <Moon size={16} strokeWidth={1.75} />
            Dark
          </button>
          <button className={settings.mode === 'light' ? 'on' : ''} onClick={() => onChange({ mode: 'light' })}>
            <Sun size={16} strokeWidth={1.75} />
            Bright
          </button>
        </div>
      </section>
    </div>
  )
}
