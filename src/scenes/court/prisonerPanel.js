// The prisoner: kneeling big in the middle of the hall, his plea in a speech scroll beside
// his head, and his name on the brass plate on the desk front, with skulls for his WORTH
// and coins for his FINE (and the numbers too with SHOW NUMBERS ON). Also brings
// the next prisoner in. Everything about one prisoner goes in scene.prisonerParts, so it
// can be cleared in one go.
import Phaser from 'phaser';
import { hiddenCardsToday, useRumour } from '../../consequences/consequences.js';
import { makePrisoner } from '../../court/makePrisoner.js';
import { chooseLook } from '../../court/prisonerLook.js';
import { debugOptions } from '../../debug/debugMenu.js';
import { makeFigure } from '../../effects/prisonerFigure.js';
import { makeLookTextures, removeLookTextures } from '../../effects/prisonerLooks.js';
import { makeStage, walkIn } from '../../effects/verdictAnimations.js';
import { toNumber } from '../../ui/colors.js';
import { addIconRow } from '../../ui/pixelIcons.js';
import { skullsFor, coinsForFine } from '../../ui/showCounts.js';
import { showNumbers } from '../../settings.js';
import { showFirstHint } from '../../ui/hints.js';
import { addPixelText, addPixelParagraph } from '../../ui/pixelFont.js';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import prisonerData from '../../data/prisoners.json';
import { drawEvidence } from './evidenceCards.js';
import { drawDayCounter } from './hillStrip.js';
import { LAYOUT, DEPTH } from './layout.js';
import { drawQuestionButton } from './question.js';

// Brings in the next prisoner. The sun starts moving with the first.
export function nextPrisoner (scene)
{
    // Clear away the last prisoner's things: plate, evidence, scroll, stamp.
    if (scene.prisonerParts)
    {
        scene.prisonerParts.destroy();
        scene.stage.destroy(); // the stage is kept apart from prisonerParts: see drawPrisoner
    }

    // The last prisoner's recoloured pictures are no longer needed.
    removeLookTextures(scene, scene.lookTextures ?? []);

    hideSpeech(scene);

    scene.prisonerNumber += 1;
    scene.dayStarted = true;

    // A spared Saxon merchant's betrayal can hide evidence cards today.
    scene.prisoner = makePrisoner(prisonerData, rules, scene.day, hiddenCardsToday(scene.run));

    // How this prisoner looks (clothes, hair, skin, marks) and his own name: never the
    // same as anyone else's today (src/data/variants.json).
    scene.looksToday = scene.looksToday ?? { keys: [], names: [] };
    scene.prisoner.look = chooseLook(scene.prisoner.type, scene.looksToday);

    // Everything about this prisoner goes in one Container, so it can be removed in one go.
    // It sits with the objects on the desk.
    scene.prisonerParts = scene.add.container(0, 0).setDepth(DEPTH.objects);

    drawPrisoner(scene, scene.prisoner);
    drawNamePlate(scene, scene.prisoner);

    // A spared Beggar's rumour: the first guilty prisoner of the day glows gold.
    if (useRumour(scene.run, scene.prisoner))
    {
        drawRumourGlow(scene);
    }
    drawEvidence(scene, scene.prisoner.evidence);
    drawDayCounter(scene);
    scene.drawDebugGuilt();

    // A new prisoner can be asked a question again.
    scene.asked = false;
    scene.prisonerAnswer = null;
    drawQuestionButton(scene);

    // The prisoner walks in. The sun keeps moving while they do; seals work once they kneel.
    arrive(scene);
}

// The new prisoner walks in from the side, then kneels, says his plea, and judging begins.
// They come from the opposite side to the one the last spared prisoner walked off to.
// The sun keeps moving while they walk (see CourtScene.update).
export function arrive (scene)
{
    const ready = () =>
    {
        scene.state = 'judging';
        drawPrisonerText(scene);
        drawQuestionButton(scene);
        showPrisonerHint(scene);
    };

    if (debugOptions.cutawayOff)
    {
        // Debug menu: animations off. Judging starts at once.
        ready();
        return;
    }

    scene.state = 'waiting';
    walkIn(scene, scene.stage, scene.figure, scene.enterFrom ?? 'left', ready);
}

