import {mkdirSync, readFileSync as read, writeFileSync as write, readdirSync} from 'node:fs'
const out='.local-build'
mkdirSync(out+'/public',{recursive:true})
for(const file of readdirSync('dist',{withFileTypes:true})){
 if(!file.isFile()) continue
 const bytes=read('dist/'+file.name)
 write(out+'/public/'+file.name,file.name==='app.js'?bytes.toString().replaceAll('ChatGPT','GitHub').replaceAll('with-chatgpt','with-github'):bytes)
}
const ids=JSON.stringify(Object.keys(JSON.parse(read('dist/list.json'))))
const worker=read('worker.mjs','utf8')
const start=worker.indexOf(' const asset=assets['),end=worker.indexOf('\n}}',start)
if(start<0||end<0||!worker.includes("user=req.headers.get('oai-authenticated-user-id')"))throw Error('Worker changed. Review independent adapter.')
const api=(worker.slice(0,start)+' return env.ASSETS.fetch(req)'+worker.slice(end))
.replace("user=req.headers.get('oai-authenticated-user-id')","user=await identity(req,env)")
.replace('export default {async fetch(req,env){','async function serve(req,env){')
.replace('\n}}\n','\n}\n')
if(api.includes('oai-authenticated'))throw Error('Unexpected identity header')
const market='const list=new Set('+ids+')\n'+read('bulk.mjs','utf8')+'\n'+worker.slice(worker.indexOf('async function readDaily('))
write(out+'/server.mjs',read('independent/adapter.mjs','utf8')+'\n'+api.slice(0,api.indexOf('async function readDaily('))+'\n'+market)
write(out+'/jobs.mjs',worker.split('\n')[0]+'\n'+market+'\nexport {refresh}')
