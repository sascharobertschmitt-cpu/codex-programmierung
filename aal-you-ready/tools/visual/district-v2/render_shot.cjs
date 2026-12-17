// usage: node rshot.cjs <url> <out.png> [w h dpr]   -> writes png + prints metrics JSON (headless SwiftShader)
const {chromium}=require('playwright');
(async()=>{const [url,out,w,h,dpr]=process.argv.slice(2);
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:+w||1280,height:+h||720},deviceScaleFactor:+dpr||1});
p.on('pageerror',e=>console.log('[err]',e.message));p.on('console',m=>{if(/error|fail/i.test(m.text()))console.log('[c]',m.text().slice(0,200))});
await p.goto(url);await p.waitForFunction(()=>window.TEST_RESULT&&window.TEST_RESULT.ok!==undefined,null,{timeout:180000});
await p.evaluate(()=>RENDER.freeze());
await p.evaluate(()=>new Promise(r=>{let n=0;APP.scene.onAfterRenderObservable.add(()=>{if(++n>=4)r()})}));
const m=await p.evaluate(()=>RENDER.metrics());
await p.screenshot({path:out});console.log(JSON.stringify(m));await b.close();})();
