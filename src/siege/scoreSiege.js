// Works out the whole siege score, step by step, so the SiegeScene can animate each step.
// No drawing happens here, only sums.
//
// score = total Chips of the standing stakes x Mult
// Mult starts at siege.json's startMult. Combos and relics apply +Chips first, then +Mult,
// then xMult. Within each of those, relics go before combos.
import { findCombos, withoutJailed } from './findCombos.js';

// What a stake scores at this siege: full Chips the first time, then less as it rots.
// Returns 0 if the stake has rotted away completely.
//   relicEffects: the effects of the relics Vlad owns. The Noble Hunter ('chipsTimesForTypes')
//   multiplies the Chips of the types it names.
export function stakeValue (stake, rot, relicEffects = [])
{
    const share = rot[stake.sieges] ?? 0;
    let times = 1;

    relicEffects
        .filter((effect) => effect.kind === 'chipsTimesForTypes' && effect.types.includes(stake.type))
        .forEach((effect) =>
        {
            times *= effect.times;
        });

    return Math.floor(stake.chips * share) * times;
}

// The share of Chips a stake scores at each siege, after relics.
// The Crow Feather ('rotShare') raises every rotting entry (all but the first) to its share.
//   relicEffects: the effects of the relics Vlad owns (see src/relics/relics.js)
export function rotWithRelics (rot, relicEffects)
{
    const shares = relicEffects.filter((effect) => effect.kind === 'rotShare').map((effect) => effect.share);

    return rot.map((share, index) => (index === 0 ? share : Math.max(share, ...shares)));
}

// How many impalings in a row ended the day: count back from the last verdict
// until one that was not an impaling (a spare, a fine). Jailed prisoners are skipped, as in the combos.
// The prisoner sent away at sunset is skipped too: there is one nearly every day, so
// counting it would end every streak. The count starts from the last prisoner Vlad judged.
function impalingsAtEndOfDay (allVerdicts)
{
    const verdicts = withoutJailed(allVerdicts).filter((v) => v.verdict !== 'sunset');
    let count = 0;

    for (let i = verdicts.length - 1; i >= 0 && verdicts[i].verdict === 'impale'; i--)
    {
        count += 1;
    }

    return count;
}

// Turns the relics that score at the siege into steps shaped like combos
// ({ name, description, effect, isRelic }), so they are applied and shown the same way.
// A relic that would add nothing today (no envoys on the hill, say) makes no step.
//   bloodlust: the current Bloodlust streak (impalings in a row), for the Blood Chalice
function relicSteps (relics, stakes, verdicts, bloodlust)
{
    const steps = [];

    relics.forEach((relic) =>
    {
        const effect = relic.effect;

        if (effect.kind === 'chipsPerStakeType')
        {
            const count = stakes.filter((stake) => stake.type === effect.type).length;

            if (count > 0)
            {
                steps.push({ name: relic.name, description: relic.text, effect: { chips: effect.chips * count }, isRelic: true });
            }
        }
        else if (effect.kind === 'multPerImpaleStreak')
        {
            const count = impalingsAtEndOfDay(verdicts);

            if (count > 0)
            {
                steps.push({ name: relic.name, description: relic.text, effect: { addMult: effect.mult * count }, isRelic: true });
            }
        }
        else if (effect.kind === 'multPerBloodlust')
        {
            if (bloodlust > 0)
            {
                steps.push({ name: relic.name, description: relic.text, effect: { addMult: effect.mult * bloodlust }, isRelic: true });
            }
        }
        else if (effect.kind === 'timesMultPerStakes')
        {
            // x1.5 for every full 'stakes' stakes (relics.json): with 5, 12 stakes = x1.5 x1.5 = x2.25.
            const times = Math.floor(stakes.length / effect.stakes);

            if (times > 0)
            {
                steps.push({ name: relic.name, description: relic.text, effect: { timesMult: Math.pow(effect.timesMult, times) }, isRelic: true });
            }
        }
    });

    return steps;
}

// True for a real combo from combos.json; false for a relic, a news bonus or a
// bloodlust banner's bonus (those are shown the same way but give no Grip).
export function isRealCombo (combo)
{
    return !combo.isRelic && !combo.isNews && !combo.isStreak;
}

// Which scoring phase a combo belongs to: 0 = +Chips, 1 = +Mult, 2 = xMult, 3 = Grip only.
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
//   comboSteps: [ { combo, chipsAfter, multAfter, gain } ],   relics too (combo.isRelic = true)
//   chips, mult, score,
//   gripFromCombos,
//   rot: the share each stake scores at each siege, after relics
// }
// `relics` is the list of relic objects Vlad owns (src/data/relics.json), or [] for none.
// `newsSteps` are bonuses from today's news, already shaped like combos
// ({ name, description, effect, isNews }), and the bonuses from today's bloodlust banners
// ({ ..., isStreak }, see src/court/bloodlust.js); they go first within their phase.
// `bloodlust` is the current Bloodlust streak (run.bloodlust), used by the Blood Chalice.
export function scoreSiege (stakes, verdicts, comboList, siegeRules, relics = [], newsSteps = [], bloodlust = 0)
{
    const relicEffects = relics.map((relic) => relic.effect);
    const rot = rotWithRelics(siegeRules.rot, relicEffects);

    // 1. Every standing stake adds its Chips.
    let chips = 0;
    const stakeSteps = stakes.map((stake) =>
    {
        const value = stakeValue(stake, rot, relicEffects);
        chips += value;
        return { stake, value, chipsAfter: chips };
    });

    // 2. News bonuses, relics, then combos, sorted so +Chips come first, then +Mult, then xMult.
    // (sort keeps that order within each phase.)
    let mult = siegeRules.startMult;
    let gripFromCombos = 0; // Grip after the siege: +gripPerCombo for each real combo, plus any combo's own 'grip'

    const triggered = newsSteps.concat(relicSteps(relics, stakes, verdicts, bloodlust), findCombos(comboList, verdicts, stakes.length));
    triggered.sort((a, b) => comboPhase(a) - comboPhase(b));

    const comboSteps = triggered.map((combo) =>
    {
        const effect = combo.effect;
        const scoreBefore = chips * mult;

        chips += effect.chips ?? 0;
        mult += effect.addMult ?? 0;
        mult *= effect.timesMult ?? 1;
        gripFromCombos += effect.grip ?? 0;

        // Every real combo (not a relic, a news bonus or a bloodlust banner) is a spectacle: +Grip.
        if (isRealCombo(combo))
        {
            gripFromCombos += siegeRules.gripPerCombo ?? 0;
        }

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
        gripFromCombos,
        rot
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
