import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
const out='artifacts/fix26';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:360,height:640},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.game?.scene?.isActive('Title'),{},{timeout:60000});
 await page.touchscreen.tap(180,493);await page.waitForFunction(()=>window.game.scene.isActive('Story'));await page.touchscreen.tap(304,32);
 await page.waitForFunction(()=>window.game.scene.getScene('Day')?.ready,{},{timeout:90000});
 await page.screenshot({path:out+'/prince.png'});
 // Trigger the real stage handler, with the same run object used in gameplay.
 await page.evaluate(()=>{const s=window.game.scene.getScene('Day');s.run.stage=3;s.handle([{type:'stage',stage:3}]);});
 await page.waitForFunction(()=>window.game.scene.getScene('Day').courtHand?.mode==='vampire',{},{timeout:10000});
 await page.waitForTimeout(900);
 await page.screenshot({path:out+'/vampire-idle.png'});
 const metrics=await page.evaluate(async()=>{
  const s=window.game.scene.getScene('Day'),v=s.courtHand;const {poseVampireHand}=await import('/src/scenes/day/vampireHands3d.js');
  const {courtGesture}=await import('/src/game/courtGestures.js');
  const a=v.right.root.position.clone(),q=v.right.digits[0].bone.quaternion.clone();
  const gesture=courtGesture('condemn',260);gesture.time=.17;poseVampireHand(v.right,1,v.time,gesture);
  const delta=v.right.root.position.distanceTo(a),rotation=q.angleTo(v.right.digits[0].bone.quaternion);
  poseVampireHand(v.right,0,v.time,null);
  return {model:v.model,mode:v.mode,triangles:v.left.triangles+v.right.triangles,independent:v.left.digits[0].bone!==v.right.digits[0].bone,mirrored:v.right.root.scale.x===-1,hidden:!s.leftHand.visible&&!s.rightHand.visible&&!s.handRings.visible,gestureDelta:delta,fingerRotation:rotation};
 });
 if(!metrics.independent||!metrics.hidden||!metrics.mirrored||metrics.triangles>20000||metrics.gestureDelta<10||metrics.fingerRotation<.01)throw Error(JSON.stringify(metrics));
 await page.evaluate(()=>{const s=window.game.scene.getScene('Day');s.handReaching=true;s.freezeLeft=3;});
 await page.waitForTimeout(300);await page.screenshot({path:out+'/vampire-reaching.png'});
 await page.evaluate(()=>{const s=window.game.scene.getScene('Day');s.handReaching=false;s.run.rings=['ruby'];s.run.stage=4;s.handle([{type:'stage',stage:4}]);});
 await page.waitForTimeout(800);await page.screenshot({path:out+'/shadow.png'});
 if(errors.length)throw Error(errors.join('\n'));
 writeFileSync(out+'/gameplay.json',JSON.stringify({...metrics,errors},null,2));
}finally{await browser.close();}
