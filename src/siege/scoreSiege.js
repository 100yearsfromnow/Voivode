// Works out the whole siege score, step by step, so the SiegeScene can animate each step.
// No drawing happens here, only sums.
//
// score = total Chips of the standing stakes x Mult
// Mult starts at siege.json's startMult. Combos apply +Chips first, then +Mult, then xMult.
import { findCombos } from './findCombos.js';

// What a stake scores at this siege: full Chips the first time, then less as it rots.
// Returns 0 if the stake has rotted away completely.
export function stakeValue (stake, rot)
{
    const share = rot[stake.sieges] ?? 0;
    return Math.floor(stake.chips * share);
}

// Which scoring phase a combo belongs to: 0 = +Chips, 1 = +Mult, 2 = xMult, 3 = loyalty only.
function comboPhase (combo)
{
    const effect = combo.effect;

    if (effect.chips)
    {
        return 0;
    }
    if (effect.addMult)
    {
        return 1;
    }
    if (effect.timesMult)
    {
        return 2;
    }
    return 3;
}

// Returns a plan of the siege:
// {
//   stakeSteps: [ { stake, value, chipsAfter } ],   one per stake, in order
//   comboSteps: [ { combo, chipsAfter, multAfter, gain } ],
//   chips, mult, score,
//   loyaltyFromCombos
// }
export function scoreSiege (stakes, verdicts, comboList, siegeRules)
{
    // 1. Every standing stake adds its Chips.
    let chips = 0;
    const stakeSteps = stakes.map((stake) =>
    {
        const value = stakeValue(stake, siegeRules.rot);
        chips += value;
        return { stake, value, chipsAfter: chips };
    });

    // 2. Combos, sorted so +Chips come first, then +Mult, then xMult.
    let mult = siegeRules.startMult;
    let loyaltyFromCombos = 0;

    const triggered = findCombos(comboList, verdicts, stakes.length);
    triggered.sort((a, b) => comboPhase(a) - comboPhase(b));

    const comboSteps = triggered.map((combo) =>
    {
        const effect = combo.effect;
        const scoreBefore = chips * mult;

        chips += effect.chips ?? 0;
        mult += effect.addMult ?? 0;
        mult *= effect.timesMult ?? 1;
        loyaltyFromCombos += effect.loyalty ?? 0;

        // How much score this combo added on its own: used for "best combo".
        const gain = Math.floor(chips * mult) - Math.floor(scoreBefore);

        return { combo, chipsAfter: chips, multAfter: mult, gain };
    });

    return {
        stakeSteps,
        comboSteps,
        chips,
        mult,
        score: Math.floor(chips * mult),
        loyaltyFromCombos
    };
}

// After a siege every stake has stood through one more siege.
// Stakes that have now rotted away fall and are removed. Returns the new list.
export function rotStakes (stakes, rot)
{
    return stakes
        .map((stake) => ({ ...stake, sieges: stake.sieges + 1 }))
        .filter((stake) => stake.sieges < rot.length);
}
