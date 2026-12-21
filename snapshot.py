import json,duckdb,pathlib,csv,datetime
db=duckdb.connect()
db.execute("set threads=3")
directory=json.load(open('dist/list.json'))
bars={}
for s,d,c in db.sql("""select symbol,cast(timestamp+interval 330 minute as date),close from read_parquet('/tmp/all.pq') where timestamp>='2026-04-01' and close>0 qualify row_number() over(partition by symbol order by timestamp desc)<=135 order by timestamp""").fetchall():
 k='NSE:'+s
 if k in directory:bars.setdefault(k,[]).append((str(d),round(c,3)))
for f in pathlib.Path('/tmp/daily').glob('*'):
 if f.name.startswith('NSE') or f.name not in directory:continue
 rows=list(csv.DictReader(f.open()))[-260:]
 bars[f.name]=[(str(datetime.datetime.fromtimestamp(int(r['timestamp']),datetime.timezone.utc).date()),round(float(r['close']),4)) for r in rows if float(r['close'])>0]
bars={k:v for k,v in bars.items() if len(v)>1 and v[-1][0]>='2026-11-12'}
dates=sorted(set(d for v in bars.values() for d,c in v))
ix={d:i for i,d in enumerate(dates)}
def sec(tag):return {r['cik']:r for r in json.load(open('/tmp/'+tag))['data']}
eps=sec('epsyear')
div=sec('CommonStockDividendsPerShareDeclared2025')
def rev(yr):return sec('Revenues'+yr)|sec('RevenueFromContractWithCustomerExcludingAssessedTax'+yr)
a,b=rev('2025'),rev('2024')
fund={}
for r in json.load(open('/tmp/tick')).values():
 i,t=r['cik_str'],r['ticker']
 if i not in eps:continue
 g=round(100*(a[i]['val']/b[i]['val']-1),2) if i in a and i in b and b[i]['val']>0 and a[i]['end']==eps[i]['end'] else None
 fund[t]=[eps[i]['val'],eps[i]['end'],g,div[i]['val'] if i in div and div[i]['end']==eps[i]['end'] else None]
print(len(bars),len(fund),len([k for k in bars if k.split(':')[1] in fund]),[(k,v[-1]) for k,v in bars.items() if k.endswith((':AAPL',':INFY'))])
json.dump(dict(dates=dates,bars={k:[[ix[d],c] for d,c in v] for k,v in bars.items()},fund=fund),open('dist/snapshot.json','w'),separators=(',',':'))
