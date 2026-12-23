'use strict'
const $ = id => document.getElementById(id)
const key = 'sync.mobile.v1'
let data = { tracks: [], lists: [], theme: 'Violet' }
try { data = JSON.parse(localStorage.getItem(key)) || data }
catch { $('status').textContent = 'Local storage unavailable.' }
let view = 'all'
let current
let api
const message = text => { $('status').textContent = text }
function save() {
  try { localStorage.setItem(key, JSON.stringify(data)) }
  catch { message('Could not save your library. Check device storage.') }
  render()
}
function element(tag, text) {
  const item = document.createElement(tag)
  item.textContent = text
  return item
}
function button(text, fn, label = text) {
  const b = element('button', text)
  b.setAttribute('aria-label', label)
  b.onclick = fn
  return b
}
function show(title) {
  $('sheet').querySelector('h2').textContent = title
  $('options').replaceChildren()
  $('sheet').showModal()
}
$('close').onclick = () => $('sheet').close()
$('install').onclick = () => {
  const de = navigator.language.startsWith('de')
  show(de ? 'So funktioniert sync' : 'How to use')
  const steps = de ? [
    ['Auf dem iPhone installieren', 'Öffne diese Seite in Safari. Tippe auf Teilen (ggf. unter …), dann auf „Zu Home-Bildschirm hinzufügen“. Aktiviere „Als Web-App öffnen“, falls angezeigt, und tippe auf „Hinzufügen“. Öffne sync über das neue Symbol, bevor du deine Bibliothek anlegst.'],
    ['Musik hinzufügen', 'Kopiere in Safari die vollständige Adresse eines öffentlichen SoundCloud-Titels oder Sets. Füge sie in Library ein und tippe auf +. Kurzlinks zuerst im Browser öffnen. Sets bleiben ein Eintrag.'],
    ['Musik abspielen', 'Tippe auf einen Titel. Falls die Wiedergabe nicht automatisch startet, tippe im SoundCloud-Player auf ▶. Mit × schließt du den Player. Streaming braucht Internet.'],
    ['Playlists & Favoriten', 'Tippe auf + Playlist, gib einen Namen ein und wähle Create. Über ••• ordnest du Titel zu. Das Herz speichert einen Titel unter Favorites. Erneutes Tippen entfernt ihn dort.'],
    ['Themes wechseln', 'Wähle unter Themes Violet, Winter oder Sakura. Bei reduzierter Bewegung bleiben die Animationen aus.'],
    ['Wo sind meine Daten?', 'sync speichert deine Bibliothek lokal. Über Account kannst du öffentliche Titel, Playlists und Favoriten zusammenführen. Beim Löschen der Websitedaten können deine Playlists verloren gehen.']
  ] : [
    ['Install on iPhone', 'Open this page in Safari. Tap Share (under … on some layouts), then Add to Home Screen. Enable Open as Web App if shown and tap Add. Launch sync from its new icon before building your library.'],
    ['Add music', 'Copy the full address of a public SoundCloud track or set from Safari. Paste it in Library and tap +. Open short links in a browser first. Each set stays together as one item.'],
    ['Play music', 'Tap a track. If playback does not start, tap ▶ in the SoundCloud player. Tap × to close it. Streaming requires internet access.'],
    ['Playlists & favorites', 'Tap + Playlist, enter a name and tap Create. Use ••• beside a track to add it to a playlist. Tap the heart to save it to Favorites or tap again to remove it.'],
    ['Change themes', 'Choose Violet, Winter or Sakura in Themes. Animations respect your Reduce Motion setting.'],
    ['Where is my library?', 'Your library stays on this device. Use Account to merge public tracks, playlists and favorites across devices. Clearing website data can erase your playlists.']
  ]
  for (const [title, text] of steps) {
    const section = document.createElement('details')
    section.open = title === steps[0][0]
    section.append(element('summary', title), element('p', text))
    $('options').append(section)
  }
  $('sheet').scrollTop = 0
}
$('account').onclick = () => openAccount()
async function openAccount(callback) {
  if ($('sheet').open) $('sheet').close()
  show('sync')
  const target = element('div','')
  $('options').append(target)
  try {
    const { accountPanel, finishDiscord } = await import('./account.js')
    let failed = false
    if (callback) {
      try { await finishDiscord(callback.code) }
      catch { failed = true }
    }
    accountPanel(target, navigator.language.split('-')[0],
      () => ({version:1,tracks:data.tracks,lists:data.lists}),
      cloud => {
        const old = new Map(data.tracks.map(t => [t.url,t]))
        for (const track of cloud.tracks) {
          const existing = old.get(track.url)
          if (existing) existing.favorite = track.favorite
          else data.tracks.push(track)
        }
        for (const list of cloud.lists) {
          const existing = data.lists.find(l => l.id === list.id)
          if (existing) existing.urls = [...new Set([...existing.urls,...list.urls])]
          else data.lists.push(list)
        }
        localStorage.setItem(key,JSON.stringify(data))
        render()
      }, undefined, failed)
  } catch { target.textContent = 'Account unavailable' }
}
function normalize(input) {
  try {
    const u = new URL(input)
    if (!/^https:\/\/(?:(?:www|m)\.)?soundcloud\.com\//i.test(u.href)) return
    if (!/^\/[^/]+\/(?:sets\/)?[^/]+\/?$/.test(u.pathname) || u.searchParams.has('secret_token')) return
    return 'https://soundcloud.com' + u.pathname.replace(/\/$/, '')
  } catch { return }
}
function widgetApi() {
  if (!api) api = new Promise((resolve,reject) => {
    const script = document.createElement('script')
    script.src = 'https://w.soundcloud.com/player/api.js'
    script.onload = () => window.SC?.Widget ? resolve(window.SC.Widget) : reject()
    script.onerror = reject
    document.head.append(script)
  })
  return api
}
function dismiss() {
  current = null
  $('embed').replaceChildren()
  $('player').hidden = true
  document.body.classList.remove('playing')
}
async function play(track) {
  const url = normalize(track.url)
  if (!url) return
  dismiss()
  current = track
  $('now').textContent = track.title
  $('player').hidden = false
  document.body.classList.add('playing')
  const frame = document.createElement('iframe')
  frame.title = 'SoundCloud player'
  frame.allow = 'autoplay'
  frame.src = 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(url) + '&auto_play=true&hide_related=true&show_comments=false&color=%239e58ff'
  $('embed').append(frame)
  const active = () => frame.isConnected
  try {
    const Widget = await widgetApi()
    if (!active()) return
    const widget = Widget(frame)
    widget.bind(Widget.Events.ERROR, () => {
      if (active()) $('now').textContent = 'Unavailable on SoundCloud'
    })
    widget.bind(Widget.Events.READY, () => {
      widget.getSounds(sounds => {
        if (!active() || !sounds?.length) return
        const first = sounds[0]
        if (!url.includes('/sets/')) track.title = first.title || track.title
        track.artist = first.user?.username || track.artist
        if (/^https:\/\/[\w.-]+\.sndcdn\.com\//.test(first.artwork_url)) track.art = first.artwork_url
        $('now').textContent = track.title
        save()
      })
    })
    widget.bind(Widget.Events.FINISH, () => {
      if (!active() || url.includes('/sets/')) return
      const next = sequence[sequence.indexOf(track)+1]
      if (next && sequence.includes(track)) start(next,sequence)
    })
  } catch {
    api = undefined
    if (active()) $('now').textContent = 'Check connection or use embedded controls'
  }
}
let sequence = []
function start(track, list) {
  sequence = list
  message('')
  void play(track)
}
$('dismiss').onclick = dismiss
function select(id) {
  view = id
  $('create').hidden = true
  message('')
  render()
  window.scrollTo(0,0)
}
$('homeTab').onclick = () => select('all')
$('favTab').onclick = () => select('fav')
$('themeTab').onclick = () => select('themes')
$('newList').onclick = () => {
  $('create').hidden = !$('create').hidden
  if (!$('create').hidden) $('name').focus()
}
$('create').onsubmit = e => {
  e.preventDefault()
  const name = $('name').value.trim()
  if (!name) return
  const list = {id:crypto.randomUUID(), name, urls:[]}
  data.lists.unshift(list)
  $('name').value = ''
  select(list.id)
  save()
}
$('add').onsubmit = e => {
  e.preventDefault()
  const url = normalize($('link').value)
  if (!url) return message('Use a full public SoundCloud track or set link.')
  let track = data.tracks.find(t => t.url === url)
  if (!track) {
    const parts = url.split('/')
    track = {url,title:parts.at(-1).replaceAll('-',' '),artist:parts[3],favorite:false}
    data.tracks.unshift(track)
  }
  const list = data.lists.find(l => l.id === view)
  if (list && !list.urls.includes(url)) list.urls.unshift(url)
  $('link').value = ''
  message('')
  save()
  start(track,visible())
}
function visible() {
  if (view === 'fav') return data.tracks.filter(t => t.favorite)
  const list = data.lists.find(l => l.id === view)
  if (!list) return data.tracks
  const map = new Map(data.tracks.map(t => [t.url,t]))
  return list.urls.map(url => map.get(url)).filter(Boolean)
}
function options(track) {
  show(track.title)
  if (!data.lists.length) $('options').append(element('p','Create a playlist in Library to organize your tracks.'))
  for (const list of data.lists) {
    const included = list.urls.includes(track.url)
    $('options').append(button((included ? 'Remove from ' : 'Add to ') + list.name, () => {
      if (included) list.urls = list.urls.filter(url => url !== track.url)
      else list.urls.push(track.url)
      $('sheet').close()
      save()
    }))
  }
  $('options').append(button('Remove from library', () => {
    if (!confirm('Remove this item from your library and all playlists?')) return
    if (track === current) dismiss()
    sequence = sequence.filter(t => t !== track)
    data.tracks = data.tracks.filter(t => t !== track)
    for (const list of data.lists) list.urls = list.urls.filter(url => url !== track.url)
    $('sheet').close()
    save()
  }))
}
function effects(parent, theme, preview = false) {
  const layer = element('span','')
  layer.className = 'particles ' + theme
  layer.setAttribute('aria-hidden','true')
  const count = theme === 'Violet' ? 2 : preview ? 9 : theme === 'Winter' ? 40 : 23
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('i')
    const duration = (preview ? 4 : 10) + i * 7 % 9
    const size = (theme === 'Sakura' ? 5 : 1.5) + i * 13 % 4
    dot.style.setProperty('--x', (i * 37 + 5) % 100 + '%')
    dot.style.setProperty('--size', size * (preview ? .8 : 1) + 'px')
    dot.style.setProperty('--alpha', String(.38 + (i * 17 % 55) / 100))
    dot.style.setProperty('--time', duration + 's')
    dot.style.setProperty('--delay', -(i * .618 % 1) * duration + 's')
    layer.append(dot)
  }
  parent.replaceChildren(layer)
}
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
function updateWallpaper() {
  const scene = $('scene')
  let video = scene.querySelector('video')
  if (data.theme !== 'Sakura' || reducedMotion.matches) {
    if (video) {
      video.pause()
      video.remove()
    }
    return
  }
  if (!video) {
    video = document.createElement('video')
    video.muted = video.defaultMuted = true
    video.loop = video.autoplay = video.playsInline = true
    video.disablePictureInPicture = true
    video.setAttribute('webkit-playsinline', '')
    video.poster = './sakura.jpg'
    video.src = './sakura.mp4'
    scene.prepend(video)
  }
  if (document.hidden) video.pause()
  else if (video.paused) video.play().catch(() => { /* Keep the poster if autoplay is blocked. */ })
}
reducedMotion.addEventListener('change', updateWallpaper)
document.addEventListener('visibilitychange', updateWallpaper)
document.addEventListener('click', () => {
  if ($('scene').querySelector('video')?.paused) updateWallpaper()
})
function render() {
  if (document.body.dataset.theme !== data.theme) {
    document.body.dataset.theme = data.theme
    effects($('scene'),data.theme)
    updateWallpaper()
  }
  const fav = view === 'fav', themes = view === 'themes'
  $('library').hidden = themes
  $('themes').hidden = !themes
  for (const tab of document.querySelectorAll('nav button')) {
    tab.setAttribute('aria-pressed',String(tab.id === (themes ? 'themeTab' : fav ? 'favTab' : 'homeTab')))
  }
  if (themes) {
    $('choices').replaceChildren(...['Violet','Winter','Sakura'].map(name => {
      const b = button(name, () => { data.theme = name; save() })
      effects(b,name,true)
      b.append(document.createTextNode(name))
      b.setAttribute('aria-pressed',String(data.theme === name))
      return b
    }))
    return
  }
  $('library').querySelector('h1').textContent = fav ? 'Favorites' : 'Your library'
  $('add').hidden = $('newList').hidden = $('collections').hidden = fav
  $('collections').replaceChildren()
  if (data.lists.length) {
    for (const item of [{id:'all',name:'All'},...data.lists]) {
      const b = button(item.name, () => select(item.id))
      b.setAttribute('aria-pressed',String(view === item.id))
      $('collections').append(b)
    }
  }
  const list = data.lists.find(l => l.id === view)
  $('heading').textContent = list?.name || (fav ? 'Liked tracks' : 'All tracks')
  if (list) $('heading').append(button('Delete playlist', () => {
    if (!confirm('Delete playlist? Tracks stay in your library.')) return
    data.lists = data.lists.filter(l => l !== list)
    select('all')
    save()
  }))
  const items = visible()
  $('tracks').replaceChildren()
  if (!items.length) {
    const box = element('div','')
    box.className = 'empty'
    const logo = new Image()
    logo.src = 'icon.png'
    logo.alt = ''
    box.append(logo, element('strong', fav ? 'No favorites yet' : list ? 'This playlist is empty' : 'Start with a song'),
      element('p',fav ? 'Tap the heart beside a track to save it here.' : list ? 'Paste a link above or use the menu beside a track in All.' : 'Copy a public track or set link from SoundCloud and paste it above.'))
    $('tracks').append(box)
  }
  for (const track of items) {
    const row = element('div','')
    row.className = 'track'
    const open = button('', () => start(track,items),'Play ' + track.title)
    const img = new Image()
    img.alt = ''
    img.loading = 'lazy'
    img.src = track.art || 'icon.png'
    const label = element('span','')
    label.append(element('strong',track.title),element('small',track.artist + (track.url.includes('/sets/') ? ' · Set' : '')))
    open.append(img,label)
    const heart = button(track.favorite ? '♥' : '♡', () => {track.favorite = !track.favorite; save()},'Favorite ' + track.title)
    heart.className = 'heart'
    heart.setAttribute('aria-pressed',String(track.favorite))
    row.append(open,heart,button('•••', () => options(track),'Options for ' + track.title))
    $('tracks').append(row)
  }
}
function resumeDiscord(code) {
  void openAccount({code})
}
const params = new URLSearchParams(location.search)
const returning = params.has('code') || params.has('error') || location.hash === '#account'
if (returning) {
  history.replaceState(null,'',location.pathname)
  if (params.has('code') || params.has('error')) resumeDiscord(params.get('code'))
  else void openAccount()
}
render()
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => message('Offline interface unavailable.'))

