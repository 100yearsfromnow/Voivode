// The rules of one day in court, with no drawing: prisoners coming in, swipes, the
// chalice, the frenzy, the army and the sunset. The court scene (src/scenes/DayScene.js)
// calls these and draws what they report; `npm run sim` calls the very same functions
// with a pretend player.
//
// Every function returns a list of events ({ type: 'impale', prisoner, ... }) saying
// what happened, so the scene can show it and fire it for sound (src/game/gameEvents.js).
import days from '../data/days.json';
import dracula from '../data/dracula.json';
import feel from '../data/feel.json';
import armyData from '../data/army.json';
import juice from '../data/juice.json';
import { recordVictim } from './deadPile.js';
import { inRange, pickWeighted } from './random.js';
import { caseFor, rememberCase, campaignAid } from './campaign.js';
import { ringAmount, nextStage } from './run.js';
import { boon } from './legend.js';
import { newBossFight, bossAlive, bossDue, bossPlaces, bossCase, makeBoss, hitBoss, bossDown, escortMix } from './boss.js';
import { makePrisoner, stepPrisoner, isAlive, shouldDie, setState, leave, reveal, impaleSeconds, isPerfectKill } from './prisoner.js';
import { armyCreeps, knockArmyBack, bringArmyCloser } from './army.js';
import { pourIntoChalice, drainChalice, frenzySeconds } from './chalice.js';

// What day `number` is like: the last entry of days.json "days" that has begun.
export function planFor (number, run)
{
    const base = days.days.filter((entry) => entry.from <= number).pop();
    if (!run || run.stage < 5) return base;
    const age = Math.max(0, number - (run.stageDays?.[5] ?? number));
    const e = days.draculaEscalation;
    return { ...base, atOnce: 3, mix: { ...base.mix, assassin: (base.mix.assassin ?? 0) + e.assassin + age * e.assassinGrowth, armoured: (base.mix.armoured ?? 0) + e.armoured + age * e.armouredGrowth }, escalation: e.creep + age * e.creepGrowth };
}

// A new day for `run`.
export function newDay (run)
{
    const aid = campaignAid(run);
    return {
        run,
        aid,
        plan: planFor(run.day, run),
        time: 0,                 // game seconds since dawn
        clock: 0,                // real seconds since dawn (slow motion doesn't slow it)
        prisoners: [],
        spawnIn: 1.0,            // seconds until the next prisoner may be dragged in
        count: 0,                // prisoners dragged in today
        army: Math.max(0, Math.min(0.95, armyData.start + aid.pressure - boon(run, 'armyStart'))),    // 0 far away ... 1 at the gate (src/game/army.js)
        streak: 0,
        recentImpales: [],       // real times of the last impalings (DOUBLE, TRIPLE)
        frenzyLeft: 0,
        slowLeft: 0,             // real seconds of slow motion left (CLAWS, DOUBLE...)
        slowSpeed: 1,
        slowSoon: null,          // slow motion waiting to start: { in, speed, seconds } (a PERFECT KILL's)
        withered: false,
        forgiven: 0,             // escapes forgiven today (silver skull ring)
        lastSecondsSaid: false,
        impaledToday: 0,
        judgement: { spared: 0, wrong: 0, drinks: 0 },
        lastImpaleAt: -99,       // game time of the last impaling
        fight: newBossFight(run.day),   // a boss day's fight (src/game/boss.js), or null
        over: null               // 'sunset', 'assassin' or 'army' once the day ends
    };
}

// ---------------------------------------------------------------- Time passing

// How fast game time runs right now: 1 normally, slower in a frenzy, in slow motion,
// or while an assassin lunges with the onyx ring on.
export function daySpeed (day)
{
    let speed = 1;

    if (day.frenzyLeft > 0) speed = Math.min(speed, dracula.frenzy.speed);
    if (day.slowLeft > 0) speed = Math.min(speed, day.slowSpeed);
    if (day.prisoners.some((p) => p.state === 'lunging'))
    {
        speed *= ringAmount(day.run, 'assassinSlow', 1);
    }

    return speed;
}

// Moves the day on by `realDt` real seconds. Returns the events.
export function updateDay (day, realDt)
{
    if (day.over)
    {
        return [];
    }

    const events = [];
    const dt = realDt * daySpeed(day);

    day.clock += realDt;
    day.time += dt;
    day.slowLeft = Math.max(0, day.slowLeft - realDt);
    startSlowMotionSoon(day, dt);

    stepFrenzy(day, dt, events);
    stepPrisoners(day, dt, events);
    spawnPrisoners(day, dt, events);
    stepChaliceAndArmy(day, dt, events);
    stepClock(day, events);

    return events;
}

