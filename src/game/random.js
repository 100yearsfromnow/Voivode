// Small dice helpers for the game rules. They use Math.random, so `npm run sim` can
// make the dice repeatable by replacing Math.random.

// A random number in `range`: [low, high] gives a number from low to high,
// a plain number is returned as it is.
export function inRange (range)
{
    if (Array.isArray(range))
    {
        return range[0] + Math.random() * (range[1] - range[0]);
    }

    return range;
}

// True `chance` of the time (0 = never, 1 = always).
export function chance (odds)
{
    return Math.random() < odds;
}

// One random item from a list.
export function pickOne (list)
{
    return list[Math.floor(Math.random() * list.length)];
}

// Picks a key of `weights` ({ kneeler: 6, runner: 2 }): bigger numbers come up more often.
export function pickWeighted (weights)
{
    const entries = Object.entries(weights);
    const total = entries.reduce((sum, [ , weight ]) => sum + weight, 0);
    let roll = Math.random() * total;

    for (const [ key, weight ] of entries)
    {
        roll -= weight;

        if (roll < 0)
        {
            return key;
        }
    }

    return entries[entries.length - 1][0];
}

// `count` different random items from a list (or all of them, if there are fewer).
export function pickSome (list, count)
{
    const copy = [ ...list ];
    const picked = [];

    while (copy.length > 0 && picked.length < count)
    {
        picked.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
    }

    return picked;
}
