// One day in court, played from Vlad's desk. Guards drag prisoners in; SWIPE UP impales,
// SWIPE ASIDE sends away. The chalice fills with blood; tap it when full to drink and
// FRENZY. The army marches down the hill in the window; the hourglass runs to sunset.
//
// The rules live in src/game/day.js (the same rules `npm run sim` plays). This scene
// passes the swipes to them, and shows what they report. Its pieces are in src/scenes/day/.
import Phaser from 'phaser';
import { startScene, prepareScene } from './sceneLoader.js';
import { loadArt } from '../ui/art.js';
import { warmPictures } from '../three/textures.js';
import * as THREE from 'three';
import { newDay, updateDay, swipeUp, swipeAside, drink, daySpeed } from '../game/day.js';
import { fire } from '../game/gameEvents.js';
import { scoreStage } from '../sound/score.js';
import { playSceneLoops, setDanger, dangerOf, loadSounds, readySounds } from '../sound/sound.js';
import days from '../data/days.json';
import cast from '../data/cast.json';
import ending from '../data/ending.json';
import feel from '../data/feel.json';
import palette from '../data/palette.json';
import { LAYOUT, DEPTH } from './day/layout.js';
import { drawHands, reach } from './day/hands.js';
import { royalText, ink } from '../ui/royalUI.js';
import { chapterFor } from '../game/campaign.js';
import { kingdomState } from '../game/kingdom.js';
import { awardTrophies } from '../game/trophies.js';
import { refreshCourtHand, updateCourtHand, removeCourtHand, playCourtGesture } from './day/courtHand3d.js';
import { measureCourtDesk } from './day/handRest.js';
import { createChalice, drawChalice, drinkAnimation, createHourglass, drawHourglass } from './day/deskThings.js';
import { createScreenFx, updateScreenFx, slamBanner, crackScreen } from './day/screenFx.js';
import { listenForSwipes } from './day/swipe.js';
import { daggerDeath } from './day/deathFall.js';
import { bossArrives, bossHit, bossSlain } from './day/bossFx.js';
import { riseAgain } from './day/riseAgain.js';
import { showArrow, doneArrow } from './day/tutorial.js';
import { showStageSigns, darkFlash } from './day/stageSigns.js';
import { buildEntranceDoors, removeEscort } from './day/entrance3d.js';
import { buildDeadPile, updateDeadPile, disposeDeadPile } from './day/deadPile3d.js';
import { buildHall, flickerHall, blueCandles, showCoins } from './day/hall3d.js';
import { buildWindow, updateWindow, moveArmy, addEyes, showBloodMoon } from './day/window3d.js';
import { measureKneelLine, addView, syncViews, shout, addDagger, glintDagger, kneelDown, removeView } from './day/prisoners3d.js';
import { playImpale, updateImpales, playClang, updateClangs, impaledHeight, impaledShape } from './day/impale3d.js';
import { showWorld, world, toScreen } from '../three/world.js';
import { loadCourtModels, prefetchLaterModels, clipsOf } from '../three/models.js';
import { createBlood, updateBlood, disposeBlood } from '../three/blood.js';
import { crowBurst } from '../effects/crows.js';
import { batBurst } from '../effects/bats.js';
import juice from '../data/juice.json';
import {startupLoading,startupReady,startupFailed} from '../ui/startupStatus.js';

export class DayScene extends Phaser.Scene
{
    constructor ()
    {
        super('Day');
    }

    // data.run: the run going on (src/game/run.js).
    preload () { loadArt(this); loadSounds(this,'Day'); }

    create (data)
    {
        startupLoading('Preparing the royal court…');
        this.run = data.run;
        this.day = newDay(this.run);
        this.views = new Map();
        this.testimonySignature = '';
        this.freezeLeft = 0;
        this.realTimers = [];
        this.frenzyOn = false;
        this.hallTinted = false;
        this.shadowShown = false;
        this.moonShown = false;
        this.hangingBats = [];
        // Phaser reuses this scene object every day: forget yesterday's tutorial arrow,
        // banner and bat timer, which were destroyed with yesterday's hall.
        this.arrow = null;
        this.banner = null;
        this.bannerTimers = [];
        this.batTimer = null;
        this.dying = false;
        this.ready = false;
        this.clangs = [];
        this.bossMarks = [];     // the boss's marks (src/scenes/day/bossFx.js), destroyed with yesterday's hall
        this.chainAt = -1;
        this.chainCount = 0;
        this.grey = 0;
        this.lastBeat = null;
        this.courtHand = null;
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => removeCourtHand(this));

