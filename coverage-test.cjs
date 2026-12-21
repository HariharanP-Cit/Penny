const fs=require('fs'),assert=require('assert')
global.tf=require('./dist/tf.js')
global.document={addEventListener(){}}
eval(fs.readFileSync('dist/model.js','utf8')+fs.readFileSync('dist/app.js','utf8').replace(/init\(\)\s*$/,'')+`
;(async()=>{
directory=JSON.parse(fs.readFileSync('dist/list.json'));ids=Object.keys(directory)
let snap=JSON.parse(fs.readFileSync('dist/snapshot.json'));annual=snap.fund
for(let [k,rows] of Object.entries(snap.bars))archive(k,rows.map(([i,p])=>({date:snap.dates[i],p})))
for(let batch of JSON.parse(fs.readFileSync('dist/initial.json')))applyClose(batch)
if(!fs.existsSync('/tmp/check')||!fs.existsSync('/tmp/supp'))return
for(let batch of JSON.parse(fs.readFileSync('/tmp/check')))applyClose(batch)
supplement(JSON.parse(fs.readFileSync('/tmp/supp')))
console.log(coverage(), ids.length)
assert.equal(coverage().reduce((a,b)=>a+b),18505)
for(filter=1;filter<=5;filter++){console.log(filter,matches().length);assert(matches().length>0)}
for(let k of ['BSE:RELIANCE','NSE:KMSUGAR-BE','NSE:RPOWER','NASDAQ:ABNB']){
 if(!fs.existsSync('/tmp/'+k))continue
 let rows=JSON.parse(fs.readFileSync('/tmp/'+k))
 archive(k,rows)
 if(k==='NSE:KMSUGAR-BE'){assert(!ready(k,rows));continue}
 assert(ready(k,rows));let result=await forecast(rows.map(x=>x.p));assert(result.next>0);console.log(k,'tested',rows.length)
}
})()`)
