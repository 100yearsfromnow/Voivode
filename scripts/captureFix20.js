// Capture the actual game at its native 360x640 viewport using the Vite dev build.
// npm install --no-save --package-lock=false playwright
// npx playwright install chromium
// npm run dev -- --host 127.0.0.1 --port 4173
// node scripts/captureTripoScreens.js
import { chromium } from 'playwright';
import { mkdirSync,writeFileSync } from 'node:fs';
const out=process.env.OUT??'artifacts/fix20';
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
 // Tap the actual game controls, using browser touchscreen input.
 await tap(180,493);
 await page.waitForFunction(()=>window.game.scene.isActive('Story'),{},{timeout:60000});
 await tap(304,32);
 metrics.titleStoryTouch=true;
 await page.waitForFunction(()=>window.game.scene.getScene('Day')?.ready,{},{timeout:90000});
 await loaded(['stake_bloody','skull_pile','desk','chalice','hourglass','sconce','chains']);
 // Wait for the real first prisoner to kneel, not simply for the renderer.
 await page.waitForFunction(()=>[...(window.game.scene.getScene('Day')?.views?.values()??[])].some(v=>v.body&&v.prisoner?.state==='kneeling'),{},{timeout:90000});
 await page.waitForTimeout(150);
 await page.screenshot({path:out+'/court.png'});
 await page.evaluate(async()=>{const scene=window.game.scene.getScene('Day');const {swipeUp}=await import('/src/game/day.js');const p=scene.day.prisoners.find(p=>p.state==='kneeling');scene.handle(swipeUp(scene.day,p.x));});
 await page.waitForFunction(()=>[...window.game.scene.getScene('Day').views.values()].some(v=>v.impale?.state==='hang'&&v.impale.t>.65&&v.impale.t<1.1),{},{timeout:20000});
 await page.evaluate(()=>window.game.scene.getScene('Day').freeze(600));
 await page.screenshot({path:out+'/stake-mid-hang.png'});
 if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close();}
