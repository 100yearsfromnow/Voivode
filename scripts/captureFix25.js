import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
const out='artifacts/fix25';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:360,height:640},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.game?.scene?.isActive('Title'),{},{timeout:60000});
 await page.touchscreen.tap(180,493);await page.waitForFunction(()=>window.game.scene.isActive('Story'),{},{timeout:60000});await page.touchscreen.tap(304,32);
 await page.waitForFunction(()=>window.game.scene.getScene('Day')?.ready,{},{timeout:90000});
 await page.waitForFunction(()=>[...window.game.scene.getScene('Day').views.values()].some(v=>v.prisoner.state==='arriving'),{},{timeout:30000});
 await page.evaluate(()=>{const s=window.game.scene.getScene('Day');const v=[...s.views.values()].find(v=>v.prisoner.state==='arriving');window.motionTrace=[];const sample=()=>{if(!s.sys.isActive())return;const r=v.root.position;window.motionTrace.push({x:r.x,z:r.z,state:v.prisoner.state});if(v.prisoner.state==='arriving')requestAnimationFrame(sample);};requestAnimationFrame(sample);});
 await page.screenshot({path:out+'/emerging.png'});
 await page.waitForFunction(()=>[...window.game.scene.getScene('Day').views.values()].some(v=>v.prisoner.state==='kneeling'),{},{timeout:30000});
 await page.screenshot({path:out+'/kneeling.png'});
 const trace=await page.evaluate(()=>window.motionTrace);if(trace.some((p,i)=>i&&Math.hypot(p.x-trace[i-1].x,p.z-trace[i-1].z)>.65))throw Error('Arrival root jumped: '+JSON.stringify(trace));
 const id=await page.evaluate(async()=>{const s=window.game.scene.getScene('Day'),{swipeAside}=await import('/src/game/day.js');const p=s.day.prisoners.find(p=>p.state==='kneeling');s.handle(swipeAside(s.day,p.x,p.x<180?-1:1));return p.id;});
 await page.waitForFunction(id=>{const v=window.game.scene.getScene('Day').views.get(id);return v?.exit?.time>.5;},id,{timeout:30000});
 await page.screenshot({path:out+'/departing.png'});
 await page.waitForFunction(id=>!window.game.scene.getScene('Day').views.has(id),id,{timeout:30000});
 if(errors.length)throw Error(errors.join('\n'));writeFileSync(out+'/report.json',JSON.stringify({arrived:true,kneeled:true,departed:true,trace,errors},null,2));
}finally{await browser.close();}
