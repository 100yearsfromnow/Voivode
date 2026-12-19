// One prisoner's rules: what he does by himself as time passes, and what a swipe does to
// him. No drawing here: the court scene draws him from these fields, and `npm run sim`
// uses the same rules.
//
// A prisoner is a plain object:
//   kind      'kneeler', 'runner', 'assassin', 'armoured', 'noble', 'messenger', 'briber'
//             or 'boss' (a great enemy on a boss day: src/game/boss.js; `boss` holds his numbers)
//   typeId    which painted character he is (cast.json "types")
//   x         where his middle is now (screen pixels); homeX is where he kneels
//   state     'arriving'  being dragged in from the side
//             'kneeling'  in front of the desk
//             'bolting'   a runner running off the side
//             'drawing'   an assassin pulling his dagger
//             'glint'     a disguised briber's dagger glinting, just before he lunges
//             'lunging'   an assassin coming at Vlad; `lunge` goes from 0 to 1 (the desk)
//             'impaled'   on the stake, until the place clears
//             'leaving'   walking off (sent away, or left alone)
//             'gone'      the place is free
//   t         seconds in this state; `wait` is when the next change comes
import cast from '../data/cast.json';
import dracula from '../data/dracula.json';
import juice from '../data/juice.json';
import feel from '../data/feel.json';
import { inRange, chance, pickOne } from './random.js';
import { hasRing } from './run.js';
import { testimonyFor } from './campaign.js';

let lastId = 0;

// Keep the slot reserved until the entire 3D exit has finished.
export function impaleSeconds ()
{
    const i = juice.impale;
    // Keep the logical slot occupied through the entire visible exit, including a
    // conservative allowance for chained verdicts and frame boundaries.
    return i.riseSeconds + i.hangSeconds + i.haulSeconds + 0.2 + 2 * i.frenzyChainMs / 1000 + 0.15;
}

// Which painted character a prisoner of this kind is.
function typesForKind (kind)
{
    if (kind === 'armoured') return [ 'pretenders_man' ];
    if (kind === 'noble') return cast.nobleTypes;
    if (kind === 'messenger') return cast.messengerTypes;
    if (kind === 'civilian') return cast.civilianTypes;
    if (kind === 'briber') return cast.briberTypes;
    if (kind === 'assassin') return cast.assassinTypes;
    if (kind === 'boss') return Object.keys(cast.types);   // the boss's own character (bosses.json)
    return cast.commonTypes;
}

// A new prisoner of `kind`, dragged in towards `homeX` from `fromSide` (-1 left, 1 right).
export function makePrisoner (kind, homeX, fromSide, run, storyCase = null)
{
    const settings = cast.kinds[kind];
    const types = typesForKind(kind);
    // Deal from a per-pool shuffled bag: all eligible appearances are seen before
    // repeating. Avoid repeating the previous character across pool boundaries too.
    const key = types.join('|');
    const bags = run.characterBags ??= {};
    let bag = bags[key] ?? [];
    if (!bag.length) bag = [...types];
    const previous = run.lastCharacterType;
    let alternatives = bag.filter((id) => id !== previous);
    // A different pool may have just used the bag's last character. Start a fresh
    // cycle only in that case, so the immediate repeat is avoided.
    if (!alternatives.length && types.length > 1)
    {
        bag = [...types];
        alternatives = bag.filter((id) => id !== previous);
    }
    const typeId = storyCase && types.includes(storyCase.type) ? storyCase.type : pickOne(alternatives.length ? alternatives : bag);
    bags[key] = bag.filter((id) => id !== typeId);
    run.lastCharacterType = typeId;
    const prisoner = {
        id: ++lastId,
        kind,
        typeId,
        caseId: storyCase?.id ?? null,
        name: storyCase?.name ?? '',
        testimony: storyCase?.line ?? testimonyFor(run, kind),
        noble: Boolean(cast.types[typeId].noble),
        homeX,
        x: homeX + fromSide * 240,
        fromSide,
        state: 'arriving',
        t: 0,
        wait: cast.arriveSeconds,
        hitsLeft: 1,
        disguised: false,
        lunge: 0,
        runDir: 0
    };

    if (kind === 'armoured')
    {
        prisoner.hitsLeft = hasRing(run, 'oneHitSoldiers') ? 1 : settings.hits;
    }

    if (kind === 'briber')
    {
        prisoner.disguised = !hasRing(run, 'honestBribers') && chance(settings.disguisedChance);
    }

    return prisoner;
}

// True while a swipe can still reach him.
export function isAlive (prisoner)
{
    return [ 'kneeling', 'bolting', 'drawing', 'glint', 'lunging' ].includes(prisoner.state);
}

// True while he is a danger that must die: everyone but Vlad's messenger and an honest briber.
export function shouldDie (prisoner)
{
    return prisoner.kind !== 'messenger' && prisoner.kind !== 'civilian' && !(prisoner.kind === 'briber' && !prisoner.disguised);
}

