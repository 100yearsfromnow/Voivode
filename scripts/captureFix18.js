// Capture the actual game at its native 360x640 viewport using the Vite dev build.
// npm install --no-save --package-lock=false playwright
// npx playwright install chromium
// npm run dev -- --host 127.0.0.1 --port 4173
// node scripts/captureTripoScreens.js
import { chromium } from 'playwright';
import { mkdirSync,writeFileSync } from 'node:fs';
const out='artifacts/fix18';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:360,height:640},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errors=[],metrics={};
 const started=Date.now();
 const point=async(x,y)=>page.evaluate(([x,y])=>{const b=window.game.canvas.getBoundingClientRect();return {x:b.left+x*b.width/360,y:b.top+y*b.height/640};},[x,y]);
 const tap=async(x,y)=>{const p=await point(x,y);await page.touchscreen.tap(p.x,p.y);};
 const sample=async(label)=>{metrics[label]=await page.evaluate(async()=>{
  const start=performance.now();let last=start,frames=[];
  while(performance.now()-start<650&&frames.length<40){const now=await new Promise(requestAnimationFrame);frames.push(now-last);last=now;}
  frames.sort((a,b)=>a-b);return {frames:frames.length,medianFrameMs:Math.round(frames[Math.floor(frames.length/2)]??0),note:'Headless software WebGL, not a physical device benchmark'};
 });};
 page.on('pageerror',error=>errors.push(String(error)));
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.game?.scene?.isActive('Title'),{},{timeout:60000});
 metrics.titleReadyMs=Date.now()-started;
 const loaded=async names=>page.waitForFunction(async names=>{
  const {hasModel}=await import('/src/three/models.js');
  return names.every(hasModel);
 },names,{timeout:90000});
 await loaded(['logo','crow','bat']);
 await page.waitForTimeout(900);
 await page.screenshot({path:out+'/title.png'});
 await page.evaluate(async()=>{const {newRun}=await import('/src/game/run.js');const {startScene}=await import('/src/scenes/sceneLoader.js');await startScene(window.game.scene.getScene('Title'),'End',{run:newRun(),cause:'army'});});
 await page.waitForFunction(()=>window.game.scene.getScene('End')?.gate3d?.crowd?.soldiers?.length>0,{},{timeout:90000});
 await page.screenshot({path:out+'/gate-torches-shields.png'});
 await page.waitForFunction(()=>window.game.scene.getScene('End')?.gate3d?.breakView===true,{},{timeout:120000});
 await page.screenshot({path:out+'/gate-break.png'});
 if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close();}
