import type { Settings, ThemeId, ThemeMode } from '../types'
import { effectiveEffects } from './effects'

/** Farbwerte eines Themes. Jeder Eintrag wird zur CSS-Variable --<name>. */
type Vars = Record<string, string>

export interface ThemeDef {
  id: ThemeId
  label: string
  description: string
  /** Color-Themes oder Special-Themes (mit eigenem Hintergrund) */
  group: 'color' | 'special'
  /** Pfad der Cursor-Bilder in public/ (ohne -1x.png / -2x.png) */
  cursor: string
  /** Fensterhintergrund des Themes (Bild in public/) */
  background?: string
  backgroundVideo?: string
  dark: Vars
  light: Vars
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'default',
  mode: 'dark',
  customCursor: true,
  language: 'en',
  zoom: 1,
  windowGlow: true,
  startupStyle: 'terminal',
  crossfade: 0,
  bgTransparency: 40,
  windowTransparency: 0,
  discordPresence: false,
  notifications: true,
  minimizeToTray: false,
  smoothScroll: true,
  snow: true,
  snowDrifts: true,
  sakuraPetals: true,
  lowRam: false,
  ramBlur: true,
  ramCoverBg: true,
  ramImages: true,
  ramAnimations: true
}

// Gemeinsame neutrale Werte für Black & White und Slopify (dunkel bzw. hell)
const neutralDark: Vars = {
  bg: '#0a0a0a',
  panel: '#101010',
  panel2: '#141414',
  line: 'rgba(255, 255, 255, 0.06)',
  text: '#f5f5f5',
  muted: '#a3a3a3',
  soft: '#d4d4d4',
  faint: '#737373',
  surface: '#1a1a1a',
  surface2: '#151515',
  'input-border': '#2a2a2a',
  track: '#333333',
  'bar-a': '#141414',
  'bar-b': '#0d0d0d',
  thumb: '#2a2a2a'
}

const neutralLight: Vars = {
  bg: '#f5f5f5',
  panel: '#ffffff',
  panel2: '#fafafa',
  line: 'rgba(0, 0, 0, 0.08)',
  text: '#0a0a0a',
  muted: '#737373',
  soft: '#404040',
  faint: '#a3a3a3',
  surface: '#ececec',
  surface2: '#f2f2f2',
  'input-border': '#d9d9d9',
  track: '#d4d4d4',
  'bar-a': '#ffffff',
  'bar-b': '#f5f5f5',
  thumb: '#cfcfcf'
}

const monochrome = {
  dark: {
    ...neutralDark,
    hover: '#262626',
    'hover-strong': '#333333',
    'on-accent': '#0a0a0a',
    primary: '#ffffff',
    accent: '#ffffff',
    accent2: '#d4d4d4',
    'primary-rgb': '255 255 255',
    'accent-rgb': '255 255 255',
    'thumb-hover': '#555555',
    'hero-end': '#262626'
  },
  light: {
    ...neutralLight,
    hover: '#e5e5e5',
    'hover-strong': '#d4d4d4',
    'on-accent': '#ffffff',
    primary: '#0a0a0a',
    accent: '#0a0a0a',
    accent2: '#404040',
    'primary-rgb': '10 10 10',
    'accent-rgb': '10 10 10',
    'thumb-hover': '#a3a3a3',
    'hero-end': '#d4d4d4'
  }
}

