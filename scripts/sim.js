// Plays thousands of reigns with three simple strategies, to see how hard the game is.
// Run it with:  npm run sim
// (or:  npm run sim -- 5000   to play 5,000 reigns per strategy instead of 2,000)
//
// It uses the real game rules (the same code the game runs): making prisoners, Grip,
// stakes, combos, scoring, relics, the Feast and spared prisoners coming back. Only the player is pretend.
//
// Every pretend player ("a decent player on a first try"):
//   - takes THINK_SECONDS to judge each prisoner, plus ANIMATION_SECONDS for the walk-in,
//     the verdict animation and the GUILTY / INNOCENT stamp (the sun never stops).
//     The day ends at sunset or after prisonersPerDay prisoners (court.json), whichever is first.
//   - can only impale while stakes are left (court.json stakesPerDay, the Forest Axe, bought stakes)
//   - reads a prisoner's evidence when it matters: spots a guilty prisoner's broken rule
//     SPOT_CHANCE of the time (always, with the Golden Cup), and wrongly thinks an innocent
//     is guilty FALSE_ALARM of the time
//   - never impales someone carrying a dragon token (spares them)
//   - at THE FEAST, buys the dearest relic it can afford while a ring is free, then extra
//     stakes with the gold left over; never rerolls
//
// The three strategies (see STRATEGIES below):
//   CAREFUL  reads the clues: impales those who look guilty, fines those who look innocent
//   GREEDY   impales the valuable ones (worth VALUABLE or more), guilty or not
//   BUTCHER  impales everyone while stakes last
//
// For each strategy it prints, for each day: how many reigns got there, how many beat that
// night's army, and how the others ended (the army broke through, or the nobles overthrew Vlad).
import { createServer } from 'vite';

// ---------------------------------------------------------------- The pretend players

const REIGNS = Number(process.argv[2]) || 2000;
const THINK_SECONDS = [ 7, 11 ];  // each prisoner takes between these many seconds to judge
const ANIMATION_SECONDS = 2.5;    // walk-in + verdict animation + stamp, measured in the game
const SPOT_CHANCE = 0.85;         // chance to spot a guilty prisoner's broken rule (if the card is showing)
const FALSE_ALARM = 0.08;         // chance to think an innocent prisoner is guilty
const VALUABLE = 50;              // GREEDY impales those worth this much or more (Noble and up: the top half)

// ---------------------------------------------------------------- The game rules

// The game code imports JSON the way Vite allows, which plain Node can't, so Vite loads it.
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const load = (path) => vite.ssrLoadModule(path);

const { newRun, makeStake } = await load('/src/court/newRun.js');
const { makePrisoner, countsAsInnocent } = await load('/src/court/makePrisoner.js');
const { gripForVerdict, changeGripBy } = await load('/src/court/grip.js');
const { bloodlustAfterVerdict, bannerAt, rememberBanner, bloodlustSteps } = await load('/src/court/bloodlust.js');
const { fineFor, goldAfterSiege } = await load('/src/gold/gold.js');
const { newFeast, priceOf, canAfford, buy, canBuyStake, buyStake } = await load('/src/feast/feast.js');
const { fillStakes, canImpale, useStake, stakesLeft } = await load('/src/court/stakes.js');
const { readDawnNews, recordSpare, tonightsResolve, siegeStepsToday, hiddenCardsToday } = await load('/src/consequences/consequences.js');
const { scoreSiege, rotStakes } = await load('/src/siege/scoreSiege.js');
const { gripAfterSiege } = await load('/src/siege/siegeGrip.js');
const { ownedRelics, ownedEffects, sumOfEffects, ringsAreFull } = await load('/src/relics/relics.js');
const prisonerData = (await load('/src/data/prisoners.json')).default;
const rules = (await load('/src/data/court.json')).default;
const armies = (await load('/src/data/armies.json')).default.armies;
const comboData = (await load('/src/data/combos.json')).default;
const siegeRules = (await load('/src/data/siege.json')).default;
await vite.close();

// A random number between low and high.
function between (low, high)
{
    return low + Math.random() * (high - low);
}

// Does the pretend player think this prisoner is guilty (from the evidence)?
function looksGuilty (run, prisoner)
{
    const cardShowing = prisoner.tellIndex !== null && prisoner.tellIndex !== undefined;
    const hasCup = ownedEffects(run, 'tellBorder').length > 0;

    if (prisoner.guilty && cardShowing)
    {
        return hasCup || Math.random() < SPOT_CHANCE;
    }

    return Math.random() < FALSE_ALARM;
}

// True if one more spare (or fine) now would be the 2nd in a row, which costs Grip.
function wouldLookWeak (day)
{
    return (day.spareRun + 1) % rules.grip.sparedInARow === 0;
}

// What to do with a prisoner Vlad doesn't want on a stake: fine them, but never twice in a
// row (that looks weak): then jail them while cells last, or impale them if a stake is left.
function letOff (run, day)
{
    if (!wouldLookWeak(day))
    {
        return 'fine';
    }
    if (day.cellsUsed < rules.jailCellsPerDay)
    {
        return 'jail';
    }
    return canImpale(run) ? 'impale' : 'fine';
}

