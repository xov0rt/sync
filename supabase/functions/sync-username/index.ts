import { createClient } from 'npm:@supabase/supabase-js@2.89.0'

const url = Deno.env.get('SUPABASE_URL')!
const adminKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(url, adminKey, {auth:{persistSession:false,autoRefreshToken:false}})
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store'
}
const reply = (status: number, body: unknown) => Response.json(body,{status,headers})
const utf8 = new TextEncoder()

Deno.serve(async req => {
  if(req.method === 'OPTIONS') return new Response(null,{status:204,headers})
  if(req.method !== 'POST') return reply(405,{error:'method'})
  // Bound request size before parsing, including requests without Content-Length.
  const reader = req.body?.getReader()
  if(!reader) return reply(400,{error:'input'})
  const decoder = new TextDecoder()
  let raw = '', size = 0
  while(true){
    const {value,done} = await reader.read()
    if(done) break
    size += value.byteLength
    if(size > 4096){ await reader.cancel(); return reply(413,{error:'size'}) }
    raw += decoder.decode(value,{stream:true})
  }
  let input
  try { input = JSON.parse(raw + decoder.decode()) } catch { return reply(400,{error:'input'}) }
  const {username,password,signup} = input ?? {}
  if(typeof username !== 'string' || !/^[a-zA-Z0-9_]{3,24}$/.test(username)
    || typeof password !== 'string' || utf8.encode(password).length > 72
    || password.length < 1 || typeof signup !== 'boolean') return reply(400,{error:'input'})
  const {data:email,error:namespaceError} = await admin.rpc('sync_username_email',{
    normalized_name:username.toLowerCase()
  })
  if(namespaceError || typeof email !== 'string') return reply(503,{error:'unavailable'})
  const {data:allowed,error:limitError} = await admin.rpc('sync_username_rate_limit',{
    account_key:email,
    is_registration:signup
  })
  if(limitError) return reply(503,{error:'unavailable'})
  if(!allowed) return reply(429,{error:'rate_limit'})
  if(signup){
    const {error} = await admin.auth.admin.createUser({email,password,email_confirm:true,
      app_metadata:{sync_username:username}})
    if(error) {
      if(error.code === 'email_exists' || error.code === 'user_already_exists') return reply(409,{error:'username_taken'})
      return reply(error.code === 'weak_password' ? 422 : 503,{error:'registration'})
    }
  }
  const client = createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})
  const {data,error} = await client.auth.signInWithPassword({email,password})
  if(error || !data.session) return reply(signup ? 503 : 401,{error:'credentials'})
  const {access_token,refresh_token,expires_at,user} = data.session
  return reply(200,{access_token,refresh_token,expires_at,user})
})