function stepFrenzy (day, dt, events)
{
    if (day.frenzyLeft <= 0)
    {
        return;
    }

    day.frenzyLeft = Math.max(0, day.frenzyLeft - dt);
    day.run.chalice = day.frenzyLeft / day.frenzyLength;

    if (day.frenzyLeft === 0)
    {
        day.run.chalice = 0;
        events.push({ type: 'frenzyEnd' });
    }
}

function stepPrisoners (day, dt, events)
{
    day.prisoners.forEach((prisoner) =>
    {
        stepPrisoner(prisoner, dt, day).forEach((what) => react(day, prisoner, what, events));
    });

    day.prisoners = day.prisoners.filter((prisoner) => prisoner.state !== 'gone');
}

// What a prisoner did by himself leads to.
function react (day, prisoner, what, events)
{
    if (what === 'escape')
    {
        rememberCase(day.run, prisoner, 'escaped');
        events.push({ type: 'escape', prisoner });
        const forgive = day.forgiven < ringAmount(day.run, 'forgiveEscape', 0) + boon(day.run, 'forgiveEscape');
        mistake(day, events, forgive ? 0 : 'escape');
        return;
    }

    if (what === 'strike')
    {
        endDay(day, 'assassin', events, prisoner);
        return;
    }

    if (what === 'leave' && (prisoner.kind === 'civilian' || prisoner.kind === 'messenger')) rememberCase(day.run, prisoner, 'spared');

    if (what === 'gone')
    {
        day.spawnIn = Math.max(day.spawnIn, inRange(day.plan.gap) * (day.frenzyLeft > 0 ? dracula.frenzy.gapTimes : 1));
    }

    events.push({ type: what, prisoner });
}

// A mistake: the streak ends, and the army comes closer (`armyStep`: 'escape', 'lurch',
// or 0 for none, when the silver skull ring forgives the day's first escape).
function mistake (day, events, armyStep)
{
    if (armyStep === 0)
    {
        day.forgiven += 1;
        events.push({ type: 'forgiven' });
        return;
    }

    day.streak = 0;
    bringArmyCloser(day, armyStep);
}

// ---------------------------------------------------------------- Prisoners coming in

// Where a new prisoner may kneel: a place of today's layout that nobody is near.
function freePlace (day)
{
    let most = Math.min(day.run.stage >= 5 ? 3 : 2, day.plan.atOnce + (day.frenzyLeft > 0 ? 1 : 0));
    // While a lone boss kneels in the middle, his men take the places either side of him.
    if (day.fight?.state === 'here') most = day.fight.boss.count === 1 ? 3 : 0;
    // Never introduce a new face while a verdict is still leaving the hall.
    if (day.prisoners.some(p => ['arriving', 'impaled', 'leaving'].includes(p.state))) return null;
    const taken = day.prisoners.map((p) => p.homeX);

    if (day.prisoners.length >= most)
    {
        return null;
    }

    const places = days.places[String(most)].filter((x) => taken.every((other) => Math.abs(other - x) > 60));

    return places.length > 0 ? places[Math.floor(Math.random() * places.length)] : null;
}

// Which kind the next prisoner is. On day 1 the first runner comes at a set number.
function nextKind (day)
{
    const escorts = escortMix(day);
    if (escorts) return pickWeighted(escorts);

    if (day.run.day === 1 && day.count + 1 === days.firstRunnerAt)
    {
        return 'runner';
    }

    if (day.run.day === 1 && day.count + 1 < days.firstRunnerAt)
    {
        return 'kneeler';
    }

    if (day.run.day === 2 && day.count === 0) return 'civilian';

    return pickWeighted(day.plan.mix);
}

function spawnPrisoners (day, dt, events)
{
    day.spawnIn -= dt;

    // A boss day: nobody new comes in the seconds before him, so the court clears; then
    // he is dragged in (and while he lives, only his men come).
    if (day.fight?.state === 'waiting' && day.time >= day.fight.boss.arriveAt - 3)
    {
        if (bossDue(day)) spawnBoss(day, events);
        return;
    }

    if (day.fight?.state === 'here' && !day.fight.boss.escorts) return;

    if (day.spawnIn > 0 || day.time > days.daySeconds - 1)
    {
        return;
    }

    const x = freePlace(day);

    if (x === null)
    {
        return;
    }

    const fromSide = x < 180 ? -1 : x > 180 ? 1 : (Math.random() < 0.5 ? -1 : 1);
    const storyCase = day.fight?.state === 'here' ? null : caseFor(day.run, day.count);
    const prisoner = makePrisoner(storyCase?.kind ?? nextKind(day), x, fromSide, day.run, storyCase);

    day.prisoners.push(prisoner);
    day.count += 1;
    day.spawnIn = day.frenzyLeft > 0 ? 0.65 : 1.0;
    events.push({ type: 'arrive', prisoner });
}

