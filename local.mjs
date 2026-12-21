import {authorize} from "./windows/upstox.mjs"
import {openWindow,protect} from './windows/desktop.mjs'
import {join} from 'node:path'
import {writeFileSync} from 'node:fs'
const desktop=process.argv.includes('--desktop'),job=process.argv.includes('--daily')
if(!desktop&&!job)await import('./independent/build.mjs')
import {DatabaseSync} from 'node:sqlite'
import {mkdirSync,readdirSync,readFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
const {default:worker,identity,digest,random,redirect}=await import('./.local-build/server.mjs')
const {refresh}=await import('./.local-build/jobs.mjs')
const origin='http://127.0.0.1:3000', dir=desktop||job?join(process.env.LOCALAPPDATA,'PennyData'):process.env.PENNY_DATA_DIR||'data'
mkdirSync(dir,{recursive:true,mode:0o700})
const sql=new DatabaseSync(dir+'/penny.sqlite')
sql.exec('PRAGMA busy_timeout=10000; CREATE TABLE IF NOT EXISTS keys(owner TEXT PRIMARY KEY,cipher TEXT NOT NULL)')
sql.exec('CREATE TABLE IF NOT EXISTS migrations(name TEXT PRIMARY KEY); CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT UNIQUE,salt TEXT,hash BLOB)')
for(const name of readdirSync('drizzle').sort()){
 sql.exec('BEGIN IMMEDIATE')
 if(sql.prepare('SELECT name FROM migrations WHERE name=?').get(name)){sql.exec('COMMIT');continue}
 sql.exec(readFileSync('drizzle/'+name,'utf8'))
 sql.prepare('INSERT INTO migrations VALUES(?)').run(name)
 sql.exec('COMMIT')
}
const DB={prepare(q){
 const s=sql.prepare(q)
 function bind(...a){return {bind,first:()=>s.get(...a),all:()=>({results:s.all(...a)}),run:()=>({meta:s.run(...a)})}}
 return bind()
}}
const root='.local-build/public/', files=new Set(readdirSync(root))
const ASSETS={fetch(req){
 const file=new URL(req.url).pathname.slice(1)||'index.html'
 if(!files.has(file))return new Response('Missing',{status:404})
 let data=readFileSync(root+file)
 if(file==='app.js')data=data.toString().replaceAll('with GitHub','locally').replaceAll('cloud workspace','local workspace').replaceAll('sync to your private account','are saved on this computer').replaceAll('with-github','locally')
 if(desktop&&file==='app.js')data=data.replace(/^ card\('Optional data override'.*$/m,' providerSettings()+')+'\n'+readFileSync('windows/client.js','utf8')
 if(file==='index.html')data=data.toString().replace('</html>','<script src=live.js></script></html>')
 const mime={html:'text/html',js:'text/javascript',json:'application/json',woff2:'font/woff2'}
 return new Response(data,{headers:{'Content-Type':mime[file.split('.').pop()]||'text/plain'}})
}}
function form(error=''){
 return new Response(`<!doctype html><meta charset=utf-8><meta name="viewport" content="width=device-width, initial-scale=1"><title>Penny · Local account</title>
 <style>body{font:16px/1.5 system-ui;background:#f6f8fa;color:#182b30}form{max-width:350px;margin:9vh auto;padding:32px;border:1px solid #dae3e4;background:white;border-radius:18px}input,button{padding:12px;border:1px solid #ccd7d7;border-radius:8px;width:100%;box-sizing:border-box;font:inherit;margin:6px 0 16px}button{background:#096650;color:white;cursor:pointer}button+button{background:white;color:#096650}a,strong{color:#096650}p{font-size:14px}</style>
 <form action="/login" method="post"><strong>Penny / Local</strong><h1>Welcome</h1><p>Accounts are saved on this computer. Use 3–32 letters, digits or underscores for your username and at least 10 characters for your password.</p><p role="alert" style="color:#963221">${error}</p>
 <label>Username<input required name="user" autocomplete="username" pattern="[a-zA-Z0-9_]{3,32}"></label>
 <label>Password<input required type=password name="password" autocomplete="current-password" minlength=10 maxlength=128></label>
 <button>Sign in</button><button formaction="/register">Create account</button><a href="/">Continue as guest</a></form>`,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'"}})
}
let attempts=[]
async function auth(url,body){
 attempts=attempts.filter(t=>Date.now()-t<60000)
 if(attempts.length>=12)return form('Try again in one minute.')
 attempts.push(Date.now())
 const params=new URLSearchParams(body.toString()),name=params.get('user')?.toLowerCase()||'',pw=params.get('password')||''
 if(!/^[a-z0-9_]{3,32}$/.test(name)||pw.length<10||pw.length>128)return form('Check the username and password requirements.')
 const user=sql.prepare('SELECT * FROM users WHERE name=?').get(name)
 const salt=user?.salt||random(), hash=await promisify(scrypt)(pw,salt,64)
 let id=user?.id
 if(url.pathname==='/register'){
 const result=sql.prepare('INSERT OR IGNORE INTO users(name,salt,hash) VALUES(?,?,?)').run(name,salt,hash)
 if(!result.changes)return form('Username already exists.')
 id=result.lastInsertRowid
 }else if(!user||!timingSafeEqual(hash,user.hash))return form('Incorrect username or password.')
 const token=random()
 sql.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now())
 sql.prepare('INSERT INTO sessions VALUES(?,?,?)').run(await digest(token),'local:'+id,Date.now()+604800000)
 return redirect(url,'/',[['penny_session',token,604800]])
}
async function route(req){
 const url=new URL(req.url,origin),method=req.method
 if(req.headers.host!=='127.0.0.1:3000'||url.origin!==origin||(!['GET','HEAD'].includes(method)&&req.headers.origin!==origin))return new Response(null,{status:403})
 const parts=[]
 let size=0
 for await(const chunk of req){
 if((size+=chunk.length)>1048576)return new Response(null,{status:413})
 parts.push(chunk)
 }
 const body=Buffer.concat(parts)
 if(method==='POST'&&url.pathname==='/upstox-stream')return authorize(body)
 if(url.pathname==='/signin-locally')return form()
 if(method==='POST'&&['/register','/login'].includes(url.pathname))return auth(url,body)
 if(url.pathname==='/signout-locally')url.pathname='/signout-with-github'
 const request=new Request(url,{method,headers:req.headers,body:size?body:undefined})
 const env={DB,ASSETS}
 if(desktop){
 const user=await identity(request,env)
 if(url.pathname==='/desktop-key'){
 if(!user)return new Response(null,{status:401})
 if(method==='DELETE')sql.prepare('DELETE FROM keys WHERE owner=?').run(user)
 else if(method==='PUT'&&/^[a-zA-Z0-9._-]{6,256}$/.test(body.toString())){
 const cipher=protect(body.toString())
 if(!cipher)throw Error('Windows protection unavailable')
 sql.prepare('INSERT OR REPLACE INTO keys VALUES(?,?)').run(user,cipher)
 }else return new Response(null,{status:400})
 return new Response(null,{status:204})
 }
 if(user){
 const row=sql.prepare('SELECT cipher FROM keys WHERE owner=?').get(user)
 if(row)env.TWELVE_DATA_KEY=url.pathname==='/market'?protect(row.cipher,true):true
 }
 }
 return worker.fetch(request,env)
}
async function update(){
 try{console.log('Market check',await (await refresh(DB)).json())}catch(e){console.error('Update failed',e.message)}
}
const server=createServer(async(req,res)=>{
 try{
 const r=await route(req)
 res.statusCode=r.status
 for(const [k,v] of r.headers)if(k!=='set-cookie')res.setHeader(k,v)
 res.setHeader('Set-Cookie',r.headers.getSetCookie())
 res.setHeader('Cache-Control','no-store')
 res.end(Buffer.from(await r.arrayBuffer()))
 }catch(e){console.error(e.message);res.writeHead(500).end('Request failed')}
})
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Port 3000 is in use. Close the other server first.':e.message);process.exitCode=1})
if(job){
 let result
 try{result=await (await refresh(DB)).json()}catch{result={error:'Download failed'}}
 writeFileSync(join(dir,'last-update.json'),JSON.stringify({checked:new Date(),result},null,2))
 if(!result.cached&&Object.keys(result.summary||{}).length<3)process.exitCode=1
 sql.close()
}else server.listen(3000,'127.0.0.1',()=>{
 console.log('Open '+origin+'/   |   Ctrl+C to stop')
 if(desktop)openWindow(origin,dir)
 if(process.env.PENNY_OFFLINE==='1')return
 update()
 if(desktop)return
 function schedule(){
 const next=new Date()
 next.setUTCHours(4,0,0,0)
 if(next<=new Date())next.setUTCDate(next.getUTCDate()+1)
 setTimeout(()=>{schedule();update()},next-Date.now())
 }
 schedule()
})
