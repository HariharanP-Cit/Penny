import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import worker from '../.local-build/server.mjs'
const sql=new DatabaseSync(':memory:')
for(const file of readdirSync('drizzle').sort())sql.exec(readFileSync('drizzle/'+file,'utf8'))
const db={prepare:q=>({first:()=>sql.prepare(q).get(),all:()=>({results:sql.prepare(q).all()}),bind:(...args)=>({
 first:()=>sql.prepare(q).get(...args),all:()=>({results:sql.prepare(q).all(...args)}),
 run:()=>({meta:sql.prepare(q).run(...args)})
})})}
const env={DB:db,UPDATE_TOKEN:crypto.randomUUID(),GITHUB_CLIENT_SECRET:'test',GITHUB_CLIENT_ID:'public'}
const origin='https://penny.example'
function call(path,init={}){return worker.fetch(new Request(origin+path,init),env)}
const getCookie=r=>r.headers.getSetCookie().at(-1).split(';')[0]
assert.equal((await call('/account',{headers:{'oai-authenticated-user-id':'spoof'}})).status,401)
assert.equal((await call('/oauth/callback?code=a&state=invalid')).status,400)
async function login(id){
 const start=await call('/signin-with-github')
 const state=new URL(start.headers.get('location')).searchParams.get('state')
 globalThis.fetch=async url=>Response.json(url.includes('/access_token')?{access_token:'fake'}:{id})
 const done=await call('/oauth/callback?code=a&state='+state,{headers:{cookie:getCookie(start)}})
 assert.equal(done.status,302)
 return {cookie:getCookie(done),origin,'content-type':'application/json'}
}
const a=await login(123),b=await login(456)
const write={method:'PUT',headers:a,body:JSON.stringify({data:{watch:['NASDAQ:AAPL']},revision:0})}
assert.equal((await call('/account',write)).status,200)
assert.equal((await call('/account',write)).status,409)
assert.equal((await (await call('/account',{headers:b})).json()).data,null)
assert.equal((await (await call('/account',{headers:a})).json()).data.watch[0],'NASDAQ:AAPL')
await call('/signout-with-github',{headers:a})
assert.equal((await call('/account',{headers:a})).status,401)
const post={method:'POST',body:JSON.stringify({day:'2025-01-02',market:'US',payload:'{"NASDAQ:AAPL":[100,1]}'})}
assert.equal((await call('/ingest',post)).status,403)
post.headers={Authorization:'Bearer '+env.UPDATE_TOKEN}
assert.equal((await call('/ingest',post)).status,200)
assert.equal((await (await call('/closes')).json())[0].quotes['NASDAQ:AAPL'][0],100)
console.log('Independent OAuth (mock provider), isolation, logout and ingestion passed.')
env.TWELVE_DATA_KEY='fixture-only'
let calls=0
globalThis.fetch=async (url,opts)=>{
 calls++
 assert.equal(new URL(url).hostname,'api.twelvedata.com')
 assert.equal(opts.headers.Authorization,'apikey fixture-only')
 assert.ok(!url.includes('fixture-only'))
 return Response.json({symbol:'AAPL',close:'123.45'})
}
const url='/market?id=NASDAQ:AAPL&type=quote'
assert.equal((await call(url)).status,403)
assert.equal((await (await call(url,{headers:b})).json()).close,'123.45')
assert.equal(calls,1)
console.log('Authenticated quote routing passed (simulated Twelve Data).')
