// One run: Vlad's reign from day 1 until he falls. It is a plain object that the scenes
// pass to each other ({ run }), and that `npm run sim` uses too.
import dracula from '../data/dracula.json';
import ringData from '../data/rings.json';
import { pickSome } from './random.js';
import { newPile } from './deadPile.js';
import { boonsFor } from './legend.js';

// A brand new run. `legend` is the lifetime Forest of the Impaled (src/game/legend.js):
// the boons of every Rank of the Dragon won so far are put on the run. Without one
// (the sim's ordinary runs) the run has no boons.
export function newRun (legend = null)
{
    const run = makeRun();
    run.legendStart = legend?.forest ?? 0;    // the lifetime forest when this reign began
    run.boons = boonsFor(run.legendStart);
    run.chalice = Math.min(0.95, run.chalice + run.boons.chaliceStart);
    run.coins += run.boons.coins;

    for (let i = 0; i < run.boons.rings; i++)
    {
        const offer = ringOffer(run);
        if (offer.length > 0) run.rings.push(offer[0].id);
    }

    return run;
}

// A run with no boons at all.
function makeRun ()
{
    return {
        day: 1,
        stage: 1,                           // 1 PRINCE ... 5 DRACULA (see dracula.json "stages")
        chalice: dracula.chalice.start,     // 0 = empty, 1 = full
        rings: [],                          // ring ids, in the order he put them on
        coins: 0,                           // the honest bribers' gold on the desk
        impaled: 0,                         // everyone impaled this run
        perfects: 0,                        // PERFECT KILLS this run (feel.json "perfect")
        deadPile: newPile(),                // exact total and bounded recent victims
        forest: 0,                          // stakes on the hill (one per impaling)
        drinks: 0,
        spared: 0,                         // loyal civilians granted protection
        wrongfulVerdicts: 0,               // protected subjects condemned during the reign
        stageDays: { 1: 1 },                // the day he reached each stage
        tutorial: {}                        // which tutorial arrows have been shown
    };
}

// The ring with this id (from rings.json).
export function ringById (id)
{
    return ringData.rings.find((ring) => ring.id === id);
}

// True if Vlad wears a ring of this kind ('knock', 'pour', ...).
export function hasRing (run, kind)
{
    return run.rings.some((id) => ringById(id).kind === kind);
}

// The amount of the ring of this kind he wears, or `otherwise` if he doesn't wear one.
export function ringAmount (run, kind, otherwise)
{
    const id = run.rings.find((each) => ringById(each).kind === kind);

    return id ? ringById(id).amount : otherwise;
}

// The rings to choose from after a day: up to 3 he doesn't wear yet.
export function ringOffer (run)
{
    const left = ringData.rings.filter((ring) => !run.rings.includes(ring.id));

    return pickSome(left, ringData.offered);
}

// How many rings he picks after a day: 1, plus 1 for every 3 coins (which are spent).
// Returns the number of picks, and takes the coins away.
export function spendCoinsOnPicks (run)
{
    const extra = Math.floor(run.coins / ringData.coinsPerPick);
    run.coins -= extra * ringData.coinsPerPick;

    return 1 + extra;
}

// Moves Vlad one stage further into Dracula (at most 5). Returns true if he moved.
export function nextStage (run)
{
    if (run.stage >= 5)
    {
        return false;
    }

    run.stage += 1;
    run.stageDays[run.stage] = run.day;
    return true;
}