// A prisoner who looks guilty but can't go on a stake: jail them (so they never betray), else fine.
function lockUp (run, day)
{
    return day.cellsUsed < rules.jailCellsPerDay ? 'jail' : letOff(run, day);
}

// The three strategies. Each gives the verdict for one prisoner.
//   day: { spareRun, cellsUsed, prisonersLeft } for today so far
const STRATEGIES = {
    // Reads the clues: stakes for those who look guilty, fines for those who look innocent.
    CAREFUL: (run, prisoner, day) =>
    {
        if (looksGuilty(run, prisoner))
        {
            return canImpale(run) ? 'impale' : lockUp(run, day);
        }
        return letOff(run, day);
    },

    // Impales the most valuable ones, guilty or not: the top half (worth VALUABLE or more),
    // and anyone at all once there are as many stakes left as prisoners it can still judge
    // today (an unused stake is wasted). Cheap ones who look guilty are jailed.
    GREEDY: (run, prisoner, day) =>
    {
        const stakeWouldBeWasted = stakesLeft(run) >= day.prisonersLeft;

        if ((prisoner.chips >= VALUABLE || stakeWouldBeWasted) && canImpale(run))
        {
            return 'impale';
        }
        if (looksGuilty(run, prisoner))
        {
            return lockUp(run, day);
        }
        return letOff(run, day);
    },

    // Impales everyone while stakes last; after that, jails, then fines.
    BUTCHER: (run, prisoner, day) =>
    {
        if (canImpale(run))
        {
            return 'impale';
        }
        return lockUp(run, day);
    }
};

// The pretend player's verdict: a dragon token is easy to see, so a sworn man is always spared.
function choose (strategy, run, prisoner, day)
{
    return prisoner.sworn ? 'spare' : strategy(run, prisoner, day);
}

// ---------------------------------------------------------------- One day

// Plays one day in court. Returns false if the nobles overthrew Vlad.
function playCourt (strategy, run, day)
{
    let timeLeft = rules.dayLengthSeconds + sumOfEffects(run, 'extraDaySeconds', 'seconds');
    fillStakes(run); // dawn: the day's stakes

    for (let number = 1; number <= rules.prisonersPerDay; number++)
    {
        const prisoner = makePrisoner(prisonerData, rules, run.day, hiddenCardsToday(run));
        const think = between(THINK_SECONDS[0], THINK_SECONDS[1]);

        // How many prisoners (this one included) the player can still judge before sunset,
        // as far as they can tell from the queue and the sun.
        const perPrisoner = (THINK_SECONDS[0] + THINK_SECONDS[1]) / 2 + ANIMATION_SECONDS;
        day.prisonersLeft = Math.min(rules.prisonersPerDay - number + 1, Math.ceil(timeLeft / perPrisoner));

        // The sun sets while this prisoner is at the desk: they are sent away.
        const verdict = think > timeLeft ? 'sunset' : choose(strategy, run, prisoner, day);
        timeLeft -= think + ANIMATION_SECONDS;

        const innocent = countsAsInnocent(prisoner);
        day.verdicts.push({ verdict: verdict, type: prisoner.type, guilty: !innocent });

        // Bloodlust: impalings in a row (carries over between days). Banners give siege bonuses.
        run.bloodlust = bloodlustAfterVerdict(run.bloodlust, verdict);
        const banner = verdict === 'impale' ? bannerAt(run.bloodlust) : null;
        if (banner)
        {
            rememberBanner(run, banner);
        }

        const grip = gripForVerdict(day.spareRun, verdict, innocent);
        day.spareRun = grip.spareRun;
        run.grip = changeGripBy(run, run.grip, grip.change);

        if (verdict === 'spare' || verdict === 'sunset')
        {
            recordSpare(run, prisoner, run.day, verdict === 'sunset');
        }
        else if (verdict === 'fine')
        {
            run.gold += fineFor(prisoner);
            recordSpare(run, prisoner, run.day, false, true);
        }
        else if (verdict === 'jail')
        {
            day.cellsUsed += 1;
        }
        else
        {
            useStake(run);
            run.stakes.push(makeStake(prisoner, run.day));
        }

        if (run.grip <= 0)
        {
            return false;
        }
        // The sun set (while they were at the desk, or during the animation): the day is over.
        if (verdict === 'sunset' || timeLeft <= 0)
        {
            return true;
        }
    }

    // The queue is empty.
    return true;
}

