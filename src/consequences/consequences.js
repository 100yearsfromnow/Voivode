// Consequences: spared prisoners come back, as a betrayal (guilty) or to repay you (innocent).
// No drawing happens here, only the rules. The court shows the NEWS cards; the court and
// the siege read the effects (Resolve, hidden evidence, gold glow, siege bonuses).
//
// All the text, chances and numbers are in src/data/consequences.json.
//
// What the run keeps (see src/court/newRun.js):
//   run.ledger:       one entry per spared prisoner (see recordSpare below)
//   run.today:        what today's news changed: { day, resolvePercent, hideCards, rumours, siegeSteps }
//   run.laterGrip:    Grip changes still to come at later dawns (an effect with 'days' above 1)
import { changeGripBy } from '../court/grip.js';
import { sumOfEffects } from '../relics/relics.js';
import data from '../data/consequences.json';
import prisonerData from '../data/prisoners.json';

// Picks one random item from a list.
function pickOne (list)
{
    return list[Math.floor(Math.random() * list.length)];
}

// A fresh, empty "today": nothing has changed yet.
function emptyToday (day)
{
    return { day: day, resolvePercent: 0, hideCards: 0, rumours: 0, siegeSteps: [] };
}

// Today's changes, or an empty set if today's news has not been read yet.
function todayOf (run)
{
    if (!run.today || run.today.day !== run.day)
    {
        return emptyToday(run.day);
    }

    return run.today;
}

// ---------------------------------------------------------------- The ledger

// Writes a spared prisoner into the ledger, and rolls the dice for their return straight away:
//   guilty   -> always comes back, 1 or 2 days later
//   innocent -> comes back only half of the time (innocentRepayChance)
// `timedOut` is true when the prisoner was sent away at sunset. Returns the entry, or null if it was not kept.
// `fined` is true when the prisoner paid a FINE: they count as spared for betrayals (a guilty
// one still comes back to betray), but an innocent one paid their way and never comes back to repay.
export function recordSpare (run, prisoner, day, timedOut, fined = false)
{
    if (timedOut && !data.timeoutsJoinLedger)
    {
        return null;
    }

    const comesBack = prisoner.guilty || (!fined && Math.random() < data.innocentRepayChance);

    const entry = {
        type: prisoner.type,
        name: prisoner.name,
        guilty: prisoner.guilty,
        daySpared: day,
        timedOut: timedOut,
        fined: fined,
        returnDay: comesBack ? day + pickOne(data.returnAfterDays) : null, // null = never comes back
        returned: false
    };

    run.ledger.push(entry);
    return entry;
}

// ---------------------------------------------------------------- Dawn

// Called once at the start of each day, before the first prisoner.
// Finds everyone returning today, applies what they do, and returns the NEWS cards to show:
//   [ { title, text, effect, good } ]
//   text: what happened; effect: what it does to you; good: true for a repayment, false for a betrayal
// Returns [] if today's news was already read (for example after a debug jump to the same day).
export function readDawnNews (run)
{
    if (run.today && run.today.day === run.day)
    {
        return [];
    }

    run.today = emptyToday(run.day);
    const news = [];

    // Prisoners returning today, in the order they were spared.
    run.ledger.forEach((entry) =>
    {
        if (entry.returnDay === run.day && !entry.returned)
        {
            entry.returned = true;
            news.push(applyReturn(run, entry));
        }
    });

    // Grip changes left over from earlier news (an effect with 'days' above 1).
    run.laterGrip
        .filter((later) => later.day === run.day)
        .forEach((later) =>
        {
            changeGrip(run, later.amount);
            const words = bothWords('grip', later.amount);
            news.push({ title: 'NEWS', text: later.text, effect: words.text, plainEffect: words.plain, good: later.amount > 0 });
        });

    run.laterGrip = run.laterGrip.filter((later) => later.day !== run.day);

    return news;
}