        // The 3D hall needs the models: they load from the moment the game starts, so they
        // are nearly always in by now. Until then the screen stays dark and nothing moves.
        Promise.resolve().then(()=>{
            warmPictures();readySounds(this.game);return loadCourtModels(this.run);
        }).then(() => {
            if (!this.sys.isActive()) return;
            this.build();
            // The rest of the court's prisoners, then the sunset's and the ending's models.
            prefetchLaterModels();
            prepareScene(this,'Sunset').catch(console.warn);
        }).catch(error=>{
            console.warn(error);
            if(this.sys.isActive()) startupFailed('The court could not load. Reload the game to retry.',error);
        });
    }

    // Builds the day: the 3D hall (src/scenes/day/hall3d.js, window3d.js) under the 2D desk
    // things and hands.
    build ()
    {
        if (!this.sys.isActive()) return;

        showWorld((w) =>
        {
            this.hall = buildHall(w, this.run.stage);
            const clearDoors=buildEntranceDoors(w.scene);
            this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{clearDoors();this.views.forEach(view=>{if(!view.dying)removeView(this,view);else removeEscort(view);});});
            this.deadHeap = buildDeadPile(w.scene, this.run);
            this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { disposeDeadPile(this.deadHeap); this.deadHeap=null; });
            this.view3d = buildWindow(w, this.run);
            this.blood = createBlood(w.scene, [ deskSurface() ]);
            this.blood.onLand = () => fire(this, 'bloodLands');
            this.sparks = createBlood(w.scene, [ deskSurface() ], { drop: juice.impale.clang.spark, poolChance: 0 });
            this.events.once('shutdown',()=>{disposeBlood(this.blood);disposeBlood(this.sparks);this.hall?.desk?.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))m.dispose();});});
        });
        measureKneelLine(this);
        // Where the desk top is on screen, for Vlad's hands to rest on (handRest.js).
        measureCourtDesk(this);
        // Measure each character's pose on the stake now, so the first impaling never stutters.
        Object.keys(cast.types).forEach((typeId) =>
        {
            const view = { clips: clipsOf(typeId), prisoner: { typeId } };
            impaledHeight(view);
            impaledShape(view);
        });
        showCoins(this.hall, this.run.coins);

        createChalice(this, () => this.handle(drink(this.day)));
        createHourglass(this);
        const chapter = chapterFor(this.run.day);
        // A boss day names its boss (src/game/boss.js); the story's first days name their chapter.
        const subtitle = this.day.fight ? this.day.fight.boss.title : chapter?.title;
        royalText(this, 180, 20, `DAY ${this.run.day}${subtitle ? ' · ' + subtitle : ''}`, { size: 15, maxWidth: 328, color: ink.gold }).setDepth(DEPTH.shout);
        this.kingdomStatus = royalText(this, 180, 40, '', { size: 12, maxWidth: 300, color: ink.ivory }).setDepth(DEPTH.shout);
        this.kingdomSeverity = -1;
        drawHands(this);
        refreshCourtHand(this);
        createScreenFx(this);
        showStageSigns(this);

        listenForSwipes(this,
            (x) => this.handle(swipeUp(this.day, x)),
            (x, direction) => this.handle(swipeAside(this.day, x, direction)),
            (touching) => reach(this, touching));

        slamBanner(this, `DAY ${this.run.day}`, 0.01, palette.bone);
        fire(this, 'dawn', { day: this.run.day });

        // Rain and torches under the court, and the heartbeat (silent until there is danger).
        playSceneLoops(this);
        if (this.day.aid.message)
        {
            this.time.delayedCall(350, () => slamBanner(this, this.day.aid.message, 0, palette.gold));
        }
        this.ready = true;
        startupReady('Day');
    }

    // Freezes everything for `ms` milliseconds (the moment a stake hits).
    freeze (ms)
    {
        this.freezeLeft = Math.max(this.freezeLeft, ms / 1000);
    }

    // Runs `fn` after `ms` milliseconds of real time: it keeps counting through a freeze
    // and slow motion (the white flash of an impaling lasts one or two real frames).
    realLater (ms, fn)
    {
        this.realTimers.push({ left: ms / 1000, fn });
    }

    update (time, delta)
    {
        if (!this.ready) return;

        const realDt = Math.min(delta, 50) / 1000;
        updateCourtHand(this, realDt);

        this.realTimers = this.realTimers.filter((timer) =>
        {
            timer.left -= realDt;
            if (timer.left <= 0) timer.fn();
            return timer.left > 0;
        });

        // The 3D bits that run in real time: flickering lights, rain, lightning, the red.
        const dim = updateWindow(this, this.view3d, world, this.hall, realDt);
        flickerHall(this.hall, dim);
        this.redAndGrey(realDt);

        if (this.freezeLeft > 0 && !this.dying)
        {
            this.freezeLeft -= realDt;
            this.tweens.timeScale = 0;
            this.time.timeScale = 0;
            return;
        }

        // Once Vlad is dying, his fall plays at full speed, never in slow motion.
        const speed = this.dying ? 1 : daySpeed(this.day);
        this.tweens.timeScale = speed;
        this.time.timeScale = speed;
        const dt = realDt * speed;

        this.handle(updateDay(this.day, realDt));

        syncViews(this, dt);
        updateImpales(this, dt);
        updateDeadPile(this.deadHeap, dt);
        updateClangs(this, dt);
        updateBlood(this.blood, dt);
        updateBlood(this.sparks, dt);
        moveArmy(this.view3d, this.day.army, this.run.stage, dt);
        const kingdom = kingdomState(this.run, this.day.army);
        if (kingdom.severity !== this.kingdomSeverity)
        {
            this.kingdomSeverity = kingdom.severity;
            this.kingdomStatus.setText(kingdom.mood).setColor(kingdom.severity === 2 ? '#ffae8c' : kingdom.severity === 1 ? '#e0bd7c' : ink.ivory);
        }
        drawChalice(this);
        drawHourglass(this, 1 - this.day.time / days.daySeconds, this.day.lastSecondsSaid && !this.day.over);
        updateScreenFx(this, this.day, realDt);
        this.heartbeat();
        setDanger(this, this.day.over ? 0 : dangerOf(this.day, this.day.lastSecondsSaid), realDt);
    }

    // The frenzy's red pulse and the grey of withering, in the 3D picture's shader.
    redAndGrey (realDt)
    {
        const f = juice.frenzy;
        if (this.day.frenzyLeft > 0)
        {
            const wave = (1 - Math.cos((performance.now() / f.pulseMs) * Math.PI * 2)) / 2;
            world.fx.frenzy = f.least + (f.most - f.least) * wave;
        }
        else
        {
            world.fx.frenzy = 0;
        }

        const target = this.day.withered ? 1 : 0;
        const step = realDt / juice.wither.seconds;
        this.grey = target > this.grey ? Math.min(target, this.grey + step) : Math.max(target, this.grey - step * 3);
        world.fx.grey = this.grey;
    }

    // In the last seconds, a heartbeat event every beat (for sound).
    heartbeat ()
    {
        if (!this.day.lastSecondsSaid || this.day.over) return;

        const beat = Math.floor(this.time.now / feel.heartbeat.beatMs);
        if (beat !== this.lastBeat)
        {
            this.lastBeat = beat;
            fire(this, 'heartbeat');
        }
    }

    // Shows each event from the rules, and fires it for sound.
    handle (events)
    {
        events.forEach((event) =>
        {
            const view = event.prisoner ? this.views.get(event.prisoner.id) : null;
            const show = this.shows[event.type];

            if (show) show.call(this, event, view);
            // 'female' lets sound pick a woman's or a man's scream (sound.json "when").
            const female = Boolean(cast.types[event.prisoner?.typeId]?.female);
            // 'typeId' gives every kind of prisoner his own voice (sound.json "voices").
            fire(this, event.type, { kind: event.prisoner?.kind, typeId: event.prisoner?.typeId, noble: Boolean(event.prisoner?.noble), female, ...event, prisoner: undefined });
        });
    }
}

