let miniWidget
let miniPlaying = false
let expandedPlayer = false
function updateAndroidPlayer() {
  $('player').hidden = !current || !expandedPlayer
  document.body.classList.toggle('playing', Boolean(current && expandedPlayer))
  $('miniToggle').textContent = miniPlaying ? 'Ⅱ' : '▶'
  $('miniToggle').ariaLabel = miniPlaying ? 'Pause' : 'Play'
  $('miniTitle').textContent = current?.title || 'Pick a track'
  $('miniArtist').textContent = current?.artist || 'Your library'
}
function bindAndroidPlayer(widget, events, active) {
  miniWidget = widget
  for (const [event, playing] of [[events.PLAY,true],[events.PAUSE,false]]) {
    widget.bind(event, () => {
      if (!active()) return
      miniPlaying = playing
      updateAndroidPlayer()
    })
  }
}
function resetAndroidPlayer() {
  miniWidget = undefined
  miniPlaying = false
  expandedPlayer = false
  updateAndroidPlayer()
}
$('miniToggle').onclick = () => {
  if (current && miniWidget) {
    miniWidget.toggle()
  } else if (current) {
    expandedPlayer = true
    updateAndroidPlayer()
  } else {
    select('all')
  }
}
$('miniDetails').onclick = () => {
  if (!current) return select('all')
  expandedPlayer = !expandedPlayer
  updateAndroidPlayer()
}
$('androidHomeTab').onclick = () => select('home')
$('androidAccountTab').onclick = () => void openAccount()
$('profile').onclick = () => void openAccount()
$('yourLikes').onclick = () => select('fav')
function renderAndroidHome() {
  $('androidHome').hidden = view !== 'home'
  $('androidHomeTab').setAttribute('aria-pressed', String(view === 'home'))
  $('themeTab').setAttribute('aria-pressed',String(view === 'themes'))
  $('homeTab').setAttribute('aria-pressed', String(view !== 'home' && view !== 'themes'))
  updateAndroidPlayer()
  if (view !== 'home') return
  $('likeCount').textContent = String(data.tracks.filter(t => t.favorite).length)
  const tiles = $('playlistTiles')
  tiles.replaceChildren()
  if (!data.lists.length) {
    const add = button('+ Create a playlist', () => { select('all'); $('newList').click() })
    add.className = 'no-playlists'
    tiles.append(add)
    return
  }
  const tracks = new Map(data.tracks.map(t => [t.url,t]))
  for (const list of data.lists) {
    const tile = button('', () => select(list.id), list.name)
    const source = list.urls.map(url => tracks.get(url)).find(track => track?.art)?.art
    const cover = source ? new Image() : element('span','♫')
    if (source) { cover.src = source; cover.alt = ''; cover.loading = 'lazy' }
    else cover.className = 'tile-icon'
    tile.append(cover, element('strong',list.name))
    tiles.append(tile)
  }
}
window.addEventListener('sync-android-profile', ({detail}) => {
  $('profile').querySelector('strong').textContent = detail?.name || 'sync'
  $('profile').querySelector('img').src = detail?.avatar || 'icon.png'
})
