const random=()=>crypto.randomUUID()+crypto.randomUUID()
const digest=async token=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,'0')).join('')
const cookie=(req,key)=>req.headers.get('cookie')?.split(/; */).find(p=>p.startsWith(key+'='))?.slice(key.length+1)
const local=u=>u.origin==='http://127.0.0.1:3000'||u.origin==='http://127.0.0.1:8787'
function redirect(url,to,cookies){
 const headers=new Headers({location:to,'cache-control':'no-store','referrer-policy':'no-referrer'})
 for(const [key,val,age] of cookies)headers.append('Set-Cookie',key+'='+val+'; HttpOnly; SameSite=Lax; Path=/; Max-Age='+age+(local(url)?'':'; Secure'))
 return new Response(null,{status:302,headers})
}
async function identity(req,env){
 const path=new URL(req.url).pathname
 if(!['/account','/market','/desktop-key'].includes(path))return null
 const token=cookie(req,'penny_session')
 if(!token)return null
 const row=await env.DB.prepare('SELECT owner FROM sessions WHERE id=? AND expires>?').bind(await digest(token),Date.now()).first()
 return row?.owner
}
async function login(req,env,url){
 const id=env.GITHUB_CLIENT_ID,secret=env.GITHUB_CLIENT_SECRET
 if(!id||!secret)return new Response('GitHub sign-in is not configured. See README section 2. Guest mode is available at /.',{status:503})
 const callback=url.origin+'/oauth/callback'
 if(url.pathname==='/signin-with-github'){
 const state=random()
 const params=new URLSearchParams({client_id:id,redirect_uri:callback,state})
 return redirect(url,'https://github.com/login/oauth/authorize?'+params,[['penny_state',state,600]])
 }
 const state=url.searchParams.get('state'),code=url.searchParams.get('code')
 if(!state||!code||cookie(req,'penny_state')!==state)return json({error:'Sign-in expired or cancelled. Start again.'},400)
 const headers={Accept:'application/json','User-Agent':'Penny'}
 const {access_token}=await fetch('https://github.com/login/oauth/access_token',{method:'POST',headers,body:new URLSearchParams({client_id:id,client_secret:secret,code,redirect_uri:callback})}).then(r=>r.json())
 if(!access_token)return json({error:'Verify the GitHub OAuth app and callback URL.'},401)
 const profile=await fetch('https://api.github.com/user',{headers:{...headers,Authorization:'Bearer '+access_token}}).then(r=>r.json())
 if(!Number.isSafeInteger(profile.id))return json({error:'Cannot verify GitHub profile'},401)
 const token=random()
 await env.DB.prepare('DELETE FROM sessions WHERE expires<=?').bind(Date.now()).run()
 await env.DB.prepare('INSERT INTO sessions VALUES (?,?,?)').bind(await digest(token),'github:'+profile.id,Date.now()+604800000).run()
 return redirect(url,'/',[['penny_state','',0],['penny_session',token,604800]])
}
async function ingest(req,env){
 if(!env.UPDATE_TOKEN||env.UPDATE_TOKEN.length<32||req.headers.get('Authorization')!=='Bearer '+env.UPDATE_TOKEN)return json({},403)
 const {market,day,payload}=await req.json()
 if(typeof market!=='string'||!(/^(NSE|BSE|US|snapshot|classes|history:\d{4}-\d\d-\d\d|bars:(NSE|BSE|US):\d{4}-\d\d-\d\d)$/.test(market))||typeof payload!=='string'||payload.length>1500000||!Object.keys(JSON.parse(payload)).length||validDay(day)!==day||market.includes(':')&&!market.endsWith(day))return json({},400)
 await env.DB.prepare('INSERT INTO closes VALUES (?,?,?,?) ON CONFLICT(market) DO UPDATE SET day=excluded.day,payload=excluded.payload,checked=excluded.checked WHERE excluded.day>=closes.day').bind(market,day,payload,Date.now()).run()
 if(market==='history:'+day)await env.DB.prepare("DELETE FROM closes WHERE (market LIKE 'bars:%' OR market LIKE 'history:%') AND day<date('now','-220 days')").run()
 return json({ok:true})
}
export default {async fetch(req,env){
 const url=new URL(req.url),path=url.pathname
 if(path==='/ingest'&&req.method==='POST')return ingest(req,env)
 if(path==='/refresh'||path==='/load-session')return json({},404)
 if(path==='/signin-with-github'||path==='/oauth/callback')return login(req,env,url)
 if(path==='/signout-with-github'){
 const token=cookie(req,'penny_session')
 if(token)await env.DB.prepare('DELETE FROM sessions WHERE id=?').bind(await digest(token)).run()
 return redirect(url,'/',[['penny_session','',0]])
 }
 return serve(req,env)
}}
export {digest,random,redirect,identity}
