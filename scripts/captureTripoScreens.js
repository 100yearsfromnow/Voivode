// Capture the actual game at its native 360x640 viewport using the Vite dev build.
// npm install --no-save --package-lock=false playwright
// npx playwright install chromium
// npm run dev -- --host 127.0.0.1 --port 4173
// node scripts/captureTripoScreens.js
import { chromium } from 'playwright';
import { mkdirSync,writeFileSync } from 'node:fs';
const out='artifacts/tripo-screens';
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
 const prisoner=await page.evaluate(()=>{const p=window.game.scene.getScene('Day').day.prisoners.find(p=>p.state==='kneeling');return {id:p.id,x:p.x};});
 const start=await point(prisoner.x,260),end=await point(prisoner.x>180?prisoner.x-65:prisoner.x+65,260);
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...start,id:0}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...end,id:0}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await page.waitForFunction(id=>{const p=window.game.scene.getScene('Day').day.prisoners.find(p=>p.id===id);return !p||p.state==='leaving'||p.state==='gone'||p.state==='glint';},prisoner.id,{timeout:3000});
 metrics.courtTouchSwipe=true;await sample('court');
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
 await page.waitForFunction(()=>window.game.scene.getScene('Sunset')?.battlefield3d===true,{},{timeout:60000});
 await page.waitForTimeout(250);
 await page.screenshot({path:out+'/kingdom.png'});
 await sample('kingdom');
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
 metrics.layout=layout;metrics.models=models;
 writeFileSync(out+'/mobile-report.json',JSON.stringify(metrics,null,2));
 console.log('Mobile verification:',JSON.stringify(metrics));
 if(errors.length)throw new Error(errors.join('\n'));
 console.log('Captured real title, court, heap, kingdom and gate screenshots.');
}finally{await browser.close();}
