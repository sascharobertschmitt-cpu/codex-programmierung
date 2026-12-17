/* Run from repo: npm install --no-save babylonjs@7.54.3 babylonjs-loaders@7.54.3
   node aal-you-ready/tools/visual/test_venue_assets.cjs
   Uses Babylon NullEngine, not a WebGL screenshot test. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const B=require('babylonjs');
require('babylonjs-loaders');
const labs=path.resolve(__dirname,'../../play/labs');
global.window={BABYLON:B,AH3D:{},addEventListener(){},removeEventListener(){}};
require(path.join(labs,'js/ah3d-venue-assets.js'));
const engine=new B.NullEngine();
const scene=new B.Scene(engine);
const load=B.SceneLoader.LoadAssetContainerAsync.bind(B.SceneLoader);
let fail=false;
B.SceneLoader.LoadAssetContainerAsync=(_base,file,scene)=>{
 if(fail&&file==='venue-club.glb')return Promise.reject(Error('simulated missing asset'));
 return load('', 'data:;base64,'+fs.readFileSync(path.join(labs,'assets/venues',file)).toString('base64'),scene,undefined,'.glb');
};
function createWorld(){
 const parcels=[-12,0,12].map((ox,i)=>({
  id:'F'+i,ox,oz:9,stage:0,collider:{},anchor:{},
  stages:[0,1,2].map(n=>({meshes:[new B.TransformNode('old'+i+n,scene)]})),
  setState(stage){this.stage=stage;this.stages.forEach((s,i)=>s.meshes.forEach(m=>m.setEnabled(i===stage)));}
 }));
 return {scene,parcels,kit:{}};
}
(async()=>{
 const world=createWorld(), colliders=world.parcels.map(p=>p.collider);
 const r=await window.AH3D.installVenueAssets(world);
 assert.equal(r.ok,true);assert.equal(r.results.length,6);
 for(let i=0;i<3;i++){
  const p=world.parcels[i];
  for(let stage=1;stage<=2;stage++){
   const root=p.stages[stage].meshes[0];
   assert.equal(root.getChildMeshes().filter(m=>m.getTotalVertices()>0).length,stage===1?8:10);
   const marker=root.getDescendants().find(n=>n.name.includes('AFTERHOURS_FRONT'));
   marker.computeWorldMatrix(true);
   const pos=marker.getAbsolutePosition();
   assert.ok(Math.abs(pos.x-p.ox)<.01 && Math.abs(pos.y-.2)<.01 && pos.z<p.oz);
   assert.equal(root.isEnabled(),false);
   p.setState(stage);
   assert.equal(root.isEnabled(),true);
   assert.ok(p.stages[stage].fallbackMeshes.every(m=>!m.isEnabled()));
   p.setState(0);
   assert.equal(root.isEnabled(),false);
   assert.equal(p.collider,colliders[i]);
  }
 }
 console.log('PASS: six real GLB clones, orientation, stage visibility, original colliders');
 fail=true;
 const fallback=createWorld(), original=fallback.parcels.map(p=>p.stages[2].meshes);
 const r2=await window.AH3D.installVenueAssets(fallback);
 assert.equal(r2.ok,false);
 fallback.parcels.forEach((p,i)=>{assert.equal(p.stages[2].meshes,original[i]);p.setState(2);assert.ok(original[i].every(m=>m.isEnabled()));});
 console.log('PASS: missing club GLB retains original stage');
 engine.dispose();
})().catch(e=>{console.error(e);process.exitCode=1;});
