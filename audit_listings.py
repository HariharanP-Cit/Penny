"""Build dated security classifications from exchange files and the original gap report."""
import csv,json,re,collections
from pathlib import Path
from collections import Counter
D=json.load(open('dist/list.json'))
G={x[0] for x in csv.reader(open('../../Penny-coverage.csv')) if x[2]=='No automatic price'}
assert len(G)==2851
tick={s['Symbol']:s for s in csv.DictReader(open('/tmp/ntr'),delimiter='|') if s['Test Issue']=='N'}
def find(s):
 y=s.replace('-P-','$').replace('-WS','.W').replace('-U','.U').replace('-','.')
 return tick.get(s) or tick.get(y)
kit={x['exchange']+':'+x['tradingsymbol']:x for x in csv.DictReader(open('/tmp/kite')) if x['exchange'] in ['BSE','NSE']}
up={r['exchange']+':'+r['trading_symbol']:r for e in ['upnse','upbse'] for r in json.load(open('/tmp/'+e)) if r['segment'] in ['NSE_EQ','BSE_EQ']}
sec={r[2]:r for r in json.load(open('/tmp/sectick'))['data'] if r[3]=='OTC'}
reasons={}
def classify(k):
 e,s=k.split(':',1);n=D[k]
 if e in ('NSE','BSE'):
  if 'INAV' in s or s.endswith('-NAV'):return 'other','Indicative fund value'
  if kit[k]['segment']=='INDICES' or n.startswith('NSE INDEX'):return 'other','Index'
  u=up.get(k) or up.get(e+':'+re.sub('-(BE|SM|ST|BZ|SZ|IV|IT|W1|GB|RR|E1)$','',s))
  if s.endswith('-W1'):return 'other','Warrant'
  if u:
   isin=u.get('isin','');typ=u.get('instrument_type')
   if isin.startswith('INF') or typ=='E':return 'other','Fund or ETF'
   if isin.startswith('IN0') or typ in ['G','GB','SG']:return 'other','Government security'
   if typ in ['IV','RR','IF','R'] or s.endswith(('-IV','-RR')):return 'other','Trust or fund units'
   if isin.startswith('IN9'):return 'other','Separate security class'
   if isin.startswith('INE'):return 'stock','Indian equity directory'
  if k in G:return 'review','Indian instrument not verified'
  return 'stock','Exchange equity file'
 r=find(s)
 if r and r['ETF']=='Y':return 'other','Exchange-traded product'
 if '-P-' in s or s.endswith(('-WS','-U','-UN','-WT','-RT')):return 'other','Preferred, warrant, right or unit'
 label=r['Security Name'] if r else n
 if re.search(r'\b(warrants?|wts?|rights?|units?|debentures?|preferred|pfd|notes?|bonds?|etfs?|etns?|deposit[ao]ry shares|when issued|test issue|whenissued|preference shares|closed.end fund)\b',label,re.I):return 'other','Non-common security'
 if r:
  if r['Financial Status']=='D' and not n:return 'review','Exchange deficiency flag'
  if r['Listing Exchange'] not in {'NASDAQ':'Q','NYSE':'N','AMEX':'A','NYSE MKT':'A','NYSE ARCA':'P','BATS':'Z'}.get(e,''):return 'review','Exchange mismatch'
  return 'stock','Nasdaq Trader equity directory'
 if s in sec:return 'inactive','SEC lists ticker OTC, outside original exchange'
 return 'review','No confirmed current exchange match'
for k in D:reasons[k]=classify(k)
print(Counter(reasons[k][0] for k in D))
print(Counter(reasons[k] for k in G))
print([k for k in G if reasons[k][0]=='stock' and not k.startswith(('NSE:','BSE:'))])
json.dump(reasons,open('/tmp/listReasons','w'))
json.dump({t:[k for k in D if reasons[k][0]==t] for t in ('other','inactive','review')},open('dist/classes.json','w'),separators=(',',':'))
