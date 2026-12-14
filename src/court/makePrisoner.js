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

// Chooses the evidence cards.
// A guilty prisoner gets exactly ONE guilty card (the one with the tell); any other card
// comes from the innocent list, so the number of cards gives nothing away.
// Cards use different positions, so the same object never shows up twice
// (line 1 of 'innocent' and line 1 of 'guilty' describe the same object).
function pickEvidence (type, guilty, maxCards)
{
    const cardCount = 1 + Math.floor(Math.random() * maxCards);
    const positions = pickPositions(type.evidence.innocent.length, cardCount);

    const cards = positions.map((position) => type.evidence.innocent[position]);

    if (guilty)
    {
        // Swap one random card for its guilty version.
        const which = Math.floor(Math.random() * cards.length);
        cards[which] = type.evidence.guilty[positions[which]];
    }

    return cards;
}

// Returns a new prisoner: { type, name, chips, plea, evidence: [text...], guilty, secret }.
// `secret` is null when the prisoner has none.
export function makePrisoner (prisonerData, rules)
{
    const type = pickOne(prisonerData.types);
    const guilty = Math.random() < rules.guiltyChance;
    const hasSecret = Math.random() < rules.secretChance;

    return {
        type: type.id,       // e.g. 'boyar': combos in combos.json look for these ids
        name: type.name,
        chips: type.chips,
        plea: pickOne(type.pleas),
        evidence: pickEvidence(type, guilty, rules.maxEvidenceCards),
        guilty: guilty,
        secret: hasSecret ? pickOne(type.secrets) : null
    };
}