// Day 1 only: one hint per prisoner, each shown once, after they have walked in (so it
// never hides the walk). First how to judge, then the RULEBOOK, then what the last
// verdict did (stakes scare armies, spared people return), then ASK, JAIL and the rings.
export function showPrisonerHint (scene)
{
    const lastVerdict = scene.verdicts.length > 0 ? scene.verdicts[scene.verdicts.length - 1].verdict : null;
    showFirstHint(scene, [ 'seal', 'evidence', 'rulebook', lastVerdict, 'question', 'jail', 'rings' ]);
}

// The prisoner kneels in the hall, behind the desk, which hides his knees.
export function drawPrisoner (scene, prisoner)
{
    // The stage: the hall down to the top edge of the desk. The verdict animations happen
    // in here, and anything outside it is cut off. It is drawn between the hall and the
    // desk. (Its depth only works outside a Container, so it is not one of prisonerParts.)
    scene.stage = makeStage(scene, { ...LAYOUT.stage });
    scene.stage.setDepth(DEPTH.stage);

    // The prisoner's pictures (prisoners.json "art"), recoloured for his look.
    // (x, y) is the point between his knees.
    const type = prisonerData.types.find((t) => t.id === prisoner.type);
    const made = makeLookTextures(scene, prisoner.type, type.art, prisoner.look);
    scene.lookTextures = made.keys;

    scene.figure = makeFigure(scene, LAYOUT.prisonerX, LAYOUT.feetY, made.art, prisoner.look.mirrored);
    scene.stage.add(scene.figure);
}

// The brass plate on the desk front: the prisoner's own name, what he is (Noble, Thief...)
// under it in small letters, and under that what their
// stake is worth at the siege (1 to 5 skulls for WORTH, their Chips) and the gold a FINE
// brings (1 to 5 coins). With SHOW NUMBERS ON the numbers sit beside them.
function drawNamePlate (scene, prisoner)
{
    const p = LAYOUT.namePlate;

    // A brass plate with a gold rim and a dark edge, so it stands out from the carving.
    const edge = scene.add.rectangle(p.x, p.y, p.width + 2, p.height + 2, toNumber(palette.night));
    const plate = scene.add.rectangle(p.x, p.y, p.width, p.height, toNumber(palette.brass));
    plate.setStrokeStyle(2, toNumber(palette.gold));

    const name = addPixelText(scene, p.x, p.y - 15, prisoner.look.name, palette.night, 2);
    const kind = addPixelText(scene, p.x, p.y - 4, prisoner.name.toUpperCase(), palette.earth, 1);
    scene.prisonerParts.add([ edge, plate, name, kind ]);

    // Skulls on the left half of the plate, coins on the right half.
    // The icons are drawn twice the size, so they can be counted at a glance on a phone.
    const rowY = p.y + 14;
    const skullsX = p.x - p.width / 4;
    const coinsX = p.x + p.width / 4;
    const numbers = showNumbers();
    const shift = numbers ? 10 : 0; // room for the number beside the icons
    const gap = 15;

    scene.prisonerParts.add(addIconRow(scene, 'skull', skullsFor(prisoner.chips), skullsX - shift, rowY, gap, 2));
    scene.prisonerParts.add(addIconRow(scene, 'coin', coinsForFine(prisoner.fine), coinsX - shift, rowY, gap, 2));

    if (numbers)
    {
        scene.prisonerParts.add(addPixelText(scene, skullsX + 34, rowY, `${prisoner.chips}`, palette.night, 1).setOrigin(0, 0.5));
        scene.prisonerParts.add(addPixelText(scene, coinsX + 34, rowY, `${prisoner.fine}`, palette.night, 1).setOrigin(0, 0.5));
    }
}

// ---------------------------------------------------------------- The speech scroll

// Tapping the prisoner shows his words again (the plea, or his answer once asked).
// A zone over his body catches the tap; it lies over the hall, not over the desk.
export function createPrisonerTap (scene)
{
    const z = LAYOUT.dropZone;
    const zone = scene.add.zone(z.x, z.y, z.width, z.height).setOrigin(0, 0);

    zone.setInteractive();
    zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
    {
        if (scene.state === 'judging')
        {
            drawPrisonerText(scene);
        }
    });
}

