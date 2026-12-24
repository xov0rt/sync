import type { Lang } from './i18n'

/** Text je Sprache. Deutsch und English sind Pflicht, fehlt eine andere Sprache, gilt English. */
export type Localized<T> = { de: T; en: T } & Partial<Record<Lang, T>>

export interface ChangelogEntry {
  /** Eindeutige Kennung: Das Fenster erscheint einmal pro neuer Kennung. */
  id: string
  version: string
  /** ISO-Datum */
  date: string
  title: Localized<string>
  /** Hervorhebungen können mit ** markiert werden. */
  items: Localized<string[]>
}

/** Neueste Änderungen zuerst. Bei jedem Update kommt oben ein neuer Eintrag dazu. */
export const CHANGELOG: ChangelogEntry[] = [
  {
    id: 'beta-17',
    version: 'b.0-sync-17',
    date: '2026-12-24',
    title: { de: 'SoundCloud Likes und Doppelklick', en: 'SoundCloud Likes and double-click' },
    items: {
      de: [
        '**SoundCloud Likes** lassen sich direkt in sync abspielen.',
        '**Doppelklick** startet Titel in Playlists, Suche, Verlauf und Warteschlange.'
      ],
      en: [
        '**SoundCloud Likes** play directly in sync.',
        '**Double-click** plays tracks in playlists, search, history and the queue.'
      ]
    }
  },
  {
    "id": "beta-16",
    "version": "b.0-sync-16",
    "date": "2026-12-24",
    "title": {
      "de": "SoundCloud Likes",
      "en": "SoundCloud Likes"
    },
    "items": {
      "de": [
        "**SoundCloud verbinden** direkt auf deiner Account-Seite.",
        "**SoundCloud Likes** erscheinen in der Bibliothek im Favoriten-Layout.",
        "**Weitere Titel laden** ruft die nächste Seite über die offizielle SoundCloud-API ab."
      ],
      "en": [
        "**Connect SoundCloud** from your account page.",
        "**SoundCloud Likes** appear in the library in the Favorites layout.",
        "**Load more tracks** fetches the next page through the official SoundCloud API."
      ]
    }
  },
  {
    "id": "beta-15",
    "version": "b.0-sync-15",
    "date": "2026-12-24",
    "title": {
      "de": "Mini-Player, Hörverlauf und mehr",
      "en": "Mini-player, listening history and more"
    },
    "items": {
      "de": [
        "**Mini-Player** mit kompaktem Fenster und optionalem Anheften.",
        "**Weiterhören nach Neustart** stellt Titel, Position und Warteschlange wieder her.",
        "**Playlists und Warteschlange** per Drag & Drop sortieren, mehrere Titel entfernen und Duplikate beim Import überspringen.",
        "**Hörverlauf und Künstler-Radio** mit Zeitfiltern und Titeln aus deiner Bibliothek.",
        "**Track-Menü** mit Teilen, Links zum Song und Künstler sowie Playlist- und Queue-Aktionen.",
        "**Anmeldung bleibt erhalten.** Aktive Special-Themes zeigen nur ihre eigenen Optionen. Splash-Art ist Standard, Start ohne Animation ist wählbar."
      ],
      "en": [
        "**Compact mini-player** with optional always-on-top.",
        "**Resume after restart** restores the track, position and queue.",
        "**Organize playlists and queues** with drag-and-drop, bulk track removal and duplicate prevention on import.",
        "**Listening history and artist radio** with time filters and tracks from your library.",
        "**Track menu** with sharing, browser links, playlist and queue actions.",
        "**Stay signed in.** Special themes show controls for the active theme. Splash art remains the default, with a no-animation option."
      ]
    }
  },
  {
    id: 'beta-14',
    version: 'b.0-sync-14',
    date: '2026-12-23',
    title: { de: 'Einheitliches Profil-Badge', en: 'One profile badge' },
    items: {
      de: ['Alle Konten zeigen das **USER**-Badge.'],
      en: ['All accounts display the **USER** badge.']
    }
  },
  {
    "id": "beta-13",
    "version": "b.0-sync-13",
    "date": "2026-12-23",
    "title": {
      "de": "Konten, Favoriten und Sakura",
      "en": "Accounts, Favorites and Sakura"
    },
    "items": {
      "de": [
        "**sync-Konten** mit Nutzername und Passwort oder Discord. Profilbilder, Profil-Badges und manueller Abgleich von Playlists und Favoriten.",
        "**Favoriten und Smart Shuffle** in der Bibliothek.",
        "**Sakura** mit animiertem Hintergrund und eigenen Optionen für Sakura und Winter.",
        "**Crossfade** reagiert zuverlässiger auf den Beginn des nächsten Titels.",
        "**Mobil** mit aktualisierter iOS-Web-App und neuer Android-Startseite."
      ],
      "en": [
        "**sync accounts** with username and password or Discord. Profile pictures, profile badges and manual playlist and favorites merge.",
        "**Favorites and Smart Shuffle** in the library.",
        "**Sakura** with animated wallpaper and separate Sakura and Winter settings.",
        "**Crossfade** better follows the start of the incoming track.",
        "**Mobile** with an updated iOS web app and a redesigned Android home screen."
      ]
    }
  },
  {
    "id": "beta-12",
    "version": "b.0-sync-12",
    "date": "2026-12-22",
    "title": {
      "de": "Neues Logo, Analytics und private Playlists",
      "en": "New logo, analytics and private playlists"
    },
    "items": {
      "de": [
        "**Neues Logo** · Violette Balken und dezenter Glow auf transparentem Hintergrund.",
        "**Analytics** · Nutzungszeit, gehörte Musikminuten und meistgehörter Titel auf der Startseite. Die Daten bleiben lokal.",
        "**Privater Playlist-Import** · Geheimlinks werden im passenden Format an den SoundCloud-Player übergeben.",
        "**Aufgeräumte Startseite** · Kompakte Playlist-Kacheln, Recently Played mit Cover, eine dezente Changelog-Box und ein Link zum SoundCloud-Profil.",
        "**Vollbild** · Schärfere Cover, sanfter Hintergrund und ein Cover-Glow, der nach Möglichkeit die Farbe des Covers aufgreift.",
        "**Schnellerer Start** · Acht Sekunden Terminalstart mit chinesischem Gruß nach fünf Sekunden.",
        "**Discord Rich Presence** · Titel und Künstler bleiben sichtbar. Nur das Cover ist verlinkt."
      ],
      "en": [
        "**New logo** · Purple bars and a soft glow on a transparent background.",
        "**Analytics** · See app usage time, listening minutes, and your most-played track on Home. Stats stay local.",
        "**Private playlist imports** · Use the full SoundCloud share link. sync passes the secret token in the format expected by the player.",
        "**Cleaner Home** · Compact playlists, artwork in Recently Played, a quieter changelog card, and a link to the creator’s SoundCloud profile.",
        "**Fullscreen** · Sharper artwork, a softer backdrop, and a cover glow that can pick up the artwork’s color.",
        "**Faster startup** · The terminal opens for eight seconds and greets you after five.",
        "**Discord Rich Presence** · Track and artist remain visible. Only the artwork opens a link."
      ]
    }
  },
  {
    "id": "beta-11",
    "version": "b.0-sync-11",
    "date": "2026-12-22",
    "title": {
      "de": "Vollbild, Winter und neuer Start",
      "en": "Fullscreen, Winter and a new startup",
      "zh": "全屏播放、冬季主题和全新启动体验",
      "ru": "Полноэкранный режим, зима и новый запуск",
      "fr": "Plein écran, hiver et nouveau démarrage"
    },
    "items": {
      "de": [
        "**Vollbildplayer** · Großes Cover, leuchtende Schrift, animierter Hintergrund und Glas-Steuerung. F11 öffnet die Ansicht, Esc schließt sie.",
        "**Winter-Schneedecke** · Animierter Schnee auf der Player-Leiste mit eigenem Schalter.",
        "**Download-Schaltfläche** · Kopiert den SoundCloud-Link, öffnet KlickAud und bestätigt das Kopieren.",
        "**Terminalstart** · Violette CMD mit Version, Datum, Uhrzeit und chinesischem Gruß. Das klassische Splash-Art bleibt in den Einstellungen verfügbar."
      ],
      "en": [
        "**Fullscreen player** · Large artwork, glowing text, an animated backdrop and glass controls. Press F11 to enter and Esc to exit.",
        "**Winter snow cover** · Animated snow rests on the player bar and has its own switch.",
        "**Download shortcut** · Copies the SoundCloud track link, opens KlickAud and confirms the copy.",
        "**Terminal startup** · A purple CMD window shows the version, date, time and a Chinese greeting. The classic splash art is available in Settings."
      ],
      "zh": [
        "**全屏播放器** · 大封面、发光文字、动态背景和玻璃风格控件。按 F11 进入，按 Esc 退出。",
        "**冬季积雪** · 播放栏上的动态积雪可独立开关。",
        "**下载快捷按钮** · 复制 SoundCloud 曲目链接、打开 KlickAud 并显示复制提示。",
        "**终端启动** · 紫色命令行窗口显示版本、日期、时间和中文问候。可在设置中切换回经典启动画面。"
      ],
      "ru": [
        "**Полноэкранный плеер** · Большая обложка, светящийся текст, анимированный фон и стеклянная панель. F11 открывает режим, Esc закрывает.",
        "**Зимний снег** · Анимированный снег на панели плеера с отдельным переключателем.",
        "**Кнопка скачивания** · Копирует ссылку SoundCloud, открывает KlickAud и подтверждает копирование.",
        "**Запуск в терминале** · Фиолетовое окно CMD показывает версию, дату, время и приветствие на китайском. Классическая заставка доступна в настройках."
      ],
      "fr": [
        "**Lecteur plein écran** · Grande pochette, texte lumineux, fond animé et commandes en verre. F11 ouvre la vue, Échap la ferme.",
        "**Neige d’hiver** · La neige animée repose sur la barre de lecture et dispose de son propre bouton.",
        "**Raccourci de téléchargement** · Copie le lien SoundCloud, ouvre KlickAud et confirme la copie.",
        "**Démarrage dans le terminal** · Une fenêtre CMD violette affiche la version, la date, l’heure et un message en chinois. L’écran de démarrage classique reste disponible dans les réglages."
      ]
    }
  },
  {
    "id": "beta-10",
    "version": "b.0-sync-10",
    "date": "2026-12-22",
    "title": {
      "de": "Discord Rich Presence, Startseite und mehr",
      "en": "Discord Rich Presence, Home and more",
      "zh": "Discord Rich Presence、主页及更多更新",
      "ru": "Discord Rich Presence, главная и другие изменения",
      "fr": "Discord Rich Presence, accueil et autres nouveautés"
    },
    "items": {
      "de": [
        "**Discord Rich Presence** · Zeigt beim Hören Titel, Cover und Fortschritt. Der Cover-Link führt zu #welcome.",
        "**Neue Startseite** · Zeigt zuletzt bearbeitete Playlists und den aktuellen Changelog.",
        "**Track-Aktionen** · Titel lokal liken, teilen und zu einer Playlist hinzufügen.",
        "**SoundCloud-Import** · Kurzlinks werden unterstützt. Importierte Playlists erscheinen mit ihren Titeln in der Bibliothek.",
        "**Kompakte Tags** · Song- und Playlist-Tags leuchten in der Theme-Farbe. SoundCloud hat ein eigenes Wolkensymbol.",
        "**Winter-Theme** · Schnee bewegt sich flüssiger in drei Ebenen.",
        "**Titelleiste** · Benutzername, Uhrzeit und Datum wechseln mit einem Fade-in.",
        "**Performance** · Flüssigeres Scrollen in Playlists und Optimierungen für kleinere Windows-Builds."
      ],
      "en": [
        "**Discord Rich Presence** · Shows the track, artwork, and progress while you listen. The artwork links to #welcome.",
        "**New Home screen** · See your recently updated playlists and the latest changelog.",
        "**Track actions** · Like tracks locally, share them, and add them to a playlist.",
        "**SoundCloud imports** · Short links work, and imported playlists appear in your library with their tracks.",
        "**Compact tags** · Song and playlist tags glow in the theme color. SoundCloud has its own cloud icon.",
        "**Winter theme** · Snow drifts more smoothly across three layers.",
        "**Title bar** · Your username, local time, and date take turns fading in.",
        "**Performance** · Smoother playlist scrolling and optimizations for smaller Windows builds."
      ],
      "zh": [
        "**Discord Rich Presence** · 播放时显示曲目、封面和进度。点击封面可前往 #welcome。",
        "**全新主页** · 查看最近更新的播放列表和最新更新日志。",
        "**曲目操作** · 在本地点赞、分享或将曲目加入播放列表。",
        "**SoundCloud 导入** · 支持短链接，导入的播放列表及其曲目会出现在音乐库。",
        "**紧凑标签** · 曲目和播放列表标签使用主题色发光。SoundCloud 使用云朵图标。",
        "**冬季主题** · 三层飘雪效果更加流畅。",
        "**标题栏** · 用户名、当地时间和日期轮流淡入。",
        "**性能** · 播放列表滚动更流畅，并针对更小的 Windows 构建进行了优化。"
      ],
      "ru": [
        "**Discord Rich Presence** · Показывает трек, обложку и прогресс воспроизведения. Обложка ведёт в #welcome.",
        "**Новая главная** · Недавно изменённые плейлисты и свежий список изменений.",
        "**Действия с треками** · Ставьте локальные лайки, делитесь треками и добавляйте их в плейлисты.",
        "**Импорт SoundCloud** · Поддерживаются короткие ссылки. Плейлисты и их треки появляются в библиотеке.",
        "**Компактные метки** · Метки треков и плейлистов светятся цветом темы. У SoundCloud свой значок облака.",
        "**Зимняя тема** · Снег плавнее движется в трёх слоях.",
        "**Строка заголовка** · Имя пользователя, время и дата плавно сменяют друг друга.",
        "**Производительность** · Плавнее прокрутка плейлистов и оптимизация размера сборок Windows."
      ],
      "fr": [
        "**Discord Rich Presence** · Affiche le titre, la pochette et la progression pendant l’écoute. La pochette ouvre #welcome.",
        "**Nouvel accueil** · Retrouvez vos playlists récemment modifiées et les dernières nouveautés.",
        "**Actions sur les titres** · Aimez les titres localement, partagez-les et ajoutez-les à une playlist.",
        "**Import SoundCloud** · Les liens courts sont pris en charge. Les playlists importées et leurs titres figurent dans la bibliothèque.",
        "**Étiquettes compactes** · Les étiquettes brillent dans la couleur du thème. SoundCloud a sa propre icône de nuage.",
        "**Thème hiver** · La neige glisse plus doucement sur trois couches.",
        "**Barre de titre** · Le nom d’utilisateur, l’heure et la date apparaissent en fondu à tour de rôle.",
        "**Performances** · Défilement des playlists plus fluide et optimisations pour des builds Windows plus légers."
      ]
    }
  },
  {
    id: 'beta-09',
    version: 'b.0-sync-09',
    date: '2026-12-14',
    title: {
      "de": "Crossfade-Fix",
      "en": "Crossfade fix",
      "zh": "淡入淡出修复",
      "ru": "Исправление кроссфейда",
      "fr": "Correctif du fondu enchaîné"
    },
    items: {
      "de": [
            "Crossfade-Fehler behoben: SoundCloud hat den alten Titel pausiert, sobald der nächste startete, deshalb gab es nur einen harten Wechsel",
            "Crossfade wie bei Spotify: Der nächste Titel wird vorgeladen und startet genau X Sekunden vor Ende, beide Titel blenden dann gleichzeitig aus und ein",
            "Sanfteres Überblenden mit gleichbleibender Gesamtlautstärke"
      ],
      "en": [
            "Crossfade bug fixed: SoundCloud paused the old track as soon as the next one started, so there was only a hard cut",
            "Crossfade like Spotify: the next track is preloaded and starts exactly X seconds before the end, then both tracks fade out and in at the same time",
            "Smoother fading with constant overall loudness"
      ],
      "zh": [
            "修复淡入淡出：下一首开始时 SoundCloud 会暂停上一首，因此只会硬切换",
            "像 Spotify 一样的淡入淡出：下一首会提前加载，并在结束前恰好 X 秒开始，两首随后同时淡出和淡入",
            "更柔和的过渡，整体音量保持不变"
      ],
      "ru": [
            "Исправлена ошибка кроссфейда: SoundCloud ставил прежний трек на паузу, как только начинался следующий, поэтому был только резкий переход",
            "Кроссфейд как в Spotify: следующий трек заранее загружается и стартует ровно за X секунд до конца, затем оба трека одновременно затухают и нарастают",
            "Более плавное наложение с неизменной общей громкостью"
      ],
      "fr": [
            "Bug du fondu enchaîné corrigé : SoundCloud mettait l'ancien titre en pause dès que le suivant démarrait, d'où une simple coupure",
            "Fondu enchaîné comme sur Spotify : le titre suivant est préchargé et démarre exactement X secondes avant la fin, puis les deux titres s'estompent et apparaissent en même temps",
            "Fondu plus doux avec un volume global constant"
      ]
    }
  },
  {
    id: 'beta-08',
    version: 'b.0-sync-08',
    date: '2026-12-14',
    title: {
      "de": "Neue Titelleiste, Crossfade und mehr",
      "en": "New title bar, crossfade and more",
      "zh": "新标题栏、淡入淡出等",
      "ru": "Новая строка заголовка, кроссфейд и не только",
      "fr": "Nouvelle barre de titre, fondu enchaîné et plus"
    },
    items: {
      "de": [
            "Rechtsklick auf freien Platz in der Bibliothek: Playlist erstellen oder SoundCloud-Playlist importieren",
            "Rechtsklick auf eine Playlist: Cover ändern",
            "Crossfade überarbeitet: weiches Überblenden wie bei Spotify, 0 bis 5 Sekunden",
            "Lautstärke bleibt bei Songwechsel, Pause und Shuffle jetzt stabil",
            "Mehr Transparenz bei der Glas-Optik über dem Hintergrund",
            "Themes: kleingeschriebene Namen ohne Beschreibung, Winter in Schwarz-Weiß mit Schnee auch im Vordergrund",
            "Neue Titelleiste mit atmendem Glow: Version und c:/benutzername in Pixelschrift",
            "Neue Einstellung Smooth Scrolling",
            "Aktiver Tab blendet die Texte der anderen aus, Tabs im Bright-Modus gut lesbar",
            "Tray-Icon erscheint jetzt zuverlässig, Minimieren in den Tray ist optional",
            "Das X fragt jetzt, ob Sync wirklich komplett beendet werden soll",
            "Nach dem Einfügen von Links erscheint eine kurze Meldung mit der Anzahl",
            "Neue Sprachen: 中文, Русский und Français"
      ],
      "en": [
            "Right-click empty space in the library: create a playlist or import a SoundCloud playlist",
            "Right-click a playlist: change cover",
            "Crossfade reworked: smooth fading like Spotify, 0 to 5 seconds",
            "Volume now stays stable on track changes, pause and shuffle",
            "More transparency for the glass look over the background",
            "Themes: lowercase names without descriptions, Winter in black and white with snow in the foreground too",
            "New title bar with breathing glow: version and c:/username in pixel font",
            "New setting: Smooth scrolling",
            "The active tab hides the labels of the others, tabs are easy to read in Bright mode",
            "Tray icon now appears reliably, minimizing to the tray is optional",
            "The X now asks whether Sync should really quit completely",
            "After pasting links a short message shows how many were imported",
            "New languages: 中文, Русский and Français"
      ],
      "zh": [
            "在音乐库空白处右键：创建播放列表或导入 SoundCloud 播放列表",
            "右键点击播放列表：更换封面",
            "重做淡入淡出：像 Spotify 一样平滑过渡，0 到 5 秒",
            "切换曲目、暂停和随机播放时音量保持稳定",
            "毛玻璃效果更通透，背景更清晰",
            "主题：名称改为小写且不再有描述，冬季主题为黑白并在前景也有飘雪",
            "全新标题栏与呼吸光效：版本号和 c:/用户名，使用像素字体",
            "新增设置：平滑滚动",
            "当前标签页会隐藏其他标签的文字，亮色模式下标签清晰可见",
            "托盘图标现在能稳定显示，最小化到托盘为可选项",
            "点击 X 时会询问是否真的要完全退出 Sync",
            "粘贴链接后会弹出简短提示并显示导入数量",
            "新增语言：中文、Русский 和 Français"
      ],
      "ru": [
            "Правый клик по пустому месту в библиотеке: создать плейлист или импортировать плейлист SoundCloud",
            "Правый клик по плейлисту: сменить обложку",
            "Кроссфейд переработан: плавный переход как в Spotify, от 0 до 5 секунд",
            "Громкость теперь остаётся стабильной при смене трека, паузе и перемешивании",
            "Больше прозрачности у стеклянного эффекта над фоном",
            "Темы: названия строчными без описаний, зима в чёрно-белом с падающим снегом и на переднем плане",
            "Новая строка заголовка с «дышащим» свечением: версия и c:/имя пользователя пиксельным шрифтом",
            "Новая настройка: плавная прокрутка",
            "Активная вкладка скрывает подписи остальных, вкладки хорошо читаются в светлом режиме",
            "Значок в трее теперь появляется надёжно, сворачивание в трей по желанию",
            "Крестик теперь спрашивает, действительно ли полностью выйти из Sync",
            "После вставки ссылок появляется короткое сообщение с количеством",
            "Новые языки: 中文, Русский и Français"
      ],
      "fr": [
            "Clic droit sur un espace vide de la bibliothèque : créer une playlist ou importer une playlist SoundCloud",
            "Clic droit sur une playlist : changer la pochette",
            "Fondu enchaîné refait : transition fluide comme sur Spotify, de 0 à 5 secondes",
            "Le volume reste désormais stable lors des changements de titre, de la pause et de la lecture aléatoire",
            "Plus de transparence pour l'effet verre au-dessus de l'arrière-plan",
            "Thèmes : noms en minuscules sans description, Hiver en noir et blanc avec de la neige aussi au premier plan",
            "Nouvelle barre de titre avec halo « respirant » : version et c:/nom d'utilisateur en police pixel",
            "Nouveau réglage : défilement fluide",
            "L'onglet actif masque les libellés des autres, onglets bien lisibles en mode clair",
            "L'icône de la zone de notification apparaît désormais de façon fiable, réduire vers la zone est facultatif",
            "La croix demande maintenant si Sync doit vraiment se fermer complètement",
            "Après avoir collé des liens, un court message indique leur nombre",
            "Nouvelles langues : 中文, Русский et Français"
      ]
    }
  },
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
