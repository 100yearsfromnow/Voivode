// Capture the actual game at its native 360x640 viewport using the Vite dev build.
// npm install --no-save --package-lock=false playwright
// npx playwright install chromium
// npm run dev -- --host 127.0.0.1 --port 4173
// node scripts/captureTripoScreens.js
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const out='artifacts/tripo-screens';
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:360,height:640},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',error=>errors.push(String(error)));
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.game?.scene?.isActive('Title'),{},{timeout:60000});
 const loaded=async names=>page.waitForFunction(async names=>{
  const {hasModel}=await import('/src/three/models.js');
  return names.every(hasModel);
 },names,{timeout:90000});
 await loaded(['logo','crow','bat']);
 await page.waitForTimeout(900);
 await page.screenshot({path:out+'/title.png'});
 // Use the real scene loader and run factory rather than mock scenes.
 await page.evaluate(async()=>{
  const {newRun}=await import('/src/game/run.js');
  const {startScene}=await import('/src/scenes/sceneLoader.js');
  await startScene(window.game.scene.getScene('Title'),'Day',{run:newRun()});
 });
 await page.waitForFunction(()=>window.game.scene.getScene('Day')?.ready,{},{timeout:90000});
 await loaded(['stake_bloody','skull_pile','desk','chalice','hourglass','sconce','chains']);
 // Wait for the real first prisoner to kneel, not simply for the renderer.
 await page.waitForFunction(()=>[...(window.game.scene.getScene('Day')?.views?.values()??[])].some(v=>v.body&&v.prisoner?.state==='kneeling'),{},{timeout:90000});
 await page.waitForTimeout(150);
 await page.screenshot({path:out+'/court.png'});
 await page.evaluate(async()=>{
  const {startScene}=await import('/src/scenes/sceneLoader.js');
  const {recordVictim}=await import('/src/game/deadPile.js');
  const day=window.game.scene.getScene('Day'),run=day.run;
  for(let i=0;i<12;i++)recordVictim(run,{typeId:['beggar','spy','boyar'][i%3],id:i+1});
  run.impaled=12;run.forest=12;run.lastCourtDay={condemned:12,spared:0,pressure:0};
  await startScene(day,'Sunset',{run});
 });
 await page.waitForFunction(()=>window.game.scene.getScene('Sunset')?.battlefieldReport?.length,{},{timeout:90000});
 await page.screenshot({path:out+'/heap.png'});
 await page.evaluate(async()=>{
  const {startScene}=await import('/src/scenes/sceneLoader.js');
  const sunset=window.game.scene.getScene('Sunset');
  await startScene(sunset,'End',{run:sunset.run,cause:'army'});
 });
 await page.waitForFunction(()=>window.game.scene.getScene('End')?.run&&window.game.scene.isActive('End'),{},{timeout:90000});
 await loaded(['janissary']);
 // In software WebGL, the render clock can run slower than Phaser timers.
 await page.waitForFunction(()=>window.game.scene.getScene('End')?.gate3d?.crowd?.soldiers?.length>0,{},{timeout:60000});
 await page.waitForTimeout(1000);
 await page.screenshot({path:out+'/gate.png'});
 if(errors.length)throw new Error(errors.join('\n'));
 console.log('Captured real title, court, heap and gate screenshots.');
}finally{await browser.close();}
