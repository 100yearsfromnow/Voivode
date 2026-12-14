// The queue: each day prisonersPerDay prisoners (src/data/court.json) wait to be judged.
// The court shows how far through it you are as "2/8" just under the top bar (see
// drawDayCounter in hillStrip.js). The day ends when the queue is empty or the sun sets,
// whichever comes first.
import rules from '../../data/court.json';

// How many prisoners are still waiting (not counting the one at the desk).
export function prisonersWaiting (scene)
{
    return Math.max(0, rules.prisonersPerDay - scene.prisonerNumber);
}

// True once every prisoner in today's queue has been brought to the desk.
export function queueIsEmpty (scene)
{
    return prisonersWaiting(scene) === 0;
}
