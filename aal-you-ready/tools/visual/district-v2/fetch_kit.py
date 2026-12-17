"""Reproduce the audited free source subset. Python 3 + Pillow required."""
import pathlib,json,hashlib,urllib.request,urllib.parse,concurrent.futures,sys
from PIL import Image
here=pathlib.Path(__file__).parent;m=json.loads((here/'manifest.json').read_text())
out=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else here/'kit');out.mkdir(parents=True,exist_ok=True)
def get(e):
 url=f"https://raw.githubusercontent.com/{m['repo']}/{m['commit']}/"+urllib.parse.quote(e['path'])
 with urllib.request.urlopen(url,timeout=90) as r:b=r.read()
 assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==e['sha'],url
 f=out/pathlib.Path(e['path']).name;f.write_bytes(b)
 if f.suffix=='.png':
  im=Image.open(f);im.thumbnail((768,768),Image.Resampling.LANCZOS);im.save(f,optimize=True)
 print(f.name)
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as p:list(p.map(get,m['source_files']))
