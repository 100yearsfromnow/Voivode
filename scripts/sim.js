// npm run sim
//
// Plays many runs with pretend players, using the real game rules (src/game/), and
// prints how long they survive and how far Vlad gets into Dracula. Use it after changing
// numbers in cast.json, days.json, army.json, dracula.json, feel.json, effects.json "impale" or rings.json.
//
// The pretend players see a prisoner, take a moment to react, then swipe. They watch one
// thing at a time, most urgent first: a lunging assassin, then one pulling a dagger, a
// runner, then whoever kneels longest. They drink the chalice when it is full and pick a
// random ring after each day. Some hold their swipe on a lunging assassin for a PERFECT
// KILL (feel.json "perfect"): the better the player, the more often and the surer.
//
//   NOVICE   slow, and gets the messenger and the bribers wrong quite often
//   AVERAGE  an ordinary player (target: survives about 5-8 days, reaches stage 3 or 4)
//   SHARP    quick and careful (target: 15+ days, DRACULA around day 10)
//
// npm run sim -- 500   plays 500 runs each (the default is 1000).
import { createServer } from 'vite';

const RUNS = Number(process.argv[2]) || 1000;
const LAST_DAY = 30;  // a run that gets this far stops counting
const TICK = 1 / 30;  // steps of game time (the game itself runs at 60 frames a second)

// reaction: seconds from seeing something new to starting the swipe
// swipeGap: seconds between two swipes
// slipMessenger: chance to impale the messenger anyway; slipAside: chance to send away a
//   kneeler by mistake; miss: chance a swipe goes wide; takeGold: chance to take a bribe;
// drinkDelay: seconds before tapping a full chalice; lapse: chance of not noticing something
//   new at once (looking elsewhere), for lapseSeconds
// perfect: 'tries' is the chance to hold the swipe on a lunging assassin for a PERFECT KILL;
//   then they swipe once his lunge reaches a value picked from 'aim' (0..1; past 1 is too
//   late: his blade lands first)
const PLAYERS = {
    NOVICE: { reaction: [ 0.55, 1.1 ], swipeGap: [ 0.3, 0.55 ], slipMessenger: 0.25, slipAside: 0.04, miss: 0.1, takeGold: 0.5, drinkDelay: 2.5, lapse: 0.12, lapseSeconds: [ 0.6, 1.8 ], perfect: { tries: 0.1, aim: [ 0.7, 1.02 ] } },
    AVERAGE: { reaction: [ 0.38, 0.8 ], swipeGap: [ 0.22, 0.4 ], slipMessenger: 0.14, slipAside: 0.02, miss: 0.06, takeGold: 0.6, drinkDelay: 1.5, lapse: 0.08, lapseSeconds: [ 0.5, 1.4 ], perfect: { tries: 0.3, aim: [ 0.76, 0.98 ] } },
    SHARP: { reaction: [ 0.22, 0.45 ], swipeGap: [ 0.15, 0.25 ], slipMessenger: 0.03, slipAside: 0.005, miss: 0.02, takeGold: 0.7, drinkDelay: 0.6, lapse: 0.03, lapseSeconds: [ 0.3, 0.8 ], perfect: { tries: 0.6, aim: [ 0.8, 0.94 ] } }
};

// The game code imports JSON the way Vite allows, which plain Node can't, so Vite loads it.
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const load = (path) => vite.ssrLoadModule(path);
const { newRun, ringOffer, spendCoinsOnPicks } = await load('/src/game/run.js');
const { newDay, updateDay, swipeUp, swipeAside, drink } = await load('/src/game/day.js');
const { isAlive } = await load('/src/game/prisoner.js');
const { newLegend, plantReign, ranksWon } = await load('/src/game/legend.js');
const { bossFor } = await load('/src/game/boss.js');
const { default: legendData } = await load('/src/data/legend.json');
const { default: daysData } = await load('/src/data/days.json');
await vite.close();

const between = ([ low, high ]) => low + Math.random() * (high - low);

// How urgent a prisoner is to the player: lower = deal with first.
function urgency (prisoner)
{
    if (prisoner.state === 'lunging') return 0 - prisoner.lunge;
    if (prisoner.state === 'drawing' || prisoner.state === 'glint') return 1;
    if (prisoner.state === 'bolting') return 2;
    return 3;
}

