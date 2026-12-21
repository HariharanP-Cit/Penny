import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const dir=mkdtempSync(join(tmpdir(),'penny-'))
const origin='http://127.0.0.1:3000'
const call=(path,options)=>fetch(origin+path,{redirect:'manual',...options})
const auth=(path,user='test',password='demo-only-123')=>call(path,{method:'POST',headers:{origin},body:new URLSearchParams({user,password})})
const headers=r=>({origin,cookie:r.headers.get('set-cookie').split(';')[0],'content-type':'application/json'})
const data={watch:['NASDAQ:AAPL'],lots:[{k:'NASDAQ:AAPL',n:3,c:100}],notes:{},alerts:{},compare:[],fx:null}
try{
for(const pass of [1,2]){
 const p=spawn(process.execPath,['local.mjs'],{env:{...process.env,PENNY_DATA_DIR:dir,PENNY_OFFLINE:'1'},stdio:['ignore','pipe','inherit']})
 try{
 for await(const chunk of p.stdout){if(chunk.toString().includes('Open http'))break}
 assert.equal(p.exitCode,null)
 assert.equal((await call('/')).status,200)
 assert.match(await (await call('/app.js')).text(),/signin-locally/)
 assert.equal((await call('/account')).status,401)
 const a=headers(await auth(pass===1?'/register':'/login'))
 if(pass===1){
 assert.equal((await call('/account',{method:'PUT',headers:a,body:JSON.stringify({revision:0,data})})).status,200)
 const b=headers(await auth('/register','second'))
 assert.equal((await (await call('/account',{headers:b})).json()).data,null)
 }else{
 assert.deepEqual((await (await call('/account',{headers:a})).json()).data,data)
 assert.match(await (await auth('/login','test','incorrect-password')).text(),/Incorrect/)
 await call('/signout-locally',{headers:a})
 assert.equal((await call('/account',{headers:a})).status,401)
 }
 }finally{if(p.exitCode===null&&p.kill())await once(p,'exit')}
}
console.log('Local account, isolation, portfolio persistence and sign-out passed')
}finally{rmSync(dir,{recursive:true,force:true})}
