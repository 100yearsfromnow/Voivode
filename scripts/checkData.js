// npm run check
//
// Checks that the game's JSON files fit together, so a typo shows up here instead of as a
// missing picture or a silent bug in the game:
//   - every picture named in cast.json, rings.json and army.json was made by npm run art
//   - every kind of prisoner in days.json is described in cast.json, with shouts
//   - every ring's 'kind' is one the code knows
// Run it after editing any of those files. It prints what is wrong, or "All good".
import { readFileSync } from 'node:fs';

const read = (name) => JSON.parse(readFileSync(new URL(`../src/data/${name}`, import.meta.url)));
const art = read('art.json').images;
const cast = read('cast.json');
const days = read('days.json');
const rings = read('rings.json');
const army = read('army.json');
const problems = [];

const needPicture = (name, where) =>
{
    if (!art[name]) problems.push(`${where}: no picture called '${name}' (run npm run art?)`);
};

// The cast's pictures.
Object.entries(cast.types).forEach(([ id, type ]) =>
{
    Object.values(type.art).flat().forEach((name) => needPicture(name, `cast.json type ${id}`));
});

// Every kind that can come in, and its shouts.
days.days.forEach((entry) =>
{
    Object.keys(entry.mix).forEach((kind) =>
    {
        if (!cast.kinds[kind]) problems.push(`days.json day ${entry.from}: unknown kind '${kind}'`);
        if (!cast.shouts[kind]) problems.push(`cast.json: no shouts for '${kind}'`);
    });
});

[ 'commonTypes', 'nobleTypes', 'messengerTypes', 'briberTypes' ].forEach((list) =>
{
    cast[list].forEach((id) => { if (!cast.types[id]) problems.push(`cast.json ${list}: unknown type '${id}'`); });
});

// Rings: their pictures (big and small) and what they do.
const knownKinds = [ 'stakeSpeed', 'assassinSlow', 'knock', 'forgiveEscape', 'pour', 'oneHitSoldiers', 'honestBribers', 'frenzySeconds', 'drain' ];
rings.rings.forEach((ring) =>
{
    needPicture(ring.picture, `rings.json ${ring.id}`);
    needPicture(`${ring.picture}_small`, `rings.json ${ring.id}`);
    if (!knownKinds.includes(ring.kind)) problems.push(`rings.json ${ring.id}: unknown kind '${ring.kind}'`);
    if (ring.power.split(' ').length > 5) problems.push(`rings.json ${ring.id}: power has more than 5 words`);
});

// The army's soldiers, near and far, marching and fleeing.
army.soldiers.forEach((entry) => entry.kinds.forEach((kind) =>
{
    [ 'march', 'far', 'flee', 'drop' ].forEach((look) => [ 'a', 'b' ].forEach((step) => needPicture(`${look}_${kind}_${step}`, `army.json day ${entry.from}`)));
}));

// Vlad's hands at every stage, and the bats.
[ 'hand', 'pale', 'vamp' ].forEach((prefix) => [ 'left', 'right', 'reach' ].forEach((pose) => needPicture(`${prefix}_${pose}`, 'hands')));
[ 'bat_fly_1', 'bat_fly_2', 'bat_fly_3', 'bat_hang', 'bat_big_fly_1' ].forEach((name) => needPicture(name, 'bats'));

if (problems.length > 0)
{
    console.log(problems.join('\n'));
    process.exit(1);
}

console.log('All good: pictures, kinds, shouts and rings all fit together.');
