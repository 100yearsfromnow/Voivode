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
 const page=await browser.newPage({viewport:{width:360,height:640},deviceScaleFactor:1,isMobile:true,hasTouch:true});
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
 // Exercise both new role rigs in the browser, including all four actual clips.
 const models=await page.evaluate(async()=>{
  const {loadRegisteredModels,makeCharacter,modelForType}=await import('/src/three/models.js');
  await loadRegisteredModels(['char_l','char_m']);
  const names=['kneel_beg','impaled_spasm','flee','slash'];
  return ['thief','boyar'].map(type=>{
   const model=modelForType(type),c=makeCharacter(model,1.7);
   if(!c.body||names.some(n=>!c.clips[n]))throw Error('Incomplete character '+model);
   for(const n of names){const action=c.mixer.clipAction(c.clips[n]);action.reset().play();c.mixer.update(.1);action.stop();}
   c.mixer.uncacheRoot(c.body);const skins=new Set();c.root.traverse(p=>{if(p.isSkinnedMesh)skins.add(p.skeleton);});skins.forEach(s=>s.dispose());
   return {type,model};
  });
 });
 if(models[0].model!=='char_l'||models[1].model!=='char_m')throw Error('New prisoner roles failed: '+JSON.stringify(models));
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
  const {showSunsetBattlefield}=await import('/src/scenes/hill/sunsetBattlefield3d.js');
  const scene=window.game.scene.getScene('Sunset');showSunsetBattlefield(scene,scene.run);
 });
 await page.waitForTimeout(1000);
 await page.screenshot({path:out+'/kingdom.png'});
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
 // Resize to a modern phone viewport and check that the canvas still fits.
 await page.setViewportSize({width:390,height:844});
 await page.waitForTimeout(250);
 const layout=await page.evaluate(()=>{const r=window.game.canvas.getBoundingClientRect();return {width:r.width,height:r.height,viewport:[innerWidth,innerHeight]};});
 if(layout.width>390.5||layout.height>844.5||layout.width<1)throw Error('Mobile canvas overflow: '+JSON.stringify(layout));
 console.log('Mobile layout:',JSON.stringify(layout),'character rigs:',JSON.stringify(models));
 if(errors.length)throw new Error(errors.join('\n'));
 console.log('Captured real title, court, heap, kingdom and gate screenshots.');
}finally{await browser.close();}
