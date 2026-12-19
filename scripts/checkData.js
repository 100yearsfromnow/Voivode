// npm run check
//
// Checks that the game's JSON files fit together, so a typo shows up here instead of as a
// missing picture or a silent bug in the game:
//   - every picture named in cast.json, rings.json and army.json was made by npm run art
//   - every kind of prisoner in days.json is described in cast.json, with shouts
//   - every ring's 'kind' is one the code knows
//   - every character has stake points (variants.json) and the impaling's pictures exist
//   - the scenery's pictures exist (storm, torches, sunset, gate, head on the stake)
//   - every 3D model listed in cast.json "models" is in public/models, and every character
//     has all its animations
//   - every sound named in sound.json has its file in audio/raw, and every file there is used
// Run it after editing any of those files. It prints what is wrong, or "All good".
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { isPlayerOnlyModel, npcCharacterNames } from '../src/game/castModels.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../src/data/${name}`, import.meta.url)));
const artJson = read('art.json');
const art = artJson.images;
const spare = new Set(artJson.spare ?? []);
const cast = read('cast.json');
const days = read('days.json');
const rings = read('rings.json');
const army = read('army.json');
const variants = read('variants.json');
const problems = [];

const needPicture = (name, where) =>
{
    if (!art[name]) problems.push(`${where}: no picture called '${name}' (run npm run art?)`);
    // Spare art is not loaded by the game: take "spare" off its recipe entry first.
    else if (spare.has(name)) problems.push(`${where}: '${name}' is spare art, the game doesn't load it`);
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

[ 'commonTypes', 'nobleTypes', 'messengerTypes', 'briberTypes', 'civilianTypes', 'assassinTypes' ].forEach((list) =>
{
    cast[list].forEach((id) => { if (!cast.types[id]) problems.push(`cast.json ${list}: unknown type '${id}'`); });
});

// Rings: their pictures (normal, small and big) and what they do. The power must fit in 2
// lines at sunset: the pixel font is 6 pixels a letter (5 + a gap), 12 at size 2, and lines
// break between words (like addPixelParagraph in src/ui/pixelFont.js).
const sunset = read('sunset.json');
const powerLines = (text) =>
{
    const perLine = Math.floor((sunset.powerWidth / 2 + 1) / 6);
    let lines = 1;
    let line = '';
    text.split(' ').forEach((word) =>
    {
        const tryLine = line === '' ? word : `${line} ${word}`;
        if (tryLine.length <= perLine || line === '') line = tryLine;
        else { lines += 1; line = word; }
    });
    return lines;
};
const knownKinds = [ 'stakeSpeed', 'assassinSlow', 'knock', 'forgiveEscape', 'pour', 'oneHitSoldiers', 'honestBribers', 'frenzySeconds', 'drain' ];
rings.rings.forEach((ring) =>
{
    needPicture(ring.picture, `rings.json ${ring.id}`);
    needPicture(`${ring.picture}_small`, `rings.json ${ring.id}`);
    needPicture(`${ring.picture}${sunset.bigSuffix}`, `rings.json ${ring.id}`);
    if (!knownKinds.includes(ring.kind)) problems.push(`rings.json ${ring.id}: unknown kind '${ring.kind}'`);
    if (powerLines(ring.power) > 2) problems.push(`rings.json ${ring.id}: power takes more than 2 lines at sunset (make it shorter)`);
});

// The army's soldiers, near and far, marching and fleeing.
army.soldiers.forEach((entry) => entry.kinds.forEach((kind) =>
{
    [ 'march', 'far', 'flee', 'drop', 'charge' ].forEach((look) => [ 'a', 'b' ].forEach((step) => needPicture(`${look}_${kind}_${step}`, `army.json day ${entry.from}`)));
}));

// Vlad's hands at every stage, and the bats.
[ 'hand', 'pale', 'vamp' ].forEach((prefix) => [ 'left', 'right', 'reach' ].forEach((pose) => needPicture(`${prefix}_${pose}`, 'hands')));
[ 'bat_fly_1', 'bat_fly_2', 'bat_fly_3', 'bat_hang', 'bat_big_fly_1' ].forEach((name) => needPicture(name, 'bats'));

// Impaling 2.0: where the stake goes through each character, and its pictures (with
// their GORE: REDUCED dust twins).
Object.keys(cast.types).forEach((id) =>
{
    const stake = variants.types[id]?.stake;
    if (!stake || stake.entry?.length !== 2 || stake.exit?.length !== 2) problems.push(`variants.json type ${id}: needs "stake": { "entry": [x, y], "exit": [x, y] }`);
});
const bloody = [ 'stake_tip', 'stake_bloody', 'pool_1', 'pool_2' ];
[ 1, 2, 3, 4, 5, 6 ].forEach((n) => bloody.push(`splat_${n}`));
[ 1, 2, 3, 4 ].forEach((n) => bloody.push(`spray_${n}`));
[ 1, 2, 3 ].forEach((n) => bloody.push(`drip_${n}`));
bloody.forEach((name) => { needPicture(name, 'impaling'); needPicture(`ash_${name}`, 'impaling'); });
[ 'stake_clean', 'stone_1', 'stone_2', 'stone_3', 'stone_4', 'dust_1', 'dust_2', 'dust_3' ].forEach((name) => needPicture(name, 'impaling'));

// The scenery: the storm and torches in court, the sunset hill and its menu pieces, the
// fall of the gate, the head on the stake and the end screen.
const effects = read('effects.json');
const ending = read('ending.json');
[ effects.storm.rain, ...effects.storm.bolts, ...effects.torches.pictures ].forEach((name) => needPicture(name, 'effects.json storm / torches'));
[ sunset.background, sunset.banner, sunset.frame ].forEach((name) => needPicture(name, 'sunset.json'));
[ ending.gate.background, ...ending.gate.pictures ].forEach((name) => needPicture(name, 'ending.json gate'));
[ ending.head.background, ending.head.picture, ending.head.stake, ending.head.reducedStake ].forEach((name) => needPicture(name, 'ending.json head'));
[ ending.endScreen.background, ending.endScreen.button ].forEach((name) => needPicture(name, 'ending.json endScreen'));
[ 'lid', 'lash', 'open', 'openGlint' ].forEach((key) =>
{
    if (!read('palette.json')[ending.head[key]]) problems.push(`ending.json head.${key}: '${ending.head[key]}' is not a palette.json colour`);
});

// The 3D models (cast.json "models"): every listed file is in public/models, every character
// has each animation in "animations", and every .glb in the folder is listed.
// A GLB file starts with 20 bytes of header, then its description as JSON.
const models = cast.models;
const npcModels=new Set(npcCharacterNames(cast));
for(const [id,type] of Object.entries(cast.types)){
    for(const key of ['model','fallbackModel']){
        if(type[key]&&(!npcModels.has(type[key])||isPlayerOnlyModel(cast,type[key]))) problems.push(`cast.json type '${id}' has invalid NPC ${key} '${type[key]}'`);
    }
}
for(const [role,name] of Object.entries(models.fallback))if(!npcModels.has(name)||isPlayerOnlyModel(cast,name))problems.push(`cast.json ${role} fallback cannot be a player model: ${name}`);
for(const name of models.playerOnly??[])if(!models.characters.includes(name)&&!models.heroes?.includes(name))problems.push(`Unknown reserved player model: ${name}`);
const modelFolder = new URL(`../public/${models.folder}/`, import.meta.url);
const modelFiles = existsSync(modelFolder) ? readdirSync(modelFolder).filter((file) => file.endsWith('.glb')).map((file) => file.slice(0, -4)) : [];
const readGlbJson = (name) =>
{
    const bytes = readFileSync(new URL(`${name}.glb`, modelFolder));
    if (bytes.toString('latin1', 0, 4) !== 'glTF') return null;
    const jsonLength = bytes.readUInt32LE(12);
    return JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength));
};
[ ...models.characters, ...models.props, ...(models.heroes ?? []) ].forEach((name) =>
{
    if (!modelFiles.includes(name)) problems.push(`cast.json models: no file public/${models.folder}/${name}.glb`);
    else if (!readGlbJson(name)) problems.push(`public/${models.folder}/${name}.glb is not a GLB file`);
});
// The bespoke vampire model has a generic rig, not humanoid joint names.
if(modelFiles.includes('vampire_hands')){
 const rig=readGlbJson('vampire_hands');const bones=new Set((rig?.skins?.[0]?.joints??[]).map(i=>rig.nodes[i]?.name));
 for(const n of [3,6,9,12,15,18])if(!bones.has('bone_'+n))problems.push('Vampire hands missing bone_'+n);
 const primitive=rig?.meshes?.[0]?.primitives?.[0];if(primitive?.attributes?.JOINTS_0===undefined||primitive?.attributes?.WEIGHTS_0===undefined)problems.push('Vampire hands require skinning');
}
// Hero rigs are procedurally posed rather than using prisoner animation clips.
for (const name of models.heroes ?? [])
{
    if (!modelFiles.includes(name)) continue;
    const glb = readGlbJson(name);
    if (!glb) continue;
    const joints = new Set((glb.skins ?? []).flatMap(skin => skin.joints.map(index => glb.nodes[index]?.name)));
    for (const side of ['L','R'])
    {
        for (const bone of ['Upperarm','Forearm','Hand',...['Index','Mid','Ring','Pinky','Thumb'].flatMap(finger => [1,2,3].map(n => finger+n))])
        {
            if (!joints.has(side+'_'+bone)) problems.push(`Hero '${name}' missing skeletal joint ${side}_${bone}`);
        }
    }
}
models.characters.filter((name) => modelFiles.includes(name)).forEach((name) =>
{
    const has = (readGlbJson(name)?.animations ?? []).map((animation) => animation.name);
    const legacy = models.legacy?.[name];
    const required = legacy ? Object.values(legacy.clips) : models.animations;
    required.forEach((animation) =>
    {
        if (!has.includes(animation)) problems.push(`public/${models.folder}/${name}.glb has no '${animation}' animation`);
    });
    if (legacy)
    {
        [ 'kneel_beg', 'impaled_spasm', 'flee' ].forEach((clip) =>
        {
            if (!legacy.clips[clip]) problems.push(`Legacy model '${name}' has no alias for '${clip}'`);
        });
        [ ...cast.assassinTypes, ...cast.briberTypes ].forEach((id) =>
        {
            if (cast.types[id]?.model === name && !legacy.clips.slash) problems.push(`Legacy model '${name}' cannot be used for an attacker without slash`);
        });
    }
});
// The first-person model requires articulated arms, wrists and all finger chains.
if (modelFiles.includes('nobleman'))
{
    const rig = readGlbJson('nobleman');
    const bones = new Set((rig?.skins?.[0]?.joints ?? []).map((index) => rig.nodes[index]?.name));
    for (const side of ['L', 'R'])
    {
        for (const joint of ['Upperarm', 'Forearm', 'Hand', ...['Index', 'Mid', 'Ring', 'Pinky', 'Thumb'].flatMap((digit) => [1, 2, 3].map((n) => digit + n))])
            if (!bones.has(side + '_' + joint)) problems.push('First-person arms missing bone ' + side + '_' + joint);
    }
    const primitive = rig?.meshes?.[0]?.primitives?.[0];
    if (!primitive?.attributes || primitive.attributes.JOINTS_0 === undefined || primitive.attributes.WEIGHTS_0 === undefined || primitive.indices === undefined)
        problems.push('First-person arms require an indexed skinned mesh');
}
modelFiles.forEach((name) =>
{
    if (!models.characters.includes(name) && !models.props.includes(name) && !(models.heroes ?? []).includes(name)) problems.push(`public/${models.folder}/${name}.glb is not listed in cast.json "models"`);
});