// Debug menu: a prisoner of `type` (spared yesterday) comes back right now.
// Returns the NEWS card, ready to show.
export function returnNow (run, type, guilty)
{
    const entry = {
        type: type,
        name: nameOf(type),
        guilty: guilty,
        daySpared: Math.max(1, run.day - 1),
        timedOut: false,
        returnDay: run.day,
        returned: true
    };

    run.ledger.push(entry);
    run.today = todayOf(run);

    return applyReturn(run, entry);
}

// A prisoner type's name from prisoners.json, e.g. 'saxon_merchant' -> 'Saxon merchant'.
function nameOf (type)
{
    const found = prisonerData.types.find((entry) => entry.id === type);
    return found ? found.name : type;
}

// One returning prisoner: looks up their event, applies it, and makes the NEWS card.
function applyReturn (run, entry)
{
    const event = entry.guilty ? data.betrayals[entry.type] : data.repayments[entry.type];

    if (!event)
    {
        return { title: 'NEWS', text: `No event for "${entry.type}" in consequences.json.`, effect: '', plainEffect: '', good: false };
    }

    const story = event.text.replace('{day}', entry.daySpared);
    const who = `${entry.name} spared on day ${entry.daySpared}`;
    const words = [];

    // A betrayal makes Vlad look weak: it always costs Grip (betrayalGrip in the JSON).
    if (entry.guilty)
    {
        changeGrip(run, data.betrayalGrip);
        words.push(bothWords('grip', data.betrayalGrip));
    }

    // Then the event's own effect, if it has one.
    if (event.effect)
    {
        words.push(applyEffect(run, event.effect, who));
    }

    // 'effect' has the numbers (SHOW NUMBERS ON); 'plainEffect' says it without them.
    return {
        title: entry.guilty ? 'BETRAYAL' : 'A DEBT REPAID',
        text: story,
        effect: words.map((w) => w.text).join(' '),
        plainEffect: words.map((w) => w.plain).join(' '),
        good: !entry.guilty
    };
}

// Applies one effect to the run. Returns the words saying what happened, with and without
// numbers, e.g. { text: "-2 Grip.", plain: "Your candles burn low." }
//   who: a short note for the siege banner, e.g. "Saxon merchant spared on day 1"
function applyEffect (run, effect, who)
{
    const today = run.today;

    switch (effect.kind)
    {
        case 'resolvePercent':
            today.resolvePercent += effect.percent;
            return bothWords('resolvePercent', effect.percent);

        case 'grip':
            return applyGrip(run, effect);

        case 'stakeFalls':
        {
            const fell = knockDownBestStake(run); // the same words either way
            return { text: fell, plain: fell };
        }

        case 'hideEvidence':
            today.hideCards += effect.cards;
            return bothWords('hideEvidence', effect.cards);

        case 'rumour':
            today.rumours += effect.prisoners;
            return bothWords('rumour', effect.prisoners);

        case 'siegeChips':
            today.siegeSteps.push({ name: 'Tribute', description: who, effect: { chips: effect.chips }, isNews: true });
            return bothWords('siegeChips', effect.chips);

        case 'siegeMult':
            today.siegeSteps.push({ name: 'Stolen gold', description: who, effect: { addMult: effect.mult }, isNews: true });
            return bothWords('siegeMult', effect.mult);

        default:
        {
            const unknown = `(Unknown effect "${effect.kind}".)`;
            return { text: unknown, plain: unknown };
        }
    }
}

// Grip now, and maybe again on the following dawns ('days' above 1).
function applyGrip (run, effect)
{
    changeGrip(run, effect.amount);

    const days = effect.days ?? 1;

    for (let extra = 1; extra < days; extra++)
    {
        run.laterGrip.push({ day: run.day + extra, amount: effect.amount, text: effect.laterText });
    }

    return days > 1 ? bothWords('gripDays', effect.amount) : bothWords('grip', effect.amount);
}

