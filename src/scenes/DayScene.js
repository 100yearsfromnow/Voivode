// One day in court, played from Vlad's desk. Guards drag prisoners in; SWIPE UP impales,
// SWIPE ASIDE sends away. The chalice fills with blood; tap it when full to drink and
// FRENZY. The army marches down the hill in the window; the hourglass runs to sunset.
//
// The rules live in src/game/day.js (the same rules `npm run sim` plays). This scene
// passes the swipes to them, and shows what they report. Its pieces are in src/scenes/day/.
import Phaser from 'phaser';
import { newDay, updateDay, swipeUp, swipeAside, drink, daySpeed } from '../game/day.js';
import { fire } from '../game/gameEvents.js';
import { playSceneLoops, setDanger, dangerOf } from '../sound/sound.js';
import days from '../data/days.json';
import cast from '../data/cast.json';
import ending from '../data/ending.json';
import feel from '../data/feel.json';
import palette from '../data/palette.json';
import { LAYOUT, DEPTH } from './day/layout.js';
import { drawHall, showStageSigns, darkFlash } from './day/hallArt.js';
import { updateWeather } from './day/weather.js';
import { drawHands, reach } from './day/hands.js';
import { createArmyView, drawArmy } from './day/armyView.js';
import { createChalice, drawChalice, drinkAnimation, drawCoins, nextCoinSpot, createHourglass, drawHourglass } from './day/deskThings.js';
import { prepareLooks, addView, syncViews, shout, addDagger, glintDagger } from './day/prisonerViews.js';
import { playImpale, playClang } from './day/impaleFx.js';
import { addGuards, guardsLeave } from './day/guards.js';
import { createBloodPool } from './day/bloodPool.js';
import { createScreenFx, updateScreenFx, slamBanner, crackScreen } from './day/screenFx.js';
import { listenForSwipes } from './day/swipe.js';
import { daggerDeath } from './day/deathFall.js';
import { showArrow, doneArrow } from './day/tutorial.js';
import { crowBurst } from '../effects/crows.js';
import { batBurst } from '../effects/bats.js';

export class DayScene extends Phaser.Scene
{
    constructor ()
    {
        super('Day');
    }

    // data.run: the run going on (src/game/run.js).
    create (data)
    {
        this.run = data.run;
        this.day = newDay(this.run);
        this.views = new Map();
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
        this.batTimer = null;
        this.dying = false;
        this.cameras.main.setBackgroundColor(palette.night);

        prepareLooks(this);
        drawHall(this);
        createArmyView(this);
        createBloodPool(this);
        createChalice(this, () => this.handle(drink(this.day)));
        drawCoins(this);
        createHourglass(this);
        drawHands(this);
        createScreenFx(this);

        listenForSwipes(this,
            (x) => this.handle(swipeUp(this.day, x)),
            (x, direction) => this.handle(swipeAside(this.day, x, direction)),
            (touching) => reach(this, touching));

        slamBanner(this, `DAY ${this.run.day}`, 0.01, palette.bone);
        fire(this, 'dawn', { day: this.run.day });

        // Rain and torches under the court, and the heartbeat (silent until there is danger).
        playSceneLoops(this);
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
        const realDt = Math.min(delta, 50) / 1000;

        this.realTimers = this.realTimers.filter((timer) =>
        {
            timer.left -= realDt;
            if (timer.left <= 0) timer.fn();
            return timer.left > 0;
        });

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

        this.handle(updateDay(this.day, realDt));

        syncViews(this, realDt * speed);
        drawArmy(this, this.day.army);
        drawChalice(this);
        drawHourglass(this, 1 - this.day.time / days.daySeconds, this.day.lastSecondsSaid && !this.day.over);
        updateScreenFx(this, this.day, realDt);
        updateWeather(this, realDt * speed);
        this.heartbeat();
        setDanger(this, this.day.over ? 0 : dangerOf(this.day, this.day.lastSecondsSaid), realDt);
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
            fire(this, event.type, { kind: event.prisoner?.kind, female, ...event, prisoner: undefined });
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
        addGuards(this, view);
        const disguise = { runner: 'kneeler', assassin: 'assassin' }[p.kind] ?? p.kind;
        shout(this, view, disguise);

        if (p.kind === 'messenger' || p.kind === 'briber')
        {
            this.time.delayedCall(350, () => showArrow(this, 'aside', p.homeX, 214, 'sideways'));
        }
    },

