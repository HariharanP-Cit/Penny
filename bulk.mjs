function csvRows(text){
 const lines=text.trim().split(/\r?\n/),keys=lines.shift().replace(/^\uFEFF/,'').split(',').map(s=>s.trim())
 return lines.map(line=>{
 let vals=line.includes('"')?line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/):line.split(',')
 return Object.fromEntries(keys.map((key,i)=>[key,(vals[i]||'').trim().replace(/^"|"$/g,'')]))
 })
}
function validDay(d){
 if(!/^\d{4}-\d\d-\d\d$/.test(d)||new Date(d).toISOString().slice(0,10)!==d||d>new Date().toISOString().slice(0,10))throw Error('invalid date')
 return d
}
function parseIndia(raw,market){
 const rows=csvRows(raw),day=validDay(rows[0].TradDt),quotes={},isin={}
 for(const r of rows){
 if(r.TradDt!==day||r.Src!==market||r.FinInstrmTp!=='STK'||!(+r.ClsPric>0)||!(+r.TtlTradgVol>0))continue
 
 const plain=market+':'+r.TckrSymb
 let id=market==='NSE'&&r.SctySrs!=='EQ'?plain+'-'+r.SctySrs:plain
 if(market==='NSE'&&['BE','EQ'].includes(r.SctySrs)&&seriesMap[r.ISIN])id=seriesMap[r.ISIN]
 if(market==='BSE'&&r.ISIN==='INE408F01024'&&r.FinInstrmId==='512297')id='BSE:RDRL'
 if(!list.has(id)||!Number.isFinite(+r.ClsPric))continue
 quotes[id]=[+r.ClsPric,+r.PrvsClsgPric>0?+((r.ClsPric/r.PrvsClsgPric-1)*100).toFixed(3):null]
 if(/^IN[A-Z0-9]{10}$/.test(r.ISIN))isin[id]=r.ISIN
 }
 if(Object.keys(quotes).length<(market==='NSE'?1500:2500))throw Error('sparse session')
 return {market,day,quotes,isin}
}
function attachPE(n,b,text){
 const alias=new Map(Object.keys(n.quotes).filter(k=>/-(SM|BE|ST|BZ|SZ)$/.test(k)).map(k=>[k.slice(0,-3),k]))
 const earnings=new Map()
 for(const r of csvRows(text)){
 const k='NSE:'+r.SYMBOL,q=n.quotes[k]||n.quotes[alias.get(k)],pe=+r['SYMBOL P/E']
 if(q&&pe>0&&Number.isFinite(pe)){
 q[2]=pe
 const code=n.isin[k]||n.isin[alias.get(k)];if(code)earnings.set(code,q[0]/pe)
 }
 }
 if(earnings.size<500)throw Error('incomplete PE')
 if(b?.day===n.day)for(const [k,q] of Object.entries(b.quotes)){
 let eps=earnings.get(b.isin[k]);if(eps)q[2]=+(q[0]/eps).toFixed(3)
 }
}
function parseUS(raw){
 const {data}=JSON.parse(raw),day=validDay(new Date(data.asof.replace(/^Last price as of /,'')+' UTC').toISOString().slice(0,10)),quotes={},ids=new Map()
 for(const k of list)if(!/^(NSE|BSE):/.test(k)){
 const s=k.split(':')[1];ids.set(s,ids.has(s)?null:k)
 }
 for(const row of data.table.rows){
 const k=ids.get(row.symbol.replace('/','-')),p=+row.lastsale?.replace(/[$,]/g,''),c=parseFloat(row.pctchange)
 if(k&&p>0&&Number.isFinite(p))quotes[k]=[p,Number.isFinite(c)?c:null]
 }
 if(Object.keys(quotes).length<4500)throw Error('sparse session')
 return {market:'US',day,quotes}
}
const mirror='https://raw.githubusercontent.com/gokuln-oss/bse-bhavcopy-sync/HEAD/'
async function readSource(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(12000)})
 if(!r.ok)throw Error('feed status '+r.status)
 return r.text()
}
async function alternateUS(){
 const ids=new Map()
 for(const k of list)if(!/^(NSE|BSE):/.test(k)){
 const s=k.split(':')[1];ids.set(s,ids.has(s)?null:k)
 }
 let quotes={},day=''
 for(const group of ['sp1500','nyse']){
 try{
 const url='https://raw.githubusercontent.com/connerfrock-bit/stock-valuation/HEAD/frontend/public/prices_'+group+'.json'
 const {daily:{dates,series}}=JSON.parse(await readSource(url))
 const d=validDay(dates.at(-1))
 if(d<day)continue
 if(d>day){day=d;quotes={}}
 for(const [s,a] of Object.entries(series)){
 const k=ids.get(s),p=a.at(-1),prev=a.at(-2)
 if(k&&a.length===dates.length&&p>0&&Number.isFinite(p))quotes[k]=[p,prev>0?+((p/prev-1)*100).toFixed(3):null]
 }
 }catch{}
 }
 if(Object.keys(quotes).length<900)throw Error('US secondary data unavailable')
 return {market:'US',day,quotes}
}
async function usBulk(){
 const issues=[]
 for(const query of ['tableonly=true&limit=10000','limit=9000&offset=0','tableonly=true&limit=25000']){
 try{
 let raw=await readSource('https://api.nasdaq.com/api/screener/stocks?'+query)
 if(!raw.startsWith('{'))throw Error('not JSON')
 return parseUS(raw)
 }catch(e){issues.push(e instanceof SyntaxError?'invalid JSON':String(e.message).slice(0,55))}
 }
 return alternateUS()
}
async function refresh(db){
 const now=Date.now()
 const lock=await db.prepare("INSERT INTO closes VALUES ('daily5','','',?) ON CONFLICT(market) DO UPDATE SET checked=excluded.checked WHERE closes.checked<?").bind(now,now-900000).run()
 if(!lock.meta.changes)return json({message:'Recently checked',cached:true})
 const [n,b,u]=await Promise.allSettled([readSource(mirror+'nse_latest.csv').then(t=>parseIndia(t,'NSE')),readSource(mirror+'bse_latest.csv').then(t=>parseIndia(t,'BSE')),usBulk()])
 const errors=[]
 let secondary=0
 try{
 let batch={}
 try{batch=await ratioFeed()}catch{errors.push('Ratio Exchange')}
 try{let extra=await secondaryQuotes();for(let [k,v] of Object.entries(extra))if(!batch[k])batch[k]=v}catch{errors.push('Secondary US snapshot')}
 if(!Object.keys(batch).length)throw Error('No supplemental feed')
 await db.prepare("INSERT OR REPLACE INTO closes VALUES ('snapshot',?,?,?)").bind(new Date().toISOString().slice(0,10),JSON.stringify(batch),now).run()
 secondary=Object.keys(batch).length
 }catch{errors.push('US snapshot')}
 if(n.value){
 try{await indexQuotes(n.value)}catch{errors.push('Indices')}
 const [y,m,d]=n.value.day.split('-')
 try{attachPE(n.value,b.value,await readSource('https://nsearchives.nseindia.com/content/equities/peDetail/PE_'+d+m+y.slice(-2)+'.csv'))}catch{errors.push('PE')}
 }
 let summary={}
 if(n.value){
 const {day,quotes}=n.value
 const closes=Object.fromEntries(Object.entries(quotes).map(([k,v])=>[k,v[0]]))
 await db.prepare("INSERT OR REPLACE INTO closes VALUES (?,?,?,?)").bind('history:'+day,day,JSON.stringify(closes),now).run()
 await db.prepare("DELETE FROM closes WHERE market LIKE 'history:%' AND day < date(?, '-220 days')").bind(day).run()
 }
 for(const [market,result] of Object.entries({NSE:n,BSE:b,US:u})){
 if(!result.value){errors.push(market+': '+result.reason.message);continue}
 const {day,quotes}=result.value,pe=Object.values(quotes).filter(q=>q[2]>0).length
 await saveBars(db,market,day,quotes)
 const written=await db.prepare("INSERT INTO closes VALUES (?,?,?,?) ON CONFLICT(market) DO UPDATE SET day=excluded.day,payload=excluded.payload,checked=excluded.checked WHERE excluded.day>closes.day OR (excluded.day=closes.day AND ?>=0)").bind(market,day,JSON.stringify(quotes),now,market==='US'||pe>0?1:-1).run()
 summary[market]={day,count:Object.keys(quotes).length,pe,written:written.meta.changes}
 }
 if(n.value&&n.value.day===b.value?.day)try{await recentIndianCloses(db,n.value.day,now)}catch{errors.push('Previous closes')}
 const recovered=await refreshClasses(db,now)
 return json({summary,secondary,recovered,errors},Object.keys(summary).length?200:503)
}

