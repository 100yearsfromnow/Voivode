// Actual mobile WebGL screenshots and retreat motion, using the complete assets.
import assert from 'node:assert/strict';
import {chromium,webkit,devices} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
const out='artifacts/retreat';
mkdirSync(out,{recursive:true});
for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
    const browser=await engine.launch(name==='chromium'?{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{}); 
    try{
        const page=await browser.newPage({...devices['iPhone 13'],viewport:{width:360,height:640},deviceScaleFactor:1});
        const errors=[];
        page.on('pageerror',e=>{errors.push(String(e));console.error(e);});
        await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
        const tap=async(x,y)=>{
            const p=await page.evaluate(([x,y])=>{const r=window.game.canvas.getBoundingClientRect();return {x:r.left+x*r.width/360,y:r.top+y*r.height/640};},[x,y]);
            await page.touchscreen.tap(p.x,p.y);
        };
        await page.waitForFunction(()=>window.game?.scene?.isActive('Title')&&window.game.scene.getScene('Title').cinematic===true,{},{timeout:90000});
        await page.waitForFunction(()=>window.game.scene.getScene('Title').logoIntroProgress>=1,{},{timeout:30000});
        await tap(180,493);await page.waitForFunction(()=>window.game.scene.isActive('Story'));await tap(304,32);
        await page.waitForFunction(()=>window.game.scene.getScene('Day')?.ready,{},{timeout:90000});
        const report=[];
        for(const [index,scenario] of ['secure','threatened'].entries()){
            await page.evaluate(async({index})=>{
                const s=window.game.scene.getScene(index?'Sunset':'Day'), run=s.run;
                // Controlled visual fixtures: no simulated verdicts are claimed.
                run.forest=index?12:0;run.spared=index?4:0;run.wrongfulVerdicts=index?2:0;
                run.lastCourtDay={pressure:index?.88:.12,condemned:index?12:0,spared:index?4:0};
                if(index)s.scene.restart({run});
                else await (await import('/src/scenes/sceneLoader.js')).startScene(s,'Sunset',{run});
            },{index});
            await page.waitForFunction(()=>window.game.scene.isActive('Sunset')&&window.game.scene.getScene('Sunset').battlefield3d===true&&!!window.game.scene.getScene('Sunset').battlefieldReport,{},{timeout:90000});
            await page.waitForFunction(()=>window.world.scene.children.filter(o=>o.name==='retreat-soldier').length===10,{},{timeout:20000});
            const snapshot=()=>page.evaluate(()=>window.world.scene.children.filter(o=>o.name==='retreat-soldier').map(o=>({x:o.position.x,y:o.position.y,z:o.position.z,visible:o.visible})));
            const initial=await snapshot();
            await page.waitForFunction(()=>window.world.base.position.z<10.36,{},{timeout:90000});
            const later=await snapshot();
            await page.screenshot({path:out+'/'+name+'-'+scenario+'.png'});
            assert.equal(later.length,10);
            assert.ok(later.every((s,i)=>Number.isFinite(s.y)&&s.z<initial[i].z-.1),
                'every soldier moves away along the ground: '+JSON.stringify({initial,later}));
            assert.ok(later.every(s=>s.visible),'soldiers must still be in the active shot');
            await page.waitForFunction(()=>window.world.base.position.z<=9.65,{},{timeout:90000});
            await page.screenshot({path:out+'/'+name+'-'+scenario+'-settled.png'});
            assert.ok(await page.evaluate(()=>window.game.scene.isActive('Sunset')&&!!window.game.scene.getScene('Sunset').battlefieldReport),'report remains until Continue');
            await tap(180,500);
            await page.waitForFunction(()=>window.game.scene.getScene('Sunset').battlefieldReport===null);
            report.push({scenario,soldiers:later.length,movedAll:true,waitedForContinue:true});
        }
        assert.deepEqual(errors,[]);
        writeFileSync(out+'/'+name+'.json',JSON.stringify({report,errors},null,2));
    }finally{await browser.close();}
}