// Plays the siege. Returns 'won', 'army' (the army broke through) or 'grip' (overthrown).
function playSiege (run, day, tally)
{
    const army = armies[run.day - 1];
    const resolve = tonightsResolve(run, army);
    const bonusSteps = siegeStepsToday(run).concat(bloodlustSteps(run));
    const plan = scoreSiege(run.stakes, day.verdicts, comboData.combos, siegeRules, ownedRelics(run), bonusSteps, run.bloodlust);

    if (run.day === 1)
    {
        tally.day1Scores.push(plan.score);
    }

    if (plan.score < resolve)
    {
        return 'army';
    }

    run.grip = changeGripBy(run, run.grip, gripAfterSiege(plan, resolve, run).change);
    run.stakes = rotStakes(run.stakes, siegeRules.rot);
    goldAfterSiege(run); // interest, and the Tax Collector

    if (run.grip <= 0)
    {
        return 'grip';
    }

    // THE FEAST: the dearest relic on the table that Vlad can afford, while a ring is free,
    // then extra stakes with what is left.
    const feast = newFeast(run);
    const affordable = feast.wares.filter((relic) => canAfford(run, relic));
    affordable.sort((a, b) => priceOf(b) - priceOf(a));

    if (affordable.length > 0 && !ringsAreFull(run))
    {
        buy(run, feast, affordable[0]);
    }
    while (canBuyStake(run, feast))
    {
        buyStake(run, feast);
    }

    return 'won';
}

// Plays one whole reign. Returns { lastDay, ending }: the day it ended on, and how
// ('army', 'grip', or 'won' for beating the last army).
function playReign (strategy, tally)
{
    const run = newRun();

    for (run.day = 1; run.day <= armies.length; run.day++)
    {
        readDawnNews(run); // spared prisoners come back
        if (run.grip <= 0)
        {
            return { lastDay: run.day, ending: 'grip' };
        }

        // For the GOLD and RINGS columns: what Vlad holds at the start of the day.
        tally.goldAtDawn[run.day] += run.gold;
        tally.ringsAtDawn[run.day] += run.relics.length;

        const day = { verdicts: [], spareRun: 0, cellsUsed: 0 };
        run.bloodlustBanners = []; // banners reached today (the streak itself carries over)

        if (!playCourt(strategy, run, day))
        {
            return { lastDay: run.day, ending: 'grip' };
        }

        const result = playSiege(run, day, tally);
        if (result !== 'won')
        {
            return { lastDay: run.day, ending: result };
        }
    }

    return { lastDay: armies.length, ending: 'won' };
}

// ---------------------------------------------------------------- Play and print

const average = (total, count) => (count === 0 ? '-' : (total / count).toFixed(1));
const percent = (part, whole) => (whole === 0 ? '   -' : `${Math.round(100 * part / whole)}%`.padStart(4));
const summary = [];

// Plays REIGNS reigns with one strategy and prints its table.
function playStrategy (name, strategy)
{
    const days = armies.length + 2;
    const tally = {
        reached: new Array(days).fill(0),     // reached[d]: reigns that started day d
        lostToArmy: new Array(days).fill(0),
        lostToGrip: new Array(days).fill(0),
        goldAtDawn: new Array(days).fill(0),  // gold held at dawn, added up over all reigns
        ringsAtDawn: new Array(days).fill(0), // relics worn at dawn, added up
        day1Scores: []                        // the day 1 siege score of every reign
    };

    for (let i = 0; i < REIGNS; i++)
    {
        const { lastDay, ending } = playReign(strategy, tally);

        for (let d = 1; d <= lastDay; d++)
        {
            tally.reached[d] += 1;
        }
        if (ending === 'army')
        {
            tally.lostToArmy[lastDay] += 1;
        }
        else if (ending === 'grip')
        {
            tally.lostToGrip[lastDay] += 1;
        }
    }

    console.log(`\n${name}: ${REIGNS} reigns. "Won" = beat that night's army, out of the reigns that reached the day.`);
    console.log('DAY  STRENGTH  REACHED  WON   ARMY  OVERTHROWN  GOLD  RINGS   (GOLD, RINGS: average at dawn)');

    armies.forEach((army, index) =>
    {
        const d = index + 1;
        const won = tally.reached[d] - tally.lostToArmy[d] - tally.lostToGrip[d];

        console.log(
            String(d).padStart(3),
            String(army.resolve).padStart(9),
            percent(tally.reached[d], REIGNS).padStart(8),
            percent(won, tally.reached[d]).padStart(5),
            String(tally.lostToArmy[d]).padStart(6),
            String(tally.lostToGrip[d]).padStart(11),
            average(tally.goldAtDawn[d], tally.reached[d]).padStart(5),
            average(tally.ringsAtDawn[d], tally.reached[d]).padStart(6)
        );
    });

    const last = armies.length;
    const allWon = tally.reached[last] - tally.lostToArmy[last] - tally.lostToGrip[last];
    const scores = tally.day1Scores.sort((a, b) => a - b);
    const median = scores[Math.floor(scores.length / 2)];

    summary.push({ name, day6: percent(tally.reached[6], REIGNS).trim(), sultan: percent(allWon, REIGNS).trim(), median });
}

Object.entries(STRATEGIES).forEach(([ name, strategy ]) => playStrategy(name, strategy));

console.log('\nSTRATEGY  REACHED DAY 6  BEAT THE SULTAN (DAY 12)  DAY 1 SCORE (MEDIAN)');
summary.forEach((row) =>
{
    console.log(row.name.padEnd(9), row.day6.padStart(13), row.sultan.padStart(25), String(row.median).padStart(21));
});
console.log('Targets: GREEDY reaches day 6 about 60%; BUTCHER does worse than GREEDY; under 10% beat the Sultan.');
