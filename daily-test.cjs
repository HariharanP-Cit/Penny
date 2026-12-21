const fs=require('fs'),assert=require('assert')
global.document={addEventListener(){}}
eval(fs.readFileSync('dist/app.js','utf8').replace(/init\(\)\s*$/,'')+`
directory=JSON.parse(fs.readFileSync('dist/list.json'));ids=Object.keys(directory)
let snap=JSON.parse(fs.readFileSync('dist/snapshot.json'));annual=snap.fund
for(let [k,rows] of Object.entries(snap.bars))archive(k,rows.map(([i,p])=>({date:snap.dates[i],p})))
for(let item of JSON.parse(fs.readFileSync('dist/initial.json')))applyClose(item)
if(fs.existsSync('/tmp/check'))for(let item of JSON.parse(fs.readFileSync('/tmp/check')))applyClose(item)
filter=2;region=1;assert(matches().includes('NSE:RELIANCE'));assert(results().includes('P/E 17.60'))
assert.equal(prices['NASDAQ:AAPL'].date,'2026-12-18')
console.log('Indian value',matches().length,'Total coverage',Object.keys(prices).length)
for(let m of ['NSE','BSE','US'])console.log(m,Object.keys(prices).filter(k=>venue(k)===m&&quote(k).date>=datesByMarket[m]).length)
`)
