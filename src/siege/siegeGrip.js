// Grip won at a siege, after the army flees. No drawing happens here, so the siege screen
// and the balance script (scripts/sim.js) use exactly the same rules.
// The numbers are in src/data/siege.json (gripPerCombo, bonusAt, bonusGrip) and relics.json.
import { sumOfEffects } from '../relics/relics.js';
import siegeRules from '../data/siege.json';

// Returns { change, crushing }:
//   change:   how much Grip changes: the combos' Grip (from scoreSiege) and the bonus for a
//             crushing win, together at most maxGripGain (+1), then the Wallachian Banner relic
//   crushing: true if the score was at least bonusAt times the army's Resolve
//   plan:     what scoreSiege returned; resolve: tonight's Resolve; run: the run
export function gripAfterSiege (plan, resolve, run)
{
    let change = plan.gripFromCombos;
    const crushing = plan.score >= resolve * siegeRules.bonusAt;

    if (crushing)
    {
        change += siegeRules.bonusGrip;
    }

    // However many combos fired, one night wins at most maxGripGain Grip (siege.json):
    // a crushing night with 3 combos is +1, not +4. A combo's own Grip loss still counts.
    change = Math.min(change, siegeRules.maxGripGain);

    // The Wallachian Banner relic: Grip after every siege won.
    change += sumOfEffects(run, 'gripAfterWin', 'grip');

    return { change, crushing };
}
