"""Download exact, pinned CC0 source maps, verify MD5, downscale to 512px.
Requires Python 3, Pillow and curl. Run: python fetch_textures.py"""
import json, pathlib, hashlib, subprocess, concurrent.futures
from PIL import Image
from io import BytesIO
here=pathlib.Path(__file__).parent
root=here/'textures'
root.mkdir(exist_ok=True)
manifest=json.loads((here/'texture-provenance.json').read_text())
def fetch(entry):
 data=subprocess.check_output(['curl','-fLsS','--max-time','55',entry['url']])
 if hashlib.md5(data).hexdigest()!=entry['source_md5']:
  raise ValueError('Source checksum mismatch: '+entry['url'])
 im=Image.open(BytesIO(data)).convert('RGB')
 im.thumbnail((512,512),Image.Resampling.LANCZOS)
 out=root/entry['output']
 im.save(out,quality=87 if entry['map']=='normal' else 83,optimize=True)
 if hashlib.sha256(out.read_bytes()).hexdigest()!=entry['sha256']:
  print('Note: re-encoded image differs; source checksum verified:',out.name)
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
 list(pool.map(fetch,manifest))
print('Verified and processed',len(manifest),'maps.')
