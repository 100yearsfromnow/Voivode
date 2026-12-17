// Exercise the real production bundle under the GitHub Pages subdirectory.
import {chromium,webkit,devices} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
const out='artifacts/startup';mkdirSync(out,{recursive:true});
const reports=[];
for(const [name,engine,opts] of [['chromium',chromium,{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}],['webkit',webkit,{}]]){
 const browser=await engine.launch(opts);
 try{
  const ctx=await browser.newContext({...devices['iPhone 13'],defaultBrowserType:undefined});
  const page=await ctx.newPage(),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('response',res=>{if(res.status()>=400)requests.push(res.status()+' '+res.url());});
  const base='http://127.0.0.1:4173/Voivode/';
  const state=async key=>page.waitForFunction(key=>document.querySelector('#game')?.dataset.scene===key&&document.querySelector('#startup-status').hidden,key,{timeout:90000});
  const tap=async(x,y)=>{const b=await page.locator('#game canvas').last().boundingBox();await page.touchscreen.tap(b.x+x*b.width/360,b.y+y*b.height/640);};
  await page.goto(base,{waitUntil:'domcontentloaded'});await state('Title');
  // A real 3D world canvas is present and shown, not just the immediate painted
  // fallback. Capture the finished title in the same production build we play.
  await page.waitForFunction(()=>{
   const canvases=[...document.querySelectorAll('#game canvas')];
   return canvases.length>=2&&canvases.slice(0,-1).some(c=>c.style.display==='block'&&c.getBoundingClientRect().width>0);
  },{},{timeout:90000});
  await page.waitForTimeout(2200);
  await page.screenshot({path:out+'/'+name+'-title.png'});
  await tap(180,493);await state('Story');await page.screenshot({path:out+'/'+name+'-story.png'});
  await tap(304,32);
  await state('Day');await page.screenshot({path:out+'/'+name+'-court.png'});
  // Reload with the production service worker installed, exercise the same path again.
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.reload({waitUntil:'domcontentloaded'});await state('Title');await tap(180,493);await state('Story');await tap(304,32);await state('Day');
  reports.push({name,errors,requests,title3d:true,passed:true});if(errors.length||requests.length)throw Error(JSON.stringify({name,errors,requests}));
 }catch(error){reports.push({name,passed:false,error:String(error)});writeFileSync(out+'/report.json',JSON.stringify(reports,null,2));throw error;}finally{await browser.close();}
}
writeFileSync(out+'/report.json',JSON.stringify(reports,null,2));

