const assert=require('assert'),fs=require('fs'),elements={}
global.document={getElementById:n=>elements[n]??={classList:{remove(){}},close(){},showModal(){}},addEventListener(){}}
global.scrollTo=()=>{};global.lucide={createIcons(){}};global.localStorage={}
eval(fs.readFileSync('dist/app.js','utf8').replace(/init\(\)\s*$/,'')+`
directory=JSON.parse(fs.readFileSync('dist/list.json'));ids=Object.keys(directory);for(let i=0;i<9;i++)go(i)
$('csv').value='NSE:INFY,1500,1,2025-01-15,15,18,2.5\\nNASDAQ:AAPL,200,1,2025-01-15,20,18,2.5'
importCSV();assert.equal(prices['NASDAQ:AAPL'].p,200);filter=2;assert.deepEqual(matches(),['NSE:INFY'])
db.lots=[{k:'NSE:INFY',n:2,c:1000}];assert.equal(totals(db.lots).value,3000);assert(Number.isNaN(totals(db.lots).next));detail(idx('NSE:INFY'));console.log('UI OK')
`)
