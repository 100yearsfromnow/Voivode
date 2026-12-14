// The prisoner: where they stand in the hall, and the speech panel above their head with
// their name, their plea, and (if Vlad asked) their answer. Also brings the next prisoner in.
// Everything about one prisoner goes in scene.prisonerParts, so it can be cleared in one go.
import { hiddenCardsToday, useRumour } from '../../consequences/consequences.js';
import { makePrisoner } from '../../court/makePrisoner.js';
import { debugOptions } from '../../debug/debugMenu.js';
import { makeFigure } from '../../effects/prisonerFigure.js';
import { makeStage, walkIn } from '../../effects/verdictAnimations.js';
import { toNumber } from '../../ui/colors.js';
import { showFirstHint } from '../../ui/hints.js';
import { addPixelText, addPixelParagraph } from '../../ui/pixelFont.js';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import prisonerData from '../../data/prisoners.json';
import { drawEvidence } from './evidenceCards.js';
import { drawDayCounter } from './hillStrip.js';
import { LAYOUT, DEPTH } from './layout.js';
import { drawQuestionButton } from './question.js';
import { drawQueue } from './queue.js';
import { showWarrantHint } from './seals.js';

// Brings in the next prisoner from the queue by the door. The sun starts moving with the first.
export function nextPrisoner (scene)
{
    // Clear away the last prisoner's box, cards and stamp.
    if (scene.prisonerParts)
    {
        scene.prisonerParts.destroy();
        scene.stage.destroy(); // the stage is kept apart from prisonerParts: see drawPrisoner
    }

    scene.prisonerNumber += 1;
    scene.dayStarted = true;
    drawQueue(scene); // one fewer waiting by the door

    // A spared Saxon merchant's betrayal can hide evidence cards today.
    scene.prisoner = makePrisoner(prisonerData, rules, scene.day, hiddenCardsToday(scene.run));

    // Everything about this prisoner goes in one Container, so it can be removed in one go.
    scene.prisonerParts = scene.add.container(0, 0);

    drawPrisoner(scene, scene.prisoner);

    // A spared Beggar's rumour: the first guilty prisoner of the day glows gold.
    if (useRumour(scene.run, scene.prisoner))
    {
        drawRumourGlow(scene);
    }
    drawEvidence(scene, scene.prisoner.evidence);
    drawDayCounter(scene);
    scene.drawDebugGuilt();

    // A clean warrant: "Drag a seal here" shows again.
    showWarrantHint(scene, true);

    // A new prisoner can be asked a question again.
    scene.asked = false;
    drawQuestionButton(scene);

    // The prisoner walks in. The sun keeps moving while they do; seals work once they stand still.
    arrive(scene);
}

// The new prisoner walks in from the side, then judging begins.
// They come from the opposite side to the one the last spared prisoner walked off to.
// The sun keeps moving while they walk (see CourtScene.update).
export function arrive (scene)
{
    if (debugOptions.cutawayOff)
    {
        // Debug menu: animations off. Judging starts at once.
        scene.state = 'judging';
        showPrisonerHint(scene);
        return;
    }

    scene.state = 'waiting';
    walkIn(scene, scene.stage, scene.figure, scene.enterFrom ?? 'left', () =>
    {
        scene.state = 'judging';
        showPrisonerHint(scene);
    });
}

// Day 1 only: one hint per prisoner, each shown once, after they have walked in (so it
// never hides the walk). First how to judge, then the RULEBOOK, then what the last
// verdict did (stakes scare armies, spared people return), then QUESTION and JAIL.
export function showPrisonerHint (scene)
{
    const lastVerdict = scene.verdicts.length > 0 ? scene.verdicts[scene.verdicts.length - 1].verdict : null;
    showFirstHint(scene, [ 'seal', 'rulebook', lastVerdict, 'question', 'jail' ]);
}

