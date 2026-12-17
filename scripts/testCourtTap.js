import assert from 'node:assert/strict';
import {createServer} from 'vite';

const vite=await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'error'});
try {
    const {chaliceContains,tapTracker}=await vite.ssrLoadModule('/src/game/gestures.js');
    const {LAYOUT}=await vite.ssrLoadModule('/src/scenes/day/layout.js');
    const cup=LAYOUT.chalice, contains=(x,y)=>chaliceContains(cup,x,y);
    const taps=tapTracker(contains);
    const at=(x,y,id=1,wasCanceled=false)=>({x,y,id,wasCanceled});
    const center=at(cup.x,cup.bottom-40);
    assert.ok(contains(center.x,center.y));
    assert.ok(!contains(cup.x+cup.tap.width/2+1,center.y));

    // No action on touch-down: only a completed tap inside the zone is accepted.
    taps.down(center,true);
    assert.ok(taps.up(at(center.x+3,center.y+4)));
    assert.equal(taps.up(center),false);
    // The cup was not full when pressed; filling while a finger rests on it
    // should not trigger an accidental drink.
    taps.down(center,false);assert.equal(taps.up(center),false);
    // Cancelled touch and drag (including out-and-back) cannot drink.
    taps.down(center,true);assert.equal(taps.up({...center,wasCanceled:true}),false);
    taps.down(center,true);taps.move(at(center.x+14,center.y));
    assert.equal(taps.up(center),false);
    taps.down(center,true);assert.equal(taps.up(at(center.x+11,center.y)),false);
    taps.down(at(66,center.y),true);assert.equal(taps.up(center),false);
    taps.down(center,true);taps.cancel(center);assert.equal(taps.up(center),false);
    // Different fingers neither overwrite nor complete one another's tap.
    taps.down(center,true);taps.down(at(180,center.y,2),true);
    assert.equal(taps.up(at(center.x,center.y,2)),false);
    assert.equal(taps.up(center),true);
    taps.down(center,true);taps.down({...center,id:2},true);
    taps.cancel(center);assert.equal(taps.up({...center,id:2}),true);
    taps.down(center,true);taps.reset();assert.equal(taps.up(center),false);
    console.log('Court taps: independent fingers, bounded motion, cancellation, reset and full-at-press checked.');
}finally{await vite.close();}
