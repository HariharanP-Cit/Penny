import {DatabaseSync} from 'node:sqlite'
import {existsSync,readFileSync} from 'node:fs'
import {refresh} from '../.local-build/jobs.mjs'
if(!process.env.CI && existsSync('.dev.vars'))process.loadEnvFile('.dev.vars')
const url=new URL(process.env.PENNY_URL||'http://127.0.0.1:8787')
const token=process.env.UPDATE_TOKEN
if(!token||token.length<32||process.env.CI&&!process.env.PENNY_URL)throw Error('Check PENNY_URL and UPDATE_TOKEN (32+ characters)')
if(url.protocol!=='https:'&&url.origin!=='http://127.0.0.1:8787')throw Error('HTTPS required for deployment')
const sql=new DatabaseSync(':memory:')
sql.exec(readFileSync('drizzle/0001_closes.sql','utf8'))
const db={prepare:q=>({first:()=>sql.prepare(q).get(),bind:(...args)=>({
 first:()=>sql.prepare(q).get(...args),all:()=>({results:sql.prepare(q).all(...args)}),
 run:()=>({meta:sql.prepare(q).run(...args)})
})})}
const summary=await (await refresh(db)).json()
console.log(summary)
const found=Object.keys(summary.summary)
if(!found.length)throw Error('No bulk provider returned a valid session')
for(const row of sql.prepare("SELECT market,day,payload FROM closes WHERE market NOT IN ('lastIndia','daily5') ORDER BY market").all()){
 const r=await fetch(url.origin+'/ingest',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(row)})
 if(!r.ok)throw Error('Upload failed for '+row.market+' HTTP '+r.status)
}
const data=await fetch(url.origin+'/closes',{cache:'no-store'}).then(r=>r.json())
for(const market of found){
 const verified=data.find(row=>row.market===market)
 if(!verified||verified.day<summary.summary[market].day)throw Error('Readback failed for '+market)
 console.log(market,verified.day,Object.keys(verified.quotes).length,'quotes verified')
}
if(found.length!==3||summary.errors.length||!summary.recovered)throw Error('Partial feed run. Successful batches saved. Inspect provider summary.')
