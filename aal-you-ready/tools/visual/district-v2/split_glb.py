"""Lossless GLB -> glTF + <2MB buffers; only rearranges buffer views, no geometry change."""
import json,struct,pathlib,sys
src=pathlib.Path(sys.argv[1]);dst=pathlib.Path(sys.argv[2]);dst.mkdir(exist_ok=True,parents=True)
b=src.read_bytes();magic,version,total=struct.unpack_from('<III',b)
assert magic==0x46546c67 and version==2 and total==len(b)
n,typ=struct.unpack_from('<II',b,12);assert typ==0x4e4f534a
g=json.loads(b[20:20+n]);size,typ=struct.unpack_from('<II',b,20+n);assert typ==0x004e4942
data=b[28+n:28+n+size]
parts=[bytearray()]
for v in g['bufferViews']:
 assert v['buffer']==0
 old=v.get('byteOffset',0);length=v['byteLength'];payload=data[old:old+length];assert len(payload)==length
 current=parts[-1]
 if len(current)+length+3>1800000 and current:current=bytearray();parts.append(current)
 current.extend(b'\0'*((-len(current))%4));v['buffer']=len(parts)-1;v['byteOffset']=len(current);current.extend(payload)
g['buffers']=[]
for i,p in enumerate(parts):
 name=f'district-{i:02}.bin';(dst/name).write_bytes(p);g['buffers'].append({'byteLength':len(p),'uri':name})
(dst/'district.gltf').write_text(json.dumps(g,separators=(',',':')))
print(len(parts),'parts',sum(len(p) for p in parts),'bytes')
# Verify byte equivalence for all buffer views.
oldg=json.loads(b[20:20+n])
for a,c in zip(oldg['bufferViews'],g['bufferViews']):
 assert data[a.get('byteOffset',0):a.get('byteOffset',0)+a['byteLength']]==parts[c['buffer']][c['byteOffset']:c['byteOffset']+c['byteLength']]
print('PASS: all buffer views preserved byte-for-byte')
