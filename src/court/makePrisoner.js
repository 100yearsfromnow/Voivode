// Makes one random prisoner for the court, using the types in src/data/prisoners.json,
// the decrees in src/data/decrees.json and the chances in src/data/court.json.
// No drawing happens here, only dice rolls.
//
// How evidence works:
//   - A guilty prisoner carries exactly ONE card that breaks a decree in force today.
//   - Every other card obeys every decree: either plain everyday evidence, or a decree
//     line in its 'obey' version (some of those look odd on purpose but are fine).
//   - An innocent prisoner's cards all obey.
//   - Once the dragon token decree is in force, any prisoner may carry a token: a sworn man.
import { activeDecrees, allDecrees, lineFits } from './decrees.js';

// Picks one random item from a list.
function pickOne (list)
{
    return list[Math.floor(Math.random() * list.length)];
}

// Shuffles a list in place: swap each item with a random earlier one.
function shuffle (list)
{
    for (let i = list.length - 1; i > 0; i--)
    {
        const j = Math.floor(Math.random() * (i + 1));
        [ list[i], list[j] ] = [ list[j], list[i] ];
    }

    return list;
}

// The most evidence cards a prisoner can carry on `day` (from "evidenceCards" in court.json).
export function maxEvidenceFor (day, rules)
{
    let max = 1;

    rules.evidenceCards.forEach((row) =>
    {
        if (day >= row.fromDay)
        {
            max = row.max;
        }
    });

    return max;
}

// Every line of every decree in `decrees` that this prisoner type could carry.
// Each entry is { decree, line }, so we know which decree a card came from.
function linesFor (decrees, typeId)
{
    const found = [];

    decrees.forEach((decree) =>
    {
        decree.lines.forEach((line) =>
        {
            if (lineFits(line, typeId))
            {
                found.push({ decree, line });
            }
        });
    });

    return found;
}

// The guilty card: the 'break' version of a line from one decree in force today.
// Returns { decree, text }.
function pickBrokenRule (type, decrees)
{
    const rules = decrees.filter((decree) => decree.kind === 'tell');
    const choices = linesFor(rules, type.id);
    const choice = pickOne(choices);

    return { decree: choice.decree, text: choice.line.break };
}

// One card that obeys every decree. `usedDecrees` holds the ids of decrees already on this
// prisoner's cards, so no prisoner carries two versions of the same thing (say, two royal
// letters). `usedPlain` holds plain lines already used. Returns the text, or null if none fits.
function pickInnocentCard (type, rules, usedDecrees, usedPlain)
{
    // Decree lines in their obey version. Any decree will do, in force or not:
    // an obey line follows the rule either way. Dragon tokens are handed out separately.
    const decreeLines = linesFor(allDecrees(), type.id)
        .filter((entry) => entry.decree.kind === 'tell' && !usedDecrees.includes(entry.decree.id));

    const plainLines = type.plainEvidence.filter((text) => !usedPlain.includes(text));

    const wantDecree = Math.random() < rules.decreeCardChance;

    if (decreeLines.length > 0 && (wantDecree || plainLines.length === 0))
    {
        // Sometimes pick an odd-looking line, so a strange card alone proves nothing.
        const oddLines = decreeLines.filter((entry) => entry.line.odd);
        const pool = oddLines.length > 0 && Math.random() < rules.oddCardChance ? oddLines : decreeLines;
        const entry = pickOne(pool);

        usedDecrees.push(entry.decree.id);
        return entry.line.obey;
    }

    if (plainLines.length > 0)
    {
        const text = pickOne(plainLines);

        usedPlain.push(text);
        return text;
    }

    return null;
}

// Chooses the evidence cards. Returns { cards: [text...], tellIndex, sworn }.
// tellIndex is the position of the card that breaks a decree, or null for an innocent prisoner.
// sworn is true if one of the cards is a dragon token.
function pickEvidence (type, guilty, day, rules)
{
    const decrees = activeDecrees(day);
    const maxCards = maxEvidenceFor(day, rules);
    let cardCount = 1 + Math.floor(Math.random() * maxCards);

    const usedDecrees = [];
    const usedPlain = [];
    let guiltyCard = null;
    let tokenCard = null;

    if (guilty)
    {
        const broken = pickBrokenRule(type, decrees);
        guiltyCard = broken.text;
        usedDecrees.push(broken.decree.id);
    }

    // The dragon token: only once its decree is in force, and only if there is room for it
    // next to the guilty card.
    const tokenDecree = decrees.find((decree) => decree.kind === 'sworn');
    const roomForToken = !guilty || maxCards >= 2;

    if (tokenDecree && roomForToken && Math.random() < rules.swornChance)
    {
        tokenCard = pickOne(tokenDecree.lines.filter((line) => lineFits(line, type.id))).obey;
        cardCount = Math.max(cardCount, guilty ? 2 : 1);
    }

    // Fill the other places with cards that obey every rule.
    const cards = [];
    const fixedCards = (guiltyCard ? 1 : 0) + (tokenCard ? 1 : 0);

    for (let i = fixedCards; i < cardCount; i++)
    {
        const text = pickInnocentCard(type, rules, usedDecrees, usedPlain);

        if (text)
        {
            cards.push(text);
        }
    }

    if (tokenCard)
    {
        cards.push(tokenCard);
    }

    // Shuffle, then put the guilty card at a random place among them.
    shuffle(cards);

    let tellIndex = null;

    if (guiltyCard)
    {
        tellIndex = Math.floor(Math.random() * (cards.length + 1));
        cards.splice(tellIndex, 0, guiltyCard);
    }

    return { cards, tellIndex, sworn: tokenCard !== null };
}

// Returns a new prisoner for `day`:
//   { type, name, chips, plea, evidence: [text...], tellIndex, guilty, sworn, secret }
// `tellIndex` is which evidence card breaks a decree (null if innocent): the Golden Cup relic uses it.
// `sworn` is true if the prisoner carries a dragon token: impaling them counts as impaling an innocent.
// `secret` is null when the prisoner has none.
export function makePrisoner (prisonerData, rules, day)
{
    const type = pickOne(prisonerData.types);
    const guilty = Math.random() < rules.guiltyChance;
    const hasSecret = Math.random() < rules.secretChance;
    const evidence = pickEvidence(type, guilty, day, rules);

    return {
        type: type.id,       // e.g. 'boyar': combos in combos.json look for these ids
        name: type.name,
        chips: type.chips,
        plea: pickOne(type.pleas),
        evidence: evidence.cards,
        tellIndex: evidence.tellIndex,
        guilty: guilty,
        sworn: evidence.sworn,
        secret: hasSecret ? pickOne(type.secrets) : null
    };
}

// True if impaling this prisoner counts as impaling an innocent:
// either they are innocent, or they are your sworn man (they carry a dragon token).
export function countsAsInnocent (prisoner)
{
    return !prisoner.guilty || prisoner.sworn;
}
