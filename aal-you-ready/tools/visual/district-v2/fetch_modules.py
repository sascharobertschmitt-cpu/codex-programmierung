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
