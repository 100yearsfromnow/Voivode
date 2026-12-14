// Helpers for the daily decrees (the rules of evidence). No drawing happens here.
//
// The decrees themselves are in src/data/decrees.json, in the order they come into force:
// 'startCount' of them on day 1, then one more each dawn. They never go away.
// Which decrees are active is worked out from the day alone, so jumping to a day in the
// debug menu gives exactly the decrees that day would have.
import decreeData from '../data/decrees.json';

// How many decrees are in force on `day`. Stops growing once every decree is in.
function decreeCount (day)
{
    return Math.min(decreeData.startCount + day - 1, decreeData.decrees.length);
}

// The day a decree comes into force: day 1 for the first few, then one each day after.
export function decreeDay (decree)
{
    const position = decreeData.decrees.indexOf(decree);

    return Math.max(1, position - decreeData.startCount + 2);
}

// Every decree in force on `day`, oldest first.
export function activeDecrees (day)
{
    return decreeData.decrees.slice(0, decreeCount(day));
}

// The decree announced at dawn on `day`, or null if none is new that day
// (day 1 starts with its decrees already in force, and late days have none left to add).
export function newDecreeOn (day)
{
    if (day <= 1 || decreeCount(day) === decreeCount(day - 1))
    {
        return null;
    }

    return decreeData.decrees[decreeCount(day) - 1];
}

// Every decree, active or not. Obey lines from any decree are safe to use on any day.
export function allDecrees ()
{
    return decreeData.decrees;
}

// True if a decree line can be carried by this prisoner type.
// 'types' is 'all' or a list of ids; 'except' (optional) leaves some types out.
export function lineFits (line, typeId)
{
    const listed = line.types === 'all' || line.types.includes(typeId);
    const leftOut = line.except && line.except.includes(typeId);

    return listed && !leftOut;
}
