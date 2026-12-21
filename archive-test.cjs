const fs=require('fs'),assert=require('assert')
global.tf=require('./dist/tf.js')
global.document={addEventListener(){}}
eval(fs.readFileSync('dist/model.js','utf8')+fs.readFileSync('dist/app.js','utf8').replace(/init\(\)\s*$/,'')+`
;(async()=>{
directory=JSON.parse(fs.readFileSync('dist/list.json'));ids=Object.keys(directory)
let snap=JSON.parse(fs.readFileSync('dist/snapshot.json'));annual=snap.fund
for(let [k,rows] of Object.entries(snap.bars))archive(k,rows.map(([i,p])=>({date:snap.dates[i],p})))
for(filter=1;filter<=5;filter++){console.log(filter,matches().length);assert(matches().length>0)}
for(let k of ['NSE:INFY','NASDAQ:AAPL']){let v=await forecast(historyData[k].map(x=>x.p));assert(v.next>0);console.log(k,'OK')}
})()`)