// The boss (or the three envoys) dragged in to kneel in the middle of the court.
function spawnBoss (day, events)
{
    bossPlaces(day).forEach((x, i) =>
    {
        const fromSide = x < 180 ? -1 : x > 180 ? 1 : (i % 2 === 0 ? -1 : 1);
        const prisoner = makeBoss(makePrisoner('boss', x, fromSide, day.run, bossCase(day)), day);
        day.prisoners.push(prisoner);
        day.count += 1;
        events.push({ type: 'arrive', prisoner });
    });

    day.spawnIn = 2.5;
    events.push({ type: 'bossArrives', boss: day.fight.boss });
}

// ---------------------------------------------------------------- The chalice, the army, the sun

function stepChaliceAndArmy (day, dt, events)
{
    if (day.frenzyLeft <= 0)
    {
        drainChalice(day.run, dt);
    }

    // Empty, and nobody impaled for a moment (so the end of a frenzy doesn't wither him at once).
    const empty = day.run.chalice <= 0 && day.frenzyLeft <= 0 && day.time - day.lastImpaleAt > dracula.chalice.witherAfterSeconds;

    if (empty !== day.withered)
    {
        day.withered = empty;
        events.push({ type: empty ? 'wither' : 'unwither' });
    }

    armyCreeps(day, dt);

    if (day.army >= 1)
    {
        endDay(day, 'army', events);
    }
}

function stepClock (day, events)
{
    // The sun will not set while the boss lives: the last grains hang in the hourglass.
    if (bossAlive(day)) day.time = Math.min(day.time, days.daySeconds - 0.5);

    if (!day.lastSecondsSaid && day.time >= days.daySeconds - days.lastSeconds)
    {
        day.lastSecondsSaid = true;
        events.push({ type: 'lastSeconds' });
    }

    if (day.time >= days.daySeconds)
    {
        endDay(day, 'sunset', events);
    }
}

function endDay (day, why, events, prisoner)
{
    if (day.over)
    {
        return;
    }

    // DRACULA never dies: the first fall of a reign at stage 5 is not the end.
    if (why !== 'sunset' && canRise(day.run))
    {
        rise(day, why, events);
        return;
    }

    day.over = why;
    day.run.lastCourtDay = { ...day.judgement, pressure: Math.max(0, Math.min(1, day.army)), condemned: day.impaledToday };
    events.push(why === 'sunset' ? { type: 'sunset' } : { type: 'gameOver', cause: why, prisoner });
}

// ---------------------------------------------------------------- Dracula never dies

// True if Vlad can still cheat death this reign: he is DRACULA (stage 5) and has not yet
// risen (dracula.json "rise").
export function canRise (run)
{
    return run.stage >= dracula.rise.stage && !run.risen;
}

// He should have fallen ('assassin' or 'army'), but rises again: the shadows put everyone
// in the court on stakes, the army is hurled back, and the chalice brims with blood.
function rise (day, why, events)
{
    const r = dracula.rise;
    const run = day.run;
    run.risen = true;
    events.push({ type: 'rise', cause: why });

    day.prisoners.filter((p) => isAlive(p) && shouldDie(p) && !(p.boss && p.hitsLeft > 1)).forEach((p) => impale(day, p, events, false));
    day.prisoners.filter((p) => isAlive(p) && p.boss).forEach((p) =>
    {
        p.lunge = 0;
        setState(p, 'kneeling', inRange(p.boss.drawAfter));
    });

    day.army = Math.min(day.army, r.armyBackTo);
    run.chalice = 1;
    events.push({ type: 'chaliceFull' });
    startSlowMotion(day, r.slow, r.slowSeconds);
}

// ---------------------------------------------------------------- Swipes

// The prisoner a swipe starting at `x` is aimed at: the nearest one still alive within
// the hit width (wider from stage 2, PALE). Null if there is none.
export function prisonerAt (day, x)
{
    const width = day.run.stage >= 2 ? dracula.stages.hitWidth['2'] : dracula.stages.hitWidth['1'];
    const near = day.prisoners.filter((p) => isAlive(p) && Math.abs(p.x - x) <= width);

    near.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
    return near[0] ?? null;
}

