import { createClient } from 'npm:@supabase/supabase-js@2.89.0'

const project = Deno.env.get('SUPABASE_URL')!
const clientId = Deno.env.get('SOUNDCLOUD_CLIENT_ID')
const secret = Deno.env.get('SOUNDCLOUD_CLIENT_SECRET')
const callback = project + '/functions/v1/soundcloud-likes'
const api = 'https://api.soundcloud.com'
const admin = createClient(project, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth:{persistSession:false,autoRefreshToken:false}
})
const table = 'sync_soundcloud_connections'
const headers = {
  'Access-Control-Allow-Origin':'*',
  'Access-Control-Allow-Headers':'authorization, apikey, content-type',
  'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
  'Cache-Control':'no-store',
  'Referrer-Policy':'no-referrer'
}
const json = (body: unknown,status=200) => Response.json(body,{status,headers})
const fail = (status: number) => json({error:true},status)
const pkce = /^[A-Za-z0-9_-]{43}$/
const validCode = /^[A-Za-z0-9._~-]{1,2048}$/
const publicLink = (value: unknown) => typeof value === 'string' &&
  /^https:\/\/soundcloud\.com\/[a-z\d_-]+(?:\/[a-z\d_-]+)?\/?$/i.test(value) ? value : ''

interface Connection {
  user_id: string
  access_token: string
  refresh_token: string
  expires_at: string
  username: string
  profile_url: string
  revision: string
}
function trackLink(value: unknown): string {
  if (typeof value !== 'string') return ''
  try {
    const url = new URL(value)
    if (!['https:','http:'].includes(url.protocol) || !['soundcloud.com','www.soundcloud.com','m.soundcloud.com'].includes(url.host) ||
        url.username || url.password || !/^\/[a-z\d_%.-]+\/[a-z\d_%.-]+\/?$/i.test(url.pathname)) return ''
    return 'https://soundcloud.com' + url.pathname.replace(/\/$/,'')
  } catch { return '' }
}
function coverLink(value: unknown): string {
  if (typeof value !== 'string') return ''
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && /^i\d+\.sndcdn\.com$/.test(url.host) &&
      !url.username && !url.password ? url.href : ''
  } catch { return '' }
}
async function request(url: URL | string, options: RequestInit = {}) {
  const result = await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(9000)})
  if (!result.ok) throw new Error(String(result.status))
  return result.json()
}
async function tokens(params: Record<string,string>) {
  const result = await request('https://secure.soundcloud.com/oauth/token',{
    method:'POST',
    headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({...params,client_id:clientId!,client_secret:secret!})
  })
  if (!result.access_token || !result.refresh_token || !Number.isFinite(result.expires_in)) throw new Error('502')
  return {
    access_token:result.access_token as string,refresh_token:result.refresh_token as string,
    expires_at:new Date(Date.now()+result.expires_in*1000).toISOString()
  }
}
function cloudGet(url: URL | string,token: string) {
  return request(url,{headers:{Accept:'application/json',Authorization:'OAuth '+token}})
}
async function fresh(connection: Connection) {
  if (new Date(connection.expires_at).getTime() > Date.now()+60000) return connection
  const revision = crypto.randomUUID()
  const {data:lock,error} = await admin.from(table)
    .update({revision,refresh_lock_until:new Date(Date.now()+20000).toISOString()})
    .eq('user_id',connection.user_id).eq('revision',connection.revision)
    .or('refresh_lock_until.is.null,refresh_lock_until.lt.'+new Date().toISOString()).select('revision').maybeSingle()
  if (error || !lock) throw new Error('409')
  try {
    let next
    try { next = await tokens({grant_type:'refresh_token',refresh_token:connection.refresh_token}) }
    catch (error) {
      if (error instanceof Error && ['400','401'].includes(error.message)) throw new Error('412')
      throw error
    }
    const {data,error} = await admin.from(table).update({...next,refresh_lock_until:null})
      .eq('user_id',connection.user_id).eq('revision',revision).select('*').maybeSingle()
    if (error || !data) throw new Error('409')
    return data as Connection
  } catch (error) {
    await admin.from(table).update({refresh_lock_until:null}).eq('user_id',connection.user_id).eq('revision',revision)
    throw error
  }
}
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null,{status:204,headers})
  if (req.method === 'GET') {
    const params = new URL(req.url).searchParams
    const state = params.get('state')
    const code = params.get('code')
    if (!state || !pkce.test(state)) return fail(400)
    const redirect = new URL('http://127.0.0.1:43693/callback')
    redirect.searchParams.set('state',state)
    if (code && validCode.test(code)) redirect.searchParams.set('code',code)
    else redirect.searchParams.set('error','cancelled')
    return new Response(null,{status:303,headers:{...headers,Location:redirect.href}})
  }
  if (req.method !== 'POST') return fail(405)
  if (!clientId || !secret) return fail(503)
  const auth = req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if (!auth) return fail(401)
  const {data:{user},error:authError} = await admin.auth.getUser(auth)
  if (authError || !user) return fail(401)
  try {
    const body = await req.json()
    if (body.action === 'begin') {
      if (typeof body.challenge !== 'string' || typeof body.state !== 'string' || !pkce.test(body.challenge) || !pkce.test(body.state)) return fail(400)
      const url = new URL('https://secure.soundcloud.com/authorize')
      url.search = new URLSearchParams({client_id:clientId,redirect_uri:callback,response_type:'code',
        code_challenge:body.challenge,code_challenge_method:'S256',state:body.state}).toString()
      return json({url:url.href})
    }
    if (body.action === 'connect') {
      if (typeof body.code !== 'string' || typeof body.verifier !== 'string' || !validCode.test(body.code) || !pkce.test(body.verifier)) return fail(400)
      const token = await tokens({grant_type:'authorization_code',code:body.code,
        code_verifier:body.verifier,redirect_uri:callback})
      const profile = await cloudGet(api+'/me',token.access_token)
      const {error} = await admin.from(table).upsert({user_id:user.id,...token,
        username:String(profile.username ?? 'SoundCloud').slice(0,200),profile_url:publicLink(profile.permalink_url),
        revision:crypto.randomUUID(),refresh_lock_until:null})
      return error ? fail(502) : json({connected:true})
    }
    if (body.action === 'disconnect') {
      const {error} = await admin.from(table).delete().eq('user_id',user.id)
      return error ? fail(502) : json({connected:false})
    }
    if (body.action !== 'likes' && body.action !== 'status') return fail(400)
    const {data:row,error} = await admin.from(table).select('*').eq('user_id',user.id).maybeSingle()
    if (error) return fail(502)
    if (!row) return json({connected:false})
    if (body.action === 'status') return json({connected:true,name:row.username,profileUrl:row.profile_url,tracks:[],cursor:null})
    if (body.cursor != null && (typeof body.cursor !== 'string' || body.cursor.length > 512 || !body.cursor)) return fail(400)
    const connection = await fresh(row)
    const rawCursor = typeof body.cursor === 'string' ? body.cursor : ''
    let useProfile = rawCursor.startsWith('profile:')
    async function fetchPage(path: string, cursor: string) {
      const endpoint = new URL(api + path)
      endpoint.search = new URLSearchParams({limit:'100',linked_partitioning:'true',access:'playable,preview,blocked'}).toString()
      if (cursor) endpoint.searchParams.set('cursor',cursor)
      const result = await cloudGet(endpoint,connection.access_token)
      const collection = Array.isArray(result) ? result : result.collection
      if (!Array.isArray(collection)) throw new Error('502')
      return {collection,next_href:result.next_href}
    }
    function mapTracks(collection: any[]) {
      return collection.flatMap(item => {
        const track = item?.track ?? item?.origin ?? item
        const url = trackLink(track?.permalink_url) ||
          (track?.user?.permalink && track?.permalink ? trackLink('https://soundcloud.com/'+track.user.permalink+'/'+track.permalink) : '')
        return url && typeof track.title === 'string' ? [{url,title:track.title.slice(0,400),
          artist:String(track.user?.username ?? '').slice(0,200),thumb:coverLink(track.artwork_url ?? track.user?.avatar_url)}] : []
      })
    }
    async function profilePath() {
      const profile = await cloudGet(api+'/me',connection.access_token)
      const identifier = profile?.urn ?? String(profile?.id ?? '')
      if (!/^(?:soundcloud:users:)?[0-9]+$/.test(identifier)) throw new Error('502')
      return '/users/'+encodeURIComponent(identifier)+'/likes/tracks'
    }
    let page = useProfile ? await fetchPage(await profilePath(),rawCursor.slice(8))
      : await fetchPage('/me/likes/tracks',rawCursor)
    let tracks = mapTracks(page.collection)
    if (!rawCursor && !tracks.length) {
      try {
        const alternate = await fetchPage(await profilePath(),'')
        const mapped = mapTracks(alternate.collection)
        if (mapped.length) { useProfile = true; page = alternate; tracks = mapped }
      } catch { /* The account endpoint returned a valid page. Keep its result. */ }
    }
    let cursor = null
    if (page.next_href) {
      const next = new URL(page.next_href)
      const value = next.searchParams.get('cursor')
      if (next.origin !== api || !value) return fail(502)
      cursor = useProfile ? 'profile:'+value : value
    }
    console.info('SoundCloud Likes page:',page.collection.length,'received,',tracks.length,'displayable, more:',Boolean(cursor))
    return json({connected:true,name:connection.username,profileUrl:connection.profile_url,tracks,cursor})
  } catch (error) {
    const status = error instanceof Error ? Number(error.message) : 0
    return fail([400,409,412,429].includes(status) ? status : status === 401 ? 412 : 502)
  }
})
