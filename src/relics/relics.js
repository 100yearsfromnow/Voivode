// Helpers for relics: looking them up, asking "does Vlad own one that does X?",
// and picking which ones to offer after a siege. No drawing happens here.
//
// The relics themselves (names, text, numbers) are in src/data/relics.json.
// The run keeps the owned ones as a list of ids: run.relics = [ 'crow_feather', ... ].
import relicData from '../data/relics.json';

// Finds a relic by its id. Returns undefined if there is no such relic.
export function getRelic (id)
{
    return relicData.relics.find((relic) => relic.id === id);
}

// The full relic objects Vlad owns, in ring order.
export function ownedRelics (run)
{
    return run.relics.map(getRelic).filter((relic) => relic);
}

// The effects of every owned relic of one kind, e.g. ownedEffects(run, 'extraSeconds').
// A list, so two relics of the same kind would both count.
export function ownedEffects (run, kind)
{
    return ownedRelics(run)
        .map((relic) => relic.effect)
        .filter((effect) => effect.kind === kind);
}

// Adds up one number from every owned effect of a kind,
// e.g. sumOfEffects(run, 'extraSeconds', 'seconds') = 10 with the Sand of Wallachia.
export function sumOfEffects (run, kind, field)
{
    return ownedEffects(run, kind).reduce((total, effect) => total + effect[field], 0);
}

// Picks the relics to offer after a siege: random, and never one Vlad already owns.
// Returns fewer than offerCount (maybe none) when there aren't enough left.
export function pickOffer (run)
{
    const notOwned = relicData.relics.filter((relic) => !run.relics.includes(relic.id));

    // Shuffle: swap each relic with a random earlier one.
    for (let i = notOwned.length - 1; i > 0; i--)
    {
        const j = Math.floor(Math.random() * (i + 1));
        [ notOwned[i], notOwned[j] ] = [ notOwned[j], notOwned[i] ];
    }

    return notOwned.slice(0, relicData.offerCount);
}

// True when every ring slot is full.
export function ringsAreFull (run)
{
    return run.relics.length >= relicData.slots;
}
