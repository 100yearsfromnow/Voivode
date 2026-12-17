// The Forest of the Impaled, which lasts forever (numbers in src/data/legend.json).
//
// Every stake from every reign stays on the hill: the count is saved in the browser, so
// dying no longer wipes everything. Each reign feeds the forest; when the forest passes a
// Rank of the Dragon, Vlad keeps that rank's boon in every reign after it. At 20,000 the
// forest is complete: the Sultan turns back (the true ending).
//
// The rules here are plain functions on plain objects, so `npm run sim` can play many
// reigns in a row with them. Only loadLegend() and saveLegend() touch the browser.
import legendData from '../data/legend.json';

// ---------------------------------------------------------------- The saved forest

// A copy kept in memory too, for browsers that block localStorage (some private modes).
let inMemory = null;

// A fresh legend: nothing planted yet.
export function newLegend ()
{
    return { forest: 0, reigns: 0, bestDay: 0, ended: false };
}

// The lifetime forest saved in this browser (or a fresh one).
export function loadLegend ()
{
    if (inMemory) return inMemory;

    inMemory = newLegend();

    try
    {
        const saved = JSON.parse(localStorage.getItem(legendData.saveKey) ?? 'null');
        if (saved && Number.isFinite(saved.forest)) inMemory = { ...inMemory, ...saved };
    }
    catch (error)
    {
        // Nothing saved, or the browser won't let us read it: start a fresh forest.
    }

    return inMemory;
}

// Saves the legend. If the browser can't save, it still lasts until the page closes.
export function saveLegend (legend)
{
    inMemory = legend;

    try
    {
        localStorage.setItem(legendData.saveKey, JSON.stringify(legend));
    }
    catch (error)
    {
        // Can't save to the browser.
    }
}

// ---------------------------------------------------------------- Ranks and boons

// Every rank won once the forest holds `forest` stakes.
export function ranksWon (forest)
{
    return legendData.ranks.filter((rank) => forest >= rank.at);
}

// The next rank to win (null once the forest is complete).
export function nextRank (forest)
{
    return legendData.ranks.find((rank) => forest < rank.at) ?? null;
}

// The ranks passed while the forest grew from `before` to `after` (to celebrate them).
export function ranksPassed (before, after)
{
    return legendData.ranks.filter((rank) => before < rank.at && after >= rank.at);
}

// All the boons won, added up into one object the rules read:
//   armyStart     how much further away the army starts each day
//   chaliceStart  how much fuller the chalice starts the reign
//   coins         coins on the desk at the start (3 coins = one more ring pick)
//   rings         rings worn from the start
//   knock         impalings knock the army back this many times as far
//   frenzySeconds seconds added to every frenzy
//   creep         the army creeps this many times as fast
//   forgiveEscape escapes forgiven each day
export function boonsFor (forest)
{
    const boons = { armyStart: 0, chaliceStart: 0, coins: 0, rings: 0, knock: 1, frenzySeconds: 0, creep: 1, forgiveEscape: 0 };

    ranksWon(forest).forEach((rank) =>
    {
        if (rank.boon === 'knock' || rank.boon === 'creep') boons[rank.boon] *= rank.amount;
        else if (rank.boon in boons) boons[rank.boon] += rank.amount;
    });

    return boons;
}

// A boon of the run, or its "no boon" value for a run without a legend (the sim's default).
export function boon (run, name)
{
    const none = { knock: 1, creep: 1 };
    return run.boons?.[name] ?? none[name] ?? 0;
}

// ---------------------------------------------------------------- Feeding the forest

// How many captured enemy soldiers are impaled at the sunset of day `number`.
export function captivesFor (number)
{
    return legendData.captivesPerDay * number;
}

// Plants this reign's new stakes in the lifetime forest: every impaling not planted yet,
// the soldiers of every boss slain (src/game/boss.js),
// plus the captives of the day if he survived it (`survived`). Called at every sunset and
// once more when he falls, so nothing is lost if the game is closed mid-reign. Safe to
// call twice: the run remembers what it has already planted. Returns how many were planted.
export function plantReign (legend, run, survived)
{
    let planted = run.forest - (run.plantedForest ?? 0) + (run.bossStakes ?? 0) - (run.plantedBoss ?? 0);
    run.plantedForest = run.forest;
    run.plantedBoss = run.bossStakes ?? 0;

    if (survived && (run.plantedDay ?? 0) < run.day)
    {
        const captives = captivesFor(run.day);
        run.captives = (run.captives ?? 0) + captives;
        run.plantedDay = run.day;
        planted += captives;
    }

    legend.forest = Math.min(legendData.goal, legend.forest + planted);
    legend.bestDay = Math.max(legend.bestDay, survived ? run.day : run.day - 1);
    if (legend.forest >= legendData.goal) legend.ended = true;

    return planted;
}

// Counts one more reign (when he falls).
export function endReign (legend)
{
    legend.reigns += 1;
}
