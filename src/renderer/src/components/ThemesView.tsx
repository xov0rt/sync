import { Moon, Palette, Snowflake, Sun } from 'lucide-react'
import { COLOR_THEMES, SPECIAL_THEMES, THEMES, type ThemeDef } from '../lib/themes'
import { useT, type Key } from '../lib/i18n'
import { Head, Switch } from './SettingsParts'
import type { Settings, ThemeId } from '../types'

interface Props {
  settings: Settings
  onChange: (patch: Partial<Settings>) => void
}

const THEME_NAMES: Record<ThemeId, Key> = {
  default: 'themeDefault',
  bw: 'themeBw',
  slopify: 'themeSlopify',
  winter: 'themeWinter',
  sakura: 'themeSakura'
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
        <div className="theme-name">{t(THEME_NAMES[th.id])}</div>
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
        <div className="special-themes">
          {SPECIAL_THEMES.map((theme) => {
            const effects = theme.id === 'winter' ? ['snow', 'snowDrifts'] as const
              : theme.id === 'sakura' ? ['sakuraPetals'] as const : []
            return (
              <div className="special-row" key={theme.id} role="group" aria-label={t(THEME_NAMES[theme.id])}>
                <div className="theme-grid special-grid">{card(theme)}</div>
                <div className="special-options">
                  {effects.map((effect) => (
                    <div className="special-opt" key={effect}>
                      <div className="theme-name">{t(effect)}</div>
                      <Switch on={settings[effect]} label={t(effect)}
                        onToggle={() => onChange({ [effect]: !settings[effect] })} />
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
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
