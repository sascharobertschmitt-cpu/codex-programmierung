// relative CPU+raster cost per frame (headless SwiftShader, NOT a device): median of N timed scene.render() calls + effect/shader counts
const {chromium}=require('playwright');
(async()=>{const variants=JSON.parse(process.argv[2]);const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
for(const [name,qs] of variants){const p=await b.newPage({viewport:{width:960,height:540}});
await p.goto('http://localhost:8765/labs/afterhours-render-lab.html?demo=1&seed=7&hud=0&only=f08&focus=f08&stage=2&equip=2&half=9&alpha=-2.356&'+qs);
await p.waitForFunction(()=>window.TEST_RESULT&&window.TEST_RESULT.ok!==undefined,null,{timeout:180000});await p.evaluate(()=>RENDER.freeze());
const r=await p.evaluate(async()=>{const s=APP.scene,e=APP.engine;s.render();const eff0=Object.keys(e._compiledEffects||{}).length;const ts=[];for(let i=0;i<12;i++){const t=Performance.prototype.now.call(performance);s.render();e._gl.finish();ts.push(Performance.prototype.now.call(performance)-t)}
ts.sort((a,b)=>a-b);return{medianMs:+ts[6].toFixed(1),minMs:+ts[0].toFixed(1),effects:eff0}});
console.log(name.padEnd(22),JSON.stringify(r));await p.close()}await b.close()})();