// Sound (src/data/sound.json): every effect and loop has its file in audio/raw, every name an
// event plays is an effect or a group, and every file in audio/raw is used somewhere.
const sound = read('sound.json');
const audioFolder = new URL('../audio/raw/', import.meta.url);
const audioFiles = existsSync(audioFolder) ? readdirSync(audioFolder).filter((file) => file.endsWith('.mp3')).map((file) => file.slice(0, -4)) : [];
const soundNames = [ ...Object.entries(sound.effects).map(([ name, settings ]) => settings.file ?? name), ...Object.keys(sound.loops), sound.armyMarch.sound ];

// A missing file is only a warning: the game skips that sound and plays on.
soundNames.forEach((name) =>
{
    if (!audioFiles.includes(name)) console.log(`Warning: sound.json names '${name}' but there is no audio/raw/${name}.mp3 (it stays silent)`);
});
Object.entries(sound.groups).forEach(([ group, { effects } ]) =>
{
    effects.forEach((name) => { if (!sound.effects[name]) problems.push(`sound.json group ${group}: '${name}' is not in "effects"`); });
});
// Every voice belongs to a kind of prisoner in cast.json (a typo would leave him at the plain pitch).
Object.keys(sound.voices ?? {}).forEach((typeId) =>
{
    if (!cast.types[typeId]) problems.push(`sound.json voices: '${typeId}' is not a type in cast.json`);
});
Object.entries(sound.on).forEach(([ event, entries ]) =>
{
    entries.forEach((entry) =>
    {
        const name = typeof entry === 'string' ? entry : entry.play;
        if (!sound.effects[name] && !sound.groups[name]) problems.push(`sound.json on.${event}: '${name}' is not an effect or a group`);
    });
});
audioFiles.forEach((name) =>
{
    if (!soundNames.includes(name)) problems.push(`audio/raw/${name}.mp3 is not used in sound.json`);
});

if (problems.length > 0)
{
    console.log(problems.join('\n'));
    process.exit(1);
}

console.log('All good: pictures, kinds, shouts, rings, models and sounds all fit together.');
