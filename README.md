# Sync (Tauri 2)

Desktop-Player für SoundCloud im Spotify-Stil.
Technik: Tauri 2 (Rust) · React · TypeScript · CSS · Lucide React

## Stand der Umstellung von Electron auf Tauri

| Schritt | Inhalt | Status |
| --- | --- | --- |
| 3 | Tauri einrichten, einfache Test-App starten | erledigt |
| 4 | Bestehende Oberfläche übertragen (Vite, `window.api`, Titelleiste) | **aktuell** |
| 5 | Windows-EXE und Installer bauen | offen |

Die alten Electron-Dateien liegen unverändert in `legacy-electron/`.

## Voraussetzungen (Windows 10/11)

1. **Node.js** LTS (mindestens 20): https://nodejs.org
2. **Rust**: https://rustup.rs (installiert `rustup`, danach Terminal neu öffnen)
3. **Microsoft C++ Build Tools**: https://visualstudio.microsoft.com/visual-cpp-build-tools/
   → beim Installieren „Desktopentwicklung mit C++" anhaken
4. **WebView2** ist unter Windows 11 und aktuellem Windows 10 schon vorhanden

Prüfen:

```bash
node --version
rustc --version
cargo --version
```

## Schritt 3: Test-App starten

```bash
npm install
npm run tauri info
npm run tauri dev
```

Der erste Start kompiliert Rust und dauert einige Minuten. Danach öffnet sich ein
kleines Fenster „CloudPlayer – Tauri-Test" mit drei Statuspunkten (Brücke, `load_library`,
`track_info`). Leuchten alle lila, ist Schritt 3 geschafft.

## Schritt 4: Oberfläche starten

```bash
npm install
npm run typecheck
npm run tauri dev
```

`npm run typecheck` prüft die TypeScript-Dateien. `npm run tauri dev` startet Vite und das
Tauri-Fenster mit der echten Oberfläche (lila Design, eigene Titelleiste, Player).
Die Test-Seite aus Schritt 3 liegt weiter in `test-app/`.

## Phase 1 der To-do-Liste (Name, Startbild)

- Name der App ist jetzt **Sync** (Fenster, Titelleiste, Installer). Der Datenordner
  `%APPDATA%\\com.cloudplayer.app\\` bleibt gleich, damit deine Playlists erhalten bleiben.
- Startbild als kleines eigenes Fenster (640×384, wie bei Photoshop oder FL Studio) mit Fade-in und
  Fade-out. Das Hauptfenster erscheint erst, wenn alles geladen ist (`splash.html`, `finish_loading` in `lib.rs`).

Testen mit `npm run tauri dev`.

## Phase 2: Themes, Dark/Bright, Custom Cursor

- Alle Farben sind jetzt CSS-Variablen. Die Paletten stehen in `src/renderer/src/lib/themes.ts`.
- Themes: Standard (Lila), Black & White, Slopify (Grün), jeweils in Dark und Bright.
- Cursor-Bilder liegen in `src/renderer/public/cursors/` und passen zum Theme.
- Neuer Tab **Einstellungen** (Zahnrad) in der Titelleiste. Dort: Theme, Modus, Custom Cursor.
- Die Einstellungen werden zusammen mit der Bibliothek in `library.json` gespeichert.

## Phase 3: Sprache, GUI-Zoom, Fenster-Glow, Changelog

- Einstellungen: Sprache (Deutsch, English), GUI-Zoom (80 %, 90 %, Normal, 110 %, 120 %), Fenster-Glow.
- Alle Texte der Oberfläche stehen in `src/renderer/src/lib/i18n.ts` (de und en).
- Der Zoom nutzt den Webview-Zoom von Tauri (Berechtigung `core:webview:allow-set-webview-zoom`).
- Changelog-Pop-up: Neue Einträge kommen oben in `src/renderer/src/lib/changelog.ts` dazu.
  Das Fenster erscheint einmal pro neuem Eintrag nach dem Start und lässt sich in den Einstellungen erneut öffnen.

## Phase 4 bis 6: Hintergrund, Tray, Benachrichtigungen, Crossfade

- **Hintergrund:** Bild wählen (wird verkleinert in `background.txt` im App-Datenordner gespeichert),
  Hintergrund-Transparenz und Fenster-Transparenz einstellbar. Dafür ist das Hauptfenster `transparent`.
- **Crossfade (0 bis 5 Sek.):** `usePlayer.ts` steuert zwei SoundCloud-Widgets (Decks) und blendet über.
  Bei Sets (mehrere Titel in einem Link) wird nicht überblendet.
- **System Tray:** `useTray.ts` (Symbol, Menü, Tooltip). Schließen versteckt das Fenster im Tray,
  abschaltbar in den Einstellungen. Beenden über das Tray-Menü.
- **Desktop-Benachrichtigungen:** `useNotifications.ts` (Plugin `tauri-plugin-notification`),
  nur wenn das Fenster nicht im Vordergrund ist.

## Windows-EXE bauen (Abschluss)

```bash
npm install
npm run typecheck
npm run tauri build
```

Ergebnis:

- Installer: `src-tauri\target\release\bundle\nsis\Sync_1.0.0_x64-setup.exe`
- Eigenständige EXE: `src-tauri\target\release\sync.exe`

## b.0-sync-07

Sync ist komplett eine Beta, Versionen heißen `b.0-sync-NN` (Quelle: `lib/changelog.ts`).

- Rechtsklick auf Cover (eigenes Bild) und auf Playlists (Details, Löschen, Teilen)
- Titel und Künstler öffnen den Link im Browser (Rust-Befehl `open_url`, nur SoundCloud und Instagram erlaubt)
- Tabs Einstellungen, Help und Themes in der Titelleiste
- Themes: Color (Standard, Black & White, Slopify) und Special (Winter mit `winter.jpg` und `snow.webp`)
- Ressourcen-Anzeige (Rust-Befehl `resource_usage`, Crate `sysinfo`) und Lower RAM Usage
