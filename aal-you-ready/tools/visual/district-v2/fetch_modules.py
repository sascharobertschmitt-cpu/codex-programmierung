"""Fetch the pinned Quaternius Downtown City MegaKit module subset (CC0) used by District V3.
Every file is verified against its Git blob SHA. Textures are downscaled to MAXTEX px (default 512).
Usage: python fetch_modules.py <outdir> [maxtex]"""
import pathlib,json,hashlib,urllib.request,urllib.parse,concurrent.futures,sys
from PIL import Image
here=pathlib.Path(__file__).parent;m=json.loads((here/'modules.manifest.json').read_text())
out=pathlib.Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);MAXTEX=int(sys.argv[2]) if len(sys.argv)>2 else 512
def get(e):
 url=f"https://raw.githubusercontent.com/{m['repo']}/{m['commit']}/"+urllib.parse.quote(e['path'])
 with urllib.request.urlopen(url,timeout=90) as r:b=r.read()
 assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==e['sha'],url
 f=out/pathlib.Path(e['path']).name;f.write_bytes(b)
 if f.suffix=='.png':
  im=Image.open(f);im.thumbnail((MAXTEX,MAXTEX),Image.Resampling.LANCZOS);im.save(f,optimize=True)
 return f.name
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as p:names=list(p.map(get,m['source_files']))
print(len(names),'files ->',out)
# ---- extra single-file GLB props (other CC0 packs + repo-own models): verified, then split into .gltf/.bin/.png so pack_kit.py treats them like the kit modules
import struct,subprocess
root=here.parents[3]
for e in m.get('extras',[]):
 if 'local' in e:b=(root/e['local']).read_bytes()
 else:
  url=f"https://raw.githubusercontent.com/{e['repo']}/{e['commit']}/"+urllib.parse.quote(e['path'])
  with urllib.request.urlopen(url,timeout=90) as r:b=r.read()
 assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==e['sha'],e['name']
 jl=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+jl]);o=20+jl+8;binc=b[o:o+struct.unpack_from('<I',b,20+jl)[0]];n=e['name']
 (out/(n+'.bin')).write_bytes(binc);j['buffers']=[{'byteLength':len(binc),'uri':n+'.bin'}]
 for k,im in enumerate(j.get('images',[])):
  f=out/f'{n}_{k}.png'
  if 'bufferView' in im:bv=j['bufferViews'][im['bufferView']];f.write_bytes(binc[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']])
  elif im['uri'].startswith('data:'):import base64;f.write_bytes(base64.b64decode(im['uri'].split(',',1)[1]))
  else:
   t=[t for t in e['tex'] if t['path'].endswith(im['uri'])][0];u2=f"https://raw.githubusercontent.com/{e['repo']}/{e['commit']}/"+urllib.parse.quote(t['path'])
   with urllib.request.urlopen(u2,timeout=90) as r:tb=r.read()
   assert hashlib.sha1(b'blob '+str(len(tb)).encode()+b'\0'+tb).hexdigest()==t['sha'],t['path'];f.write_bytes(tb)
  from PIL import Image as _I
  i2=_I.open(f);i2.thumbnail((MAXTEX,MAXTEX),_I.Resampling.LANCZOS);i2.save(f,optimize=True);j['images'][k]={'uri':f.name}
 for mt in j['materials']:mt['name']=n+'_'+mt['name']
 (out/(n+'.gltf')).write_text(json.dumps(j))
print('extras',len(m.get('extras',[])))
