// Plays thousands of reigns with a simple strategy, to see how hard the game is.
// Run it with:  npm run sim
// (or:  npm run sim -- 5000   to play 5,000 reigns instead of 2,000)
//
// It uses the real game rules (the same code the game runs): making prisoners, Grip,
// combos, scoring, relics and spared prisoners coming back. Only the player is pretend.
//
// The pretend player ("a decent player on a first try"):
//   - takes THINK_SECONDS to judge each prisoner, plus ANIMATION_SECONDS for the walk-in,
//     the verdict animation and the GUILTY / INNOCENT stamp (the sun never stops).
//     The day ends at sunset or after prisonersPerDay prisoners (court.json), whichever is first.
//   - impales every valuable prisoner (worth VALUABLE or more), guilty or not
//   - fines the cheap ones (they pay gold and walk free), but reads their evidence first: spots a guilty prisoner's
//     broken rule SPOT_CHANCE of the time (always, with the Golden Cup), and wrongly thinks
//     an innocent is guilty FALSE_ALARM of the time. A cheap one who looks guilty is jailed
//     while cells last, then impaled.
//   - never fines 2 in a row (a fine counts as a spare, and 2 in a row cost Grip): the
//     second one is impaled instead
//   - never impales someone carrying a dragon token (spares them)
//   - at THE FEAST, buys the dearest relic it can afford while a ring is free; never rerolls
//
// It prints, for each day: how many reigns got there, how many beat that night's army,
// and how the others ended (the army broke through, or the nobles overthrew Vlad).
import { createServer } from 'vite';

// ---------------------------------------------------------------- The pretend player

const REIGNS = Number(process.argv[2]) || 2000;
const THINK_SECONDS = [ 7, 11 ];  // each prisoner takes between these many seconds to judge
const ANIMATION_SECONDS = 2.5;    // walk-in + verdict animation + stamp, measured in the game
const SPOT_CHANCE = 0.85;         // chance to spot a guilty prisoner's broken rule (if the card is showing)
const FALSE_ALARM = 0.08;         // chance to think an innocent prisoner is guilty
const VALUABLE = 25;              // worth this much or more: impale (Saxon merchant and up)

// ---------------------------------------------------------------- The game rules

// The game code imports JSON the way Vite allows, which plain Node can't, so Vite loads it.
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const load = (path) => vite.ssrLoadModule(path);

const { newRun, makeStake } = await load('/src/court/newRun.js');
const { makePrisoner, countsAsInnocent } = await load('/src/court/makePrisoner.js');
const { gripForVerdict, changeGripBy } = await load('/src/court/grip.js');
const { bloodlustAfterVerdict, bannerAt, rememberBanner, bloodlustSteps } = await load('/src/court/bloodlust.js');
const { fineFor, goldAfterSiege } = await load('/src/gold/gold.js');
const { newFeast, priceOf, canAfford, buy } = await load('/src/feast/feast.js');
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

// Does the pretend player think this prisoner is guilty?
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

// The pretend player's verdict for one prisoner.
//   day: { spareRun, cellsUsed } for today so far
function choose (run, prisoner, day)
{
    // A dragon token is easy to see: the player never stakes a sworn man on purpose.
    if (prisoner.sworn)
    {
        return 'spare';
    }

    // Valuable ones go on a stake, guilty or not.
    if (prisoner.chips >= VALUABLE)
    {
        return 'impale';
    }

    // Cheap ones who look guilty: jail them (so they never betray you), or stake them once the cells are full.
    if (looksGuilty(run, prisoner))
    {
        return day.cellsUsed < rules.jailCellsPerDay ? 'jail' : 'impale';
    }

    // Cheap ones who look innocent are fined, but never 2 in a row (Vlad would look weak).
    const secondSpare = (day.spareRun + 1) % rules.grip.sparedInARow === 0;
    return secondSpare ? 'impale' : 'fine';
}

// ---------------------------------------------------------------- One day

