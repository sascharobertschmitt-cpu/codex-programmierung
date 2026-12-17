"""Pack the fetched Quaternius module glTFs (fetch_modules.py output) into one binary + one JSON for the District lab.
Output: kit.json, kit.bin, textures/*.jpg|png. Geometry is baked into Babylon's left-handed frame with the module front looking -Z
(glTF z is negated, triangle winding reversed, normals mirrored), node transforms applied. Textures: JPEG q86 (PNG only where alpha is needed).
Usage: python pack_kit.py <kit_dir> <out_dir>"""
import json,struct,sys,pathlib,math
from PIL import Image
src=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2]);(out/'textures').mkdir(parents=True,exist_ok=True)
manifest=json.loads((pathlib.Path(__file__).parent/'modules.manifest.json').read_text())
CT={5126:('f',4),5123:('H',2),5125:('I',4),5121:('B',1)};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def acc(j,bins,i):
    a=j['accessors'][i];bv=j['bufferViews'][a['bufferView']];b=bins[bv['buffer']];off=bv.get('byteOffset',0)+a.get('byteOffset',0)
    fmt,sz=CT[a['componentType']];n=NC[a['type']];stride=bv.get('byteStride') or sz*n;res=[]
    for k in range(a['count']):res.append(struct.unpack_from('<'+fmt*n,b,off+k*stride))
    return res
def qmul(a,b):
    x1,y1,z1,w1=a;x2,y2,z2,w2=b
    return (w1*x2+x1*w2+y1*z2-z1*y2,w1*y2-x1*z2+y1*w2+z1*x2,w1*z2+x1*y2-y1*x2+z1*w2,w1*w2-x1*x2-y1*y2-z1*z2)
def rot(q,v):
    x,y,z,w=q;vx,vy,vz=v
    # v' = v + 2*w*(q×v) + 2*(q×(q×v))
    cx=y*vz-z*vy;cy=z*vx-x*vz;cz=x*vy-y*vx
    return (vx+2*(w*cx+y*cz-z*cy),vy+2*(w*cy+z*cx-x*cz),vz+2*(w*cz+x*cy-y*cx))
DEC=manifest.get('decimate',{})
def decimate(P,I,U,ratio_keep):
    # quadric edge-collapse (fast_simplification); UVs are re-fetched from the nearest source vertex, normals recomputed (area weighted)
    import numpy as np,fast_simplification as fs
    pts=np.array(P,dtype=np.float32);faces=np.array(I,dtype=np.int32).reshape(-1,3)
    p2,f2=fs.simplify(pts,faces,target_reduction=1-ratio_keep)
    p2=np.asarray(p2,dtype=np.float32);f2=np.asarray(f2,dtype=np.int64).reshape(-1,3)
    fn=np.cross(p2[f2[:,1]]-p2[f2[:,0]],p2[f2[:,2]]-p2[f2[:,0]]);nn=np.zeros_like(p2)
    for k in range(3):np.add.at(nn,f2[:,k],fn)
    ln=np.linalg.norm(nn,axis=1,keepdims=True);ln[ln==0]=1;nn=nn/ln
    idx=np.concatenate([np.argmin(((p2[i:i+512,None,:]-pts[None,:,:])**2).sum(-1),axis=1) for i in range(0,len(p2),512)]);uv=np.array(U,dtype=np.float32)[idx]
    return [tuple(map(float,v)) for v in p2],[tuple(map(float,v)) for v in nn],[tuple(map(float,v)) for v in uv],[int(x) for x in f2.ravel()]
blob=bytearray();meshes={};materials={};texfiles=set()
def push(fmt,vals):
    while len(blob)%4:blob.append(0)
    off=len(blob);flat=[c for v in vals for c in v] if isinstance(vals[0],tuple) else vals
    blob.extend(struct.pack('<'+fmt*len(flat),*flat));return off