    kneel (event, view)
    {
        // The guards shove him to his knees and walk back out.
        if (view) guardsLeave(this, view);

        if (this.run.day === 1 && this.day.count === 1)
        {
            showArrow(this, 'swipeUp', this.day.prisoners[0]?.homeX ?? 180, 196, 'up');
        }
    },

    bolt (event, view) { if (view) shout(this, view, 'runner'); },
    escape () { this.cameras.main.shake(150, 0.006); },
    draw (event, view) { if (view) { addDagger(this, view); shout(this, view, 'draw'); } },
    glint (event, view) { if (view) glintDagger(this, view); },
    reveal (event, view) { if (view) { glintDagger(this, view); shout(this, view, 'reveal'); } },

    impale (event, view)
    {
        doneArrow(this, 'swipeUp');
        if (view) guardsLeave(this, view, false);
        if (view) playImpale(this, view, event);
    },

    clang (event, view) { if (view) { playClang(this, view); shout(this, view, 'clang'); } },

    wrongImpale (event, view)
    {
        crackScreen(this, view ? view.figure.x : 180, 170, 'bone');
        this.cameras.main.shake(300, 0.03);
    },

    dismiss () { doneArrow(this, 'aside'); },

    bribe (event, view)
    {
        doneArrow(this, 'aside');
        if (view) flyCoin(this, view);
    },

    multi (event)
    {
        slamBanner(this, feel.multi.words[String(event.count)] ?? feel.multi.moreWords, 0.03);
    },

    streak (event) { slamBanner(this, event.words, event.shake); },

    chaliceFull ()
    {
        if (this.day.frenzyLeft <= 0) showArrow(this, 'drink', LAYOUT.chalice.x + 8, 262, 'down');
    },

    drink ()
    {
        doneArrow(this, 'drink');
        drinkAnimation(this);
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
        if (event.stage === 3) darkFlash(this);
        drawHands(this);
        showStageSigns(this);
    },

    sunset ()
    {
        this.time.delayedCall(250, () => this.scene.start('Sunset', { run: this.run }));
    },

    gameOver (event, view)
    {
        this.time.timeScale = 1;
        this.tweens.timeScale = 1;
        this.freezeLeft = 0;

        if (event.cause === 'assassin')
        {
            // His dagger strikes, blood splashes over Vlad's eyes, he falls, the screen
            // goes red and then black (src/scenes/day/deathFall.js).
            daggerDeath(this, view ? view.figure.x : 180, 260,
                () => this.scene.start('End', { run: this.run, cause: event.cause }));
            return;
        }

        fire(this, 'hornsSound');
        this.time.delayedCall(ending.strikeMs, () => this.scene.start('End', { run: this.run, cause: event.cause }));
    }
};

// An honest briber's coin flies from his bag to the pile on the desk.
function flyCoin (scene, view)
{
    const spot = nextCoinSpot(scene);
    const from = view.extras.purse ? view.extras.purse.getWorldTransformMatrix() : { tx: view.figure.x, ty: 150 };
    const coin = scene.add.image(from.tx, from.ty, 'obj_coin').setOrigin(0.5, 1).setDepth(DEPTH.spray);

    view.extras.purse?.destroy();

    scene.tweens.add({
        targets: coin,
        x: spot.x,
        y: spot.y,
        duration: feel.coin.flyMs,
        ease: 'Quad.easeIn',
        onComplete: () =>
        {
            coin.destroy();
            drawCoins(scene);
            scene.cameras.main.shake(60, 0.004);
        }
    });
}
