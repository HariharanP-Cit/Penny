import gzip,base64,json,mimetypes,pathlib
p=pathlib.Path('dist')
assets={'/'+f.name:[mimetypes.guess_type(f.name)[0],base64.b64encode(gzip.compress(f.read_bytes(),mtime=0)).decode()] for f in p.iterdir() if f.is_file()}
(p/'server/index.js').write_text(open('bulk.mjs').read()+'\n'+open('worker.mjs').read()+'\nconst list=new Set('+json.dumps(list(json.load(open('dist/list.json'))))+'),assets='+json.dumps(assets))