// What the player does to this prisoner: 'up', 'aside' or 'wait'.
function decide (player, prisoner, mind)
{
    // An assassin with his dagger out: take him at once (aim 0), or hold the swipe for a
    // PERFECT KILL, letting him draw and spring, until his lunge reaches the aim.
    if ([ 'drawing', 'glint', 'lunging' ].includes(prisoner.state) && prisoner.kind !== 'boss')
    {
        const key = `perfect:${prisoner.id}`;
        if (!mind.has(key)) mind.set(key, Math.random() < player.perfect.tries ? between(player.perfect.aim) : 0);
        const aim = mind.get(key);
        return aim === 0 || (prisoner.state === 'lunging' && prisoner.lunge >= aim) ? 'up' : 'wait';
    }

    if ([ 'drawing', 'glint', 'lunging', 'bolting' ].includes(prisoner.state) || prisoner.kind === 'boss') return 'up';

    if (!mind.has(prisoner.id))
    {
        let choice = 'up';

        if (prisoner.kind === 'messenger' || prisoner.kind === 'civilian') choice = Math.random() < player.slipMessenger ? 'up' : 'aside';
        else if (prisoner.kind === 'briber') choice = Math.random() < player.takeGold ? 'aside' : 'up';
        else if (Math.random() < player.slipAside) choice = 'aside';

        mind.set(prisoner.id, choice);
    }

    return mind.get(prisoner.id);
}

// Plays one day. Returns 'sunset', 'assassin' or 'army'.
function playDay (run, player)
{
    const day = newDay(run);
    const seenAt = new Map();   // 'id:state' -> when the player has taken it in
    const mind = new Map();     // prisoner id -> what the player decided
    let nextSwipe = 0;
    let drinkAt = null;

    while (!day.over)
    {
        updateDay(day, TICK);
        const now = day.clock;

        // Taking in what is new.
        day.prisoners.filter(isAlive).forEach((p) =>
        {
            const key = `${p.id}:${p.state === 'arriving' ? 'kneeling' : p.state}`;
            if (!seenAt.has(key)) seenAt.set(key, now + between(player.reaction) + (Math.random() < player.lapse ? between(player.lapseSeconds) : 0));
        });

        // Drinking.
        if (run.chalice >= 1 && day.frenzyLeft <= 0)
        {
            drinkAt = drinkAt ?? now + player.drinkDelay;
            if (now >= drinkAt) { drink(day); drinkAt = null; }
        }

        if (now < nextSwipe) continue;

        // In a frenzy any swipe up gets them all.
        if (day.frenzyLeft > 0 && day.prisoners.some((p) => isAlive(p) && p.kind !== 'messenger' && p.kind !== 'civilian'))
        {
            swipeUp(day, 180);
            nextSwipe = now + between(player.swipeGap);
            continue;
        }

        const ready = day.prisoners.filter((p) =>
        {
            const key = `${p.id}:${p.state === 'arriving' ? 'kneeling' : p.state}`;
            return isAlive(p) && seenAt.get(key) <= now && decide(player, p, mind) !== 'wait';
        });

        if (ready.length === 0) continue;

        ready.sort((a, b) => urgency(a) - urgency(b));
        const target = ready[0];
        const choice = decide(player, target, mind);
        const aim = Math.random() < player.miss ? target.x + 150 : target.x;

        if (choice === 'up') swipeUp(day, aim);
        else swipeAside(day, aim, target.x < 180 ? -1 : 1);

        if (choice === 'aside') mind.set(target.id, 'wait');
        nextSwipe = now + between(player.swipeGap);
    }

    return day.over;
}

// Plays one run to the end. Returns { days, stage, draculaDay, cause, impaled, perfects }.
// With a `legend` (the lifetime forest) the run gets its boons and feeds the forest.
function playRun (player, legend = null)
{
    const run = newRun(legend);

    while (run.day <= LAST_DAY)
    {
        const end = playDay(run, player);

        if (legend) plantReign(legend, run, end === 'sunset');

        if (end !== 'sunset')
        {
            return { days: run.day - 1, stage: run.stage, draculaDay: run.stageDays[5] ?? null, cause: end, impaled: run.impaled, perfects: run.perfects, stageDays: run.stageDays, slain: run.bossesSlain ?? [], diedTo: bossFor(run.day)?.id ?? null };
        }

        const picks = spendCoinsOnPicks(run);
        for (let i = 0; i < picks; i++)
        {
            const offer = ringOffer(run);
            if (offer.length > 0) run.rings.push(offer[Math.floor(Math.random() * offer.length)].id);
        }

        run.day += 1;
    }

    return { days: LAST_DAY, stage: run.stage, draculaDay: run.stageDays[5] ?? null, cause: 'lasted', impaled: run.impaled, perfects: run.perfects, stageDays: run.stageDays, slain: run.bossesSlain ?? [], diedTo: null };
}

