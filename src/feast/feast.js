// THE FEAST: after each siege won, Vlad dines among the stakes and buys relics with gold.
// These are the shop's rules, with no drawing, so the Feast screen and the balance script
// (scripts/sim.js) use exactly the same rules. The numbers are in src/data/gold.json.
//
// A Feast is a small object: { wares: [relic...], rerolls: 0, stakesBought: 0 }
//   wares:        the relics on the table right now (a bought one is taken off)
//   rerolls:      how many times REROLL was used at this Feast (each one costs 1 more)
//   stakesBought: extra stakes bought at this Feast (at most gold.json stakes.maxPerFeast)
import { ringsAreFull } from '../relics/relics.js';
import goldRules from '../data/gold.json';
import relicData from '../data/relics.json';

// What a relic costs, from its rarity (gold.json 'rarity').
export function priceOf (relic)
{
    return goldRules.rarity[relic.rarity].price;
}

// Picks `count` different relics Vlad doesn't wear, at random. Rarer relics come up less
// often: each relic's chance is its rarity's 'weight'. Returns fewer if not enough are left.
export function pickWares (run, count = goldRules.feast.forSale)
{
    const left = relicData.relics.filter((relic) => !run.relics.includes(relic.id));
    const wares = [];

    while (wares.length < count && left.length > 0)
    {
        // Spin a wheel where each relic's slice is as big as its weight.
        const total = left.reduce((sum, relic) => sum + goldRules.rarity[relic.rarity].weight, 0);
        let spin = Math.random() * total;
        let index = 0;

        while (spin >= goldRules.rarity[left[index].rarity].weight)
        {
            spin -= goldRules.rarity[left[index].rarity].weight;
            index += 1;
        }

        // Take it off the wheel so it can't be picked twice.
        wares.push(left.splice(index, 1)[0]);
    }

    return wares;
}

// A new Feast with fresh wares on the table.
export function newFeast (run)
{
    return { wares: pickWares(run), rerolls: 0, stakesBought: 0 };
}

// What one extra stake costs (gold.json 'stakes').
export function stakePrice ()
{
    return goldRules.stakes.price;
}

// How many more stakes can be bought at this Feast.
export function stakesForSale (feast)
{
    return goldRules.stakes.maxPerFeast - feast.stakesBought;
}

// True if Vlad can buy an extra stake now: some are left at this Feast and he has the gold.
export function canBuyStake (run, feast)
{
    return stakesForSale(feast) > 0 && run.gold >= stakePrice();
}

// Buys one extra stake. It is kept (run.boughtStakes) until used, after the day's own
// stakes run out (src/court/stakes.js). Returns false (and does nothing) if Vlad can't.
export function buyStake (run, feast)
{
    if (!canBuyStake(run, feast))
    {
        return false;
    }

    run.gold -= stakePrice();
    run.boughtStakes += 1;
    feast.stakesBought += 1;
    return true;
}

// What the next REROLL costs: 2 the first time, then 1 more each time (gold.json).
export function rerollCost (feast)
{
    return goldRules.feast.rerollStart + feast.rerolls * goldRules.feast.rerollStep;
}

// True if Vlad can pay for the next reroll.
export function canReroll (run, feast)
{
    return run.gold >= rerollCost(feast);
}

// Pays for a reroll and lays out new wares. Returns false (and does nothing) if Vlad can't pay.
export function reroll (run, feast)
{
    if (!canReroll(run, feast))
    {
        return false;
    }

    run.gold -= rerollCost(feast);
    feast.rerolls += 1;
    feast.wares = pickWares(run);
    return true;
}

// True if Vlad has the gold for this relic.
export function canAfford (run, relic)
{
    return run.gold >= priceOf(relic);
}

// Buys a relic: pays for it, takes it off the table and puts it on a ring.
//   ringIndex: which ring to replace when all rings are full (leave it out when one is free)
// Returns false (and does nothing) if Vlad can't pay, or the rings are full and no ring was chosen.
export function buy (run, feast, relic, ringIndex = null)
{
    if (!canAfford(run, relic))
    {
        return false;
    }

    if (ringsAreFull(run))
    {
        if (ringIndex === null)
        {
            return false;
        }

        run.relics[ringIndex] = relic.id;
    }
    else
    {
        run.relics.push(relic.id);
    }

    run.gold -= priceOf(relic);
    feast.wares = feast.wares.filter((ware) => ware.id !== relic.id);
    return true;
}