// SWIPE UP starting at `x`: impale him. In a frenzy: impale everyone at once.
export function swipeUp (day, x)
{
    const events = [];

    if (day.over)
    {
        return events;
    }

    if (day.frenzyLeft > 0)
    {
        day.prisoners.filter(isAlive).forEach((prisoner) =>
        {
            if (prisoner.kind === 'messenger' || prisoner.kind === 'civilian')
            {
                spare(day, prisoner, events);
            }
            else if (prisoner.boss && prisoner.hitsLeft > 1)
            {
                strikeBoss(day, prisoner, events);
            }
            else
            {
                impale(day, prisoner, events);
            }
        });

        return events;
    }

    const prisoner = prisonerAt(day, x);

    if (!prisoner)
    {
        events.push({ type: 'miss' });
        return events;
    }

    if (prisoner.boss && prisoner.hitsLeft > 1)
    {
        strikeBoss(day, prisoner, events);
        return events;
    }

    if (prisoner.hitsLeft > 1)
    {
        prisoner.hitsLeft -= 1;
        events.push({ type: 'clang', prisoner });
        return events;
    }

    impale(day, prisoner, events);
    return events;
}

// A swipe lands on the boss but he still stands: he reels (back on his knees if he was
// coming at Vlad), the court shakes, and with some bosses one of his men rushes in.
function strikeBoss (day, prisoner, events)
{
    if (hitBoss(prisoner)) day.spawnIn = 0;
    events.push({ type: 'bossHit', prisoner, hitsLeft: prisoner.hitsLeft, hitsMax: prisoner.hitsMax });
}

// The last of them is on a stake: the army reels back, the chalice brims over, and his
// soldiers go on stakes on the hill (they count in the lifetime forest).
function slayBoss (day, prisoner, events)
{
    const run = day.run;
    const b = prisoner.boss;
    const wasFull = run.chalice >= 1;

    day.army = Math.max(0, day.army - b.knock);
    if (day.frenzyLeft <= 0) run.chalice = 1;
    run.bossStakes = (run.bossStakes ?? 0) + b.stakes;
    run.bossesSlain = [ ...(run.bossesSlain ?? []), b.id ];
    events.push({ type: 'bossSlain', prisoner, boss: b });
    if (!wasFull && run.chalice >= 1) events.push({ type: 'chaliceFull' });
}

// Puts him on a stake: blood into the chalice, the army knocked back, the streak grows.
// Impaling Vlad's own messenger is a mistake: the army lurches forward. `bySwipe` is false
// when the shadows impale them (DRACULA NEVER DIES): only Vlad's own swipe makes a PERFECT KILL.
function impale (day, prisoner, events, bySwipe = true)
{
    // Asked before he is put on the stake (that ends his lunge).
    const perfect = bySwipe && isPerfectKill(prisoner);
    setState(prisoner, 'impaled', impaleSeconds(day.run));

    const run = day.run;
    rememberCase(run, prisoner, 'condemned');
    run.impaled += 1;
    prisoner.pileRecord = recordVictim(run, prisoner);
    run.forest += 1;
    day.impaledToday += 1;
    day.lastImpaleAt = day.time;

    // DOUBLE, TRIPLE: impalings within a second of each other.
    day.recentImpales = day.recentImpales.filter((at) => day.clock - at <= feel.multi.withinMs / 1000);
    day.recentImpales.push(day.clock);
    const multi = day.recentImpales.length;

    if (multi >= 2)
    {
        startSlowMotion(day, feel.multi.slow, feel.multi.slowMs / 1000);
    }
    else if (run.stage >= 3)
    {
        startSlowMotion(day, dracula.stages.impaleSlow, dracula.stages.impaleSlowSeconds);
    }

    const wasFull = run.chalice >= 1;

    if (day.frenzyLeft <= 0)
    {
        pourIntoChalice(run, prisoner.noble, day.streak);
    }

    if (prisoner.kind === 'messenger' || prisoner.kind === 'civilian')
    {
        day.judgement.wrong += 1;
        run.wrongfulVerdicts = (run.wrongfulVerdicts ?? 0) + 1;
        events.push({ type: 'impale', prisoner, multi, streak: day.streak, frenzy: day.frenzyLeft > 0, perfect: false });
        events.push({ type: 'wrongImpale', prisoner });
        mistake(day, events, 'lurch');
    }
    else
    {
        day.streak += 1;
        knockArmyBack(day, prisoner.noble);
        events.push({ type: 'impale', prisoner, multi, streak: day.streak, frenzy: day.frenzyLeft > 0, perfect });
        if (perfect) perfectKill(day);

        const banner = feel.streaks.find((entry) => entry.at === day.streak);
        if (banner) events.push({ type: 'streak', count: day.streak, words: banner.words, shake: banner.shake });
    }

    if (multi >= 2) events.push({ type: 'multi', count: multi });
    // After the other banners (BLOODBATH, DOUBLE!), so PERFECT! is the one that shows.
    if (perfect) events.push({ type: 'perfect', prisoner, words: feel.perfect.words });
    if (!wasFull && run.chalice >= 1) events.push({ type: 'chaliceFull' });
    if (prisoner.boss && bossDown(day)) slayBoss(day, prisoner, events);
}

