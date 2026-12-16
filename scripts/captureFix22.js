import { chromium } from 'playwright';
import { mkdirSync,writeFileSync } from 'node:fs';
const out=process.env.OUT??'artifacts/fix22';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:360,height:640},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.game?.scene?.isActive('Title'),{},{timeout:60000});
 await page.evaluate(async()=>{const {newRun}=await import('/src/game/run.js');const {startScene}=await import('/src/scenes/sceneLoader.js');const run=newRun();run.forest=48;run.day=5;await startScene(window.game.scene.getScene('Title'),'Sunset',{run});});
 await page.waitForFunction(()=>window.game.scene.getScene('Sunset')?.battlefield3d,{},{timeout:90000});
 await page.waitForTimeout(450);await page.screenshot({path:out+'/sunset-opening.png'});
 const stats=await page.evaluate(async()=>{const {triangleCount}=await import('/src/three/bakePose.js');const {world}=await import('/src/three/world.js');return {triangles:triangleCount(world.scene),drawCalls:world.renderer.info.render.calls};});
 writeFileSync(out+'/scene-budget.json',JSON.stringify(stats,null,2));
 await page.waitForTimeout(600);await page.screenshot({path:out+'/sunset-retreat.png'});
 if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close();}
