// Exercise real DOM touch events through Phaser in both mobile browser engines.
// Playwright provides native touchscreen taps; for multi-step/cancelled gestures
// it does not provide a cross-engine API, so dispatch the DOM TouchEvents.
import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const out='artifacts/court-touch';mkdirSync(out,{recursive:true});
for(const [name,engine,opts] of [['chromium',chromium,{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}],['webkit',webkit,{}]]){
    const browser=await engine.launch(opts);
    const errors=[];
    try{
        const page=await browser.newPage({...devices['iPhone 13'],viewport:{width:360,height:640},deviceScaleFactor:1});
        page.on('pageerror',e=>errors.push(String(e)));
        await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
        const tap=async(x,y)=>{
            const box=await page.locator('#game canvas').last().boundingBox();
            await page.touchscreen.tap(box.x+x*box.width/360,box.y+y*box.height/640);
        };
        await page.waitForFunction(()=>window.game?.scene?.isActive('Title'));
        await tap(180,493);
        await page.waitForFunction(()=>window.game.scene.isActive('Story'));
        await tap(304,32);
        await page.waitForFunction(()=>window.game.scene.getScene('Day')?.ready,{},{timeout:90000});
        await page.waitForFunction(()=>window.game.scene.getScene('Day').day.prisoners.some(p=>p.caseId==='grain_thief'&&p.state==='kneeling'),{},{timeout:90000});
        await page.evaluate(()=>{
            window.touchAudit={swipe:0,swipeAside:0,drink:0,impale:0};
            for(const key of Object.keys(window.touchAudit))window.game.events.on('voivode:'+key,()=>window.touchAudit[key]++);
            window.testTouches=new Map();
        });
        // Native DOM dispatch through the canvas, not direct calls to the scene or rule functions.
        const send=async(type,id,x,y)=>page.evaluate(({type,id,x,y})=>{
            const canvas=window.game.canvas,r=canvas.getBoundingClientRect();
            const clientX=r.left+x*r.width/360,clientY=r.top+y*r.height/640;
            const info={identifier:id,target:canvas,clientX,clientY,screenX:clientX,screenY:clientY,pageX:clientX+scrollX,pageY:clientY+scrollY};
            let touch;
            try{touch=new Touch(info);}catch{touch=info;}
            const active=window.testTouches;
            if(type==='touchstart'||type==='touchmove')active.set(id,touch);else active.delete(id);
            let event;
            const init={bubbles:true,cancelable:true,changedTouches:[touch],touches:[...active.values()],targetTouches:[...active.values()]};
            try{event=new TouchEvent(type,init);if(event.changedTouches.length!==1)throw Error('TouchEvent not initialized');}
            catch{
                event=new Event(type,init);
                for(const key of ['changedTouches','touches','targetTouches'])Object.defineProperty(event,key,{value:init[key]});
            }
            canvas.dispatchEvent(event);
        },{type,id,x,y});
        const snapshot=()=>page.evaluate(()=>{
            const s=window.game.scene.getScene('Day');
            return {...window.touchAudit,condemned:s.run.impaled,drinks:s.run.drinks,stage:s.run.stage,
                spared:s.run.spared,states:s.day.prisoners.map(p=>({id:p.caseId,state:p.state}))};
        });
        const noVerdict=async()=>{
            const a=await snapshot();
            assert.equal(a.swipe,0);assert.equal(a.swipeAside,0);assert.equal(a.condemned,0);
            assert.ok(a.states.some(p=>p.id==='grain_thief'&&p.state==='kneeling'));
        };

        // iOS interruptions can deliver a final, displaced touchcancel via POINTER_UP.
        await send('touchstart',20,180,280);await send('touchcancel',20,180,220);
        await noVerdict();
        await send('touchstart',21,180,280);await send('touchcancel',21,245,280);
        await noVerdict();
        // A normal swipe with no intermediate movement event still commits on release.
        await page.screenshot({path:out+'/'+name+'-cancelled.png'});
        await send('touchstart',22,180,280);await send('touchend',22,180,220);
        let a=await snapshot();assert.equal(a.swipe,1);assert.equal(a.condemned,1);

        // Next real encounter: move commits before release, even with another
        // finger held on the chalice; release cannot issue another verdict.
        await page.waitForFunction(()=>window.game.scene.getScene('Day').day.prisoners.some(p=>p.caseId==='grain_buyer'&&p.state==='kneeling'),{},{timeout:90000});
        await page.evaluate(()=>{window.game.scene.getScene('Day').run.chalice=1;});
        await send('touchstart',23,30,400);
        assert.equal((await snapshot()).drinks,0,'full cup must not drink on touch-down');
        await send('touchstart',24,180,280);await send('touchmove',24,180,220);
        a=await snapshot();assert.equal(a.swipe,2);assert.equal(a.condemned,2);assert.equal(a.drinks,0);
        await send('touchend',24,180,215);await send('touchcancel',23,30,400);
        a=await snapshot();assert.equal(a.swipe,2);assert.equal(a.condemned,2);assert.equal(a.drinks,0);

        // A drag, including one returning to its start, cannot activate the cup.
        await send('touchstart',25,30,400);await send('touchmove',25,48,400);await send('touchmove',25,30,400);await send('touchend',25,30,400);
        await send('touchstart',26,30,400);await send('touchend',26,30,368);
        await send('touchstart',27,66,400);await send('touchend',27,64,400);
        assert.equal((await snapshot()).drinks,0);
        assert.equal((await snapshot()).swipeAside,0);
        // A cup that fills while pressed is not consumed on the old touch.
        await page.evaluate(()=>{window.game.scene.getScene('Day').run.chalice=.5;});
        await send('touchstart',28,30,400);
        await page.evaluate(()=>{window.game.scene.getScene('Day').run.chalice=1;});
        await send('touchend',28,30,400);
        assert.equal((await snapshot()).drinks,0);
        await page.screenshot({path:out+'/'+name+'-full-cup.png'});

        // A real Playwright touchscreen tap (not a synthetic rule call) drinks once.
        await tap(30,400);
        a=await snapshot();assert.equal(a.drinks,1);assert.equal(a.drink,1);assert.equal(a.stage,2);
        await page.screenshot({path:out+'/'+name+'-drank.png'});
        assert.deepEqual(errors,[]);
        writeFileSync(out+'/'+name+'.json',JSON.stringify({passed:true,cancelledVerdicts:0,coalescedSwipes:1,immediateSwipes:1,accidentalDrinks:0,nativeTaps:1,final:a,errors},null,2));
    }catch(error){
        writeFileSync(out+'/'+name+'.json',JSON.stringify({passed:false,error:String(error),errors},null,2));throw error;
    }finally{await browser.close();}
}
