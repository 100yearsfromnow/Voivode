// SHOW, DON'T TELL: turns a number from the rules into how many pictures to draw.
// Skulls for a prisoner's worth, coins for a fine, soldiers for an army's strength.
// The numbers that decide it are in src/data/show.json. Nothing here changes the rules.
import show from '../data/show.json';

// The 'count' of the last row in `rows` whose 'from' `value` reaches.
//   rows: [ { from, count } ], smallest 'from' first
function countFrom (rows, value)
{
    let count = rows[0].count;

    rows.forEach((row) =>
    {
        if (value >= row.from)
        {
            count = row.count;
        }
    });

    return count;
}

// 1 to 5 skulls for a prisoner's WORTH (their Chips).
export function skullsFor (chips)
{
    return countFrom(show.skulls, chips);
}

// 1 to 5 coins for a prisoner's FINE (gold).
export function coinsForFine (fine)
{
    return countFrom(show.fineCoins, fine);
}

// How many soldiers stand on the hill for an army of this STRENGTH (its Resolve tonight).
// More soldiers means a stronger army. Uses the square root, so day 12 has 4 times the
// soldiers of day 1 rather than 17 times (they would not fit on the screen).
export function soldiersFor (strength)
{
    const a = show.army;
    return Math.max(a.min, Math.min(a.max, Math.round(a.perRoot * Math.sqrt(strength))));
}

// How many of `total` soldiers have fled once the score reaches `score` against `strength`.
// All of them flee exactly when the score beats the army, never before: until then at
// least one soldier stays standing. So the soldiers on screen always tell the truth
// about winning or losing.
export function soldiersFled (score, strength, total)
{
    if (score >= strength)
    {
        return total;
    }

    return Math.min(total - 1, Math.floor((total * score) / strength));
}
