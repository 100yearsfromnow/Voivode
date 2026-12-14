// STAKES: Vlad has only a few stakes each day. These are the rules only, with no drawing,
// so the court and the balance script (scripts/sim.js) use exactly the same ones.
// The numbers are in src/data/court.json ('stakesPerDay'), src/data/relics.json (the Forest
// Axe, 'extraStakesPerDay') and src/data/gold.json ('stakes', bought at THE FEAST).
//
// The run keeps two counts:
//   run.stakesToday: the day's own stakes still left (filled up at dawn, see fillStakes)
//   run.boughtStakes: extra stakes bought at THE FEAST. They are used only once the
//                     day's own stakes run out, and they keep from day to day until used.
import { sumOfEffects } from '../relics/relics.js';
import rules from '../data/court.json';

// How many stakes Vlad gets each day: court.json 'stakesPerDay', plus the Forest Axe.
export function stakesPerDay (run)
{
    return rules.stakesPerDay + sumOfEffects(run, 'extraStakesPerDay', 'stakes');
}

// Dawn: the day's stakes are filled up again. Yesterday's unused ones are not kept
// (bought stakes are, as they are a separate count).
export function fillStakes (run)
{
    run.stakesToday = stakesPerDay(run);
}

// How many stakes Vlad can still use today: the day's own plus the bought ones.
export function stakesLeft (run)
{
    return run.stakesToday + run.boughtStakes;
}

// True while Vlad has a stake to use: the IMPALE seal is locked when this is false.
export function canImpale (run)
{
    return stakesLeft(run) > 0;
}

// An impaling uses one stake: the day's own first, then a bought one.
export function useStake (run)
{
    if (run.stakesToday > 0)
    {
        run.stakesToday -= 1;
    }
    else if (run.boughtStakes > 0)
    {
        run.boughtStakes -= 1;
    }
}
