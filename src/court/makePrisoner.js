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
//
// Each card is { text, object }: the words on the close-up card, and the object that lies on
// the desk for it (an id from src/data/evidenceObjects.json, such as 'letter' or 'sultan_coin').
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

// One card from a decree line: its 'obey' or 'break' version, with the object for it.
// The break version may look different ('breakObject', say a green-wax letter).
function cardFromLine (line, version)
{
    if (version === 'break')
    {
        return { text: line.break, object: line.breakObject ?? line.object };
    }

    return { text: line.obey, object: line.object };
}

// The guilty card: the 'break' version of a line from one decree in force today.
// Returns { decree, card }.
function pickBrokenRule (type, decrees)
{
    const rules = decrees.filter((decree) => decree.kind === 'tell');
    const choices = linesFor(rules, type.id);
    const choice = pickOne(choices);

    return { decree: choice.decree, card: cardFromLine(choice.line, 'break') };
}

// One card that obeys every decree. `usedDecrees` holds the ids of decrees already on this
// prisoner's cards, so no prisoner carries two versions of the same thing (say, two royal
// letters). `usedPlain` holds plain lines already used. Returns the card, or null if none fits.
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
        return cardFromLine(entry.line, 'obey');
    }

    if (plainLines.length > 0)
    {
        const plain = pickOne(plainLines);

        usedPlain.push(plain);
        return { text: plain.text, object: plain.object };
    }

    return null;
}

// Chooses the evidence cards. Returns { cards: [{ text, object }...], tellIndex, tokenCard }.
// tellIndex is the position of the card that breaks a decree, or null for an innocent prisoner.
// tokenCard is the dragon token card, or null if there is none.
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
        guiltyCard = broken.card;
        usedDecrees.push(broken.decree.id);
    }

    // The dragon token: only once its decree is in force, and only if there is room for it
    // next to the guilty card.
    const tokenDecree = decrees.find((decree) => decree.kind === 'sworn');
    const roomForToken = !guilty || maxCards >= 2;

    if (tokenDecree && roomForToken && Math.random() < rules.swornChance)
    {
        tokenCard = cardFromLine(pickOne(tokenDecree.lines.filter((line) => lineFits(line, type.id))), 'obey');
        cardCount = Math.max(cardCount, guilty ? 2 : 1);
    }

    // Fill the other places with cards that obey every rule.
    const cards = [];
    const fixedCards = (guiltyCard ? 1 : 0) + (tokenCard ? 1 : 0);

    for (let i = fixedCards; i < cardCount; i++)
    {
        const card = pickInnocentCard(type, rules, usedDecrees, usedPlain);

        if (card)
        {
            cards.push(card);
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

    return { cards, tellIndex, tokenCard };
}

// Hides `count` random cards (a spared Saxon merchant smuggled the letters away),
// but always leaves at least 1 card. A hidden card can be the one with the tell.
// Returns { cards, tellIndex } with tellIndex moved to match, or null if the tell was hidden.
function hideSomeCards (evidence, count)
{
    const cards = evidence.cards.slice();
    let tellIndex = evidence.tellIndex;

    for (let i = 0; i < count && cards.length > 1; i++)
    {
        const hidden = Math.floor(Math.random() * cards.length);
        cards.splice(hidden, 1);

        if (tellIndex === hidden)
        {
            tellIndex = null;        // the tell was taken away
        }
        else if (tellIndex !== null && tellIndex > hidden)
        {
            tellIndex -= 1;          // the tell card moved one place to the left
        }
    }

    return { cards, tellIndex };
}

// Returns a new prisoner for `day`:
//   { type, name, chips, fine, plea, answer, evidence: [{ text, object }...], tellIndex, guilty, sworn, secret }
// `answer` is what they say if Vlad asks a QUESTION: the guilty or innocent answer from prisoners.json.
// `tellIndex` is which evidence card breaks a decree (null if innocent): the Golden Cup relic uses it.
// `sworn` is true if the prisoner carries a dragon token: impaling them counts as impaling an innocent.
// `secret` is null when the prisoner has none.
// `hideCards` is how many evidence cards to take away (see hideSomeCards above); 0 = none.
export function makePrisoner (prisonerData, rules, day, hideCards = 0)
{
    const type = pickOne(prisonerData.types);
    const guilty = Math.random() < rules.guiltyChance;
    const hasSecret = Math.random() < rules.secretChance;
    const picked = pickEvidence(type, guilty, day, rules);
    const evidence = hideSomeCards(picked, hideCards);

    // If the dragon token was one of the hidden cards, the prisoner no longer carries it.
    const sworn = picked.tokenCard !== null && evidence.cards.includes(picked.tokenCard);

    return {
        type: type.id,       // e.g. 'boyar': combos in combos.json look for these ids
        name: type.name,
        chips: type.chips,
        fine: type.fine ?? 0,
        plea: pickOne(type.pleas),
        answer: guilty ? type.answers.guilty : type.answers.innocent,
        evidence: evidence.cards,
        tellIndex: evidence.tellIndex,
        guilty: guilty,
        sworn: sworn,
        secret: hasSecret ? pickOne(type.secrets) : null
    };
}

// True if impaling this prisoner counts as impaling an innocent:
// either they are innocent, or they are your sworn man (they carry a dragon token).
export function countsAsInnocent (prisoner)
{
    return !prisoner.guilty || prisoner.sworn;
}
