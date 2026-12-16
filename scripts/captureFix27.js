import { chromium, webkit, devices } from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
const out='artifacts/fix27';mkdirSync(out,{recursive:true});
for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
 const browser=await engine.launch(name==='chromium'?{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
 try{
  const page=await browser.newPage({...devices['iPhone 13'],viewport:{width:360,height:640},deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.game?.scene?.isActive('Title'),{},{timeout:60000});
  const tap=async(x,y)=>{const pos=await page.evaluate(([x,y])=>{const b=window.game.canvas.getBoundingClientRect();return {x:b.left+x*b.width/360,y:b.top+y*b.height/640};},[x,y]);await page.touchscreen.tap(pos.x,pos.y);};
  await tap(180,493);await page.waitForFunction(()=>window.game.scene.isActive('Story'));await tap(304,32);
  await page.waitForFunction(()=>window.game.scene.getScene('Day')?.ready,{},{timeout:90000});
  await page.waitForTimeout(500);
  await page.screenshot({path:out+'/'+name+'-prince.png'});
  const records=[];
  for(const stage of [2,3,4,5]){
   // Seed only the chalice meter to avoid playing dozens of rounds; the real
   // touch interaction, drink rules, stage dispatch, and rendering are unchanged.
   await page.evaluate(()=>{const s=window.game.scene.getScene('Day');s.day.frenzyLeft=0;s.run.chalice=1;s.freezeLeft=0;});
   await tap(30,400);
   await page.waitForFunction(stage=>{const s=window.game.scene.getScene('Day');return s.run.stage===stage&&s.courtHand?.model==='vampire_hands'&&s.courtHand.time>.65;},stage,{timeout:30000});
   // Wait on actual simulation time and overlay fade; do not capture the blackout.
   await page.waitForFunction(()=>{const s=window.game.scene.getScene('Day');return s.courtHand.time>1.8&&!s.children.list.some(o=>o.depth===60&&o.active&&o.alpha>.03);},{},{timeout:30000});
   const record=await page.evaluate(async()=>{const s=window.game.scene.getScene('Day'),v=s.courtHand;const {world}=await import('/src/three/world.js');return {stage:s.run.stage,drinks:s.run.drinks,model:v.model,visible:world.visible&&v.root.visible&&v.root.parent===world.foreground,hidden:!s.leftHand.visible&&!s.rightHand.visible&&!s.handRings.visible,left:v.left.root.position.toArray(),right:v.right.root.position.toArray(),triangles:v.left.triangles+v.right.triangles};});
   if(!record.visible||!record.hidden||record.drinks!==stage-1||record.triangles!==17844)throw Error(JSON.stringify(record));
   records.push(record);await page.screenshot({path:out+'/'+name+'-stage-'+stage+'.png'});
  }
  if(errors.length)throw Error(errors.join('\n'));writeFileSync(out+'/'+name+'.json',JSON.stringify(records,null,2));
 }finally{await browser.close();}
}
