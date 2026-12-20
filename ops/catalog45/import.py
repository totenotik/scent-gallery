import os, json, tempfile, uuid, datetime, argparse, stat
from pathlib import Path
src=Path(__file__).resolve().parent
def read(path):
 return json.loads(path.read_text())
def require(check, info):
 if not check: raise SystemExit(info)
def integrate(folder,write,revision,seo_only,backup):
 file=folder/'catalog.json'
 require(file.is_file() and not file.is_symlink(),'Нет каталога')
 old=file.stat()
 catalog=read(file)
 print('Ревизия',catalog['revision'])
 require(not write or revision==catalog['revision'],'Проверьте ревизию и укажите --revision')
 products=catalog['products']
 sections=catalog['sections']
 by_id={x['product_id']:x for x in products}
 now=datetime.datetime.now(datetime.timezone.utc).isoformat()
 count=0
 new=read(src/'products.json')
 existing=[p for p in new if p['product_id'] in by_id]
 require(len(existing) in (0,len(new)),'Частичный импорт, проверьте каталог')
 for row in ([] if existing else read(src/'seo.json')):
  p=by_id.get(row['product_id'])
  require(p is not None, 'Отсутствует ID '+row['product_id'])
  if any(p.get(k)!=row[k] for k in ('title','summary','keywords')):
   p['previousSEO']=dict(at=now,title=p['title'] or p['name'],description=p['summary'] or p['description'],keywords=p['keywords'])
   p.update(row)
   count+=1
 if seo_only:new=[]
 section='bases-additives'
 candidates=[s for s in sections if s['name'].strip().casefold()=='основы и добавки' or s['id']==section]
 require(len(candidates)<=1,'Проверьте разделы')
 if candidates: require(candidates[0]['id']==section and candidates[0]['name'].strip().casefold()=='основы и добавки','Сверьте ID раздела')
 elif new: sections.append({'name':'Основы и добавки','id':section})
 added=[]
 for p in new:
  if p['product_id'] in by_id:
   require(by_id[p['product_id']].get('legacy')==p['legacy'],'Занят ID')
   continue
  for x in products:
   if x.get('legacy')==p['legacy'] or x.get('source')==p['source'] or any(k.lower() in x['name'].lower() for k in p['check']):
    raise SystemExit('Похожая запись, проверьте '+x['product_id']+' '+x['name'])
  del p['check']
  p['sections']=[section]
  require(p['variants'] and p['alt'] and p['cover'],'Нет фасовок или фото')
  require(all(v['price']>0 and (v['mg']>0) != (v.get('ml',0)>0) and v['sku'] for v in p['variants']),'Ошибка варианта')
  products.append(p)
  added.append(p)
 variants=[v for p in products for v in p['variants']]
 ids=[p['product_id'] for p in products]+[v['variant_id'] for v in variants]
 skus=[v['sku'].upper() for v in variants if v['sku']]
 require(len(ids)==len(set(ids)) and len(skus)==len(set(skus)),'Коллизия ID или SKU')
 print('SEO',count,'Товары',len(added),'Фасовки',sum(len(p['variants']) for p in added))
 if not write or not (added or count):return
 require(backup and backup.is_file() and not backup.samefile(file) and backup.read_bytes()==file.read_bytes(),'Нужна отдельная точная копия catalog.json (--backup)')
 def put(dest,content):
  fd,tmp=tempfile.mkstemp(dir=folder)
  try:
   with os.fdopen(fd,'wb') as f:
    f.write(content)
    if os.getuid()==0: os.fchown(f.fileno(),old.st_uid,old.st_gid)
    os.fchmod(f.fileno(),stat.S_IMODE(old.st_mode))
    f.flush()
    os.fsync(f.fileno())
   if dest==file:
    current=file.stat()
    require((old.st_ino,old.st_mtime_ns)==(current.st_ino,current.st_mtime_ns),'Каталог изменился, повторите проверку')
   os.replace(tmp,dest)
  finally:
   Path(tmp).unlink(missing_ok=True)
 photos={}
 if added:
  require([page['path'] for page in catalog['pages']]==['/','/candlescience'],'Проверьте страницы перед импортом')
  page=read(src/'bases-page.json')
  page['cover']='4d5ce9a0-3d25-40d1-9579-fecd3886a6f7'
  catalog['pages'].append(page)
  photos[page['cover']+'.webp']=(src/(page['cover']+'.webp')).read_bytes()
 for p in added:
  photo=str(uuid.UUID(p['cover']))+'.webp'
  content=(src/photo).read_bytes()
  require(content[8:12]==b'WEBP','Ошибка фото')
  if (folder/photo).exists():require((folder/photo).read_bytes()==content,'Фото уже занято')
  else:photos[photo]=content
 for photo,content in photos.items():
  require(content[8:12]==b'WEBP','Ошибка фото')
  require(not (folder/photo).exists() or (folder/photo).read_bytes()==content,'Фото уже занято')
 for photo,content in photos.items():
  if not (folder/photo).exists():put(folder/photo,content)
 catalog['revision']+=1
 put(file,json.dumps(catalog,ensure_ascii=False,separators=(',',':')).encode())
 print('CATALOG OK',catalog['revision'])

if __name__=='__main__':
 parser=argparse.ArgumentParser()
 parser.add_argument('folder',type=Path)
 parser.add_argument('--apply',action='store_true')
 parser.add_argument('--revision',type=int)
 parser.add_argument('--seo-only',action='store_true')
 parser.add_argument('--backup',type=Path)
 args=parser.parse_args()
 integrate(args.folder,args.apply,args.revision,args.seo_only,args.backup)
