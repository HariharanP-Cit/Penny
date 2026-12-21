import worker from './dist/server/index.js'
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:');db.exec(fs.readFileSync('drizzle/0000_accounts.sql','utf8'))
const env={DB:{prepare:q=>({bind:(...p)=>({first:()=>db.prepare(q).get(...p),run:()=>({meta:db.prepare(q).run(...p)})})})}}
const call=(u,rev,path='/account')=>worker.fetch(new Request('https://test.com'+path,{method:rev==null?'GET':'PUT',headers:{origin:'https://test.com','content-type':'application/json',...(u?{'oai-authenticated-user-id':u}:{})},body:rev==null?undefined:JSON.stringify({revision:rev,data:{watch:['NASDAQ:AAPL']}})}),env)
assert.equal((await call()).status,401)
assert.equal((await call('alice',0)).status,200)
assert.equal((await call('alice',0)).status,409)
assert.equal((await call('bob',1)).status,409)
assert.equal((await (await call('bob')).json()).data,null)
assert.equal((await call('alice',1)).status,200)
assert.equal((await (await call('alice')).json()).revision,2)
for(let path of ['/','/list.json','/app.js','/tf.js'])assert((await (await call(null,null,path)).text()).length>1000)
console.log('worker OK')
const original=globalThis.fetch
globalThis.fetch=async()=>new Response('low,high,close,volume,open,timestamp\n14,16,15,101,14,1700000000\n16,18,17,123,16,1700100000')
const result=await call(null,null,'/daily?id=NYSE:DIS')
assert.equal((await result.json())[1].p,17)
globalThis.fetch=original
db.exec(fs.readFileSync('drizzle/0001_closes.sql','utf8'))
const cacheEnv={DB:{prepare:q=>({first:()=>db.prepare(q).get(),bind:(...p)=>({all:()=>({results:db.prepare(q).all(...p)}),run:()=>({meta:db.prepare(q).run(...p)})}),all:()=>({results:db.prepare(q).all()})})}}
const fake=async path=>worker.fetch(new Request('https://test.com/'+path,{method:path==='refresh'?'POST':'GET'}),cacheEnv)
if(fs.existsSync('/tmp/nsel')){
globalThis.fetch=async url=>new Response(fs.readFileSync(url.includes('screener')?'/tmp/ud':url.includes('PE_')?'/tmp/indpe':url.includes('bse_latest')?'/tmp/bsel':'/tmp/nsel'))
assert.equal((await fake('refresh')).status,200)
assert.equal((await (await fake('closes')).json()).length,3)
db.exec("UPDATE closes SET checked=0")
globalThis.fetch=async()=>new Response('',{status:502})
assert.equal((await fake('refresh')).status,503)
assert.equal((await (await fake('closes')).json()).length,3)
globalThis.fetch=original
console.log('bulk cache OK')
}
if(fs.existsSync('/tmp/sp')){
 db.exec('UPDATE closes SET checked=0')
 globalThis.fetch=async url=>url.includes('stock-valuation')?new Response(fs.readFileSync(url.includes('sp1500')?'/tmp/sp':'/tmp/ny')):new Response('',{status:520})
 const summary=await (await fake('refresh')).json()
 assert(summary.summary.US.count>1500)
 console.log(summary.summary.US)
 globalThis.fetch=original
}
if(fs.existsSync('/tmp/rip')){
 db.exec('UPDATE closes SET checked=0')
 globalThis.fetch=async url=>new Response(fs.readFileSync(url.includes('riperdy')?'/tmp/rip':url.includes('akauto')?'/tmp/ak':url.includes('ind_close')?'/tmp/ix':url.includes('screener')?'/tmp/ud':url.includes('PE_')?'/tmp/indpe':url.includes('bse_latest')?'/tmp/bsel':'/tmp/nsel'))
 const out=await (await fake('refresh')).json()
 console.log(out.secondary,out.errors)
 assert(out.secondary>6500)
 globalThis.fetch=original
}