// Plays one day in court. Returns false if the nobles overthrew Vlad.
function playCourt (run, day)
{
    let timeLeft = rules.dayLengthSeconds + sumOfEffects(run, 'extraDaySeconds', 'seconds');

    for (let number = 1; number <= rules.prisonersPerDay; number++)
    {
        const prisoner = makePrisoner(prisonerData, rules, run.day, hiddenCardsToday(run));
        const think = between(THINK_SECONDS[0], THINK_SECONDS[1]);

        // The sun sets while this prisoner is at the desk: they are sent away.
        const verdict = think > timeLeft ? 'sunset' : choose(run, prisoner, day);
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
function playSiege (run, day)
{
    const army = armies[run.day - 1];
    const resolve = tonightsResolve(run, army);
    const bonusSteps = siegeStepsToday(run).concat(bloodlustSteps(run));
    const plan = scoreSiege(run.stakes, day.verdicts, comboData.combos, siegeRules, ownedRelics(run), bonusSteps, run.bloodlust);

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

    // THE FEAST: the dearest relic on the table that Vlad can afford, while a ring is free.
    const feast = newFeast(run);
    const affordable = feast.wares.filter((relic) => canAfford(run, relic));
    affordable.sort((a, b) => priceOf(b) - priceOf(a));

    if (affordable.length > 0 && !ringsAreFull(run))
    {
        buy(run, feast, affordable[0]);
    }

    return 'won';
}

// Plays one whole reign. Returns { lastDay, ending }: the day it ended on, and how
// ('army', 'grip', or 'won' for beating the last army).
function playReign ()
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
        goldAtDawn[run.day] += run.gold;
        ringsAtDawn[run.day] += run.relics.length;

        const day = { verdicts: [], spareRun: 0, cellsUsed: 0 };
        run.bloodlustBanners = []; // banners reached today (the streak itself carries over)

        if (!playCourt(run, day))
        {
            return { lastDay: run.day, ending: 'grip' };
        }

        const result = playSiege(run, day);
        if (result !== 'won')
        {
            return { lastDay: run.day, ending: result };
        }
    }

    return { lastDay: armies.length, ending: 'won' };
}

// ---------------------------------------------------------------- Play and print

const reached = new Array(armies.length + 2).fill(0); // reached[d]: reigns that started day d
const lostToArmy = new Array(armies.length + 2).fill(0);
const lostToGrip = new Array(armies.length + 2).fill(0);
const goldAtDawn = new Array(armies.length + 2).fill(0);  // gold held at dawn, added up over all reigns
const ringsAtDawn = new Array(armies.length + 2).fill(0); // relics worn at dawn, added up

for (let i = 0; i < REIGNS; i++)
{
    const { lastDay, ending } = playReign();

    for (let d = 1; d <= lastDay; d++)
    {
        reached[d] += 1;
    }
    if (ending === 'army')
    {
        lostToArmy[lastDay] += 1;
    }
    else if (ending === 'grip')
    {
        lostToGrip[lastDay] += 1;
    }
}

const average = (total, count) => (count === 0 ? '-' : (total / count).toFixed(1));
const percent = (part, whole) => (whole === 0 ? '   -' : `${Math.round(100 * part / whole)}%`.padStart(4));

console.log(`${REIGNS} reigns. "Won" = beat that night's army, out of the reigns that reached the day.`);
console.log('DAY  STRENGTH  REACHED  WON   ARMY  OVERTHROWN  GOLD  RINGS   (GOLD, RINGS: average at dawn)');

armies.forEach((army, index) =>
{
    const d = index + 1;
    const won = reached[d] - lostToArmy[d] - lostToGrip[d];

    console.log(
        String(d).padStart(3),
        String(army.resolve).padStart(9),
        percent(reached[d], REIGNS).padStart(8),
        percent(won, reached[d]).padStart(5),
        String(lostToArmy[d]).padStart(6),
        String(lostToGrip[d]).padStart(11),
        average(goldAtDawn[d], reached[d]).padStart(5),
        average(ringsAtDawn[d], reached[d]).padStart(6)
    );
});

const allWon = reached[armies.length] - lostToArmy[armies.length] - lostToGrip[armies.length];
console.log(`Reached day 6: ${percent(reached[6], REIGNS).trim()}.  Beat day 12: ${percent(allWon, REIGNS).trim()} (${allWon} reigns).`);
