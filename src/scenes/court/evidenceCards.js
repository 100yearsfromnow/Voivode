// The evidence cards on the desk, under the prisoner. Tap one to read it large.
// The Golden Cup relic puts a gold border round the card with the tell.
import Phaser from 'phaser';
import { ownedEffects } from '../../relics/relics.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText, addPixelParagraph } from '../../ui/pixelFont.js';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';

// The evidence cards: one, two or three paper strips across the desk, one under another.
// Full width, so the words can be big (size 2) and still fit in two lines.
// Tap one to read it larger.
export function drawEvidence (scene, evidence)
{
    scene.evidenceCards = [];
    scene.tellFrame = null; // the old one went with the last prisoner's things

    let top = LAYOUT.cards.top;

    evidence.forEach((text) =>
    {
        const card = drawCard(scene, top, text);
        top += card.height + LAYOUT.cards.gap;
    });

    drawTellBorders(scene);
}

// The Golden Cup relic: the evidence card with a tell gets a faint gold border.
// The border is a thin gold frame just outside the card, where it shows against the dark desk.
// Called again when relics change (debug menu), so it first removes any old frame.
export function drawTellBorders (scene)
{
    if (scene.tellFrame)
    {
        scene.tellFrame.destroy();
        scene.tellFrame = null;
    }

    const cup = ownedEffects(scene.run, 'tellBorder')[0];
    const card = scene.evidenceCards[scene.prisoner.tellIndex];

    if (!cup || !card)
    {
        return;
    }

    const thickness = cup.width;
    scene.tellFrame = scene.add.rectangle(card.x, card.y, card.width + thickness * 2, card.height + thickness * 2, toNumber(palette[cup.color]));

    // Put it at the very back of this prisoner's things, so the card is drawn over it.
    scene.prisonerParts.addAt(scene.tellFrame, 0);
}

// One evidence card: a paper strip whose top edge is at `top`, as tall as its words need.
// Returns the card (its height says how much room it took).
export function drawCard (scene, top, text)
{
    const c = LAYOUT.cards;

    // Make the words first, to find out how tall the strip must be.
    const words = addPixelParagraph(scene, 180, top + c.pad + 1, text, palette.earth, 2, c.width - 12);
    const height = words.height + c.pad * 2 + 2;

    const card = scene.add.rectangle(180, top + height / 2, c.width, height, toNumber(palette.bone));
    card.setStrokeStyle(1, toNumber(palette.brass));

    card.setInteractive();
    card.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => openCard(scene, text));
    scene.evidenceCards.push(card);

    scene.prisonerParts.add([ card, words ]);
    return card;
}

// Shows one evidence card large in the middle of the screen. Tap it again to close it.
export function openCard (scene, text)
{
    if (scene.state !== 'judging' || scene.bigCard)
    {
        return;
    }

    // A dark sheet over everything. It also catches taps, so nothing behind it can be touched.
    const shade = scene.add.rectangle(180, 320, 360, 640, toNumber(palette.night), 0.85);

    const words = addPixelParagraph(scene, 180, 0, text, palette.earth, 3, 293);
    const cardHeight = words.height + 75;
    const top = 320 - cardHeight / 2;
    words.setY(top + 48);

    const card = scene.add.rectangle(180, 320, 320, cardHeight, toNumber(palette.bone));
    card.setStrokeStyle(3, toNumber(palette.brass));

    const label = addPixelText(scene, 180, top + 21, 'EVIDENCE', palette.blood, 3);
    const hint = addPixelText(scene, 180, top + cardHeight + 18, 'Tap to close', palette.bone, 2);

    scene.bigCard = scene.add.container(0, 0, [ shade, card, label, words, hint ]);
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
