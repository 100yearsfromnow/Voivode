// The evidence cards under the prisoner box. Tap one to read it large.
// The Golden Cup relic puts a gold border round the card with the tell.
import Phaser from 'phaser';
import { ownedEffects } from '../../relics/relics.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText, addPixelParagraph } from '../../ui/pixelFont.js';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';

// The evidence cards: one, two or three boxes side by side. Tap one to read it bigger.
export function drawEvidence (scene, evidence)
{
    scene.evidenceCards = [];
    scene.tellFrame = null; // the old one went with the last prisoner's things

    // Card widths for 1, 2 and 3 cards. Three cards are narrow, so they are a bit taller.
    const widths = { 1: 213, 2: 167, 3: 109 };
    const cardWidth = widths[evidence.length] ?? 109;
    const cardHeight = evidence.length >= 3 ? LAYOUT.cardHeightForThree : LAYOUT.cardHeight;
    const gap = evidence.length >= 3 ? 8 : 11;
    const totalWidth = evidence.length * cardWidth + (evidence.length - 1) * gap;
    const left = 180 - totalWidth / 2;

    evidence.forEach((text, index) =>
    {
        const x = left + cardWidth / 2 + index * (cardWidth + gap);
        drawCard(scene, x, LAYOUT.cardsY, cardWidth, cardHeight, text);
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

// One small evidence card.
export function drawCard (scene, x, y, width, height, text)
{
    const top = y - height / 2;

    const card = scene.add.rectangle(x, y, width, height, toNumber(palette.bone));
    card.setStrokeStyle(1, toNumber(palette.brass));

    const label = addPixelText(scene, x, top + 12, 'EVIDENCE', palette.blood, 1);
    const words = addPixelParagraph(scene, x, top + 27, text, palette.earth, 1, width - 13);

    card.setInteractive();
    card.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => openCard(scene, text));
    scene.evidenceCards.push(card);

    scene.prisonerParts.add([ card, label, words ]);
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
    const hint = addPixelText(scene, 180, top + cardHeight + 16, 'Tap to close', palette.bone, 1);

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
