const $=id=>document.getElementById(id),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;"),ico=s=>'<i data-lucide="'+s+'"></i>',btn=(label,action,cls='')=>'<button class="'+cls+'" onclick="'+esc(action)+'">'+label+'</button>',fmt=x=>x==null||!Number.isFinite(+x)?'—':(+x).toLocaleString('en-US',{maximumFractionDigits:2,minimumFractionDigits:2})
const pages=['Overview','Discover','Watchlist','Portfolio','Compare','Journal','Forecasts','Learn','Data & account'],icons=['layout-dashboard','compass','bookmark','pie-chart','columns-2','notebook-pen','chart-line','graduation-cap','settings-2']
let category={},scope=0
function group(k){
 if(category[k])return category[k]
 const q=quote(k)
 if(!q.p||q.date<datesByMarket[venue(k)])return 'quiet'
 return 'stock'
}
const labels={stock:'Stock',other:'Non-common instrument',inactive:'OTC · inactive here',review:'Listing unverified',quiet:'No current price'}
function allowed(k){return !category[k]&&quote(k).kind!=='Index'}
function shareCloses(rows){
 for(const [k,a] of Object.entries(rows)){
 if(!Object.hasOwn(directory,k)||a.length<2||quote(k).date>=a.at(-1).date&&!quote(k).snapshot)continue
 const byDate=new Map([...(historyData[k]||[]),...a].map(x=>[x.date,x]))
 archive(k,[...byDate.values()].sort((x,y)=>x.date.localeCompare(y.date)))
 }
}
let datesByMarket={},annual={}, autoQueue=Promise.resolve(), loading=new Map(), library, directory={},ids=[],prices={},historyData={},models={},key='',feed=false,guest=true,revision=0,pending=Promise.resolve(),conflict=false,tab=0,region=0,filter=0,query='',offset=0,busy=false,statusMsg='',selected=0
const fresh=()=>({watch:[],lots:[],notes:{},alerts:{},compare:[],fx:null})
let db=fresh()
const id=i=>ids[i],idx=k=>ids.indexOf(k),india=k=>/^(NSE|BSE):/.test(k),symbol=k=>k.split(':')[1],money=(k,p)=>p==null?'—':(india(k)?'₹':'$')+fmt(p),quote=k=>prices[k]||{},pct=x=>x==null?'—':'<span class="'+(x>=0?'up':'down')+'">'+(x>0?'+':'')+fmt(x)+'%</span>',unique=a=>[...new Set(a)],tracked=()=>unique([...db.watch,...db.lots.map(x=>x.k),...db.compare,...Object.keys(db.notes)]),featured=['NSE:RELIANCE','NSE:INFY','NSE:HDFCBANK','NSE:TCS','NASDAQ:AAPL','NASDAQ:MSFT','NASDAQ:NVDA','NYSE:F']
function save(){
 if(guest){localStorage.pennyGuest=JSON.stringify(db);return}
 const data=structuredClone(db)
 pending=pending.then(async()=>{
 if(conflict)return
 $('sync').textContent='Saving…'
 const res=await fetch('/account',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,data})})
 if(!res.ok)throw Error()
 revision=(await res.json()).revision;$('sync').textContent='Cloud saved'
 }).catch(()=>{conflict=true;$('sync').textContent='Unsaved changes';alert('Sync failed or another tab changed your workspace. Export your edits in Data & account before reloading.')})
}
function toggle(k,field){
 if(db[field].includes(k))db[field]=db[field].filter(x=>x!==k)
 else{if(field==='compare'&&db.compare.length>=5)return alert('Compare up to five listings.');db[field].push(k)}
 save();render();detail(idx(k))
}
function go(t){if(t===3||t===6)unique(db.lots.map(l=>l.k)).forEach(automatic);tab=t;$('modal').close();$('side').classList.remove('open');render();scrollTo(0,0)}
function pop(html){$('modal').innerHTML='<div class=line><b>Penny</b>'+btn(ico('x')+' Close',"$('modal').close()",'ghost')+'</div><hr>'+html;$('modal').showModal();lucide.createIcons()}
const marketQuote=k=>globalThis.pennyLive?.read(k)??quote(k)
function priceCell(k){
 const q=marketQuote(k)
 if(!q.p)return '<small>View</small>'
 const label=q.t?q.source+' · '+q.date:(q.snapshot?'Snapshot ':q.source?.startsWith('Twelve')?'Twelve Data ':q.source==='CSV'?'CSV ':'Close ')+q.date
 return money(k,q.p)+'<small>'+pct(q.change)+' · '+esc(label)+(q.date<datesByMarket[venue(k)]?' · Older':'')+'</small>'
}
function tradeDetail(k){
 const q=marketQuote(k)
 return '<div class=big>'+money(k,q.p)+' '+pct(q.change)+'</div><p>'+esc(q.date||'No archived price')+' · '+esc(q.source||'No daily history')+'</p>'
}
function row(k,extra=''){
 let i=idx(k),q=quote(k)
 return btn('<span class=logo>'+esc(symbol(k)[0])+'</span><div style="overflow-wrap:anywhere">'+esc(symbol(k))+'<small>'+esc(directory[k])+' · '+esc(k.split(':')[0])+(group(k)==='stock'?'':' · '+labels[group(k)])+'</small></div>'+extra+'<div class=end data-quote="'+i+'">'+priceCell(k)+'</div>','detail('+i+')','row')
}
const list=a=>a.filter(k=>Object.hasOwn(directory,k)).map(k=>row(k)).join('')||'<p>No listings here yet. Search for a company or load market data.</p>'
function tabs(names,value,action){return '<div class=tabs>'+names.map((s,i)=>btn(s,action.replace('@',i),i===value?'active':'')).join('')+'</div>'}
function card(title,body){return '<article class=block><h2>'+title+'</h2>'+body+'</article>'}
function auditSummary(){
 const n={stock:0,quiet:0,other:0,inactive:0,review:0}
 for(const k of ids)n[group(k)]++
 return card('Listing status','<div class="flex wrap block">'+['Priced stocks','No current price','Other instruments','Inactive here','Unverified'].map((t,i)=>btn(t+' · '+Object.values(n)[i].toLocaleString(),'region=filter=offset=0;query=String();scope='+i+';go(1)')).join('')+'</div><p>Inactive here means the SEC lists the ticker over the counter. Unverified listings lack a confirmed match on their recorded exchange. Non-common securities and unverified listings are excluded from stock screens and forecasts.</p>')
}
function overview(){
 let covered=Object.keys(prices),recent=covered.reduce((d,j)=>!quote(j).snapshot&&quote(j).date>d?quote(j).date:d,''),hits=Object.keys(db.alerts).filter(k=>db.alerts[k]>0&&quote(k).date>=datesByMarket[venue(k)]&&quote(k).p<=db.alerts[k])
 return '<div class=grid>'+[['India listings',ids.filter(india).length,1],['US listings',ids.filter(k=>!india(k)).length,1],['Priced listings',covered.length,8],['Open positions',unique(db.lots.map(x=>x.k)).length,3]].map(([s,n,t],i)=>btn('<div class=line>'+s+ico(['globe','landmark','activity','briefcase'][i])+'</div><b>'+n.toLocaleString()+'</b>',(i<2?'region='+(i+1)+';query="";filter=offset=0;':'')+'go('+t+')','tile')).join('')+'</div>'+
 auditSummary()+card('Price coverage','<p>'+['Latest bulk closes','Snapshot only','Earlier closes','No price'].map((label,i)=>label+' <b>'+coverage()[i].toLocaleString()+'</b>').join(' &nbsp; · &nbsp; ')+'</p><small>Bulk dates vary by market. Snapshot dates show collection time. Verify the trade date before relying on a price.</small>')+
 (!covered.length?card('Connect market prices','<p>Search the full directory now. Load dated prices, earnings and daily history to run screens and forecasts.</p>'+btn('Connect or import data','go(8)','primary')):'')+
 (hits.length?card('Price alerts triggered',list(hits)):'')+
 '<div class=split>'+card(covered.length?'Largest moves · '+esc(recent):'Explore companies',list(covered.length?covered.filter(k=>allowed(k)&&!quote(k).snapshot&&quote(k).date===recent).sort((a,b)=>Math.abs(quote(b).change||0)-Math.abs(quote(a).change||0)).slice(0,8):featured))+card('My watchlist',list(db.watch.slice(0,8))+btn('View watchlist','go(2)','ghost'))+'</div>'
}
function matches(){
 const term=query.toUpperCase().trim()
 return ids.filter(k=>{
 if(region&&region!==(india(k)?1:2))return false
 if(scope!==5&&group(k)!==['stock','quiet','other','inactive','review'][scope])return false
 if(filter&&(!allowed(k)||group(k)!=='stock'))return false
 if(term&&!(k+' '+directory[k]).toUpperCase().includes(term))return false
 let q=quote(k)
 return [true,q.p<(india(k)?50:5),q.pe>0&&q.pe<18,q.growth>=15,q.yield>=2,q.discount>=15][filter]
 }).sort((a,b)=>Number(symbol(b)===term)-Number(symbol(a)===term)||Number(!!prices[b])-Number(!!prices[a])||Number(featured.includes(b))-Number(featured.includes(a)))
}
function results(){
 let a=matches()
 return '<p>'+a.length.toLocaleString()+' results · '+['Directory status checked against 18 Dec 2026 records. An unverified listing may have moved, changed symbol or stopped trading.','Below ₹50 or $5. Check liquidity and dilution.','Potential value · positive P/E below 18. Compare peers and debt before interpreting a discount.','Revenue growth of at least 15%','Dividend yield of at least 2%','At least 15% below the average of 120 closes. This measures a price decline, not intrinsic value.'][filter]+'</p>'+a.slice(offset,offset+20).map(k=>row(k,filter===2?'<small>P/E '+fmt(quote(k).pe)+'</small>':'')).join('')+'<div class=line>'+(offset?btn('Previous','offset-=20;render();scrollTo(0,0)'):'')+(a.length>offset+20?btn('Next 20','offset+=20;render();scrollTo(0,0)'):'')+'</div>'
}
function setScope(i){scope=i;filter=offset=0;render()}
function discover(){
 return '<article class=block><input id=find style="width:100%" placeholder="Company, symbol or exchange" value="'+esc(query)+'" oninput="query=this.value;offset=0;$(\'matches\').innerHTML=results()"><hr>'+tabs(['All markets','India','United States'],region,'region=@;offset=0;render()')+'<hr>'+tabs(['Priced stocks','No current price','Other instruments','Inactive here','Unverified','Entire directory'],scope,'setScope(@)')+'<hr>'+(scope===0?tabs(['All priced stocks','Penny stocks','Undervalued','Growth','Dividend','Price discount'],filter,'filter=@;offset=0;render()'):'')+'<p>Screens use dated closes. Indian P/E uses NSE ratios and matched BSE securities. US ratios use snapshot P/E where matched or SEC annual filings. Snapshots are labelled. Missing metrics and quotes older than the bulk dates are excluded from financial filters. '+Object.keys(prices).length+' listings priced.</p><div class="flex wrap">'+btn('Load first 8 matches','loadSet(matches().slice(offset,offset+8))')+btn('Import prices','go(8)','ghost')+'</div><div id=matches>'+results()+'</div></article>'
}
function chart(k){
 let a=historyData[k];if(!a||a.length<2)return ''
 let vals=a.map(x=>x.p),lo=Math.min(...vals),hi=Math.max(...vals)
 return '<svg class=chart viewBox="0 0 500 200" preserveAspectRatio="none"><polyline stroke="#00865d" stroke-width="2" fill="none" points="'+vals.map((v,i)=>[i*500/(vals.length-1||1),190-(v-lo)*180/(hi-lo||1)].join(',')).join(' ')+'"/></svg><small>'+a[0].date+' – '+a.at(-1).date+' · Range '+money(k,lo)+' – '+money(k,hi)+'</small>'
}
function venue(k){return india(k)?k.split(':')[0]:'US'}
function applyClose({market,day,quotes}){
 if(datesByMarket[market]>day)return
 datesByMarket[market]=day
 for(let [k,[p,change,ratio,kind]] of Object.entries(quotes)){
 if(!Object.hasOwn(directory,k)||quote(k).date>day||quote(k).source==='CSV')continue
 const a=historyData[k],prev=a?.at(-1),[eps,end,growth,div]=india(k)?[]:annual[symbol(k)]||[]
 if(prev?.date<day&&Date.parse(day)-Date.parse(prev.date)<=5*86400000)a.push({date:day,p})
 if(a?.at(-1)?.date===day)a.at(-1).p=p
 let pe=india(k)?ratio:eps>0?p/eps:null
 if(!ratio&&india(k)&&quote(k).date===day&&quote(k).pe>0)pe=quote(k).pe
 prices[k]={p,change,pe,kind,date:day,end,growth,yield:div>0?div/p*100:null,source:kind==='Index'?'NSE index close':market==='US'?'US daily close':market+' closing file',discount:a?.length>=120&&a.at(-1).date===day?100*(1-p*120/a.slice(-120).reduce((v,x)=>v+x.p,0)):null}
 }
}
function supplement(data){
 for(const [k,[p,pe,date,provider]] of Object.entries(data)){
 if(!allowed(k)||!Object.hasOwn(directory,k)||india(k)||!(p>0)||date<datesByMarket.US)continue
 let old=quote(k)
 if(old.source==='CSV'||old.source?.startsWith('Twelve'))continue
 if(old.date>=datesByMarket.US){
 if(pe>0&&Math.abs(old.p/p-1)<.001){old.pe=pe;old.trailing=true}
 continue
 }
 const [eps,end,growth,div]=annual[symbol(k)]||[]
 prices[k]={p,pe:pe>0?pe:eps>0?p/eps:null,trailing:pe>0,growth,end,yield:div>0?div/p*100:null,date,snapshot:true,source:(provider?'riperdy-tech':'Ratio Exchange')+' snapshot · collection date only, trade date unverified'}
 }
}
function coverage(){
 let counts=[0,0,0,0]
 for(let k of ids){let q=quote(k);counts[!q.p?3:q.snapshot?1:q.date<datesByMarket[venue(k)]?2:0]++}
 return counts
}
function reportDates(){
 return Object.entries(datesByMarket).map(([m,d])=>m+' '+esc(d)).join(' · ')+(Object.keys(datesByMarket).length?' · Bulk closing dates. Newer individual quotes take precedence.':'')
}
function archive(k,a){
 if(!a?.length||quote(k).source==='CSV'||quote(k).source?.startsWith('Twelve'))return
 const previous=quote(k)
 if(previous.snapshot&&a.at(-1).date<datesByMarket.US){historyData[k]=a;return}
 if(!previous.snapshot&&previous.date>a.at(-1).date){historyData[k]=a;return}
 if(previous.date===a.at(-1).date&&!previous.snapshot){
 historyData[k]=a
 if(a.length>=120)previous.discount=100*(1-previous.p*120/a.slice(-120).reduce((v,x)=>v+x.p,0))
 return
 }
 const last=a.at(-1),[eps,end,growth,div]=india(k)?[]:annual[symbol(k)]||[]
 prices[k]={...last,discount:a.length>=120?100*(1-last.p*120/a.slice(-120).reduce((v,x)=>v+x.p,0)):null,source:india(k)?venue(k)+' daily archive':'US daily archive',change:a.length>1?(last.p/a.at(-2).p-1)*100:null,pe:eps>0?last.p/eps:null,growth,yield:div>0?div/last.p*100:null,end}
 if(previous.trailing&&Math.abs(last.p/previous.p-1)<.001){prices[k].pe=previous.pe;prices[k].trailing=true}
 historyData[k]=a;delete models[k]
}
async function obtain(k){
 async function read(path){
 try{let r=await fetch(path+'?id='+encodeURIComponent(k));if(r.ok)return await r.json()}catch{}
 return []
 }
 let rows=india(k)?[]:await read('/daily')
 if(rows.length<100||rows.at(-1)?.date<datesByMarket[venue(k)]){
 const stored=await read('/bars')
 let all=new Map([...(historyData[k]||[]),...rows,...stored].map(x=>[x.date,x]))
 rows=[...all.values()].sort((a,b)=>a.date.localeCompare(b.date)).slice(-260)
 }
 archive(k,rows)
}
function ready(k,a){
 if(!allowed(k)||!a||a.length<100||quote(k).snapshot||a.at(-1).date<String(quote(k).date).slice(0,10))return false
 if(quote(k).source!=='CSV'&&a.at(-1).date<datesByMarket[venue(k)])return false
 return !a.slice(-100).some((x,i,b)=>i&&Date.parse(x.date)-Date.parse(b[i-1].date)>14*86400000)
}
async function daily(k){
 if(!allowed(k)||quote(k).source==='CSV'||quote(k).source?.startsWith('Twelve')||india(k)&&ready(k,historyData[k]))return
 if(!loading.has(k))loading.set(k,obtain(k).catch(()=>{}).finally(()=>setTimeout(()=>loading.delete(k),1800000)))
 await loading.get(k)
}
function modelLib(){
 return library??=new Promise((ok,no)=>{let s=document.createElement('script');s.src='/tf.js';s.onload=ok;s.onerror=()=>{library=null;no(Error('Library unavailable'))};document.head.append(s)})
}
function automatic(k){
 autoQueue=autoQueue.then(async()=>{
 if(!allowed(k)||models[k])return
 await daily(k)
 let a=historyData[k]
 if(!ready(k,a))return
 await modelLib()
 let result=await forecast(a.slice(-260).map(x=>x.p))
 if(a===historyData[k])models[k]={...result,date:a.at(-1).date}
 }).catch(()=>{}).then(()=>{
 if($('modal').open&&id(selected)===k&&$('auto')){$('auto').innerHTML=estimate(k);if($('latest'))$('latest').innerHTML=priceBlock(k)}
 if((tab===3||tab===6)&&document.activeElement?.tagName!=='INPUT')render()
 })
}
function estimate(k){
 if(!allowed(k))return '<p>Stock forecasts are disabled for this classification.</p>'
 let m=models[k]
 return m?'<p>Experimental estimate for the session after '+esc(m.date)+' · LSTM estimate <b>'+money(k,m.next)+'</b><br>Test error '+money(k,m.mae)+' · Previous-close error '+money(k,m.base)+(m.mae>=m.base?'<br>Did not beat the baseline.':'')+'</p>':'<p>Forecast unavailable · '+(historyData[k]?.length||0)+' closes loaded. Requires 100 verified closes through the latest reported session, with no gaps over 14 days.</p>'
}
function priceBlock(k){
 let q=quote(k)
 return '<div id=tradeDetail>'+tradeDetail(k)+'</div>'+chart(k)+'<p>P/E '+fmt(q.pe)+' · Revenue growth '+pct(q.growth)+' · Yield '+pct(q.yield)+'</p>'+(q.discount!=null?'<p>Versus 120-session average '+pct(-q.discount)+'</p>':'')+(india(k)&&q.pe>0?'<small>'+(q.source==='CSV'?'Imported ratio':k.startsWith('BSE:')?'BSE close divided by earnings implied by a same-day NSE ISIN match.':'NSE daily symbol P/E.')+'</small>':'')+(q.trailing?'<p>P/E supplied by US snapshot provider</p>':'')+(q.end?'<small>SEC annual figures through '+esc(q.end)+'</small>':'')+(q.p<(india(k)?50:5)?'<p>Speculative price band. Verify liquidity and dilution.</p>':'')+(q.pe>0&&q.pe<18?'<p>Matches the value screen. Check whether earnings include one-time gains.</p>':'')
}
function widget(k){
 const params=encodeURIComponent(JSON.stringify({symbol:india(k)?k.replace(/-(SM|BE|ST|BZ|SZ)$/,''):k.replace('-','.'),width:'100%',isTransparent:false,colorTheme:'light',locale:'en'}))
 return '<iframe title="TradingView market quote" style="width:100%;height:140px;border:0" src="https://www.tradingview-widget.com/embed-widget/single-quote/?locale=en#'+params+'"></iframe><small><a href="https://www.tradingview.com/" target="_blank" rel="noopener">TradingView</a> · Exchange delays and availability vary. Separate from daily research data.</small>'
}
function detail(i){
 selected=i;let k=id(i),q=quote(k)
 pop('<h2>'+esc(directory[k])+'</h2><p>'+esc(k)+' · '+labels[group(k)]+'</p>'+(allowed(k)?widget(k):'')+'<div id=latest>'+priceBlock(k)+'</div><div class="flex wrap">'+btn(db.watch.includes(k)?'Unwatch':'Watch',"toggle(ids.at("+i+"),'watch')",'primary')+btn('Add holding','holding('+i+')')+btn(db.compare.includes(k)?'Remove comparison':'Compare',"toggle(ids.at("+i+"),'compare')")+'</div><div id=auto><p>Checking history and training forecast…</p></div>'+
 (q.p?'<label>Hypothetical move (%)<input type=number min=-100 value=-20 oninput="scenario.textContent=money(ids.at('+i+'),'+q.p+'*(1+Math.max(-100,+this.value)/100))"></label><b id=scenario>'+money(k,q.p*.8)+'</b> per share<hr>':'')+(allowed(k)?btn('Run LSTM forecast','run(['+i+'])'):'')+
 '<form onsubmit="event.preventDefault();journal('+i+')"><label>Investment thesis<textarea id=note maxlength=3000>'+esc(db.notes[k])+'</textarea></label><label>Flag at or below this price<input id=limit type=number min=0 step=any value="'+(db.alerts[k]||'')+'"></label><small>Checked when prices load.</small><button class="primary block">Save to journal</button></form>');automatic(k)
}
function journal(i){let k=id(i);db.notes[k]=$('note').value;db.alerts[k]=+$('limit').value;save();go(5)}
function holding(i){
 pop('<h2>Add '+esc(id(i))+'</h2><form onsubmit="event.preventDefault();addLot('+i+')"><label>Shares<input id=qty type=number required min=.000001 step=any></label><label>Cost per share ('+(india(id(i))?'INR':'USD')+')<input id=cost required type=number min=.000001 step=any></label><button class=primary>Save position</button></form>')
}
function addLot(i){db.lots.push({k:id(i),n:+$('qty').value,c:+$('cost').value});save();go(3)}
function remove(j){if(confirm('Remove this lot?')){db.lots.splice(j,1);save();render()}}
function totals(lots){
 let cost=0,value=0,next=0
 for(let {k,n,c} of lots){cost+=n*c;value+=n*marketQuote(k).p;next+=n*models[k]?.next}
 return {cost,value,next}
}
function valuation(ind){
 const lots=db.lots.filter(l=>india(l.k)===ind),{cost,value}=totals(lots),m=p=>money(ind?'NSE:':'US:',p)
 return '<div class=big>'+m(value)+' '+pct(cost?(value/cost-1)*100:null)+'</div><p>Cost '+m(cost)+' · Gain '+m(value-cost)+'</p>'
}
function portfolio(){
 let a=unique(db.lots.map(l=>l.k))
 return '<div class="flex wrap block">'+btn('Add a stock','openSearch()','primary')+btn('Refresh holdings','loadSet(unique(db.lots.map(l=>l.k)))')+btn('Forecast portfolio','run(['+a.map(idx)+'])')+'</div><div class=split>'+[true,false].map(ind=>{
 let lots=db.lots.filter(l=>india(l.k)===ind),{cost,value,next}=totals(lots),m=p=>money(ind?'NSE:':'US:',p)
 return card(ind?'India · INR':'United States · USD','<div id="valuation'+ind+'">'+valuation(ind)+'</div>'+'<p>After each holding’s last close '+(lots.length?m(next):'—')+'</p>'+lots.map(l=>'<div class=line>'+row(l.k,'<small>'+l.n+' × '+m(l.c)+'</small>')+btn(ico('trash-2'),'remove('+db.lots.indexOf(l)+')','ghost')+'</div>').join(''))
 }).join('')+'</div>'+card('Consolidated value',combined()+'<p>Totals require every price. Open lots only, excluding fees and dividends. FX held constant.</p>')
}
function combined(){
 let a=totals(db.lots.filter(l=>india(l.k))),b=totals(db.lots.filter(l=>!india(l.k)))
 return '<label>INR per USD<input type=number min=.001 step=any value="'+(db.fx||'')+'" onchange="db.fx=+this.value>0?+this.value:null;save();render()"></label>'+(db.fx?'<div class=big id=converted>₹'+fmt(a.value+b.value*db.fx)+'</div>After each holding’s last close ₹'+fmt(a.next+b.next*db.fx):'')
}
function settings(){
 return (globalThis.pennyLive?.controls()||'')+card(guest?'Guest workspace':'Signed in with ChatGPT',(guest?'<p>Guest holdings stay in this browser. Signing in opens a separate cloud workspace.</p><a target="_top" href="/signin-with-chatgpt?returnTo=/">Sign in with ChatGPT</a>':'<p>Your watchlist, journal, comparisons and holdings sync to your private account.</p><a target="_top" href="/signout-with-chatgpt?returnTo=/">Sign out</a>')+'<hr>'+btn('Export workspace','backup()'))+
 card('Optional data override', '<p>'+(feed?'Shared feed configured.':'The free daily archive works without a key.')+' Connect a personal browser-safe key for on-demand quotes. It goes directly to Twelve Data and clears on reload. Availability, delays and quotas depend on your plan.</p><label>Personal API key<input type=password id=key autocomplete=off></label>'+btn('Connect and load tracked stocks',"key=$('key').value.trim();loadSet(tracked().length?tracked():featured)",'primary'))+
 card('Import quotes and daily history','<p>CSV columns in order — exchange:symbol, closing price, daily change %, date, trailing P/E, revenue growth %, dividend yield %. Only the listing, price and date are required. Use one row per trading day for forecasts. Imported prices stay in memory until reload.</p><label>CSV file<input type=file accept=".csv" onchange="this.files[0]?.text().then(t=>$(\'csv\').value=t)"></label><label>Paste rows<textarea rows=4 id=csv placeholder="NSE:INFY,1500,0.8,2025-01-02,22,9,2.3"></textarea></label>'+btn('Import data','importCSV()','primary'))
}
function backup(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db)]));a.download='penny.json';a.click();URL.revokeObjectURL(a.href)}
function importCSV(){
 try{
 let sets={}
 for(let line of $('csv').value.trim().split(/\r?\n/)){
 if(!line.trim())continue
 let [k,p,c,date,pe,g,y]=line.split(',').map(s=>s.trim())
 if(k==='exchange:symbol')continue
 if(!k.includes(':')){let a=ids.filter(t=>symbol(t)===k);if(a.length===1)k=a[0]}
 if(!Object.hasOwn(directory,k)||!(+p>0)||!Number.isFinite(+p)||!/^\d{4}-\d\d-\d\d$/.test(date)||new Date(date).toISOString().slice(0,10)!==date||[c,pe,g,y].some(x=>x&&!Number.isFinite(+x)))throw Error('Check row '+line.slice(0,80))
 let rows=sets[k]??={}
 if(rows[date])throw Error('Duplicate date for '+k)
 rows[date]={date,p:+p,change:c?+c:null,pe:pe?+pe:null,growth:g?+g:null,yield:y?+y:null,source:'CSV'}
 }
 for(let [k,rows] of Object.entries(sets)){let a=Object.values(rows).sort((a,b)=>a.date.localeCompare(b.date));historyData[k]=a;prices[k]=a.at(-1);delete models[k]}
 statusMsg=Object.keys(sets).length+' listings imported';region=filter=offset=0;query='';go(1)
 }catch(e){alert(e.message)}
}
async function api(k,type){
 let [exchange,s]=k.split(':'),url=key?'https://api.twelvedata.com/'+type+'?'+new URLSearchParams({symbol:s,exchange,interval:'1day',outputsize:'260'}):'/market?'+new URLSearchParams({id:k,type})
 const res=await fetch(url,key?{headers:{Authorization:'apikey '+key}}:{}),v=await res.json()
 if(!res.ok||v.status==='error')throw Error('Data unavailable for '+k)
 const m=v.meta||v
 if(m.symbol&&m.symbol!==s||m.currency&&m.currency!==(india(k)?'INR':'USD'))throw Error('Listing mismatch')
 return v
}
async function fetchOne(k,history){
 if(history){
 let v=await api(k,'time_series'),a=v.values.map(x=>({date:x.datetime,p:+x.close})).reverse()
 if(!a.length||a.some(x=>!/^\d{4}-\d\d-\d\d$/.test(x.date)||!(x.p>0)||!Number.isFinite(x.p)))throw Error('History unavailable')
 historyData[k]=a;delete models[k]
 if(!prices[k])prices[k]={...a.at(-1),source:'Twelve Data · daily'}
 return
 }
 let v=await api(k,'quote')
 if(!v.datetime||!(+v.close>0)||!Number.isFinite(+v.close))throw Error('Missing quote')
 prices[k]={...prices[k],p:+v.close,date:String(v.datetime),change:v.percent_change==null?null:+v.percent_change,source:'Twelve Data'};delete models[k];delete historyData[k]
}
async function loadSet(a,full=false){
 if(!key&&!feed){
 statusMsg='Refreshing daily history…';render()
 for(let k of a)await daily(k)
 statusMsg='Daily archive checked. '+a.filter(k=>prices[k]).length+' of '+a.length+' have prices. Check dates for coverage.';render();return
 }
 if(busy||!a.length)return alert('Select stocks first or wait for the current request.')
 busy=true;let failed=0
 for(let k of a){
 $('sync').textContent='Loading '+k
 try{
 await fetchOne(k,false)
 if(full||filter>=2){
 let v=(await api(k,'statistics')).statistics
 let pe=v.valuations_metrics?.trailing_pe??v.valuation_metrics?.trailing_pe,g=v.financials?.income_statement?.quarterly_revenue_growth,y=v.dividends_and_splits?.forward_annual_dividend_yield
 Object.assign(prices[k],{pe:pe==null?null:+pe,growth:g==null?null:+g*100,yield:y==null?null:+y*100})
 }
 }catch{failed++}
 if(full)try{await fetchOne(k,true)}catch{failed++}
 }
 busy=false;statusMsg=failed?failed+' data requests failed. Check coverage and quota. Older quotes retain their dates.':'Updated '+a.length+' listings.';render();if(full&&$('modal').open)detail(idx(a[0]))
}
let lib
async function run(indices){
 if(busy||!indices.length)return alert('Add holdings first or wait for the current request.')
 busy=true;tab=6;$('modal').close();render()
 try{
 await modelLib()
 let errors=[]
 for(let i of indices){
 let k=id(i);await daily(k);delete models[k];$('sync').textContent='Training '+k
 try{
 if((historyData[k]?.length||0)<100&&(key||feed))await fetchOne(k,true)
 let a=historyData[k]?.slice(-260)
 if(!ready(k,a))throw Error()
 let result=await forecast(a.map(x=>x.p))
 if(historyData[k]?.at(-1)===a.at(-1))models[k]={...result,date:a.at(-1).date}
 }catch{errors.push(k)}
 }
 statusMsg=errors.length?'Missing history or training failed for '+errors.join(', ')+'. Load 100 or more daily closes through Data & account.':'Training complete. See Portfolio for position totals.'
 }catch{statusMsg='Could not load the forecasting library.'}finally{busy=false;render()}
}
function forecasts(){
 return card('Next session after the displayed date','<p>Experimental LSTM trained on 12-session windows of daily log returns, using up to 260 closes. The final 20 sessions are held out for one-step testing. MAE measures average absolute error in local currency. Lower is better. The baseline repeats the previous close. Splits and sparse data can distort results. No guarantee of future performance.</p>'+btn('Run for portfolio','run(unique(db.lots.map(l=>l.k)).map(idx))','primary'))+Object.entries(models).map(([k,m])=>card(esc(k)+' · '+esc(m.date),'<div class=big>'+money(k,m.next)+'</div>Test MAE '+money(k,m.mae)+' · Baseline '+money(k,m.base)+'<p>'+(m.mae>=m.base?'The model did not beat the baseline.':'Lower error on this test window only.')+'</p>'+chart(k))).join('')+card('Choose a stock',list(unique([...tracked(),...Object.keys(prices)]).slice(0,20)))
}
function openSearch(){scope=5;region=filter=offset=0;query='';go(1);$('find').focus()}
function render(){
 $('side').innerHTML='<div class="brand flex"><b>'+ico('chart-no-axes-combined')+'</b>Penny</div><small>Workspace</small>'+pages.map((s,i)=>btn(ico(icons[i])+s,'go('+i+')',tab===i?'active':'')).join('')+'<p id=sync>'+(conflict?'Sync conflict':guest?'Guest · local only':'Cloud workspace')+'</p>'
 $('head').innerHTML=btn(ico('menu'),"$('side').classList.add('open')",'ghost')+btn(ico('search')+' Search stocks <kbd>⌘ K</kbd>','openSearch()','search')+'<div class=end></div>'+(guest?'<a href="/signin-with-chatgpt?returnTo=/" target="_top">Sign in</a>':btn('Account','go(8)'))+btn(ico('bell'),'go(5)','ghost')
 $('view').innerHTML='<div class="line wrap"><h1>'+pages[tab]+'</h1>'+btn(ico('plus')+' Add stock','openSearch()','primary')+'</div><p>'+reportDates()+'</p><p>'+esc(statusMsg)+'</p>'+([2,3].includes(tab)&&globalThis.pennyLive?'<div class="line wrap block"><small id=streamStatus>'+esc(pennyLive.status())+'</small>'+btn('Streaming settings','go(8)','ghost')+'</div>':'')+[overview,discover,()=>card('Saved stocks',btn('Refresh quotes','loadSet(db.watch)')+list(db.watch)),portfolio,()=>card('Compare up to five stocks','<p>Open a company to add or remove it.</p>'+db.compare.map(k=>row(k,'<small>P/E '+fmt(quote(k).pe)+'<br>Growth '+pct(quote(k).growth)+'<br>Yield '+pct(quote(k).yield)+'</small>')).join('')),()=>card('Investment notes',Object.keys(db.notes).map(k=>row(k)+'<p>'+esc(db.notes[k])+'</p>'+(db.alerts[k]?(quote(k).p<=db.alerts[k]?'Triggered · ':'Watch below ')+money(k,db.alerts[k]):'')).join('')||'<p>Open a stock to record your reasons and a price alert.</p>'),forecasts,()=>card('Valuation','<p>Share price alone says little about value. Compare profits per share with price and check whether cash flow supports reported earnings.</p>')+card('Liquidity','<p>Thin trading makes exits harder. Check bid–ask spreads, daily turnover and dilution before considering penny stocks.</p>')+card('Portfolio risk','<p>Consider a 20% decline in your largest holding. Multiply its value by 0.2 and compare the loss with your total portfolio.</p>'),settings][tab]()+'<footer>Closing files via gokuln-oss/bse-bhavcopy-sync, NSE PE and index reports, Nasdaq and connerfrock-bit/stock-valuation. Additional prices via Ratio Exchange, riperdy-tech and veer0608/bhavcopy-pipeline. Directory from Kite and Alpha Vantage. Daily archives from <a href="https://huggingface.co/datasets/xxparthparekhxx/indian-stock-market-minute-data">xxparthparekhxx</a> and <a href="https://huggingface.co/datasets/AYUSHKHAIRE/all-stock-market-data-daily-updates">AYUSHKHAIRE</a>. US annual data from SEC 2025 frames. Prices may be delayed. Check dates before use. Educational research only.</footer>'
 lucide.createIcons()
}
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();openSearch()}})
document.addEventListener('pointerdown',e=>{if(!$('side').contains(e.target))$('side').classList.remove('open')})
async function init(){
 $('view').textContent='Loading Penny…'
 try{
 directory=await (await fetch('/list.json')).json();ids=Object.keys(directory).sort()
 const classes=await (await fetch('/classes.json')).json()
 for(const [g,keys] of Object.entries(classes))for(let k of keys)category[k]=g
 let snap=await (await fetch('/snapshot.json')).json();annual=snap.fund
 for(let [k,rows] of Object.entries(snap.bars))archive(k,rows.map(([i,p])=>({date:snap.dates[i],p})))
 let [base,current]=await Promise.all([fetch('/initial.json').then(r=>r.json()),fetch('/closes').then(r=>r.ok?r.json():[]).catch(()=>[])])
 let sessions=await fetch('/sessions').then(r=>r.ok?r.json():[]).catch(()=>[])
 for(const [date,values] of sessions)for(const [k,p] of Object.entries(values)){
 const a=historyData[k]??=[]
 if(!a.length||a.at(-1).date<date)a.push({date,p})
 if(a.length>135)a.shift()
 }
 for(let batch of [...base,...current])applyClose(batch)
 const [extra,previous,classesFeed]=await Promise.all(['/supplement','/last-india','/share-closes'].map(path=>fetch(path).then(r=>r.ok?r.json():{}).catch(()=>({}))))
 supplement(extra);shareCloses(classesFeed)
 for(const [k,[p,date]] of Object.entries(previous))if(!prices[k]||quote(k).date<date)prices[k]={p,date,source:venue(k)+' · last traded close'}
 let r=await fetch('/account')
 if(r.ok){let v=await r.json();guest=false;feed=v.feed;revision=v.revision;db=v.data||fresh()}
 else if(r.status===401)db=JSON.parse(localStorage.pennyGuest||'null')||fresh()
 else throw Error()
 render()
 if(feed&&tracked().length)await loadSet(tracked())
 else for(let k of tracked())await daily(k)
 unique(db.lots.map(l=>l.k)).forEach(automatic)
 if(!tab)render()
 }catch{$('view').textContent='Unable to load your workspace. Reload to retry.'}
}
init()