const allowedDays=["2026-07-01", "2026-07-02", "2026-07-03", "2026-07-06", "2026-07-07", "2026-07-08", "2026-07-09", "2026-07-10", "2026-07-13", "2026-07-14", "2026-07-15", "2026-07-16", "2026-07-17", "2026-07-20", "2026-07-21", "2026-07-22", "2026-07-23", "2026-07-24", "2026-07-27", "2026-07-28", "2026-07-29", "2026-07-30", "2026-07-31", "2026-08-03", "2026-08-04", "2026-08-05", "2026-08-06", "2026-08-07", "2026-08-10", "2026-08-11", "2026-08-12", "2026-08-13", "2026-08-14", "2026-08-17", "2026-08-18", "2026-08-19", "2026-08-20", "2026-08-21", "2026-08-24", "2026-08-25", "2026-08-26", "2026-08-27", "2026-08-28", "2026-08-31", "2026-09-01", "2026-09-02", "2026-09-03", "2026-09-04", "2026-09-07", "2026-09-08", "2026-09-09", "2026-09-10", "2026-09-11", "2026-09-15", "2026-09-16", "2026-09-17", "2026-09-18", "2026-09-21", "2026-09-22", "2026-09-23", "2026-09-24", "2026-09-25", "2026-09-28", "2026-09-29", "2026-09-30", "2026-10-01", "2026-10-05", "2026-10-06", "2026-10-07", "2026-10-08", "2026-10-09", "2026-10-12", "2026-10-13", "2026-10-14", "2026-10-15", "2026-10-16", "2026-10-19", "2026-10-21", "2026-10-22", "2026-10-23", "2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29", "2026-10-30", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-09", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-23", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"]
async function indexQuotes(n){
 const [y,m,d]=n.day.split('-')
 const body=await readSource('https://nsearchives.nseindia.com/content/indices/ind_close_all_'+d+m+y+'.csv')
 for(const x of csvRows(body)){
 const name=x['Index Name']?.toUpperCase()
 const labels={'NIFTY FINANCIAL SERVICES':'NIFTY FIN SERVICE','NIFTY INDIA CONSUMPTION':'NIFTY CONSUMPTION','NIFTY DIVIDEND OPPORTUNITIES 50':'NIFTY DIV OPPS 50','NIFTY INFRASTRUCTURE':'NIFTY INFRA','NIFTY SERVICES SECTOR':'NIFTY SERV SECTOR'}
 const k='NSE:'+(labels[name]||name),price=+x['Closing Index Value']
 if(x['Index Date']===d+'-'+m+'-'+y&&list.has(k)&&!n.quotes[k]&&price>0&&Number.isFinite(price))n.quotes[k]=[price,Number.isFinite(+x['Change(%)'])?+x['Change(%)']:null,null,'Index']
 }
}
async function ratioFeed(){
 const rows=JSON.parse(await readSource('https://raw.githubusercontent.com/akautoimports1-creator/stock-screener/HEAD/data/stocks.json'))
 const exchanges={NMS:'NASDAQ',NCM:'NASDAQ',NGM:'NASDAQ',NYQ:'NYSE',ASE:'AMEX',PCX:'NYSE ARCA',BTS:'BATS'}
 const output={}
 for(const x of rows){
 const k=exchanges[x.exchange]+':'+x.symbol
 if(!list.has(k)||!(x.price>0)||!Number.isFinite(x.price)||!x.updated)continue
 const day=validDay(x.updated.slice(0,10))
 if(Date.now()-Date.parse(day)>4*86400000)continue
 output[k]=[x.price,x.trailingPE>0&&Number.isFinite(x.trailingPE)?x.trailingPE:null,day]
 }
 if(Object.keys(output).length<3000)throw Error('Snapshot incomplete')
 return output
}
async function saveBars(db,market,day,quotes){
 const values=Object.fromEntries(Object.entries(quotes).filter(([,q])=>!q[3]||q[3]==='Index').map(([k,v])=>[k,v[0]]))
 await db.prepare("INSERT OR REPLACE INTO closes VALUES (?,?,?,?)").bind('bars:'+market+':'+day,day,JSON.stringify(values),Date.now()).run()
}
async function importSession(db,market,day){
 if(!['NSE','BSE'].includes(market)||!allowedDays.includes(day))return json({},400)
 const name='bars:'+market+':'+day
 if(await db.prepare('SELECT day FROM closes WHERE market=?').bind(name).first())return json({cached:true})
 try{
 const url='https://raw.githubusercontent.com/veer0608/bhavcopy-pipeline/HEAD/data/raw/'+market+'/'+day.slice(0,4)+'/'+day+'.csv.gz'
 const r=await fetch(url)
 if(!r.ok)throw Error('HTTP '+r.status)
 const raw=new Uint8Array(await r.arrayBuffer())
 const data=raw[0]===31?await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).text():new TextDecoder().decode(raw)
 const batch=parseIndia(data,market)
 if(day!==batch.day)throw Error('Wrong date')
 await saveBars(db,market,day,batch.quotes)
 return json({day,market,count:Object.keys(batch.quotes).length})
 }catch(e){return json({error:e.message.slice(0,90)},503)}
}
async function storedBars(db,id){
 if(!list.has(id)||id.includes('"'))return json([],400)
 const market=/^(BSE|NSE):/.test(id)?id.split(':')[0]:'US'
 const rows=await db.prepare("SELECT day AS date, json_extract(payload,?) AS p FROM closes WHERE market LIKE ? ORDER BY day DESC LIMIT 160").bind('$."'+id+'"','bars:'+market+':%').all()
 return json(rows.results.filter(x=>x.p>0).reverse())
}
// The secondary file includes long company descriptions. Parse one record at a time.
async function secondaryQuotes(){
 const res=await fetch('https://raw.githubusercontent.com/riperdy-tech/stock-screener/HEAD/public/data/stocks.json',{signal:AbortSignal.timeout(22000)})
 if(!res.ok)throw Error('secondary unavailable')
 const ids=new Map()
 for(const k of list)if(!/^(NSE|BSE):/.test(k)){
 const s=k.split(':')[1];ids.set(s,ids.has(s)?null:k)
 }
 const out={}
 let partial=''
 function consume(text){
 const start=text.indexOf('{'),end=text.lastIndexOf('}')
 if(start<0||end<=start)return
 let row=JSON.parse(text.slice(start,end+1))
 const k=ids.get(row.symbol),date=row.Last_Updated?.slice(0,10)
 if(!k||!Number.isFinite(row.price)||row.price<=0||!date||!/^\d{4}-\d\d-\d\d$/.test(date)||Date.now()-Date.parse(date)>345600000||Date.parse(date)>Date.now())return
 out[k]=[row.price,Number.isFinite(row.peRatio)&&row.peRatio>0?row.peRatio:null,date,'secondary']
 }
 const decoder=new TextDecoder()
 for await(const chunk of res.body){
 const items=(partial+decoder.decode(chunk,{stream:true})).split('\n  },')
 partial=items.pop()
 if(partial.length>200000)throw Error('Unrecognized snapshot')
 for(let item of items)consume(item+'}')
 }
 consume(partial)
 if(Object.keys(out).length<2000)throw Error('Insufficient data')
 return out
}
// SQLite takes the bare price column from the unique max(day) row for each symbol.
async function recentIndianCloses(db,day,now){
 const prev=await db.prepare("SELECT day FROM closes WHERE market='lastIndia'").first()
 if(prev?.day>=day)return
 const result=await db.prepare("SELECT j.key AS symbol,j.value AS price,max(c.day) AS lastDay FROM closes c,json_each(c.payload) j WHERE (c.market LIKE 'bars:NSE:%' OR c.market LIKE 'bars:BSE:%') AND c.day<=? GROUP BY j.key HAVING max(c.day)<?").bind(day,day).all()
 const previous=Object.fromEntries(result.results.map(x=>[x.symbol,[x.price,x.lastDay]]))
 await db.prepare("INSERT OR REPLACE INTO closes VALUES ('lastIndia',?,?,?)").bind(day,JSON.stringify(previous),now).run()
}

