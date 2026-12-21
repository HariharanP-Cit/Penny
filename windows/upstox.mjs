import {gunzipSync} from 'node:zlib'
const cache=new Map()
export function instruments(market,rows){
 const map=new Map()
 for(const r of rows){
  if(r.segment!==market+'_EQ'||r.instrument_key!==r.segment+'|'+r.isin||!r.trading_symbol)continue
  const key=market+':'+r.trading_symbol
  map.set(key,map.has(key)&&map.get(key)!==r.instrument_key?null:r.instrument_key)
 }
 return map
}
async function directory(m){
 const last=cache.get(m)
 if(last?.until>Date.now())return last.data
 const data=(async()=>{
  const res=await fetch('https://assets.upstox.com/market-quote/instruments/exchange/'+m+'.json.gz',{signal:AbortSignal.timeout(20000)})
  if(!res.ok)throw Error()
  let bytes=Buffer.from(await res.arrayBuffer())
  if(bytes[0]===31)bytes=gunzipSync(bytes)
  return instruments(m,JSON.parse(bytes))
 })()
 cache.set(m,{until:Date.now()+21600000,data})
 try{return await data}catch(e){cache.delete(m);throw e}
}
export async function authorize(body){
 try{
  const {token,ids}=JSON.parse(body)
  if(typeof token!=='string'||!token||token.length>8192||!Array.isArray(ids)||ids.length>200)return new Response(null,{status:400})
  const keys={}
  await Promise.all(['NSE','BSE'].map(async m=>{
   const group=ids.filter(k=>k.startsWith(m+':'))
   if(!group.length)return
   const map=await directory(m).catch(()=>null)
   for(const k of group)if(map?.get(k))keys[k]=map.get(k)
  }))
  if(!Object.keys(keys).length)return new Response(null,{status:422})
  const r=await fetch('https://api.upstox.com/v3/feed/market-data-feed/authorize',{headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(10000)})
  if(!r.ok)return new Response(null,{status:r.status})
  const url=new URL((await r.json()).data.authorized_redirect_uri)
  if(url.protocol!=='wss:'||!url.hostname.endsWith('.upstox.com'))throw Error()
  return Response.json({keys,url:url.href})
 }catch{return new Response(null,{status:502})}
}
