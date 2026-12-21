// Stream prices are transient. Historical data and account payloads stay unchanged.
globalThis.pennyLive=(()=>{
 const trades=new Map(), states=new Map(), sockets=new Set(), timers=new Set()
 let enabled=localStorage.pennyStream!=='off',us='',inToken='',generation=0,signature='',dirty=true
 const utf=new TextDecoder()
 function fields(b){
  let i=0
  const v=new DataView(b.buffer,b.byteOffset,b.byteLength),out={}
  function integer(){
   let n=0
   for(let shift=0;shift<=63;shift+=7){
    if(i>=b.length)throw Error()
    const byte=b[i++];n+=(byte&127)*2**shift
    if(byte<128)return n
   }
   throw Error()
  }
  while(i<b.length){
   const tag=integer(),id=tag>>>3
   let val
   switch(tag&7){
    case 0:val=integer();break
    case 1:val=v.getFloat64(i,true);i+=8;break
    case 2:{const len=integer();if(len>b.length-i)throw Error();val=b.subarray(i,i+len);i+=len;break}
    case 5:val=v.getFloat32(i,true);i+=4;break
    default:throw Error()
   }
   ;(out[id]??=[]).push(val)
  }
  return out
 }
 function indiaTicks(bytes,map){
  for(const entry of fields(bytes)[2]||[]){
   const pair=fields(entry),k=map.get(utf.decode(pair[1][0]))
   if(!k)continue
   const raw=fields(pair[2][0])[1]?.[0]
   if(!raw)continue
   const a=fields(raw),p=a[1]?.[0],cp=a[4]?.[0]
   tick(k,p,a[2]?.[0],'Upstox',cp>0?(p/cp-1)*100:null)
  }
 }
 function yahooTicks(data,map){
  const msg=JSON.parse(data)
  if(!msg.message)return
  const a=fields(Uint8Array.from(atob(msg.message),c=>c.charCodeAt(0)))
  const k=map.get(utf.decode(a[1][0]))
  if(!k||a[4]&&utf.decode(a[4][0])!==(india(k)?'INR':'USD'))return
  tick(k,a[2]?.[0],a[3]?.[0]/2,'Yahoo',a[8]?.[0])
 }
 function tick(k,p,t,provider,change){
  if(!k||!Number.isFinite(p)||p<=0||!Number.isSafeInteger(t)||t>Date.now()+30000||t<Date.now()-86400000||t<(trades.get(k)?.t||0))return
  const date=new Date(t).toLocaleDateString('sv-SE',{timeZone:india(k)?'Asia/Kolkata':'America/New_York'})
  const old=quote(k)
  if(!old.snapshot&&old.date&&date<old.date.slice(0,10))return
  if(change==null&&old.p&&!old.snapshot&&old.date<date)change=(p/old.p-1)*100
  trades.set(k,{p,t,date,provider,change:Number.isFinite(change)?change:null})
  dirty=true
 }
 function read(k){
  const a=trades.get(k),old=quote(k)
  if(!a||!enabled||Date.now()-a.t>86400000||!old.snapshot&&old.date?.slice(0,10)>a.date)return old
  const age=Date.now()-a.t
  const status=age>90000?'Last trade':a.provider==='Yahoo'?'Recent · delay possible':'Recent trade'
  return {...old,...a,snapshot:false,source:a.provider+' · '+status+' · '+new Date(a.t).toLocaleTimeString()}
 }
 function state(provider,text){states.set(provider,text);dirty=true}
 function connect(provider,make,attempt=0){
  const g=generation
  let failed=false
  function retry(reason){
   if(g!==generation||failed)return
   failed=true
   const delay=Math.min(120,5*2**attempt)
   state(provider,reason+' · retry in '+delay+'s')
   const timer=setTimeout(()=>{timers.delete(timer);if(g===generation)connect(provider,make,attempt+1)},delay*1000)
   timers.add(timer)
  }
  state(provider,'Connecting')
  Promise.resolve().then(make).then(({url,subscribe,receive,note=''})=>{
   if(g!==generation)return
   const ws=new WebSocket(url)
   sockets.add(ws);ws.binaryType='arraybuffer'
   const timeout=setTimeout(()=>ws.close(),25000)
   ws.onopen=()=>{
    clearTimeout(timeout)
    if(g!==generation)return ws.close()
    subscribe(ws);state(provider,'Connected'+note)
   }
   ws.onmessage=e=>{
    if(g!==generation)return
    try{receive(e.data);attempt=0}catch{state(provider,'Unreadable update')}
   }
   ws.onclose=()=>{clearTimeout(timeout);sockets.delete(ws);retry('Disconnected')}
   ws.onerror=()=>ws.close()
  }).catch(e=>{
   if(g!==generation)return
   if(e.message==='token')state(provider,'Renew access token in Data & account')
   else retry('Unavailable')
  })
 }
 function subscriptions(){
  const active=$('modal').open&&$('latest')?[id(selected)]:[]
  return unique([...active,...db.lots.map(l=>l.k),...db.watch]).filter(k=>Object.hasOwn(directory,k))
 }
 function sync(){
  const all=enabled?subscriptions():[],sig=JSON.stringify(all)
  if(sig===signature)return
  signature=sig;generation++
  for(const t of timers)clearTimeout(t)
  timers.clear()
  for(const w of sockets)w.close()
  sockets.clear();states.clear()
  for(const k of trades.keys())if(!all.includes(k))trades.delete(k)
  dirty=true
  const ins=all.filter(india),usa=all.filter(k=>!india(k))
  if(us&&usa.length)connect('Finnhub',()=>{
   const map=new Map(usa.slice(0,50).map(k=>[symbol(k),k]))
   return {url:'wss://ws.finnhub.io?token='+encodeURIComponent(us),
    subscribe:w=>map.forEach((_,s)=>w.send(JSON.stringify({type:'subscribe',symbol:s}))),
    receive:data=>{
     const v=JSON.parse(data)
     if(v.type==='error')state('Finnhub','Check key or plan')
     if(v.type==='trade')for(const a of v.data)tick(map.get(a.s),a.p,a.t,'Finnhub')
    }}
  })
  if(inToken&&ins.length)connect('Upstox',async()=>{
   const r=await fetch('/upstox-stream',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:inToken,ids:ins.slice(0,200)})})
   if(!r.ok)throw Error([401,403].includes(r.status)?'token':'unavailable')
   const {url,keys}=await r.json(),map=new Map(Object.entries(keys).map(([k,v])=>[v,k]))
   return {url,note:' · '+map.size+' mapped',
    subscribe:w=>w.send(new TextEncoder().encode(JSON.stringify({guid:crypto.randomUUID(),method:'sub',data:{mode:'ltpc',instrumentKeys:[...map.keys()]}}))),
    receive:data=>indiaTicks(new Uint8Array(data),map)}
  })
  const free=all.filter(k=>india(k)?!inToken:!us)
  if(free.length)connect('Yahoo',()=>{
   const map=new Map(free.slice(0,100).map(k=>[india(k)?symbol(k)+(k.startsWith('NSE:')?'.NS':'.BO'):symbol(k).replaceAll('.','-'),k]))
   return {url:'wss://streamer.finance.yahoo.com/?version=2',subscribe:w=>w.send(JSON.stringify({subscribe:[...map.keys()]})),receive:data=>yahooTicks(data,map)}
  })
 }
 function status(){
  if(!enabled)return 'Streaming off · Using saved prices'
  const all=subscriptions()
  if(!all.length)return 'Add a holding or watch a stock to receive trades.'
  const n=all.filter(k=>read(k).t).length
  return [...states].map(([p,s])=>p+' · '+s).join('   |   ')+' · '+n+'/'+all.length+' with trade prices. Other rows use dated prices when available.'
 }
 function controls(){
  return card('Streaming prices','<p id="streamStatus">'+esc(status())+'</p><p>Yahoo is automatic where available and may be delayed. Connect free accounts for direct feeds. Tokens stay in this tab until reload. Use only on a private computer.</p><label>US · Finnhub API key<input id="fhToken" type="password" autocomplete="off" placeholder="'+(us?'Connected key · leave blank to keep':'Optional')+'"></label><label>India · Upstox access token<input id="upToken" type="password" autocomplete="off" placeholder="'+(inToken?'Configured · leave blank to keep':'Optional · renew when expired')+'"></label>'+btn('Connect','pennyLive.configure(1)','primary')+btn('Clear keys','pennyLive.configure(2)')+btn(enabled?'Pause streaming':'Resume streaming','pennyLive.configure(3)')+'<p>Selected stock and holdings first. Limits per session · Yahoo 100, Finnhub 50, Upstox 200. Quotes depend on exchange hours and entitlements.</p>')
 }
 function configure(mode){
  if(mode===1){us=$('fhToken').value.trim()||us;inToken=$('upToken').value.trim()||inToken;enabled=true}
  if(mode===2){us='';inToken=''}
  if(mode===3)enabled=!enabled
  localStorage.pennyStream=enabled?'on':'off'
  signature='';trades.clear();sync();render()
 }
 function paint(){
  sync()
  if(!dirty)return
  dirty=false
  if($('streamStatus'))$('streamStatus').textContent=status()
  for(const el of document.querySelectorAll('[data-quote]')){
   const k=id(+el.dataset.quote)
   const html=priceCell(k)
   if(el.innerHTML!==html)el.innerHTML=html
  }
  if(tab===3){
   for(const ind of [true,false]){
    const el=$('valuation'+ind)
    if(el)el.innerHTML=valuation(ind)
   }
   if($('converted'))$('converted').textContent='₹'+fmt(totals(db.lots.filter(l=>india(l.k))).value+totals(db.lots.filter(l=>!india(l.k))).value*db.fx)
  }
  if($('modal').open&&$('latest')&&$('tradeDetail'))$('tradeDetail').innerHTML=tradeDetail(id(selected))
 }
 setInterval(paint,500)
 setInterval(()=>{dirty=true},15000)
 return {read,controls,status,configure}
})()