// The prisoner stands in the hall, behind the desk, with their name and plea in a dark
// panel above their head (see drawPrisonerText).
export function drawPrisoner (scene, prisoner)
{
    const box = LAYOUT.prisonerBox;
    const left = box.x - box.width / 2;
    const top = LAYOUT.topBar.height;

    // The stage: the part of the hall where the prisoner stands, down to the top edge of
    // the desk. The verdict animations happen in here, and anything outside it is cut off.
    // It is drawn between the hall and the desk, so the desk hides the prisoner's feet.
    // (Its depth only works outside a Container, so it is not one of prisonerParts.)
    scene.stage = makeStage(scene, { x: left, y: top, width: box.width, height: LAYOUT.stageBottom - top });
    scene.stage.setDepth(DEPTH.stage);

    // The prisoner's picture if their type has art (prisoners.json "art"), or else a
    // plain box figure. (x, y) is the point between their feet.
    scene.figure = makeFigure(scene, box.x, LAYOUT.feetY, artFor(prisoner));
    scene.stage.add(scene.figure);

    scene.prisonerAnswer = null;
    drawPrisonerText(scene);
}

// The poses of this prisoner's type, from prisoners.json, or null if it has no art yet.
function artFor (prisoner)
{
    const type = prisonerData.types.find((t) => t.id === prisoner.type);

    return type && type.art ? type.art : null;
}

// The prisoner's name, WORTH and plea on a dark panel above their head, so the words are
// easy to read over the art and never cover the prisoner. Once Vlad has asked a QUESTION,
// their answer (in gold) takes the plea's place: the plea has no clues, the answer may.
// Size 2 text: big enough to read on a phone.
export function drawPrisonerText (scene)
{
    const prisoner = scene.prisoner;
    const words = scene.prisonerAnswer
        ? { text: scene.prisonerAnswer, color: palette.gold }
        : { text: prisoner.plea, color: palette.bone };

    drawSpeechPanel(scene, [
        { text: prisoner.name, color: palette.gold, size: 3 },
        // What their stake is worth at the siege (their Chips), and the gold a FINE brings.
        { text: `WORTH ${prisoner.chips}  FINE ${prisoner.fine} GOLD`, color: palette.brass, size: 2 },
        { text: words.text, color: words.color, size: 2 }
    ]);
}

// Draws the speech panel above the prisoner's head: a dark box with lines of text, top to
// bottom. Each line is { text, color, size }; long lines wrap onto more rows.
// Used for the plea (drawPrisonerText) and for what happened after a verdict (verdicts.js).
// It replaces whatever the panel showed before.
export function drawSpeechPanel (scene, lines)
{
    if (scene.prisonerText)
    {
        scene.prisonerText.destroy();
    }

    const panel = LAYOUT.speech;
    const pad = 4;   // space inside the box, above and below the words
    const gap = 4;   // space between two lines
    const parts = [];

    // Lay the lines out from the top of the panel downwards.
    let y = panel.top + pad;

    lines.forEach((line) =>
    {
        const words = addPixelParagraph(scene, 180, y, line.text, line.color, line.size, panel.textWidth);
        parts.push(words);
        y += words.height + gap;
    });

    const height = y - gap + pad - panel.top;
    const box = scene.add.rectangle(180, panel.top + height / 2, panel.width, height, toNumber(palette.night));
    box.setStrokeStyle(1, toNumber(palette.wood));

    // The box goes first, so the words are drawn on top of it.
    scene.prisonerText = scene.add.container(0, 0, [ box ].concat(parts));
}

// The Beggar's rumour: a gold frame around the prisoner box, 2 pixels thick, and a word
// at the top. Plain pixels, no blur, so it stays sharp.
export function drawRumourGlow (scene)
{
    const box = LAYOUT.prisonerBox;

    const glow = scene.add.rectangle(box.x, box.y, box.width + 5, box.height + 5);
    glow.setStrokeStyle(3, toNumber(palette.gold));

    // The word sits low on the right, clear of the speech panel and the queue.
    const word = addPixelText(scene, box.x + box.width / 2 - 8, LAYOUT.stageBottom - 26, 'RUMOUR', palette.gold, 2);
    word.setOrigin(1, 0.5);

    scene.prisonerParts.add([ glow, word ]);
}