// Preserve the user's original directory key when the exchange changes trading series.
const seriesMap={'INE035801013':'NSE:AERONEU-BE','INE014B01011':'NSE:TECILCHEM-BE','INE250B01029':'NSE:VINYLINDIA-BE','INE210A01017':'NSE:WILLAMAGOR-BE','INE927X01018':'NSE:ELCIDIN-BE'}
const shareClasses='AGM-A AKO-A AKO-B BF-A BIO-B BRK-A CIG-C CRD-A CRD-B GEF-B GTN-A HEI-A HVT-A LEN-B MKC-V MOG-B TAP-A UHAL-B WSO-B'.split(' ')
async function refreshClasses(db,now){
 const latest={}
 for(let i=0;i<shareClasses.length;i+=4){
 await Promise.allSettled(shareClasses.slice(i,i+4).map(async symbol=>{
 const a=await readDaily(symbol)
 if(a.length>=2)latest['NYSE:'+symbol]=a.slice(-2)
 }))
 }
 if(Object.keys(latest).length){
 const previous=await db.prepare("SELECT payload FROM closes WHERE market='classes'").first()
 const merged=JSON.parse(previous?.payload||'{}')
 for(const [k,a] of Object.entries(latest))if(!merged[k]||a.at(-1).date>=merged[k].at(-1).date)merged[k]=a
 await db.prepare("INSERT OR REPLACE INTO closes VALUES ('classes',?,?,?)").bind(new Date(now).toISOString().slice(0,10),JSON.stringify(merged),now).run()
 }
 return Object.keys(latest).length
}
