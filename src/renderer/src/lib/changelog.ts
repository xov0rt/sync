import type { Lang } from './i18n'

export interface ChangelogEntry {
  /** Eindeutige Kennung: Das Fenster erscheint einmal pro neuer Kennung. */
  id: string
  version: string
  /** ISO-Datum */
  date: string
  title: Record<Lang, string>
  items: Record<Lang, string[]>
}

/** Neueste Änderungen zuerst. Bei jedem Update kommt oben ein neuer Eintrag dazu. */
export const CHANGELOG: ChangelogEntry[] = [
  {
    id: 'beta-07',
    version: 'b.0-sync-07',
    date: '2026-12-10',
    title: { de: 'Covers, Help, Winter und mehr', en: 'Covers, Help, Winter and more' },
    items: {
      de: [
        'Rechtsklick auf ein Cover: eigenes Bild hochladen (empfohlen 1000×1000)',
        'Titel und Künstler unterstreichen sich beim Darüberfahren und öffnen den Link im Browser',
        'Neuer Tab Help mit Version, Status, Kontakt und Animationen',
        'Rechtsklick auf Playlists: Details bearbeiten (Name, Cover, Beschreibung), Löschen und Teilen',
        'Themes haben einen eigenen Tab, aufgeteilt in Color und Special',
        'Neues Special-Theme Winter mit Winterwald und Schneefall (abschaltbar)',
        'Einstellungen: Anzeige für CPU und RAM sowie Lower RAM Usage',
        'Alle Boxen in den Einstellungen leuchten beim Darüberfahren in den Theme-Farben',
        'Klick auf Cover, Titel oder Künstler unten links öffnet den Song im Browser',
        'Changelog im neuen, ruhigeren Design',
        'Oben links steht nur noch der Name, und im Leerlauf zeigt der Player einen neuen Text'
      ],
      en: [
        'Right-click a cover: upload your own image (recommended 1000×1000)',
        'Titles and artists get underlined on hover and open the link in your browser',
        'New Help tab with version, status, contact and animations',
        'Right-click playlists: edit details (name, cover, description), delete and share',
        'Themes now have their own tab, split into Color and Special',
        'New Special theme Winter with a snowy forest and snowfall (can be turned off)',
        'Settings: CPU and RAM display plus Lower RAM usage',
        'All boxes in the settings glow in the theme colors on hover',
        'Clicking the cover, title or artist at the bottom left opens the song in your browser',
        'Changelog in a new, calmer design',
        'Only the name is shown at the top left, and the player has a new idle text'
      ]
    }
  },
  {
    id: 'phase-4-6',
    version: 'b.0-sync-06',
    date: '2026-12-10',
    title: { de: 'Hintergrund, Tray, Benachrichtigungen und Crossfade', en: 'Background, tray, notifications and crossfade' },
    items: {
      de: [
        'Eigener Hintergrund: Bild auswählen, Hintergrund-Transparenz und Fenster-Transparenz einstellen',
        'Crossfade von 0 bis 5 Sekunden beim Titelwechsel',
        'System Tray: Symbol im Infobereich mit Menü (Öffnen, Play/Pause, Weiter, Zurück, Beenden). Beim Schließen läuft die Musik im Hintergrund weiter',
        'Desktop-Benachrichtigungen beim Titelwechsel, wenn das Fenster nicht im Vordergrund ist',
        'Alle neuen Einstellungen und Slider im Theme-Design mit Glow'
      ],
      en: [
        'Custom background: pick an image, set background transparency and window transparency',
        'Crossfade from 0 to 5 seconds on track changes',
        'System tray: icon in the notification area with a menu (Open, Play/Pause, Next, Previous, Quit). Music keeps playing in the background when you close the window',
        'Desktop notifications on track change while the window is not in the foreground',
        'All new settings and sliders in the theme design with glow'
      ]
    }
  },
  {
    id: 'phase-3',
    version: 'b.0-sync-03',
    date: '2026-12-09',
    title: { de: 'Mehr Einstellungen', en: 'More settings' },
    items: {
      de: [
        'Sprache umschaltbar: Deutsch und English',
        'GUI-Zoom von 80 % bis 120 % für die ganze Oberfläche',
        'Fenster-Glow: leuchtender Rand in den Farben des gewählten Themes (an/aus)',
        'Dieses Änderungsprotokoll erscheint nach jedem Update und lässt sich in den Einstellungen erneut öffnen'
      ],
      en: [
        'Switchable language: Deutsch and English',
        'GUI zoom from 80% to 120% for the whole interface',
        'Window glow: a glowing edge in the colors of the selected theme (on/off)',
        'This changelog appears after every update and can be reopened in the settings'
      ]
    }
  }
]

export const LATEST = CHANGELOG[0]

/** Aktuelle App-Version (Beta-Schema b.0-sync-NN) */
export const APP_VERSION = LATEST.version
