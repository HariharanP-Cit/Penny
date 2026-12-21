const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'private, no-store'}})
export default {async fetch(req,env){
 const url=new URL(req.url),path=url.pathname,user=req.headers.get('oai-authenticated-user-id')
 if(path==='/refresh'&&req.method==='POST')return refresh(env.DB)
 if(path==='/sessions'){
 const r=await env.DB.prepare("SELECT day,payload FROM closes WHERE market LIKE 'history:%' ORDER BY day DESC LIMIT 135").all()
 return json(r.results.reverse().map(({day,payload})=>[day,JSON.parse(payload)]))
 }
 if(path==='/closes'){const r=await env.DB.prepare("SELECT market,day,payload,checked FROM closes WHERE market IN ('NSE','BSE','US')").all();return json(r.results.map(({market,day,payload,checked})=>({market,day,quotes:JSON.parse(payload),checked})))}
 if(path==='/last-india'){
 const row=await env.DB.prepare("SELECT payload FROM closes WHERE market='lastIndia'").first()
 return new Response(row?.payload||'{}',{headers:{'Content-Type':'application/json','Cache-Control':'public,max-age=300'}})
 }
 if(path==='/share-closes'){
 const row=await env.DB.prepare("SELECT payload FROM closes WHERE market='classes'").first()
 return new Response(row?.payload||'{}',{headers:{'Content-Type':'application/json','Cache-Control':'public,max-age=300'}})
 }
 if(path==='/supplement'){
 const row=await env.DB.prepare("SELECT payload FROM closes WHERE market='snapshot'").first()
 return new Response(row?.payload||'{}',{headers:{'Content-Type':'application/json','Cache-Control':'public,max-age=300'}})
 }
 if(path==='/load-session'&&req.method==='POST')return importSession(env.DB,url.searchParams.get('market'),url.searchParams.get('day'))
 if(path==='/bars')return storedBars(env.DB,url.searchParams.get('id'))
 if(path==='/account'){
 if(!user)return json({guest:true},401)
 if(req.method==='GET'){
 const row=await env.DB.prepare('SELECT payload,revision FROM accounts WHERE owner=?').bind(user).first()
 return json({revision:row?.revision||0,data:row?JSON.parse(row.payload):null,feed:!!env.TWELVE_DATA_KEY})
 }
 if(req.method!=='PUT'||req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return json({},403)
 const {revision,data}=await req.json(),body=JSON.stringify(data)
 if(!body||body.length>100000||!Number.isSafeInteger(revision)||revision<0)return json({},400)
 const result=await (revision===0?env.DB.prepare('INSERT OR IGNORE INTO accounts VALUES (?,1,?)').bind(user,body):env.DB.prepare('UPDATE accounts SET payload=?, revision=revision+1 WHERE owner=? AND revision=?').bind(body,user,revision)).run()
 return result.meta.changes?json({revision:revision+1}):json({},409)
 }
 if(path==='/daily'){
 const k=url.searchParams.get('id')
 if(!list.has(k)||!/^(NASDAQ|NYSE|AMEX|BATS|NYSE ARCA|NYSE MKT):[A-Z][A-Z0-9.-]{0,11}$/.test(k))return json({},400)
 const ticker=k.split(':')[1]
 try{
 const rows=await readDaily(ticker)
 return Response.json(rows,{headers:{'Cache-Control':'public, max-age=1800'}})
 }catch{return json({},503)}
 }
 if(path==='/market'){
 if(!user||!env.TWELVE_DATA_KEY)return json({},403)
 let id=url.searchParams.get('id'),type=url.searchParams.get('type')
 if(!['quote','time_series','statistics'].includes(type)||!list.has(id))return json({},400)
 let [exchange,symbol]=id.split(':'),params=new URLSearchParams({symbol,exchange,interval:'1day',outputsize:'260'})
 let res=await fetch('https://api.twelvedata.com/'+type+'?'+params,{headers:{Authorization:'apikey '+env.TWELVE_DATA_KEY}})
 if(!res.ok)return json({},502)
 let obj=await res.json()
 return obj.status==='error'?json({},422):json(obj)
 }
 const asset=assets[path==='/'?'/index.html':path]
 if(!Array.isArray(asset))return new Response('Missing',{status:404})
 return new Response(new Blob([Uint8Array.from(atob(asset[1]),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip')),{headers:{'content-type':asset[0],'x-content-type-options':'nosniff','referrer-policy':'no-referrer','cache-control':'no-cache'}})
}}

async function readDaily(ticker){
 const api='https://huggingface.co/datasets/AYUSHKHAIRE/all-stock-market-data-daily-updates/resolve/main/'+ticker[0]+'/'+ticker+'.csv'
 const response=await fetch(api,{cf:{cacheTtl:3600,cacheEverything:true},signal:AbortSignal.timeout(9000)})
 if(!response.ok)throw Error()
 const csv=(await response.text()).trim().split(/\r?\n/)
 const header=csv.shift().split(','),c=header.indexOf('close'),t=header.indexOf('timestamp');if(c<0||t<0)throw Error()
 const volume=header.indexOf('volume')
 const rows=csv.slice(-420).filter(line=>{const x=line.split(',');return +x[c]>0&&x[t]&&(volume<0||+x[volume]>0)}).slice(-260).map(line=>{
 const columns=line.split(','),price=columns[c],ts=columns[t]
 if(!(+price>0)||!Number.isFinite(+price)||+ts*1000>Date.now()+86400000)throw Error()
 return {date:new Date(+ts*1000).toISOString().slice(0,10),p:+price}
 })
 if(rows.length<2||rows.some((r,i)=>i&&rows[i-1].date>=r.date))throw Error()
 return rows
}