// The prisoner's words in the speech scroll: his plea, or (once Vlad has asked) his
// answer, which may hold a clue. Size 2 text, big enough to read on a phone.
// The scroll goes away after speechSeconds (court.json); tap him to see it again.
export function drawPrisonerText (scene)
{
    const prisoner = scene.prisoner;
    const words = scene.prisonerAnswer
        ? { text: scene.prisonerAnswer, color: palette.blood }
        : { text: prisoner.plea, color: palette.night };

    drawSpeechPanel(scene, [ { text: words.text, color: words.color, size: 2 } ]);

    // Fade it out after a while. (A new scroll stops the old fade: see drawSpeechPanel.)
    scene.speechTimer = scene.time.delayedCall(rules.speechSeconds * 1000, () => hideSpeech(scene));
}

// Removes the speech scroll, if it is up.
export function hideSpeech (scene)
{
    if (scene.speechTimer)
    {
        scene.speechTimer.remove();
        scene.speechTimer = null;
    }
    if (scene.prisonerText)
    {
        scene.prisonerText.destroy();
        scene.prisonerText = null;
    }
}

// Draws the speech scroll beside the prisoner's head: a parchment box with lines of text,
// top to bottom, and a tail pointing at his mouth. Each line is { text, color, size };
// long lines wrap onto more rows. Used for the plea and answer (drawPrisonerText) and for
// what happened after a verdict (verdicts.js), which stays until the next prisoner.
// It replaces whatever the scroll showed before. The ASK button moves to just under it.
export function drawSpeechPanel (scene, lines)
{
    hideSpeech(scene);

    const s = LAYOUT.scroll;
    const middleX = s.left + s.width / 2;
    const gap = 6;
    const parts = [];

    // Lay the lines out from the top of the scroll downwards.
    let y = s.top + s.pad;

    lines.forEach((line) =>
    {
        const words = addPixelParagraph(scene, middleX, y, line.text, line.color, line.size, s.textWidth);
        parts.push(words);
        y += words.height + gap;
    });

    const bottom = y - gap + s.pad;
    const height = bottom - s.top;

    // The tail: a point from the scroll's right edge, low down, to the prisoner's mouth.
    // Drawn first, so the scroll's edge covers its root.
    const tail = scene.add.graphics();
    const right = s.left + s.width;
    const rootY = Math.min(bottom - 4, s.tailTo.y - 8);
    tail.fillStyle(toNumber(palette.brass));
    tail.fillTriangle(right - 2, rootY - 13, right - 2, rootY + 1, s.tailTo.x + 1, s.tailTo.y + 1);
    tail.fillStyle(toNumber(palette.bone));
    tail.fillTriangle(right - 3, rootY - 11, right - 3, rootY - 1, s.tailTo.x, s.tailTo.y);

    // The parchment: bone with a brass edge and a dark outline.
    const outline = scene.add.rectangle(middleX, s.top + height / 2, s.width + 2, height + 2, toNumber(palette.night));
    const paper = scene.add.rectangle(middleX, s.top + height / 2, s.width, height, toNumber(palette.bone));
    paper.setStrokeStyle(2, toNumber(palette.brass));

    // The paper goes first, so the words are drawn on top of it.
    scene.prisonerText = scene.add.container(0, 0, [ tail, outline, paper ].concat(parts));
    scene.prisonerText.setDepth(DEPTH.words);

    // ASK sits just under the scroll.
    scene.askTop = bottom + LAYOUT.ask.gap;
    drawQuestionButton(scene);
}

// The Beggar's rumour: a gold frame round the prisoner, 2 pixels thick, and a word under
// it. Plain pixels, no blur, so it stays sharp.
export function drawRumourGlow (scene)
{
    const z = LAYOUT.dropZone;

    const glow = scene.add.rectangle(z.x + z.width / 2, z.y + z.height / 2, z.width, z.height);
    glow.setStrokeStyle(2, toNumber(palette.gold));

    const word = addPixelText(scene, z.x + z.width - 4, z.y + 10, 'RUMOUR', palette.gold, 2);
    word.setOrigin(1, 0.5);

    // prisonerParts is drawn above the prisoner, so the frame shows over him.
    scene.prisonerParts.add([ glow, word ]);
}