// What the scene does for each event (`this` is the scene; `view` is the prisoner's
// drawing, if the event is about a prisoner).
DayScene.prototype.shows = {
    arrive (event, view)
    {
        const p = event.prisoner;
        view = addView(this, p);
        const disguise = { runner: 'kneeler', assassin: 'assassin', boss: 'assassin' }[p.kind] ?? p.kind;
        // Reveal testimony when the character reaches the judgement position.
        view.arrivalDisguise = disguise;

        if (p.kind === 'messenger' || p.kind === 'briber' || p.kind === 'civilian')
        {
            this.time.delayedCall(350, () => showArrow(this, 'aside', p.homeX, 244, 'sideways'));
        }
    },

    kneel (event, view)
    {
        // The guards shove him to his knees.
        if (view) { kneelDown(this, view); shout(this, view, view.arrivalDisguise ?? event.prisoner.kind, true); }

        if (this.run.day === 1 && this.day.count === 1)
        {
            showArrow(this, 'swipeUp', this.day.prisoners[0]?.homeX ?? 180, 236, 'up');
        }
    },

    bolt (event, view) { if (view) shout(this, view, 'runner'); },
    escape () { this.cameras.main.shake(150, 0.006); },
    draw (event, view) { if (view) { addDagger(view); shout(this, view, 'draw'); } },
    glint (event, view) { if (view) { glintDagger(view); shout(this, view, 'reveal'); } },
    reveal (event, view) { if (view) { glintDagger(view); shout(this, view, 'reveal'); } },

    impale (event, view)
    {
        playCourtGesture(this, 'condemn', event.prisoner?.homeX);
        doneArrow(this, 'swipeUp');
        if (!view) return;

        // Impalings in the same moment (a frenzy, a double) go off in a fast chain.
        this.chainCount = this.chainAt === this.time.now ? this.chainCount + 1 : 0;
        this.chainAt = this.time.now;
        playImpale(this, view, event, this.chainCount);
    },

    bossArrives (event) { bossArrives(this, event.boss); },

    bossHit (event, view)
    {
        playCourtGesture(this, 'clang', event.prisoner?.homeX);
        if (view) playClang(this, view);
        bossHit(this);
    },

    bossSlain (event) { bossSlain(this, event.boss); },

    rise () { riseAgain(this); },

    clang (event, view) { playCourtGesture(this, 'clang', event.prisoner?.homeX); if (view) { playClang(this, view); shout(this, view, 'clang'); } },

    wrongImpale (event, view)
    {
        if (event.prisoner?.kind === 'civilian' && view)
        {
            view.shout?.destroy();
            view.shout = null;
        }
        slamBanner(this, 'WRONG VERDICT', 0, palette.bone);
        crackScreen(this, view ? screenXOf(view) : 180, 170, 'bone');
        this.cameras.main.shake(300, 0.03);
    },

    dismiss (event, view)
    {
        playCourtGesture(this, 'spare', event.prisoner?.homeX);
        doneArrow(this, 'aside');
        if (event.prisoner?.kind === 'civilian')
        {
            view?.shout?.destroy();
            if (view) view.shout = null;
            slamBanner(this, 'SPARED', 0, palette.gold);
        }
    },

    release (event) { playCourtGesture(this, 'spare', event.prisoner?.homeX); slamBanner(this, 'ESCAPED', 0, palette.bone); },

    bribe (event, view)
    {
        playCourtGesture(this, 'tribute', event.prisoner?.homeX);
        doneArrow(this, 'aside');
        if (view) flyCoin(this, view);
        slamBanner(this, 'TRIBUTE', 0, palette.gold);
    },

    multi (event)
    {
        slamBanner(this, feel.multi.words[String(event.count)] ?? feel.multi.moreWords, 0.03);
    },

    streak (event) { slamBanner(this, event.words, event.shake); },

    // A PERFECT KILL: its banner (its flash, blood and shake come with the stake's impact).
    perfect (event) { slamBanner(this, event.words, 0); },

    chaliceFull ()
    {
        if (this.day.frenzyLeft <= 0) showArrow(this, 'drink', LAYOUT.chalice.x + 8, LAYOUT.chalice.bottom - 94, 'down');
    },

    drink ()
    {
        doneArrow(this, 'drink');
        drinkAnimation(this);
        playCourtGesture(this, 'drink', 180);
    },

    frenzy ()
    {
        this.frenzyOn = true;
        this.cameras.main.shake(400, 0.03);
        for (let i = 0; i < 8; i++) crowBurst(this, 180, 200, DEPTH.flyers);
        for (let i = 0; i < 6; i++) batBurst(this, 180, 220, DEPTH.flyers);
    },

    frenzyEnd () { this.frenzyOn = false; },

    stage (event)
    {
        scoreStage(event.stage);
        if (event.stage === 3) darkFlash(this);
        // Visual confirmation: the first drink already transforms the hands in 3D.
        if(event.stage===2) slamBanner(this, 'THE CURSE AWAKENS', 0, palette.bone);
        drawHands(this);
        refreshCourtHand(this);
        playCourtGesture(this, 'drink', 180);
        showStageSigns(this);
        if (event.stage >= 4) { blueCandles(this.hall); addEyes(world.scene, this.view3d); }
        if (event.stage >= 5) showBloodMoon(this.view3d);
    },

    sunset ()
    {
        const unlocked = awardTrophies(this.run, this.run.day);
        this.run.newTrophies = unlocked.map(t => t.title);
        this.time.delayedCall(900, () => startScene(this,'Sunset', { run: this.run }));
    },

    gameOver (event, view)
    {
        awardTrophies(this.run, this.run.day - 1);
        removeCourtHand(this);
        this.time.timeScale = 1;
        this.tweens.timeScale = 1;
        this.freezeLeft = 0;

        if (event.cause === 'assassin')
        {
            // His dagger strikes, blood splashes over Vlad's eyes, he falls, the screen
            // goes red and then black (src/scenes/day/deathFall.js).
            daggerDeath(this, view ? screenXOf(view) : 180, 260,
                () => startScene(this,'End', { run: this.run, cause: event.cause }));
            return;
        }

        fire(this, 'hornsSound');
        this.time.delayedCall(ending.strikeMs, () => startScene(this,'End', { run: this.run, cause: event.cause }));
    }
};

// Where a prisoner is across the screen now (0..360).
function screenXOf (view)
{
    return Math.round(toScreen(view.root.position).x);
}

// The desk top, where blood can land (juice.json "hall" "desk").
function deskSurface ()
{
    const d = juice.hall.desk;
    return { minX: -d.width / 2, maxX: d.width / 2, minZ: d.far, maxZ: d.near, y: d.top };
}

// An honest briber's coin flies from his bag to the pile on the desk, which grows.
function flyCoin (scene, view)
{
    const from = toScreen(view.purse ? view.purse.getWorldPosition(new THREE.Vector3()) : view.root.position);
    const to = toScreen(new THREE.Vector3().fromArray(juice.hall.deskProps.coins.at));
    const coin = scene.add.image(from.x, from.y, 'obj_coin').setOrigin(0.5, 1).setDepth(DEPTH.spray);

    view.purse?.removeFromParent();

    scene.tweens.add({
        targets: coin,
        x: to.x,
        y: to.y,
        duration: feel.coin.flyMs,
        ease: 'Quad.easeIn',
        onComplete: () =>
        {
            coin.destroy();
            showCoins(scene.hall, scene.run.coins);
            scene.cameras.main.shake(60, 0.004);
        }
    });
}

