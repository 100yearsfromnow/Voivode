// Works out which combos the day's verdicts triggered. No drawing happens here.
//
// `verdicts` is the day's list, in order, one entry per prisoner:
//   { verdict: 'spare' | 'impale' | 'timeRunsOut', type: 'boyar', guilty: true }
// `stakeCount` is how many stakes stand on the hill at the siege.
// The combos themselves (and what each 'rule.kind' means) are in src/data/combos.json.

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

// The longest run of spares one after another.
function longestSpareRun (verdicts)
{
    let best = 0;
    let current = 0;

    verdicts.forEach((v) =>
    {
        current = v.verdict === 'spare' ? current + 1 : 0;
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

        case 'stakesStanding':
            return stakeCount >= rule.count;

        default:
            console.warn('Unknown combo rule kind in combos.json:', rule.kind);
            return false;
    }
}

// Returns the list of combos (from combos.json) that were triggered.
export function findCombos (comboList, verdicts, stakeCount)
{
    return comboList.filter((combo) => ruleIsMet(combo.rule, verdicts, stakeCount));
}
