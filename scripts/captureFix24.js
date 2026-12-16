import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
const out=process.env.OUT;
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:360,height:640},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 for(const query of ['','?fps']){
  await page.goto('http://127.0.0.1:4173/'+query,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.game?.scene?.isActive('Title'),{},{timeout:60000});
  await page.waitForFunction(()=>window.game.scene.getScene('Title').logoIntroProgress>=1,{},{timeout:90000});
  await page.waitForTimeout(1000);
  const hud=page.locator('#fps-readout');
  if(process.env.AFTER==='1'&&query){await hud.waitFor();if(!/fps[\s\S]*triangles[\s\S]*draw calls/.test(await hud.innerText()))throw Error('Missing render statistics');}
  else if(await hud.count())throw Error('Unexpected FPS overlay');
  await page.screenshot({path:out+(query?'/fps.png':'/default.png')});
 }
 if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close();}