export const THEMES: Record<ThemeId, ThemeDef> = {
  default: {
    id: 'default',
    group: 'color',
    label: 'Standard',
    description: 'Dunkles Lila',
    cursor: '/cursors/default',
    dark: {
      bg: '#09090b',
      panel: '#0f0f13',
      panel2: '#14131a',
      line: 'rgba(255, 255, 255, 0.05)',
      text: '#f4f3f8',
      muted: '#9b97ab',
      soft: '#cfcbe0',
      faint: '#6d6880',
      surface: '#1c1a25',
      surface2: '#17161d',
      'input-border': '#26242f',
      track: '#2b2833',
      hover: 'rgba(168, 85, 247, 0.1)',
      'hover-strong': 'rgba(168, 85, 247, 0.2)',
      'on-accent': '#ffffff',
      primary: '#7c3aed',
      accent: '#a855f7',
      accent2: '#c084fc',
      'primary-rgb': '124 58 237',
      'accent-rgb': '168 85 247',
      'bar-a': '#15131d',
      'bar-b': '#0e0d13',
      thumb: '#2b2833',
      'thumb-hover': '#4c3a7a',
      'hero-end': '#1e1b4b'
    },
    light: {
      bg: '#f1eff8',
      panel: '#ffffff',
      panel2: '#faf9fd',
      line: 'rgba(0, 0, 0, 0.08)',
      text: '#1a1726',
      muted: '#6b6780',
      soft: '#3d3952',
      faint: '#9d98b0',
      surface: '#ece9f5',
      surface2: '#f5f3fa',
      'input-border': '#dcd8e8',
      track: '#d6d1e6',
      hover: 'rgba(124, 58, 237, 0.08)',
      'hover-strong': 'rgba(124, 58, 237, 0.16)',
      'on-accent': '#ffffff',
      primary: '#7c3aed',
      accent: '#9333ea',
      accent2: '#7e22ce',
      'primary-rgb': '124 58 237',
      'accent-rgb': '147 51 234',
      'bar-a': '#ffffff',
      'bar-b': '#f6f4fb',
      thumb: '#cfc9e0',
      'thumb-hover': '#b8aed6',
      'hero-end': '#ddd6fe'
    }
  },

  bw: {
    id: 'bw',
    group: 'color',
    label: 'Black & White',
    description: 'Schwarz und Weiß',
    cursor: '/cursors/bw',
    ...monochrome
  },

  slopify: {
    id: 'slopify',
    group: 'color',
    label: 'Slopify',
    description: 'Emerald-Grün',
    cursor: '/cursors/slopify',
    dark: {
      ...neutralDark,
      hover: '#166534',
      'hover-strong': '#15803d',
      'on-accent': '#04130a',
      primary: '#22c55e',
      accent: '#22c55e',
      accent2: '#4ade80',
      'primary-rgb': '34 197 94',
      'accent-rgb': '34 197 94',
      'thumb-hover': '#166534',
      'hero-end': '#052e16'
    },
    light: {
      ...neutralLight,
      bg: '#f3f7f4',
      surface: '#e7efe9',
      surface2: '#f1f6f2',
      'input-border': '#d3e0d7',
      track: '#cfdcd3',
      muted: '#5f6b64',
      soft: '#2f3a33',
      faint: '#94a39a',
      hover: '#dcfce7',
      'hover-strong': '#bbf7d0',
      'on-accent': '#04130a',
      primary: '#16a34a',
      accent: '#16a34a',
      accent2: '#15803d',
      'primary-rgb': '22 163 74',
      'accent-rgb': '22 163 74',
      'bar-b': '#f4f9f5',
      thumb: '#c5d6ca',
      'thumb-hover': '#86efac',
      'hero-end': '#bbf7d0'
    }
  },

  // Special-Theme: Farben wie Black & White, dazu Winterwald als Fensterhintergrund und Schneefall
  winter: {
    id: 'winter',
    group: 'special',
    label: 'Winter',
    description: 'Verschneiter Wald',
    cursor: '/cursors/bw',
    background: '/winter.jpg',
    ...monochrome
  },
  sakura: {
    id: 'sakura',
    group: 'special',
    label: 'sakura',
    description: 'Kirschblüten bei Nacht',
    cursor: '/cursors/default',
    background: '/sakura.jpg',
    backgroundVideo: '/sakura.mp4?v=2',
    dark: {
      ...monochrome.dark,
      bg: '#100c12', panel: '#160f18', panel2: '#1e1420',
      hover: '#2b1c2a', 'hover-strong': '#422637', 'on-accent': '#2d1220',
      primary: '#d974a0', accent: '#efa4c7', accent2: '#f5bbd5',
      'primary-rgb': '217 116 160', 'accent-rgb': '239 164 199',
      'bar-a': '#1d1320', 'bar-b': '#110d14', 'hero-end': '#382037'
    },
    light: {
      ...monochrome.light,
      panel: '#fff8fc', panel2: '#fff2f8', hover: '#f9e4ef',
      'hover-strong': '#f3cada', primary: '#a63b6b', accent: '#a63b6b', accent2: '#94315d',
      'primary-rgb': '166 59 107', 'accent-rgb': '166 59 107',
      'bar-a': '#fff8fc', 'bar-b': '#f8e9f1', 'hero-end': '#f0cade'
    }
  }
}

export const THEME_LIST: ThemeDef[] = [THEMES.default, THEMES.bw, THEMES.slopify, THEMES.winter, THEMES.sakura]
export const COLOR_THEMES = THEME_LIST.filter((t) => t.group === 'color')
export const SPECIAL_THEMES = THEME_LIST.filter((t) => t.group === 'special')

// Cursor-Spitze liegt bei etwa (2, 2) im 24-px-Bild
const CURSOR_HOTSPOT = '2 2'

/** Setzt Farben, Modus und Cursor des Themes auf die ganze App. */
export function applyTheme(settings: Settings): void {
  const theme = THEMES[settings.theme] ?? THEMES.default
  const mode: ThemeMode = settings.mode === 'light' ? 'light' : 'dark'
  const root = document.documentElement
  for (const [name, value] of Object.entries(theme[mode])) root.style.setProperty(`--${name}`, value)
  root.style.colorScheme = mode
  root.dataset.theme = theme.id
  root.dataset.mode = mode
  root.dataset.cursor = settings.customCursor ? 'on' : 'off'
  root.dataset.glow = settings.windowGlow ? 'on' : 'off'
  const fx = effectiveEffects(settings)
  root.dataset.blur = fx.blur ? 'on' : 'off'
  root.dataset.covbg = fx.coverBg ? 'on' : 'off'
  root.dataset.anim = fx.animations ? 'on' : 'off'
  root.style.setProperty(
    '--cursor',
    `-webkit-image-set(url(${theme.cursor}-1x.png) 1x, url(${theme.cursor}-2x.png) 2x) ${CURSOR_HOTSPOT}`
  )
}
