// Full mobile rendering and scene transitions; run with the complete game assets.
import {chromium,webkit,devices} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
const out='artifacts/architecture';mkdirSync(out,{recursive:true});
for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
    const browser=await engine.launch(name==='chromium'?{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{});
    try{
        const page=await browser.newPage({...devices['iPhone 13'],viewport:{width:360,height:640},deviceScaleFactor:1});
        const errors=[];page.on('pageerror',e=>{errors.push(String(e));console.error(e);});
        page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log(name,m.text());});
        await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
        const tap=async(x,y)=>{const p=await page.evaluate(([x,y])=>{const r=window.game.canvas.getBoundingClientRect();return {x:r.left+x*r.width/360,y:r.top+y*r.height/640};},[x,y]);await page.touchscreen.tap(p.x,p.y);};
        await page.waitForFunction(()=>window.game?.scene?.isActive('Title')&&window.game.scene.getScene('Title').cinematic===true,{},{timeout:90000});
        await page.waitForFunction(()=>window.game.scene.getScene('Title').logoIntroProgress>=1,{},{timeout:30000});
        await page.screenshot({path:out+'/'+name+'-title.png'});
        await tap(180,493);await page.waitForFunction(()=>window.game.scene.isActive('Story'));await tap(304,32);
        await page.waitForFunction(()=>window.game.scene.getScene('Day')?.ready,{},{timeout:90000});
        await page.screenshot({path:out+'/'+name+'-palace.png'});
        await page.evaluate(async()=>{const s=window.game.scene.getScene('Day');window.archRun=s.run;
            await (await import('/src/scenes/sceneLoader.js')).startScene(s,'Sunset',{run:s.run});});
        await page.waitForFunction(()=>window.game.scene.isActive('Sunset')&&window.game.scene.getScene('Sunset')?.battlefield3d===true,{},{timeout:90000});
        await page.waitForTimeout(1300);await page.screenshot({path:out+'/'+name+'-retreat.png'});
        await page.waitForTimeout(6000);
        if(!await page.evaluate(()=>window.game.scene.isActive('Sunset')&&!!window.game.scene.getScene('Sunset').battlefieldReport))throw Error('Town view continued without player input');
        await tap(180,500);
        await page.waitForFunction(()=>window.game.scene.getScene('Sunset').battlefieldReport===null);
        await page.evaluate(async()=>{const s=window.game.scene.getScene('Sunset');await (await import('/src/scenes/sceneLoader.js')).startScene(s,'End',{run:window.archRun,cause:'army'});});
        await page.waitForFunction(()=>window.game.scene.isActive('End')&&!!window.game.scene.getScene('End')?.gate3d,{},{timeout:90000});
        await page.screenshot({path:out+'/'+name+'-gate.png'});
        await page.waitForFunction(()=>window.game.scene.getScene('End').gate3d?.breached,{},{timeout:45000});
        await page.screenshot({path:out+'/'+name+'-breach.png'});
        if(errors.length)throw Error(errors.join('\n'));
        writeFileSync(out+'/'+name+'.json',JSON.stringify({title3d:true,townWaitsForPlayer:true,gateBreached:true,errors},null,2));
    }finally{await browser.close();}
}
