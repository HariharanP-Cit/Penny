// Run with Playwright and a local test server in a separate terminal.
const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM})
 try{
 const p=await b.newPage(),errors=[]
 p.setDefaultTimeout(7500)
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
  localStorage.pennyGuest=JSON.stringify({watch:['NASDAQ:AAPL','NSE:RELIANCE'],lots:[{k:'NASDAQ:AAPL',n:3,c:100},{k:'NSE:RELIANCE',n:2,c:500}],compare:[],notes:{},alerts:{},fx:80})
  window.connections=[]
  window.WebSocket=class {
   constructor(url){this.url=url;connections.push(this);setTimeout(()=>this.onopen(),20)}
   send(data){this.sent=data}
   close(){this.onclose?.()}
  }
 })
 await p.route('**/upstox-stream',r=>r.fulfill({json:{keys:{'NSE:RELIANCE':'NSE_EQ|INE002A01018'},url:'wss://test.upstox.com'}}))
 await p.goto(process.env.TEST_URL||'http://127.0.0.1:3000/')
 await p.waitForSelector('#sync')
 await p.evaluate(()=>go(2))
 await p.waitForFunction(()=>connections.some(c=>c.sent?.includes?.('RELIANCE.NS')))
 await p.evaluate(()=>{
  const f=new Float32Array([177])
  let t=Date.now()*2,bytes=[10,4,65,65,80,76,21,...new Uint8Array(f.buffer),24]
  while(t>=128){bytes.push(128+t%128);t=Math.floor(t/128)}
  bytes.push(t)
  connections[0].onmessage({data:JSON.stringify({message:btoa(String.fromCharCode(...bytes))})})
 })
 await p.waitForFunction(()=>document.querySelector('#view').textContent.includes('$177.00'))
 await p.evaluate(()=>go(8))
 await p.fill('#fhToken','fixture')
 await p.fill('#upToken','test')
 await p.evaluate(()=>pennyLive.configure(1))
 await p.waitForFunction(()=>connections.some(c=>c.url.includes('upstox')&&c.sent))
 await p.evaluate(()=>{
  const us=connections.find(c=>c.url.includes('finnhub'))
  const india=connections.find(c=>c.url.includes('upstox'))
  const val=n=>[...new Uint8Array(new Float64Array([n]).buffer)]
  const sized=(tag,a)=>[tag,a.length,...a]
  const ts=n=>n<128?[n]:[128+n%128,...ts(Math.floor(n/128))]
  const ltpc=[9,...val(1234),16,...ts(Date.now()),33,...val(1200)]
  const pair=[...sized(10,[...new TextEncoder().encode('NSE_EQ|INE002A01018')]),...sized(18,sized(10,ltpc))]
  india.onmessage({data:new Uint8Array(sized(18,pair)).buffer})
  const t=Date.now()
  us.onmessage({data:JSON.stringify({type:'trade',data:[{s:'AAPL',p:180,t},{s:'AAPL',p:7,t:t-1000}]})})
  go(2)
 })
 await p.waitForFunction(()=>document.querySelector('#view').textContent.includes('$180.00')&&document.querySelector('#view').textContent.includes('₹1,234.00'))
 await p.evaluate(()=>go(3))
 assert.match(await p.innerText('#valuationtrue'),/2,468.00/)
 assert.match(await p.innerText('#valuationfalse'),/540.00/)
 await p.fill('#view input','79')
 await p.evaluate(()=>connections.find(c=>c.url.includes('finnhub')).onmessage({data:JSON.stringify({type:'trade',data:[{s:'AAPL',p:190,t:Date.now()}]})}))
 await p.waitForFunction(()=>document.querySelector('#valuationfalse').textContent.includes('570.00'))
 assert.equal(await p.inputValue('#view input'),'79')
 assert.deepEqual(errors,[])
 console.log('Simulated Yahoo, Finnhub and Upstox trades passed. Watchlist, portfolio, ordering and input preservation verified.')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
