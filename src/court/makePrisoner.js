// Makes one random prisoner for the court, using the types in src/data/prisoners.json
// and the chances in src/data/court.json. No drawing happens here, only dice rolls.

// Picks one random item from a list.
function pickOne (list)
{
    return list[Math.floor(Math.random() * list.length)];
}

// Picks `count` different positions (0, 1, 2...) from a list of `length` items, in random order.
function pickPositions (length, count)
{
    const positions = [];

    for (let i = 0; i < length; i++)
    {
        positions.push(i);
    }

    // Shuffle: swap each position with a random earlier one.
    for (let i = positions.length - 1; i > 0; i--)
    {
        const j = Math.floor(Math.random() * (i + 1));
        [ positions[i], positions[j] ] = [ positions[j], positions[i] ];
    }

    return positions.slice(0, count);
}

// Chooses the evidence cards. Returns { cards: [text...], tellIndex }.
// tellIndex is the position of the card with the tell, or null for an innocent prisoner.
// A guilty prisoner gets exactly ONE guilty card (the one with the tell); any other card
// comes from the innocent list, so the number of cards gives nothing away.
// Cards use different positions, so the same object never shows up twice
// (line 1 of 'innocent' and line 1 of 'guilty' describe the same object).
function pickEvidence (type, guilty, maxCards)
{
    const cardCount = 1 + Math.floor(Math.random() * maxCards);
    const positions = pickPositions(type.evidence.innocent.length, cardCount);

    const cards = positions.map((position) => type.evidence.innocent[position]);
    let tellIndex = null;

    if (guilty)
    {
        // Swap one random card for its guilty version.
        tellIndex = Math.floor(Math.random() * cards.length);
        cards[tellIndex] = type.evidence.guilty[positions[tellIndex]];
    }

    return { cards, tellIndex };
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

// Returns a new prisoner: { type, name, chips, plea, evidence: [text...], tellIndex, guilty, secret }.
// `tellIndex` is which evidence card has the tell (null if innocent): the Golden Cup relic uses it.
// `secret` is null when the prisoner has none.
// `hideCards` is how many evidence cards to take away (see hideSomeCards above); 0 = none.
export function makePrisoner (prisonerData, rules, hideCards = 0)
{
    const type = pickOne(prisonerData.types);
    const guilty = Math.random() < rules.guiltyChance;
    const hasSecret = Math.random() < rules.secretChance;
    const evidence = hideSomeCards(pickEvidence(type, guilty, rules.maxEvidenceCards), hideCards);

    return {
        type: type.id,       // e.g. 'boyar': combos in combos.json look for these ids
        name: type.name,
        chips: type.chips,
        plea: pickOne(type.pleas),
        evidence: evidence.cards,
        tellIndex: evidence.tellIndex,
        guilty: guilty,
        secret: hasSecret ? pickOne(type.secrets) : null
    };
}
