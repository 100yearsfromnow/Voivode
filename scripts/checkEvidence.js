// Checks that the evidence still matches the decrees after anyone edits the JSON.
// Run it with:  npm run check
//
// It makes thousands of random prisoners on every day and checks the rule of the game:
// a guilty prisoner carries exactly ONE card that breaks a decree in force that day,
// and every other card (and every card of an innocent prisoner) obeys every decree.
// It also checks each decree's lines on their own: the obey and break versions must differ,
// and must show the clue words the RULEBOOK talks about (see CLUES below).
import { readFileSync } from 'node:fs';

const load = (name) => JSON.parse(readFileSync(new URL(`../src/data/${name}`, import.meta.url)));

const decreeData = load('decrees.json');
const prisonerData = load('prisoners.json');
const rules = load('court.json');
const objectData = load('evidenceObjects.json');

// The game code imports JSON the way Vite allows, which plain Node can't, so Vite loads it.
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { makePrisoner } = await vite.ssrLoadModule('/src/court/makePrisoner.js');
const { activeDecrees } = await vite.ssrLoadModule('/src/court/decrees.js');
await vite.close();

// For each decree: words every obey line must contain, and words every break line must
// contain. If a rewrite drops the clue, this catches it.
const CLUES = {
    red_wax: { obey: [ 'red wax' ], break: [ 'wax' ], breakNot: [ 'red wax' ] },
    sultan_monogram: { obey: [], break: [ "sultan's mark" ], obeyNot: [ "sultan's mark" ] },
    saxon_toll: { obey: [ 'brasov toll mark' ], break: [ 'toll mark' ], breakNot: [ 'with the brasov toll mark' ] },
    boyar_ring: { obey: [ 'his own' ], break: [ 'another family' ] },
    priest_gold: { obey: [], obeyNot: [ 'gold' ], break: [ 'gold' ] },
    second_hand: { obey: [ 'one handwriting' ], break: [ 'two handwritings' ] },
    southern_pass: { obey: [ 'signed by you' ], break: [], breakNot: [ 'signed by you' ] },
    dragon_token: { obey: [ 'dragon token' ] }
};

const problems = [];
const problem = (text) => problems.push(text);

// 1. Each decree line on its own.
const breakTexts = new Set();
const obeyTexts = new Set();

decreeData.decrees.forEach((decree) =>
{
    const clue = CLUES[decree.id];

    if (!clue)
    {
        problem(`No clue words listed for decree "${decree.id}" in scripts/checkEvidence.js`);
        return;
    }

    decree.lines.forEach((line) =>
    {
        const obey = line.obey.toLowerCase();
        const broken = line.break ? line.break.toLowerCase() : null;

        obeyTexts.add(line.obey);
        (clue.obey || []).forEach((word) => obey.includes(word) || problem(`${decree.id}: obey line lacks "${word}": ${line.obey}`));
        (clue.obeyNot || []).forEach((word) => obey.includes(word) && problem(`${decree.id}: obey line has "${word}": ${line.obey}`));

        if (broken === null)
        {
            return;
        }

        breakTexts.add(line.break);
        if (broken === obey)
        {
            problem(`${decree.id}: obey and break are the same: ${line.obey}`);
        }
        (clue.break || []).forEach((word) => broken.includes(word) || problem(`${decree.id}: break line lacks "${word}": ${line.break}`));
        (clue.breakNot || []).forEach((word) => broken.includes(word) && problem(`${decree.id}: break line has "${word}": ${line.break}`));
    });
});

// Every evidence line names an object that exists in evidenceObjects.json, with a picture
// or a stand-in, so it can lie on the desk.
const checkObject = (id, where) =>
{
    const object = objectData[id];

    if (!id || !object || id.startsWith('_'))
    {
        problem(`${where}: object "${id}" is not in evidenceObjects.json`);
    }
    else if (!object.picture && !object.standIn)
    {
        problem(`Object "${id}" has neither a picture nor a stand-in`);
    }
};

decreeData.decrees.forEach((decree) => decree.lines.forEach((line) =>
{
    checkObject(line.object, `${decree.id}: ${line.obey}`);

    if (line.breakObject)
    {
        checkObject(line.breakObject, `${decree.id}: ${line.break}`);
    }
}));
prisonerData.types.forEach((type) => type.plainEvidence.forEach((plain) => checkObject(plain.object, `${type.id}: ${plain.text}`)));

// A card can't be both: an obey line of one decree must never read like a break of another.
breakTexts.forEach((text) => obeyTexts.has(text) && problem(`Same text is both obey and break: ${text}`));

// Priests carry no gold: no innocent card a priest could get may mention gold.
prisonerData.types.find((type) => type.id === 'priest').plainEvidence
    .forEach((plain) => plain.text.toLowerCase().includes('gold') && problem(`Priest plain evidence mentions gold: ${plain.text}`));

// 2. Thousands of random prisoners, checked against the decrees in force that day.
const breakOwner = new Map(); // break text -> decree
decreeData.decrees.forEach((decree) => decree.lines.forEach((line) => line.break && breakOwner.set(line.break, decree)));

const PER_DAY = 3000;
const DAYS = 12;
let checked = 0;

for (let day = 1; day <= DAYS; day++)
{
    const active = activeDecrees(day).map((decree) => decree.id);

    for (let i = 0; i < PER_DAY; i++)
    {
        const prisoner = makePrisoner(prisonerData, rules, day);
        const texts = prisoner.evidence.map((card) => card.text);
        const breaks = texts.filter((text) => breakOwner.has(text));
        const where = `day ${day}, ${prisoner.type}, ${prisoner.guilty ? 'guilty' : 'innocent'}`;

        if (prisoner.guilty && breaks.length !== 1)
        {
            problem(`${where}: ${breaks.length} broken-rule cards (should be 1)`);
        }
        if (!prisoner.guilty && breaks.length !== 0)
        {
            problem(`${where}: innocent but carries a broken-rule card: ${breaks[0]}`);
        }
        breaks.forEach((text) => active.includes(breakOwner.get(text).id) || problem(`${where}: breaks a decree not yet in force: ${text}`));
        if (prisoner.type === 'priest' && !prisoner.guilty && texts.some((text) => text.toLowerCase().includes('gold')))
        {
            problem(`${where}: innocent priest with gold`);
        }
        prisoner.evidence.forEach((card) => objectData[card.object] || problem(`${where}: card with no object: ${card.text}`));
        if (prisoner.guilty && texts[prisoner.tellIndex] !== breaks[0])
        {
            problem(`${where}: tellIndex does not point at the broken-rule card`);
        }

        checked += 1;
    }
}

// Show at most 20 problems, so a big mistake doesn't flood the screen.
const unique = [ ...new Set(problems) ];
unique.slice(0, 20).forEach((text) => console.log('PROBLEM:', text));

if (unique.length > 0)
{
    console.log(`${unique.length} problem(s) found.`);
    process.exit(1);
}

console.log(`All good: ${checked} prisoners checked, every clue matches the decrees.`);