// A PERFECT KILL (an assassin taken in the last split-second before his blade lands, see
// isPerfectKill): the army is knocked back further, more blood goes into the chalice, and
// time slows for a moment once the point is out. The streak has already gone on, as for
// any impaling.
function perfectKill (day)
{
    const P = feel.perfect;
    day.run.perfects = (day.run.perfects ?? 0) + 1;
    day.army = Math.max(0, day.army - P.knock);
    if (day.frenzyLeft <= 0) day.run.chalice = Math.min(1, day.run.chalice + P.pour);
    // The slow motion starts as the point bursts out of his mouth (the stake rises in
    // juice.json "impale" "riseSeconds"), so the burst stays instant and the moment lingers.
    day.slowSoon = { in: juice.impale.riseSeconds, speed: P.slow, seconds: P.slowMs / 1000 };
}

// Slow motion that was waiting (a PERFECT KILL's) starts once its moment comes.
function startSlowMotionSoon (day, dt)
{
    if (!day.slowSoon) return;
    day.slowSoon.in -= dt;
    if (day.slowSoon.in > 0) return;
    startSlowMotion(day, day.slowSoon.speed, day.slowSoon.seconds);
    day.slowSoon = null;
}

function startSlowMotion (day, speed, seconds)
{
    day.slowSpeed = day.slowLeft > 0 ? Math.min(day.slowSpeed, speed) : speed;
    day.slowLeft = Math.max(day.slowLeft, seconds);
}

// SWIPE ASIDE starting at `x`, towards `direction` (-1 left, 1 right): send him away.
// Right for Vlad's messenger and an honest briber (who pays a coin). A disguised briber
// shows his dagger. Anyone else sent away is a mistake, like an escape.
export function swipeAside (day, x, direction)
{
    const events = [];
    const prisoner = day.over ? null : prisonerAt(day, x);

    // A boss will not be sent away.
    if (!prisoner || prisoner.boss || [ 'drawing', 'glint', 'lunging' ].includes(prisoner.state))
    {
        return events;
    }

    prisoner.runDir = direction;

    if (prisoner.kind === 'briber' && prisoner.disguised)
    {
        reveal(prisoner);
        events.push({ type: 'reveal', prisoner });
        return events;
    }

    if (prisoner.kind === 'civilian' || prisoner.kind === 'messenger')
    {
        spare(day, prisoner, events);
        return events;
    }

    leave(prisoner);

    if (prisoner.kind === 'briber')
    {
        rememberCase(day.run, prisoner, 'paid');
        day.run.coins += 1;
        events.push({ type: 'bribe', prisoner });
    }
    else
    {
        rememberCase(day.run, prisoner, 'released');
        events.push({ type: 'release', prisoner });
        mistake(day, events, 'escape');
    }

    return events;
}

// A protected subject leaves unharmed. Their help supports the defence of Wallachia.
function spare (day, prisoner, events)
{
    rememberCase(day.run, prisoner, 'spared');
    leave(prisoner);
    if (prisoner.kind === 'civilian')
    {
        day.army = Math.max(0, day.army - armyData.mercyKnock);
        day.run.spared = (day.run.spared ?? 0) + 1;
        day.judgement.spared += 1;
    }
    events.push({ type: 'dismiss', prisoner });
}

// ---------------------------------------------------------------- Drinking

// TAP THE CHALICE when it is full: a DRACULA FRENZY, and one stage further into Dracula.
export function drink (day)
{
    const run = day.run;

    if (day.over || run.chalice < 1 || day.frenzyLeft > 0)
    {
        return [];
    }

    run.drinks += 1;
    day.judgement.drinks += 1;
    day.frenzyLength = frenzySeconds(run);
    day.frenzyLeft = day.frenzyLength;
    day.spawnIn = 0;

    const events = [ { type: 'drink' }, { type: 'frenzy', seconds: day.frenzyLength } ];

    if (nextStage(run))
    {
        events.push({ type: 'stage', stage: run.stage });
        day.frenzyLength = frenzySeconds(run);
        day.frenzyLeft = day.frenzyLength;
    }

    return events;
}

// True while the prisoner should not be impaled (the tutorial and the sim use it).
export { shouldDie };
