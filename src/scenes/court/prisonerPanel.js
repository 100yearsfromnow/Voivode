// The prisoner panel: the box in the top half where each prisoner stands, with their
// name, their plea, and (if Vlad asked) their answer. Also brings the next prisoner in.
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

// Brings in the next prisoner. Prisoners keep coming until the sun sets.
export function nextPrisoner (scene)
{
    // Clear away the last prisoner's box, cards and stamp.
    if (scene.prisonerParts)
    {
        scene.prisonerParts.destroy();
        scene.stage.destroy(); // the stage is kept apart from prisonerParts: see drawPrisoner
    }

    scene.prisonerNumber += 1;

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

    // A new prisoner can be asked a question again.
    scene.asked = false;
    drawQuestionButton(scene);

    // The prisoner walks in. The clock only starts once they are standing in front of you.
    arrive(scene);
}

// The new prisoner walks in from the side, then judging begins.
// They come from the opposite side to the one the last spared prisoner walked off to.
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
// panel just above the evidence cards (see drawPrisonerText).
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

// The prisoner's name, WORTH and plea (and their answer, once Vlad has asked a QUESTION) on a
// dark panel, so the words are easy to read over the art. The panel sits just above the
// evidence cards and grows upwards to fit the words.
export function drawPrisonerText (scene)
{
    if (scene.prisonerText)
    {
        scene.prisonerText.destroy();
    }

    const box = LAYOUT.prisonerBox;
    const textWidth = box.width - 27;
    const pad = 7;

    // Make the words first (at y 0), to find out how tall the panel must be.
    const name = addPixelText(scene, box.x, 0, scene.prisoner.name, palette.gold, 3);
    // What their stake is worth at the siege (their Chips): higher rank, higher worth.
    // And the gold they pay if Vlad presses the FINE seal instead.
    const worth = addPixelText(scene, box.x, 0, `WORTH ${scene.prisoner.chips}   FINE ${scene.prisoner.fine} GOLD`, palette.brass, 1);
    const worthHeight = worth.height + 6;
    const plea = addPixelParagraph(scene, box.x, 0, scene.prisoner.plea, palette.bone, 1, textWidth);
    const answer = scene.prisonerAnswer
        ? addPixelParagraph(scene, box.x, 0, scene.prisonerAnswer, palette.gold, 1, textWidth)
        : null;

    const answerHeight = answer ? answer.height + 8 : 0;
    const height = pad + name.height * 3 + 6 + worthHeight + plea.height + answerHeight + pad;
    const top = LAYOUT.textBottom - height;

    // Now put each line in its place, top to bottom.
    name.setY(top + pad + name.height * 3 / 2);
    worth.setY(top + pad + name.height * 3 + 6 + worth.height / 2);
    plea.setY(top + pad + name.height * 3 + 6 + worthHeight);

    if (answer)
    {
        answer.setY(plea.y + plea.height + 8);
    }

    const panel = scene.add.rectangle(box.x, top + height / 2, box.width, height, toNumber(palette.night));
    panel.setStrokeStyle(1, toNumber(palette.wood));

    scene.prisonerText = scene.add.container(0, 0, [ panel, name, worth, plea, answer ].filter(Boolean));
}

// The Beggar's rumour: a gold frame around the prisoner box, 2 pixels thick, and a word
// at the top. Plain pixels, no blur, so it stays sharp.
export function drawRumourGlow (scene)
{
    const box = LAYOUT.prisonerBox;

    const glow = scene.add.rectangle(box.x, box.y, box.width + 5, box.height + 5);
    glow.setStrokeStyle(3, toNumber(palette.gold));

    const word = addPixelText(scene, box.x - box.width / 2 + 8, box.y - box.height / 2 + 11, 'RUMOUR', palette.gold, 1);
    word.setOrigin(0, 0.5);

    scene.prisonerParts.add([ glow, word ]);
}