const median = (list) => { const s = [ ...list ].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const share = (count) => `${Math.round(100 * count / RUNS)}%`.padStart(4);

console.log(`\n${RUNS} runs for each pretend player.\n`);
console.log('PLAYER   | DAYS survived: median  avg | reach day 6  day 15 | STAGE at end: 1   2   3   4   5 | DRACULA by day (median) | died to: assassin army');

Object.entries(PLAYERS).forEach(([ name, player ]) =>
{
    const results = Array.from({ length: RUNS }, () => playRun(player));
    const days = results.map((r) => r.days);
    const stages = [ 1, 2, 3, 4, 5 ].map((s) => share(results.filter((r) => r.stage === s).length));
    const draculaDays = results.map((r) => r.draculaDay).filter((d) => d !== null);
    const avg = (days.reduce((a, b) => a + b, 0) / RUNS).toFixed(1);

    console.log(
        `${name.padEnd(8)} | ${String(median(days)).padStart(20)} ${avg.padStart(4)} |` +
        ` ${share(results.filter((r) => r.days >= 5).length).padStart(11)} ${share(results.filter((r) => r.days >= 14).length).padStart(6)} |` +
        `              ${stages.join('')} |` +
        ` ${String(median(draculaDays) ?? '-').padStart(10)} (${share(draculaDays.length)} get there) |` +
        ` ${share(results.filter((r) => r.cause === 'assassin').length).padStart(16)} ${share(results.filter((r) => r.cause === 'army').length)}`
    );
    const stageDay = (s) => median(results.map((r) => r.stageDays[s]).filter(Boolean)) ?? '-';
    console.log(`         | impaled a day: ${(results.reduce((a, r) => a + r.impaled, 0) / Math.max(1, days.reduce((a, b) => a + b + 1, 0))).toFixed(1)}` +
        ` | median day each stage is reached: 2 on ${stageDay(2)}, 3 on ${stageDay(3)}, 4 on ${stageDay(4)}, 5 on ${stageDay(5)}` +
        ` | PERFECT KILLS a run: ${(results.reduce((a, r) => a + r.perfects, 0) / RUNS).toFixed(1)}`);
    // Boss days (bosses.json): of the runs that reached each boss, how many slew him.
    const bossLine = [ 5, 10, 15, 20 ].map((d) =>
    {
        const id = bossFor(d).id;
        const faced = results.filter((r) => r.days >= d - 1);
        const won = faced.filter((r) => r.slain.includes(id)).length;
        return `${id} ${faced.length ? Math.round(100 * won / faced.length) + '%' : '-'} of ${share(faced.length).trim()}`;
    });
    console.log(`         | bosses slain, of the runs that met them: ${bossLine.join(', ')}`);
});

console.log('\nDays survived = days won before the fall. "reach day 6" = survived 5+ days; "day 15" = 14+.');

// ---------------------------------------------------------------- The lifetime forest
// Each pretend player plays reign after reign with the Forest of the Impaled carried over
// (src/game/legend.js), until the forest is complete or LIFETIME_REIGNS have been played.
// Shown: in which reign each Rank of the Dragon is won (median of 30 lifetimes), the
// minutes of play that takes (days only, 'daySeconds' each), and how long the reigns get.
const LIFETIMES = 30;
const LIFETIME_REIGNS = 150;
const shown = legendData.ranks.filter((rank, i) => [ 0, 1, 3, 5, 7, 9 ].includes(i) || rank.boon === 'ending');

console.log(`\nTHE LIFETIME FOREST (${LIFETIMES} lifetimes each): the reign in which each rank is won (median), minutes of play to get there`);
console.log('PLAYER   | ' + shown.map((rank) => String(rank.at).padStart(12)).join('') + ' | days a reign: first 5  reigns 20-25');

Object.entries(PLAYERS).forEach(([ name, player ]) =>
{
    const reached = shown.map(() => []);
    const minutes = shown.map(() => []);
    const early = [], late = [];

    for (let life = 0; life < LIFETIMES; life++)
    {
        const legend = newLegend();
        let seconds = 0;

        for (let reign = 1; reign <= LIFETIME_REIGNS && !legend.ended; reign++)
        {
            const result = playRun(player, legend);
            seconds += (result.days + 1) * daysData.daySeconds;
            if (reign <= 5) early.push(result.days);
            if (reign >= 20 && reign <= 25) late.push(result.days);

            shown.forEach((rank, i) =>
            {
                if (legend.forest >= rank.at && reached[i].length === life) { reached[i].push(reign); minutes[i].push(seconds / 60); }
            });
        }
    }

    const cell = (i) => reached[i].length < LIFETIMES / 2 ? '-' : `${median(reached[i])} (${Math.round(median(minutes[i]))}m)`;
    const mean = (list) => (list.reduce((a, b) => a + b, 0) / Math.max(1, list.length)).toFixed(1);
    console.log(`${name.padEnd(8)} | ` + shown.map((rank, i) => cell(i).padStart(12)).join('') + ` | ${mean(early).padStart(19)} ${mean(late).padStart(12)}`);
});
console.log('A dash: fewer than half the lifetimes got there in ' + LIFETIME_REIGNS + ' reigns.');
