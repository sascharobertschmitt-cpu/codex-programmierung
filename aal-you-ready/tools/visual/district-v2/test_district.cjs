const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const B=require('babylonjs');require('babylonjs-loaders');
const dir=path.resolve(__dirname,'../../../play/labs/assets/district-v2');
const j=JSON.parse(fs.readFileSync(path.join(dir,'district.gltf'),'utf8'));
for(const b of j.buffers){const bytes=fs.readFileSync(path.join(dir,b.uri));assert.equal(bytes.length,b.byteLength);b.uri='data:application/octet-stream;base64,'+bytes.toString('base64');}
for(const v of j.bufferViews)assert.ok((v.byteOffset||0)+v.byteLength<=j.buffers[v.buffer].byteLength);
const e=new B.NullEngine(),s=new B.Scene(e);
(async()=>{const r=await B.SceneLoader.ImportMeshAsync('','', 'data:'+JSON.stringify(j),s,undefined,'.gltf');
for(let i=1;i<=12;i++)assert.ok(r.meshes.some(m=>m.name==='field_'+String(i).padStart(2,'0')));
console.log('PASS: external buffers verified, actual Babylon glTF import, all 12 selectable fields; meshes:',r.meshes.length);e.dispose();
})().catch(err=>{console.error(err);process.exitCode=1;});
