const fs=require('fs'),assert=require('assert'),list=new Set(Object.keys(require('./dist/list.json')))
eval(fs.readFileSync('bulk.mjs','utf8')+`
let n=parseIndia(fs.readFileSync('/tmp/nsel','utf8'),'NSE'),b=parseIndia(fs.readFileSync('/tmp/bsel','utf8'),'BSE'),u=parseUS(fs.readFileSync('/tmp/ud','utf8'))
attachPE(n,b,fs.readFileSync('/tmp/indpe','utf8'))
assert(n.quotes['NSE:RELIANCE'][2]===17.6)
assert(b.quotes['BSE:RELIANCE'][2]>0)
for(const x of [n,b,u]){delete x.isin;console.log(x.market,x.day,Object.keys(x.quotes).length,Object.values(x.quotes).filter(q=>q[2]>0&&q[2]<18).length)}
fs.writeFileSync('dist/initial.json',JSON.stringify([n,b,u]))
`)
