// The heap is part of a reign, not part of a scene. Record the verdict once,
// even if the visual haul is interrupted by sunset or death.
import juice from '../data/juice.json';
const P = juice.pile;
export function newPile () { return { count: 0, recent: [] }; }
export function recordVictim (run, prisoner)
{
    const pile = run.deadPile ??= newPile();
    const record = { serial: ++pile.count, typeId: prisoner.typeId, seed: prisoner.id };
    pile.recent.push(record);
    if (pile.recent.length > P.maxBodies) pile.recent.shift();
    return record;
}
export function visibleVictims (pile, fullGore)
{
    return pile.recent.slice(-(fullGore ? P.maxBodies : P.reducedBodies));
}
export function visibleSkulls (count)
{
    return Math.min(P.maxSkulls, P.initialSkulls + count * P.skullsPerVictim);
}