// Safari installs the current page. Always show the system steps under /app/.
const standalone = () => navigator.standalone || matchMedia('(display-mode: standalone)').matches
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const german = navigator.language.startsWith('de')
function setup() {
  if (standalone()) return
  show(german ? 'sync einrichten' : 'Set up sync')
  const steps = german ? [
    ['Teilen', 'Tippe in Safari auf das Teilen-Symbol. Es kann im Menü „…“ stehen.'],
    ['Zum Home-Bildschirm', 'Wähle „Zu Home-Bildschirm hinzufügen“. Scrolle bei Bedarf nach unten.'],
    ['Hinzufügen', 'Lass „Als Web-App öffnen“ aktiviert, falls angezeigt. Tippe auf „Hinzufügen“ und öffne das neue sync-Symbol.']
  ] : [
    ['Share', 'Tap the Share icon in Safari. It may be inside the … menu.'],
    ['Add to Home Screen', 'Scroll down the share sheet and tap Add to Home Screen.'],
    ['Add', 'Keep Open as Web App enabled if shown. Tap Add, then launch sync from your Home Screen.']
  ]
  if (!iphone) {
    $('options').append(element('p', german ? 'Öffne diesen Link auf deinem iPhone in Safari.' : 'Open this link in Safari on your iPhone.'))
    const url = new URL('./', location.href).href + '#setup'
    const link = element('p',url)
    link.style.overflowWrap = 'anywhere'
    const copy = button(german ? 'Link kopieren' : 'Copy link', async () => {
      try {
        await navigator.clipboard.writeText(url)
        copy.textContent = german ? 'Link kopiert ✓' : 'Copied ✓'
      } catch { window.prompt('sync mobile',url) }
    })
    $('options').append(link,copy)
  } else {
    const list = element('ol','')
    list.className = 'install-steps'
    for (const [title, description] of steps) {
      const row = element('li','')
      row.append(element('strong',title),element('p',description))
      list.append(row)
    }
    const icon = document.createElementNS('http://www.w3.org/2000/svg','svg')
    icon.setAttribute('viewBox','0 0 24 24')
    icon.setAttribute('aria-hidden','true')
    const path = document.createElementNS(icon.namespaceURI,'path')
    path.setAttribute('d','M8 9H5v12h14V9h-3M12 15V2m-5 5 5-5 5 5')
    icon.append(path)
    list.querySelector('strong').append(icon)
    $('options').append(list)
  }
  $('close').textContent = german ? 'Direkt im Browser starten' : 'Continue in browser'
  $('sheet').addEventListener('close', () => {
    $('close').textContent = 'Done'
    try { localStorage.setItem('sync.setup.seen','1') } catch {}
  },{once:true})
}
if (location.hash === '#setup') {
  history.replaceState(null,'',location.pathname + location.search)
  setup()
} else if (!returning && iphone && !standalone()) {
  try { if (!localStorage.getItem('sync.setup.seen') && !data.tracks.length) setup() } catch {}
}
