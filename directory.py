import json,csv
d={}
for r in csv.DictReader(open('/tmp/kite')):
 e,s,n=r['exchange'],r['tradingsymbol'],r['name']
 if e in ('NSE','BSE') and r['instrument_type']=='EQ' and n and not s[0].isdigit() and not s.endswith(('-GS','-SG')):d[e+':'+s]=n
for r in csv.DictReader(open('/tmp/us')):
 if r['assetType']=='Stock' and r['status']=='Active':d[r['exchange']+':'+r['symbol']]=r['name']
print(len(d))
json.dump(d,open('dist/list.json','w'),ensure_ascii=False)
