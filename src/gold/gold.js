// GOLD: Vlad's treasury. These are the rules for earning gold, with no drawing, so the
// court, the siege and the balance script (scripts/sim.js) all use exactly the same rules.
// The run keeps the gold as a plain number: run.gold.
//
// Vlad earns gold three ways:
//   - FINE: a prisoner pays their 'fine' (prisoners.json) instead of being impaled
//   - interest: after each siege won, +1 for every 5 gold held, at most 5 (gold.json)
//   - the Tax Collector relic: +1 for every stake standing at dawn (relics.json)
// He spends it at THE FEAST (src/feast/feast.js).
import { sumOfEffects } from '../relics/relics.js';
import goldRules from '../data/gold.json';

// What a prisoner pays when fined: their type's 'fine' from prisoners.json (0 if it has none).
export function fineFor (prisoner)
{
    return prisoner.fine ?? 0;
}

// Interest after a siege won: +1 for every 'per' gold held, but never more than 'max'.
// E.g. holding 12 gold with per 5 gives 2.
export function interestOn (gold)
{
    const interest = goldRules.interest;
    return Math.min(interest.max, Math.floor(gold / interest.per));
}

// The Tax Collector: gold for every stake still standing. Call it once the oldest stakes
// have fallen after the siege, so it counts the stakes that will stand at dawn.
export function taxOnStakes (run)
{
    return sumOfEffects(run, 'goldPerStake', 'gold') * run.stakes.length;
}

// After a siege won: pays interest on the gold held, then the Tax Collector's tax.
// Adds both to run.gold and returns { interest, tax } so the siege can show them.
export function goldAfterSiege (run)
{
    const interest = interestOn(run.gold);
    const tax = taxOnStakes(run);

    run.gold += interest + tax;

    return { interest, tax };
}
