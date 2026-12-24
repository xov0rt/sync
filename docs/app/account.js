// Only a Supabase publishable key belongs here. No server credentials.
const endpoint = 'https://josnlktdcwciilevtced.supabase.co'
const publishable = 'sb_publishable_nzi_HpD8U0ngcqCgHhfurQ_50QrYTbL'
export const configured = /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(endpoint) && publishable.startsWith('sb_publishable_')

// Only ordinary public permalinks. Never copy share tokens, cover data or playback history.
function publicUrl(input) {
  if (typeof input !== 'string' || input.length > 512) return ''
  const match = input.match(/^https:\/\/(?:(?:www|m)\.)?soundcloud\.com\/([a-z0-9_-]+\/(?:sets\/)?[a-z0-9_-]+)\/?$/i)
  return match && !match[1].split('/').at(-1).startsWith('s-') ? 'https://soundcloud.com/' + match[1] : ''
}
const label = value => typeof value === 'string' ? value.slice(0,200) : ''
export function mergeLibrary(...sources) {
  const songs = new Map(), lists = new Map()
  for (const source of sources) {
    if (source.version !== 1 || !Array.isArray(source.tracks) || !Array.isArray(source.lists)) throw Error('format')
    for (const t of source.tracks) {
      const url = publicUrl(t.url)
      if (!url) continue
      const old = songs.get(url)
      songs.set(url,{url, title:old?.title || label(t.title) || url.split('/').pop(),
        artist:old?.artist || label(t.artist), favorite:t.favorite === true || old?.favorite === true})
    }
    for (const list of source.lists) {
      if (!/^[\w-]{1,80}$/.test(list.id) || typeof list.id !== 'string' ||
          ['all','fav','themes','favorites'].includes(list.id) || !Array.isArray(list.urls)) continue
      const urls = list.urls.map(publicUrl).filter(url => songs.has(url))
      if (list.urls.length && !urls.length) continue
      const old = lists.get(list.id)
      lists.set(list.id,{id:list.id,name:old?.name || label(list.name) || 'Playlist',
        urls:[...new Set([...(old?.urls || []),...urls])]})
    }
  }
  return {version:1,tracks:[...songs.values()],lists:[...lists.values()]}
}

const sessionKey = 'sync.account.session.v1'
function readSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(sessionKey))
    if (typeof saved?.refresh_token === 'string' && typeof saved.access_token === 'string' &&
        Number.isFinite(saved.expires_at) && saved.user?.id) return saved
  } catch {}
  return null
}

let session = readSession()
if (!session && location.origin === 'https://xov0rt.github.io') {
  try {
    const previous = JSON.parse(sessionStorage.getItem('sync.web.account.v1'))
    if (previous?.refresh_token && previous.user?.id) setSession(previous)
    sessionStorage.removeItem('sync.web.account.v1')
  } catch {}
}

function setSession(next) {
  session = next
  try {
    if (next) localStorage.setItem(sessionKey,JSON.stringify(next))
    else localStorage.removeItem(sessionKey)
  } catch {}
}

