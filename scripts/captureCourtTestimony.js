// Real mobile engines, real court models and typography. Replay ordinary first
// contact and deterministic crowded encounters to exercise the evidence layout.
import {chromium,webkit,devices} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='artifacts/court';mkdirSync(out,{recursive:true});
const reports=[];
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
        await page.waitForFunction(()=>[...window.game.scene.getScene('Day').views.values()].some(v=>v.shout?.active));
        await page.screenshot({path:out+'/'+name+'-first-testimony.png'});

        // Reuse the actual running Day scene, but choose predictable cases and
        // positions instead of waiting for a random late-day composition.
        const fixture=async ids=>page.evaluate(async ids=>{
            const scene=window.game.scene.getScene('Day');
            const {removeView}=await import('/src/scenes/day/prisoners3d.js');
            const {makePrisoner}=await import('/src/game/prisoner.js');
            const {doneArrow}=await import('/src/scenes/day/tutorial.js');
            const {default:campaign}=await import('/src/data/campaign.json');
            for(const v of [...scene.views.values()])removeView(scene,v);
            scene.day.prisoners=[];scene.day.spawnIn=Infinity;scene.day.count=10;
            scene.day.army=.2;scene.run.stage=5;
            for(const key of ['swipeUp','aside','drink'])doneArrow(scene,key);
            if(scene.banner){scene.tweens.killTweensOf(scene.banner);scene.banner.destroy();scene.banner=null;}
            scene.bannerTimers.forEach(t=>t.remove());
            const places=ids.length===2?[112,248]:[72,180,288];
            ids.forEach((id,i)=>{
                const c=campaign.chapters.flatMap(ch=>ch.cases).find(c=>c.id===id);
                const p=makePrisoner(c.kind,places[i],i===0?-1:1,scene.run,c);
                scene.day.prisoners.push(p);scene.handle([{type:'arrive',prisoner:p}]);
                p.state='kneeling';p.x=p.homeX;p.wait=Infinity;
                scene.handle([{type:'kneel',prisoner:p}]);
            });
        },ids);
        const boxes=()=>page.evaluate(()=>{
            const s=window.game.scene.getScene('Day');
            return [...s.views.values()].filter(v=>v.shout?.active).map(v=>{
                const card=v.shout,back=card.list[0];
                const lines=card.list.slice(2).map(t=>({text:t.text,w:t.displayWidth,h:t.displayHeight,y:t.y}));
                return {id:v.prisoner.caseId,x:card.x,top:card.y-back.height,bottom:card.y,w:back.width,lines};
            }).sort((a,b)=>a.x-b.x);
        });
        const check=async expected=>{
            const cards=await boxes();
            assert.equal(cards.length,expected);
            for(let i=0;i<cards.length;i++){
                const c=cards[i],left=c.x-c.w/2,right=c.x+c.w/2;
                assert.ok(left>=7&&right<=353&&c.top>=230&&c.bottom<=445,JSON.stringify(c));
                if(c.bottom>342){
                    assert.ok(expected>=2);assert.equal(c.x,180);
                    assert.ok(c.top>=352&&left>=67&&right<=293,JSON.stringify(c));
                }
                for(const t of c.lines){
                    assert.ok(t.w<=c.w-10&&t.y>=c.top-c.bottom&&t.y+t.h<=0,JSON.stringify([c,t]));
                }
                for(let j=0;j<i;j++){
                    const other=cards[j];
                    assert.ok(left>=other.x+other.w/2+6||c.top>=other.bottom+8||other.top>=c.bottom+8,JSON.stringify(cards));
                }
            }
            return cards;
        };
        await fixture(['mara_return','last_rebel']);
        await page.waitForTimeout(300);
        const dual=await check(2);
        await page.screenshot({path:out+'/'+name+'-two-testimonies.png'});

        await fixture(['mara','border_spy','last_rebel']);
        await page.waitForTimeout(250);
        const triple=await check(3);
        await page.screenshot({path:out+'/'+name+'-three-testimonies.png'});

        await page.evaluate(async()=>{
            const s=window.game.scene.getScene('Day');
            const {swipeUp}=await import('/src/game/day.js');
            const armoured=s.day.prisoners.find(p=>p.kind==='armoured');
            const assassin=s.day.prisoners.find(p=>p.kind==='assassin');
            s.handle(swipeUp(s.day,armoured.homeX)); // first hit must clang
            assassin.state='drawing';assassin.wait=Infinity;
            s.handle([{type:'draw',prisoner:assassin}]);
        });
        const warnings=await check(3);
        const original=c=>triple.find(t=>t.id===c.id).lines.map(t=>t.text);
        for(const c of warnings)assert.deepEqual(c.lines.slice(0,original(c).length).map(t=>t.text),original(c));
        assert.ok(warnings.find(c=>c.id==='last_rebel').lines.some(t=>t.text==='ARMOUR · STRIKE AGAIN'));
        assert.ok(warnings.find(c=>c.id==='border_spy').lines.some(t=>t.text==='DAGGER DRAWN'));
        await page.screenshot({path:out+'/'+name+'-warnings.png'});

        // A released subject's card disappears; unaffected evidence reflows and
        // surviving cards stay with their owners; the normal swipe/mercy rules still account for the verdict.
        await page.evaluate(async()=>{
            const s=window.game.scene.getScene('Day');
            const {swipeAside}=await import('/src/game/day.js');
            s.handle(swipeAside(s.day,72,-1));
        });
        await page.waitForFunction(()=>{
            const cards=[...window.game.scene.getScene('Day').views.values()].filter(v=>v.shout?.active);
            return cards.length===2&&cards.some(v=>v.shout.x===180&&v.shout.list[0].width===224)&&cards.some(v=>v.shout.x===268&&v.shout.list[0].width===168);
        });
        const remaining=await check(2);
        assert.ok(!remaining.some(c=>c.id==='mara'));
        assert.deepEqual(remaining.map(c=>[c.id,c.x,c.w]),warnings.slice(1).map(c=>[c.id,c.x,c.w]));
        assert.equal(await page.evaluate(()=>window.game.scene.getScene('Day').run.spared),1);
        await page.screenshot({path:out+'/'+name+'-released.png'});

        await fixture(['grain_runner','tribute','mara']);
        await page.evaluate(async()=>{
            const s=window.game.scene.getScene('Day');
            const {swipeAside}=await import('/src/game/day.js');
            const runner=s.day.prisoners.find(p=>p.kind==='runner');
            const briber=s.day.prisoners.find(p=>p.kind==='briber');
            runner.state='bolting';runner.runDir=-1;
            s.handle([{type:'bolt',prisoner:runner}]);
            briber.disguised=true;
            s.handle(swipeAside(s.day,briber.homeX,1));
        });
        const threats=await check(3);
        assert.ok(threats.find(c=>c.id==='grain_runner').lines.some(t=>t.text==='FLEEING'));
        assert.ok(threats.find(c=>c.id==='grain_runner').lines.some(t=>t.text==='I carried their orders.'));
        assert.ok(threats.find(c=>c.id==='tribute').lines.some(t=>t.text==='DAGGER DRAWN'));
        assert.ok(threats.find(c=>c.id==='tribute').lines.some(t=>t.text==='Silver for safe passage.'));
        await page.screenshot({path:out+'/'+name+'-runner-briber.png'});
        assert.deepEqual(errors,[]);
        reports.push({name,passed:true,dual,triple,warnings,remaining,threats,errors});
    }catch(error){
        reports.push({name,passed:false,error:String(error),errors});
        writeFileSync(out+'/report.json',JSON.stringify(reports,null,2));throw error;
    }finally{await browser.close();}
}
writeFileSync(out+'/report.json',JSON.stringify(reports,null,2));
