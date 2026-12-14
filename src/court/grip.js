// GRIP: Vlad's hold on power. These are the court's Grip rules, with no drawing, so the
// court and the balance script (scripts/sim.js) use exactly the same rules.
// The numbers are in src/data/court.json under "grip".
//
// Grip goes down in court when Vlad looks weak:
//   - every 2 prisoners spared in a row (a FINE counts as a spare: they still walk free; jail and the prisoner sent away at sunset are
//     skipped; an impaling breaks the run; each day starts a new run)
//   - impaling an innocent ("people whisper")
import { ownedEffects } from '../relics/relics.js';
import rules from '../data/court.json';

// Keeps a Grip value between 0 and the max.
export function clampGrip (grip)
{
    return Math.min(rules.grip.max, Math.max(0, grip));
}

// The lowest Grip can fall to right now. Usually 0, but the Dread Banner relic ('gripFloor')
// holds it up while enough stakes stand on the hill.
export function gripFloor (run)
{
    let floor = 0;

    ownedEffects(run, 'gripFloor').forEach((effect) =>
    {
        if (run.stakes.length >= effect.stakes)
        {
            floor = Math.max(floor, effect.grip);
        }
    });

    return floor;
}

// Grip after a change of `amount` (it can be negative), kept between 0 and the max, and
// never pushed below the Dread Banner's floor. If Grip is already under the floor, a
// loss can't take it lower either. Use this for every Grip change in the game.
//   run: the run (for the relics and the stakes); grip: Grip before the change
export function changeGripBy (run, grip, amount)
{
    const result = clampGrip(grip + amount);

    if (amount < 0)
    {
        return Math.max(result, Math.min(grip, gripFloor(run)));
    }

    return result;
}

// What one verdict does to Grip.
//   spareRun: how many prisoners have been spared in a row today, before this verdict
//   verdict:  'spare', 'fine', 'sunset', 'impale' or 'jail'
//   innocent: true if the prisoner counts as innocent (see countsAsInnocent)
// Returns { change, spareRun, reason }:
//   change:   how much Grip changes (0, or a negative number)
//   spareRun: the run of spares after this verdict
//   reason:   'weakSpares' or 'impaleInnocent' (the key in court.json gripWords), or null
export function gripForVerdict (spareRun, verdict, innocent)
{
    const grip = rules.grip;

    // A fine is a spare that pays: the prisoner still walks free, so it counts toward looking weak.
    if (verdict === 'spare' || verdict === 'fine')
    {
        const run = spareRun + 1;
        const weak = run % grip.sparedInARow === 0;

        return { change: weak ? grip.weakSpares : 0, spareRun: run, reason: weak ? 'weakSpares' : null };
    }

    if (verdict === 'impale')
    {
        // Any impaling ends the run of spares.
        return { change: innocent ? grip.impaleInnocent : 0, spareRun: 0, reason: innocent ? 'impaleInnocent' : null };
    }

    // Jail, and the prisoner sent away at sunset: no Grip change, and the run of spares
    // carries on as if they never came in. (Someone is always at the desk when the sun
    // sets, so it is not Vlad's weakness.)
    return { change: 0, spareRun: spareRun, reason: null };
}

// The words for a Grip change, e.g. "-1 GRIP. You look weak." (from court.json gripWords).
// With `plain` true, the words without the number ("You look weak. A candle dies.").
export function gripWords (reason, change, plain = false)
{
    if (plain)
    {
        return rules.gripPlainWords[reason];
    }

    const signed = change > 0 ? `+${change}` : String(change);
    return rules.gripWords[reason].split('{n}').join(signed);
}