for name in manifest['modules']:
    j=json.loads((src/(name+'.gltf')).read_text());bins=[(src/b['uri']).read_bytes() for b in j['buffers']];prims=[]
    tex=j.get('textures',[]);img=j.get('images',[])
    for node in j['nodes']:
        if 'mesh' not in node:continue
        q=node.get('rotation',(0,0,0,1));s=node.get('scale',(1,1,1));t=node.get('translation',(0,0,0))
        for p in j['meshes'][node['mesh']]['primitives']:
            at=p['attributes'];P=acc(j,bins,at['POSITION']);N=acc(j,bins,at['NORMAL']);U=acc(j,bins,at['TEXCOORD_0']) if 'TEXCOORD_0' in at else [(0,0)]*len(P);I=[x[0] for x in acc(j,bins,p['indices'])]
            P2=[];N2=[]
            for v,n in zip(P,N):
                v=rot(q,(v[0]*s[0],v[1]*s[1],v[2]*s[2]));v=(v[0]+t[0],v[1]+t[1],v[2]+t[2]);n=rot(q,n);P2.append((v[0],v[1],-v[2]));N2.append((n[0],n[1],-n[2]))
            I2=[];[I2.extend((I[k],I[k+2],I[k+1])) for k in range(0,len(I),3)]
            if name in DEC:
                tot=sum(j['accessors'][q['indices']]['count']//3 for nd in j['nodes'] if 'mesh' in nd for q in j['meshes'][nd['mesh']]['primitives']);keep=min(1.0,DEC[name]/tot)
                if keep<1.0 and len(I2)//3>60:P2,N2,U,I2=decimate(P2,I2,U,keep)
            m=j['materials'][p['material']];mn=m['name']
            if mn not in materials:
                pb=m.get('pbrMetallicRoughness',{});u=lambda t:img[tex[t['index']]['source']]['uri']
                d={'base':pb.get('baseColorFactor'),'metal':pb.get('metallicFactor'),'rough':pb.get('roughnessFactor'),'blend':m.get('alphaMode')=='BLEND'}
                for k,key in (('albedo','baseColorTexture'),('orm','metallicRoughnessTexture')):
                    if key in pb:d[k]=u(pb[key]);texfiles.add(d[k])
                if 'normalTexture' in m:d['normal']=u(m['normalTexture']);texfiles.add(d['normal'])
                materials[mn]=d
            idx_fmt='H' if len(P2)<65535 else 'I'
            prims.append({'m':mn,'v':len(P2),'p':push('f',P2),'n':push('f',N2),'u':push('f',U),'i':push(idx_fmt,I2),'ic':len(I2),'it':idx_fmt})
    meshes[name]=prims
# generated architecture modules (tools/visual/district-v2/gen): deterministic numpy/Pillow generators, geometry already in Babylon's frame (no flip)
GEN=manifest.get('generated',[])
if GEN:
    sys.path.insert(0,str(pathlib.Path(__file__).parent/'gen'));import gen_modules
    gmods,gmats=gen_modules.build_all(GEN,out)
    for gname,gprims in gmods.items():
        prims=[]
        for (mn,P,N,U,I) in gprims:
            idx_fmt='H' if len(P)<65535 else 'I'
            prims.append({'m':mn,'v':len(P),'p':push('f',[tuple(map(float,v)) for v in P]),'n':push('f',[tuple(map(float,v)) for v in N]),'u':push('f',[tuple(map(float,v)) for v in U]),'i':push(idx_fmt,[int(x) for x in I]),'ic':len(I),'it':idx_fmt})
        meshes[gname]=prims
    materials.update(gmats)
# textures
for f in sorted(texfiles):
    im=Image.open(src/f);alpha=f=='T_Street_Decals.png'
    if alpha:im.save(out/'textures'/f,optimize=True)
    else:im.convert('RGB').save(out/'textures'/(f[:-4]+'.jpg'),quality=86,optimize=True)
for m in materials.values():
    for k in ('albedo','orm','normal'):
        if k in m and m[k]!='T_Street_Decals.png' and not m[k].startswith('GEN_'):m[k]=m[k][:-4]+'.jpg'
(out/'kit.bin').write_bytes(bytes(blob));(out/'kit.json').write_text(json.dumps({'source':manifest['repo']+'@'+manifest['commit'],'license':manifest['license'],'meshes':meshes,'materials':materials},separators=(',',':')))
print('modules',len(meshes),'bin',len(blob),'materials',len(materials),'textures',len(texfiles))