// Adds to the run's Grip, kept between 0 and the max in court.json.
function changeGrip (run, amount)
{
    run.grip = changeGripBy(run, run.grip, amount);
}

// The Thief: the stake with the most Chips falls. On a tie, the freshest one goes.
function knockDownBestStake (run)
{
    if (run.stakes.length === 0)
    {
        return data.effectWords.stakeFallsEmpty;
    }

    let best = 0;

    run.stakes.forEach((stake, index) =>
    {
        const bestStake = run.stakes[best];
        const moreChips = stake.chips > bestStake.chips;
        const sameButFresher = stake.chips === bestStake.chips && stake.sieges < bestStake.sieges;

        if (moreChips || sameButFresher)
        {
            best = index;
        }
    });

    const fallen = run.stakes.splice(best, 1)[0];
    return data.effectWords.stakeFalls.replace('{stake}', fallen.name);
}

// Fills in the words for an effect from effectWords in the JSON.
// {n} becomes the number with its sign, e.g. +20 or -2.
function fillWords (name, number)
{
    const signed = number > 0 ? `+${number}` : String(number);
    return data.effectWords[name].split('{n}').join(signed);
}

// The words for an effect both ways: 'text' with the number (effectWords), and 'plain'
// without it (plainWords, for SHOW NUMBERS OFF). A plain entry with 'up' and 'down' picks
// one by the number's sign.
function bothWords (name, number)
{
    const plain = data.plainWords[name];
    const plainText = typeof plain === 'string' ? plain : (number > 0 ? plain.up : plain.down);

    return { text: fillWords(name, number), plain: plainText };
}

// ---------------------------------------------------------------- Reading today's effects

// How much tonight's army Resolve changes, in percent: today's news plus relics such as
// the Sultan's Nightmare ('armyStrengthPercent'). Changes add together: +20% and -15% make +5%.
function resolvePercentTonight (run)
{
    return todayOf(run).resolvePercent + sumOfEffects(run, 'armyStrengthPercent', 'percent');
}

// Tonight's army Resolve after today's news and relics.
// Never lower than 1, so an army always needs at least some score to beat.
export function tonightsResolve (run, army)
{
    const percent = resolvePercentTonight(run);
    return Math.max(1, Math.round(army.resolve * (100 + percent) / 100));
}

// The army's Resolve as the player sees it: "STRENGTH 80", or "STRENGTH 96 (80 +20%)" when news
// or a relic changed it.
export function resolveLabel (run, army)
{
    const percent = resolvePercentTonight(run);

    if (percent === 0)
    {
        return `STRENGTH ${army.resolve}`;
    }

    const sign = percent > 0 ? '+' : '';
    return `STRENGTH ${tonightsResolve(run, army)} (${army.resolve} ${sign}${percent}%)`;
}

// How many evidence cards each of today's prisoners loses (the Saxon merchant's betrayal).
export function hiddenCardsToday (run)
{
    return todayOf(run).hideCards;
}

// The Beggar's rumour: true if this guilty prisoner should glow gold.
// Uses up one rumour each time it says yes.
export function useRumour (run, prisoner)
{
    const today = todayOf(run);

    if (!prisoner.guilty || today.rumours <= 0)
    {
        return false;
    }

    today.rumours -= 1;
    return true;
}

// Extra steps for tonight's siege (Tribute, Stolen gold), shaped like combos.
export function siegeStepsToday (run)
{
    return todayOf(run).siegeSteps;
}

// A short line for the debug menu: how many spared, and how many are still to come back.
export function ledgerSummary (run)
{
    const waiting = run.ledger.filter((entry) => entry.returnDay !== null && !entry.returned).length;
    return `LEDGER: ${run.ledger.length} SPARED, ${waiting} TO RETURN`;
}

// The prisoner types that have events, for the debug menu.
export function eventTypes ()
{
    return Object.keys(data.betrayals);
}
