// Works out which combos the day's verdicts triggered. No drawing happens here.
//
// `verdicts` is the day's list, in order, one entry per prisoner:
//   { verdict: 'spare' | 'fine' | 'impale' | 'jail' | 'sunset', type: 'boyar', guilty: true }
//   'sunset' is the prisoner sent away when the sun set: it counts as a spare.
//   'fine' is a prisoner who paid gold and walked free: it counts as a spare too.
//   'jail' is left out of every combo (see withoutJailed below).
// `stakeCount` is how many stakes stand on the hill at the siege.
// The combos themselves (and what each 'rule.kind' means) are in src/data/combos.json.

// The day's verdicts with the jailed prisoners taken out. Jail is neither a spare nor an
// impaling, and it does not break a run either: the combos see the day as if the jailed
// prisoner never came in.
export function withoutJailed (verdicts)
{
    return verdicts.filter((v) => v.verdict !== 'jail');
}

// True if this verdict counts as sparing the prisoner (a spare, a fine, or sent away at sunset).
function isSpare (v)
{
    return v.verdict === 'spare' || v.verdict === 'fine' || v.verdict === 'sunset';
}

// Only the impaled prisoners, in order.
function impaledOnly (verdicts)
{
    return verdicts.filter((v) => v.verdict === 'impale');
}

// True if the types in `types` were impaled one straight after another, in that order.
function impaledInARow (verdicts, types)
{
    for (let start = 0; start + types.length <= verdicts.length; start++)
    {
        let allMatch = true;

        for (let i = 0; i < types.length; i++)
        {
            const v = verdicts[start + i];

            if (v.verdict !== 'impale' || v.type !== types[i])
            {
                allMatch = false;
            }
        }

        if (allMatch)
        {
            return true;
        }
    }

    return false;
}

// The longest run of spares one after another (fines and sunset count as spares).
function longestSpareRun (verdicts)
{
    let best = 0;
    let current = 0;

    verdicts.forEach((v) =>
    {
        current = isSpare(v) ? current + 1 : 0;
        best = Math.max(best, current);
    });

    return best;
}

// The longest run of impalings one after another, of any type.
function longestImpaleRun (verdicts)
{
    let best = 0;
    let current = 0;

    verdicts.forEach((v) =>
    {
        current = v.verdict === 'impale' ? current + 1 : 0;
        best = Math.max(best, current);
    });

    return best;
}

// True if this one combo's rule is met.
function ruleIsMet (rule, verdicts, stakeCount)
{
    const impaled = impaledOnly(verdicts);

    switch (rule.kind)
    {
        case 'impaledCount':
            return impaled.filter((v) => v.type === rule.type).length >= rule.count;

        case 'impaledInARow':
            return impaledInARow(verdicts, rule.types);

        case 'impaledSameDay':
            return rule.types.every((type) => impaled.some((v) => v.type === type));

        case 'impaledAllGuilty':
            return impaled.length >= rule.count && impaled.every((v) => v.guilty);

        case 'sparedInARow':
            return longestSpareRun(verdicts) >= rule.count;

        case 'impaledAnyInARow':
            return longestImpaleRun(verdicts) >= rule.count;

        case 'stakesStanding':
            return stakeCount >= rule.count;

        default:
            console.warn('Unknown combo rule kind in combos.json:', rule.kind);
            return false;
    }
}

// Returns the list of combos (from combos.json) that were triggered.
// Jailed prisoners are taken out first, so they never count for or against a combo.
export function findCombos (comboList, verdicts, stakeCount)
{
    const judged = withoutJailed(verdicts);

    return comboList.filter((combo) => ruleIsMet(combo.rule, judged, stakeCount));
}
