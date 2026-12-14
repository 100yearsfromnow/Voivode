// The evidence: the prisoner's things lie on the desk as objects (a letter, a purse, a
// pass...). Tap one to pick it up: a big close-up card with the object and its words in
// large text. Tap again to put it down.
// What each object looks like is in src/data/evidenceObjects.json: a picture made by
// npm run art, or a simple stand-in of plain boxes until its art arrives.
// The Golden Cup relic puts a gold frame round the object that breaks a rule.
import Phaser from 'phaser';
import { ownedEffects } from '../../relics/relics.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText, addPixelParagraph } from '../../ui/pixelFont.js';
import objectData from '../../data/evidenceObjects.json';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';

// Lays the evidence objects on the desk, one per spot (LAYOUT.evidence.spots).
//   evidence: [ { text, object } ] from makePrisoner
export function drawEvidence (scene, evidence)
{
    scene.evidenceCards = [];
    scene.tellFrame = null; // the old one went with the last prisoner's things

    evidence.forEach((card, index) =>
    {
        const [ x, y ] = LAYOUT.evidence.spots[index];
        const thing = makeObject(scene, card.object, x, y, 1);

        // Tap the object to pick it up. The hit area is its whole box, so small things
        // are easy to tap.
        thing.setSize(thing.getData('width'), thing.getData('height'));
        thing.setInteractive();
        thing.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => openCard(scene, card));

        scene.prisonerParts.add(thing);
        scene.evidenceCards.push(thing);
    });

    drawTellBorders(scene);
}

// Makes one evidence object as a Container centred on (x, y), blown up `scale` times
// (a whole number, so its pixels stay square). Its width and height (at scale 1) are kept
// in its data. Uses the object's picture, or its stand-in boxes if it has no picture yet.
export function makeObject (scene, id, x, y, scale)
{
    const object = objectData[id];
    const thing = scene.add.container(x, y);
    let width;
    let height;

    if (object.picture)
    {
        const picture = scene.add.image(0, 0, object.picture);
        width = picture.width;
        height = picture.height;

        // Whole pixels: an odd-sized picture is moved half a pixel, so it stays sharp.
        picture.setPosition((width % 2) / 2, (height % 2) / 2);
        thing.add(picture);
    }
    else
    {
        // The stand-in: plain boxes measured from its top-left corner.
        width = object.width;
        height = object.height;

        object.standIn.forEach(([ left, top, w, h, color ]) =>
        {
            const box = scene.add.rectangle(left - Math.floor(width / 2), top - Math.floor(height / 2), w, h, toNumber(palette[color]));
            thing.add(box.setOrigin(0, 0));
        });
    }

    thing.setScale(scale);
    thing.setData({ width, height });
    return thing;
}

// The Golden Cup relic: the object with a tell gets a gold frame round it.
// Called again when relics change (debug menu), so it first removes any old frame.
export function drawTellBorders (scene)
{
    if (scene.tellFrame)
    {
        scene.tellFrame.destroy();
        scene.tellFrame = null;
    }

    const cup = ownedEffects(scene.run, 'tellBorder')[0];
    const thing = scene.evidenceCards[scene.prisoner.tellIndex];

    if (!cup || !thing)
    {
        return;
    }

    const frame = scene.add.rectangle(thing.x, thing.y, thing.getData('width') + 4, thing.getData('height') + 4);
    frame.setStrokeStyle(cup.width, toNumber(palette[cup.color]));
    scene.tellFrame = frame;

    // Put it at the very back of this prisoner's things, so the object is drawn over it.
    scene.prisonerParts.addAt(frame, 0);
}

// The close-up: a big card in the middle of the screen with EVIDENCE at the top, the
// object blown up, and its words in large text. Tap anywhere to put it down.
// The sun keeps moving while it is open.
export function openCard (scene, card)
{
    if (scene.state !== 'judging' || scene.bigCard || scene.rulebook)
    {
        return;
    }

    // A dark sheet over everything. It also catches taps, so nothing behind it can be touched.
    const shade = scene.add.rectangle(180, 320, 360, 640, toNumber(palette.night), 0.7);

    const words = addPixelParagraph(scene, 180, 0, card.text, palette.night, 3, 270);

    // The object as big as fits: 3 times, or 2 times for a wide one.
    const object = objectData[card.object];
    const objectWidth = object.picture ? scene.textures.get(object.picture).getSourceImage().width : object.width;
    const objectHeight = object.picture ? scene.textures.get(object.picture).getSourceImage().height : object.height;
    const scale = objectWidth * 3 <= 260 && objectHeight * 3 <= 140 ? 3 : 2;

    const cardHeight = 52 + words.height + 16 + objectHeight * scale + 40;
    const top = Math.round(320 - cardHeight / 2);

    const outline = scene.add.rectangle(180, 320, 284, cardHeight + 2, toNumber(palette.night));
    const paper = scene.add.rectangle(180, 320, 282, cardHeight, toNumber(palette.bone));
    paper.setStrokeStyle(3, toNumber(palette.brass));

    const label = addPixelText(scene, 180, top + 22, 'EVIDENCE', palette.blood, 3);
    words.setY(top + 44);

    const thing = makeObject(scene, card.object, 180, Math.round(top + 52 + words.height + 8 + (objectHeight * scale) / 2), scale);
    const hint = addPixelText(scene, 180, top + cardHeight - 14, 'TAP TO PUT DOWN', palette.earth, 1);

    // Vlad's right hand holds the letter up while he reads, in the bottom right corner.
    const hand = scene.add.image(360, 640, 'hand_letter').setOrigin(1, 1);

    scene.bigCard = scene.add.container(0, 0, [ shade, hand, outline, paper, label, words, thing, hint ]);
    scene.bigCard.setDepth(DEPTH.overlay);

    shade.setInteractive();
    shade.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => closeCard(scene));
}

export function closeCard (scene)
{
    if (scene.bigCard)
    {
        scene.bigCard.destroy();
        scene.bigCard = null;
    }
}