// Changes his state and starts its clock. `wait` = seconds until the next change.
export function setState (prisoner, state, wait = Infinity)
{
    prisoner.state = state;
    prisoner.t = 0;
    prisoner.wait = wait;
}

// What he does by himself over `dt` seconds of game time. Returns a list of what
// happened, as event names: 'kneel', 'bolt', 'escape', 'draw', 'glint', 'lunge', 'strike',
// 'leave' (an honest briber or a messenger leaving by himself) and 'gone'.
export function stepPrisoner (prisoner, dt, day)
{
    prisoner.t += dt;

    switch (prisoner.state)
    {
        case 'arriving': return stepArriving(prisoner);
        case 'kneeling': return stepKneeling(prisoner);
        case 'bolting': return stepBolting(prisoner, dt, day);
        case 'drawing': return prisoner.t >= prisoner.wait ? startLunge(prisoner) : [];
        case 'glint': return prisoner.t >= prisoner.wait ? startLunge(prisoner) : [];
        case 'lunging': return stepLunging(prisoner, dt, day);
        case 'impaled':
        case 'leaving':
            if (prisoner.t >= prisoner.wait)
            {
                setState(prisoner, 'gone');
                return [ 'gone' ];
            }
            return [];
        default: return [];
    }
}

// Being dragged in: he slides from the side to his place, then kneels and his own
// clock starts (when a runner bolts, an assassin draws, a briber reveals or leaves).
function stepArriving (prisoner)
{
    const share = Math.min(1, prisoner.t / prisoner.wait);
    prisoner.x = prisoner.homeX + prisoner.fromSide * 240 * (1 - share * share * (3 - 2 * share));

    if (share < 1)
    {
        return [];
    }

    prisoner.x = prisoner.homeX;
    const settings = cast.kinds[prisoner.kind];
    const waits = {
        runner: () => inRange(settings.boltAfter),
        assassin: () => inRange(settings.drawAfter),
        boss: () => inRange(prisoner.boss.drawAfter),
        messenger: () => settings.leaveAfter,
        civilian: () => settings.leaveAfter,
        briber: () => (prisoner.disguised ? inRange(settings.revealAfter) : settings.leaveAfter)
    };

    setState(prisoner, 'kneeling', waits[prisoner.kind] ? waits[prisoner.kind]() : Infinity);
    return [ 'kneel' ];
}

// Kneeling until his clock runs out, then: a runner bolts, an assassin draws his dagger,
// a disguised briber's dagger glints, a messenger or honest briber leaves.
function stepKneeling (prisoner)
{
    if (prisoner.t < prisoner.wait)
    {
        return [];
    }

    switch (prisoner.kind)
    {
        case 'runner':
            prisoner.runDir = prisoner.homeX < 180 ? -1 : prisoner.homeX > 180 ? 1 : pickOne([ -1, 1 ]);
            setState(prisoner, 'bolting');
            return [ 'bolt' ];
        case 'assassin':
        case 'boss':
            setState(prisoner, 'drawing', cast.kinds.assassin.drawSeconds);
            return [ 'draw' ];
        case 'briber':
            return prisoner.disguised ? reveal(prisoner) : leave(prisoner);
        case 'messenger':
        case 'civilian':
            return leave(prisoner);
        default:
            return [];
    }
}

// A disguised briber shows his dagger: it glints, then he lunges.
export function reveal (prisoner)
{
    setState(prisoner, 'glint', cast.kinds.briber.glintSeconds);
    return [ 'glint' ];
}

// He walks off by himself (or is sent away). The place is free once he is out of view.
export function leave (prisoner)
{
    setState(prisoner, 'leaving', 1.25);
    return [ 'leave' ];
}

// A runner runs off his side of the screen. Out of view = escaped.
function stepBolting (prisoner, dt, day)
{
    const r = cast.kinds.runner;
    prisoner.x += prisoner.runDir * (r.speed + r.speedPerDay * (day.run.day - 1)) * dt;

    if (prisoner.x < -60 || prisoner.x > 420)
    {
        setState(prisoner, 'gone');
        return [ 'escape', 'gone' ];
    }

    return [];
}

function startLunge (prisoner)
{
    setState(prisoner, 'lunging');
    return [ 'lunge' ];
}

// An assassin comes at Vlad: `lunge` grows from 0 to 1 over lungeSeconds (slower from
// stage 4, SHADOW). At 1 he reaches the desk and strikes.
function stepLunging (prisoner, dt, day)
{
    let seconds = prisoner.boss?.lungeSeconds ?? cast.kinds.assassin.lungeSeconds;

    if (day.run.stage >= 4)
    {
        seconds *= dracula.stages.lungeTimes;
    }

    prisoner.lunge = Math.min(1, prisoner.lunge + dt / seconds);

    return prisoner.lunge >= 1 ? [ 'strike' ] : [];
}

// A PERFECT KILL: he is lunging and has come at least feel.json "perfect" "from" of the way
// to the desk (his blade about to land) when the stake takes him. Ask before he is impaled.
export function isPerfectKill (prisoner)
{
    return prisoner.state === 'lunging' && prisoner.lunge >= feel.perfect.from;
}
