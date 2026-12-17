// Boss days (numbers and words in src/data/bosses.json): every 5th day a great enemy of
// 1462 is dragged before Vlad: the Sultan's envoys, Hamza Pasha, his brother Radu, the
// Sultan himself. He needs many swipes; a hit while he draws or lunges staggers him; his
// men keep coming while he lives; and the sun won't set until he is on a stake.
//
// Plain rules, no drawing: src/game/day.js calls these, and `npm run sim` plays them too.
import bossData from '../data/bosses.json';
import days from '../data/days.json';
import { inRange } from './random.js';
import { setState } from './prisoner.js';

// The boss of day `number`, or null on an ordinary day. After the last boss the list
// starts again, each round tougher.
export function bossFor (number)
{
    if (number % bossData.every !== 0) return null;

    const index = number / bossData.every - 1;
    const round = Math.floor(index / bossData.bosses.length);
    const boss = bossData.bosses[index % bossData.bosses.length];

    return { ...boss, hits: boss.hits + round * bossData.hitsPerRound, round };
}

// Today's boss fight, kept on the day: 'waiting' (not here yet), 'here', or 'slain'.
export function newBossFight (number)
{
    const boss = bossFor(number);
    return boss ? { boss, state: 'waiting', left: boss.count } : null;
}

// True while the boss still stands between Vlad and the sunset.
export function bossAlive (day)
{
    return Boolean(day.fight) && day.fight.state !== 'slain';
}

// True once it is time for him and the court is clear for his entrance.
export function bossDue (day)
{
    const fight = day.fight;
    return fight?.state === 'waiting' && day.time >= fight.boss.arriveAt && day.prisoners.length === 0;
}

// Where the boss (or the envoys) kneel: the middle, or all three places.
export function bossPlaces (day)
{
    return days.places[String(day.fight.boss.count)] ?? days.places['1'];
}

// The 'storyCase' the prisoner maker reads: his painted character, name and line.
export function bossCase (day)
{
    const b = day.fight.boss;
    return { id: null, kind: 'boss', type: b.type, name: b.name, line: b.line };
}

// Fits a freshly made prisoner out as the boss.
export function makeBoss (prisoner, day)
{
    const b = day.fight.boss;
    prisoner.boss = b;
    prisoner.hitsLeft = b.hits;
    prisoner.hitsMax = b.hits;
    prisoner.noble = true;
    day.fight.state = 'here';
    return prisoner;
}

// How long he kneels before he draws his dagger.
export function bossDrawWait (prisoner)
{
    return inRange(prisoner.boss.drawAfter);
}

// A swipe up landed on him but he still stands. A hit while he draws or lunges throws him
// back onto his knees. Returns true if a man of his should rush in now.
export function hitBoss (prisoner)
{
    prisoner.hitsLeft -= 1;

    if ([ 'drawing', 'lunging' ].includes(prisoner.state))
    {
        prisoner.lunge = 0;
        setState(prisoner, 'kneeling', bossDrawWait(prisoner));
    }

    return prisoner.boss.escortOnHit;
}

// One of them is on a stake. Returns true when that was the last: the boss is slain.
export function bossDown (day)
{
    day.fight.left -= 1;

    if (day.fight.left > 0) return false;

    day.fight.state = 'slain';
    return true;
}

// The kinds his men come as while he lives (null: nobody else comes).
export function escortMix (day)
{
    return day.fight?.state === 'here' ? day.fight.boss.escorts : undefined;
}
