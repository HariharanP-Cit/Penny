const fs=require('fs'),assert=require('assert')
global.tf=require('./dist/tf.js')
global.document={addEventListener(){}}
eval(fs.readFileSync('dist/model.js','utf8')+fs.readFileSync('dist/app.js','utf8').replace(/init\(\)\s*$/,'')+`
;(async()=>{
const read=name=>JSON.parse(fs.readFileSync('dist/'+name+'.json'))
directory=read('list');ids=Object.keys(directory)
for(const [g,keys] of Object.entries(read('classes')))for(let k of keys)category[k]=g
const s=read('snapshot');annual=s.fund
for(let [k,v] of Object.entries(s.bars))archive(k,v.map(([i,p])=>({date:s.dates[i],p})))
for(let b of read('initial'))applyClose(b)
for(let k of ['NSE:TECILCHEM-BE','NYSE:BRK-A']){
 assert.equal(group(k),'stock')
 assert(ready(k,historyData[k]))
 assert((await forecast(historyData[k].map(x=>x.p))).next>0)
}
assert.equal(group('NSE:NIFTY 50'),'other')
assert.equal(group('NASDAQ:CRMTQ'),'inactive')
assert.equal(group('NSE:ELCIDIN-BE'),'quiet')
assert(!ready('NSE:ELCIDIN-BE',historyData['NSE:ELCIDIN-BE']))
for(filter=1;filter<=5;filter++)assert(matches().every(k=>allowed(k)&&group(k)==='stock'))
let sets=[];filter=0;for(scope=0;scope<5;scope++)sets.push(...matches())
assert.equal(new Set(sets).size,18505);assert.equal(sets.length,18505)
console.log('Listing classification, filters and model tests passed')
})()`)