const profileEvent = 'sync-profile'
export function currentProfile() {
  if (!session) return null
  const meta = session.user.user_metadata || {}
  const name = session.user.app_metadata?.sync_username || meta.global_name || meta.full_name ||
    meta.preferred_username || meta.username || session.user.email
  const avatar = typeof meta.sync_avatar === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,65536}$/.test(meta.sync_avatar)
    ? meta.sync_avatar
    : typeof meta.avatar_url === 'string' && /^https:\/\/cdn\.discordapp\.com\/(avatars|embed\/avatars)\//.test(meta.avatar_url)
      ? meta.avatar_url : ''
  const badge = session.user.app_metadata?.sync_badge === 'OWNER' &&
    session.user.app_metadata?.sync_username?.toLowerCase() === 'xyz' ? 'OWNER' : 'USER'
  return {name, avatar, badge}
}
export function profileBadges(role) {
  const group = document.createElement('span')
  group.className = 'account-badges'
  for (const text of role === 'OWNER' ? ['OWNER','sync'] : ['USER']) {
    const badge = document.createElement('span')
    badge.className = 'account-badge'
    badge.dataset.badge = text
    badge.textContent = text
    group.append(badge)
  }
  return group
}
async function resizeAvatar(file) {
  if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) throw Error('image')
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const size = Math.min(bitmap.width, bitmap.height)
    canvas.getContext('2d').drawImage(bitmap,(bitmap.width-size)/2,(bitmap.height-size)/2,size,size,0,0,128,128)
    return canvas.toDataURL('image/jpeg',.84)
  } finally { bitmap.close() }
}
const verifierKey = 'sync.discord.pkce'
const loginText = {
  de: ['Mit Discord anmelden', 'Discord-Anmeldung noch nicht freigeschaltet.', 'Anmeldung abgebrochen oder abgelaufen. Bitte erneut versuchen.'],
  en: ['Continue with Discord', 'Discord login is not enabled yet.', 'Login cancelled or expired. Please try again.'],
  fr: ['Continuer avec Discord', 'Discord est indisponible.', 'Connexion annulée ou expirée.'],
  ru: ['Войти через Discord', 'Discord пока недоступен.', 'Вход отменён или истёк.'],
  zh: ['使用 Discord 登录', 'Discord 登录尚未启用。', '登录已取消或过期。']
}
const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
async function exchange(code, verifier) {
  if (!/^[\w-]{20,256}$/.test(code) || !/^[\w-]{43}$/.test(verifier)) throw Error('oauth')
  const result = await request('/auth/v1/token?grant_type=pkce','POST',{auth_code:code,code_verifier:verifier})
  if (!result?.user?.id || !result.access_token) throw Error('oauth')
  const {access_token,refresh_token,expires_at,user} = result
  setSession({access_token,refresh_token,expires_at,user})
}
async function discord(desktop) {
  const settings = await request('/auth/v1/settings','GET')
  if (!settings.external?.discord) throw Error('disabled')
  const verifier = encode(crypto.getRandomValues(new Uint8Array(32)))
  const challenge = encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))))
  if (desktop) {
    const code = await desktop(challenge)
    await exchange(code,verifier)
    return
  }
  const android = location.hostname === 'appassets.androidplatform.net'
  const redirect = android ? 'io.github.xov0rt.sync.mobile://auth/callback'
    : webSessionKey && location.pathname === '/sync/' ? new URL('./app/',location.href).href
    : new URL('./',location.href).href
  const url = new URL(endpoint+'/auth/v1/authorize')
  url.search = new URLSearchParams({provider:'discord',redirect_to:redirect,code_challenge:challenge,code_challenge_method:'s256'})
  if (webSessionKey) {
    if (location.pathname === '/sync/') sessionStorage.setItem('sync.oauth.return', 'website')
    else sessionStorage.removeItem('sync.oauth.return')
  }
  sessionStorage.setItem(verifierKey,JSON.stringify({verifier,expires:Date.now()+600000}))
  location.assign(url.href)
}
export async function finishDiscord(code) {
  const saved = sessionStorage.getItem(verifierKey)
  sessionStorage.removeItem(verifierKey)
  const pending = saved && JSON.parse(saved)
  if (!pending || pending.expires < Date.now() || !code) throw Error('oauth')
  await exchange(code,pending.verifier)
}
async function request(path, method, body, token) {
  const headers = { apikey:publishable, 'Content-Type':'application/json' }
  if (token) headers.Authorization = 'Bearer ' + token
  if (path.startsWith('/rest/') && method !== 'GET') headers.Prefer = 'return=representation'
  const response = await fetch(endpoint + path, { method,headers,body:JSON.stringify(body),
    cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000) })
  if (!response.ok) throw Error(String(response.status))
  const text = await response.text()
  return text ? JSON.parse(text) : null
}
async function access() {
  const active = session
  if (!active) throw Error('401')
  if (active.expires_at * 1000 < Date.now() + 60000) {
    const next = await request('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:active.refresh_token})
    if (session !== active) throw Error('401')
    setSession(next)
  }
  return session
}
export async function soundCloudConnection(body) {
  const active = await access()
  const result = await request('/functions/v1/soundcloud-likes','POST',body,active.access_token)
  if (session?.user.id !== active.user.id) throw Error('401')
  return result
}
async function sync(read,apply) {
  const active = await access()
  const path = '/rest/v1/sync_libraries'
  const [row] = await request(path+'?select=revision,library','GET',undefined,active.access_token)
  if (active !== session) return
  const snapshot = read()
  const library = mergeLibrary(snapshot,...(row ? [row.library] : []))
  const revision = crypto.randomUUID()
  const result = await request(row ? path+'?revision=eq.'+encodeURIComponent(row.revision) : path,
    row ? 'PATCH' : 'POST',{library,revision},active.access_token)
  if (!result?.length) throw Error('409')
  if (active !== session || JSON.stringify(snapshot) !== JSON.stringify(read())) throw Error('409')
  apply(library)
}

const strings = {
  de: ['Konto','E-Mail','Passwort','Anmelden','Konto erstellen','Abmelden','E-Mail prüfen und danach anmelden.','Cloud noch nicht eingerichtet. Deine Bibliothek bleibt lokal.','Bibliotheken zusammenführen','Öffentliche Titel, Playlists und Favoriten werden auf diesem Gerät und im Konto ergänzt. Löschungen werden nicht übertragen.','Zusammengeführt.','Aktion fehlgeschlagen. Prüfe Eingabe und Verbindung.','Bibliothek geändert. Bitte erneut zusammenführen.','Benutzername','Mindestens 10 Zeichen','Anmeldung nur für diese Sitzung.'],
  en: ['Account','Email','Password','Sign in','Create account','Sign out','Check your email, then sign in.','Cloud setup pending. Your library stays local.','Merge libraries','Add public tracks, playlists and favorites to this device and account. Deletions do not sync.','Libraries merged.','Could not complete the request. Check your details and connection.','Library changed. Please merge again.','Username','At least 10 characters','Sign-in lasts for this session.'],
  fr: ['Compte','E-mail','Mot de passe','Connexion','Créer un compte','Déconnexion','Vérifiez votre e-mail puis connectez-vous.','Cloud en attente. Bibliothèque locale.','Fusionner','Ajoute titres publics, playlists et favoris au compte et à cet appareil. Les suppressions restent locales.','Fusion terminée.','Vérifiez vos données et votre connexion.','Bibliothèque modifiée. Réessayez.','Pseudo','10 caractères minimum','Connexion pour cette session.'],
  ru: ['Аккаунт','Почта','Пароль','Войти','Создать аккаунт','Выйти','Проверьте почту и войдите.','Облако пока недоступно. Библиотека сохранена локально.','Объединить','Добавить публичные треки, плейлисты и избранное на устройство и в аккаунт. Удаления не синхронизируются.','Готово.','Проверьте данные и соединение.','Библиотека изменилась. Повторите.','Имя','Минимум 10 символов','Вход на время сеанса.'],
  zh: ['账户','邮箱','密码','登录','注册','退出','请查收邮件并登录。','云端尚未配置，曲库保存在本机。','合并曲库','将公开歌曲、播放列表和收藏添加到本机和账户。删除不会同步。','已合并。','请检查输入和网络。','曲库已更改，请重试。','用户名','至少10个字符','仅在本次会话中登录。']
}
export function accountPanel(root, lang, read, apply, desktop, failed = false) {
  const login = loginText[lang] || loginText.en
  const t = strings[lang] || strings.en
  let signup = false
  const copy = lang === 'de' ? {
    avatar:'Profilbild auswählen', username:'Nutzername (3–24 Buchstaben, Ziffern oder _)',
    weak:'Dieses Passwort erfüllt die Empfehlung nicht. Empfohlen sind 15 Zeichen, Groß- und Kleinbuchstaben, eine Zahl und ein Sonderzeichen. Trotzdem verwenden?',
    taken:'Dieser Nutzername ist bereits vergeben.', invalid:'Nutzername oder Passwort ist ungültig.',
    saved:'Profilbild gespeichert.'
  } : {
    avatar:'Choose profile picture', username:'Username (3–24 letters, numbers or _)',
    weak:'This password misses the recommendation: 15 characters, upper and lower case, a number and a symbol. Use it anyway?',
    taken:'This username is already taken.', invalid:'Invalid username or password.',
    saved:'Profile picture saved.'
  }
  function draw(info = '') {
    window.dispatchEvent(new Event(profileEvent))
    root.replaceChildren()
    const add = (parent,tag,text) => {
      const node = document.createElement(tag)
      node.textContent = text
      parent.append(node)
      return node
    }
    const form = add(root,'form','')
    form.className = 'sync-account'
    form.addEventListener('keydown',e => e.stopPropagation())
    add(form,'strong','sync · '+t[0])
    if (!configured) {
      add(form,'small',t[7])
      form.onsubmit = e => e.preventDefault()
      return
    }
    const status = document.createElement('small')
    status.setAttribute('role','status')
    status.textContent = info
    const action = (i,fn) => {
      const b = add(form,'button',t[i])
      b.type = fn ? 'button' : 'submit'
      if (fn) b.onclick = fn
    }
    const field = (type,i,autocomplete) => {
      const el = add(form,'input','')
      el.type = type
      el.placeholder = t[i]
      el.setAttribute('aria-label',t[i])
      el.autocomplete = autocomplete
      el.required = true
      return el
    }
    let busy = false
    const run = async fn => {
      if (busy) return
      busy = true
      status.textContent = '…'
      for (const b of form.elements) b.disabled = true
      try { await fn() }
      catch (err) {
        if (err.message === '401') setSession(null)
        draw(err.message === 'username_taken' ? copy.taken : err.message === 'invalid' ? copy.invalid : t[err.message === '409' ? 12 : 11])
      }
    }
    form.onsubmit = e => e.preventDefault()
    if (session) {
      const identity = currentProfile()
      const profile = add(form,'div','')
      const details = add(profile,'div','')
      details.className = 'account-profile-details'
      add(details,'strong',identity.name)
      details.append(profileBadges(identity.badge))
      profile.className = 'account-profile'
      if (identity.avatar) {
        const image = new Image()
        image.alt = ''
        image.referrerPolicy = 'no-referrer'
        image.src = identity.avatar
        profile.prepend(image)
      }
      const avatar = add(form,'input','')
      avatar.type = 'file'
      avatar.hidden = true
      avatar.accept = 'image/jpeg,image/png,image/webp'
      action(0,() => avatar.click())
      form.lastElementChild.textContent = copy.avatar
      avatar.onchange = () => {
        const file = avatar.files?.[0]
        if (!file) return
        void run(async () => {
          const image = await resizeAvatar(file)
          const active = await access()
          const user = await request('/auth/v1/user','PUT',{data:{sync_avatar:image}},active.access_token)
          if (session === active) setSession({...active,user})
          draw(copy.saved)
        })
      }
      if (read && apply) {
        add(form,'small',t[9])
        action(8,() => run(async () => { await sync(read,apply); draw(t[10]) }))
      }
      action(5,() => {
        const token = session.access_token
        setSession(null)
        draw()
        void request('/auth/v1/logout?scope=local','POST',undefined,token).catch(() => {})
      })
    } else {
      const signIn = add(form,'button',login[0])
      signIn.type = 'button'
      signIn.className = 'discord-login'
      signIn.onclick = () => run(async () => {
        try {
          await discord(desktop)
          draw()
        } catch (error) {
          draw(login[error.message === 'disabled' ? 1 : 2])
        }
      })
      const name = field('text',13,'username')
      if (signup) {
        name.placeholder = copy.username
        name.maxLength = 24
        name.pattern = '[A-Za-z0-9_]{3,24}'
      }
      const password = field('password',2,signup ? 'new-password' : 'current-password')
      if (signup) {
        password.minLength = 6
        password.maxLength = 72
      }
      action(signup ? 4 : 3)
      action(signup ? 3 : 4,() => { signup = !signup; draw() })
      const warning = add(form,'div','')
      warning.className = 'password-warning'
      warning.hidden = true
      const explanation = add(warning,'p',copy.weak)
      explanation.setAttribute('role','status')
      const choices = add(warning,'div','')
      const cancel = add(choices,'button',lang === 'de' ? 'Passwort ändern' : 'Edit password')
      cancel.type = 'button'
      const proceed = add(choices,'button',lang === 'de' ? 'Trotzdem verwenden' : 'Use anyway')
      proceed.type = 'button'
      const hideWarning = () => { warning.hidden = true }
      form.addEventListener('input',hideWarning)
      cancel.onclick = () => { hideWarning(); password.focus() }
      form.onsubmit = e => {
        e.preventDefault()
        submit(false)
      }
      proceed.onclick = () => { if (!warning.hidden && form.reportValidity()) submit(true) }
      function submit(accepted) {
        const username = name.value.trim()
        const value = password.value
        if (signup && (value.length < 15 || !/[A-Z]/.test(value) || !/[a-z]/.test(value)
          || !/[0-9]/.test(value) || !/[^a-zA-Z0-9]/.test(value)) && !accepted) {
          warning.hidden = false
          cancel.focus()
          return
        }
        hideWarning()
        void run(async () => {
          password.value = ''
          if (!signup && username.includes('@')) {
            setSession(await request('/auth/v1/token?grant_type=password','POST',{email:username,password:value}))
          } else {
            if (!/^[A-Za-z0-9_]{3,24}$/.test(username) || new TextEncoder().encode(value).length > 72) throw Error('invalid')
            try {
              setSession(await request('/functions/v1/sync-username','POST',{username,password:value,signup}))
            } catch (error) {
              if (error.message === '409') throw Error('username_taken')
              if (error.message === '401' || error.message === '422') throw Error('invalid')
              throw error
            }
          }
          signup = false
          draw()
        })
      }
    }
    form.append(status)
  }
  draw(failed ? login[2] : '')
}
