// The prisoner panel: the box in the top half where each prisoner stands, with their
// name, their plea, and (if Vlad asked) their answer. Also brings the next prisoner in.
// Everything about one prisoner goes in scene.prisonerParts, so it can be cleared in one go.
import { hiddenCardsToday, useRumour } from '../../consequences/consequences.js';
import { makePrisoner } from '../../court/makePrisoner.js';
import { debugOptions } from '../../debug/debugMenu.js';
import { makeStage, makeFigure, walkIn } from '../../effects/verdictAnimations.js';
import { toNumber } from '../../ui/colors.js';
import { showFirstHint } from '../../ui/hints.js';
import { addPixelText, addPixelParagraph } from '../../ui/pixelFont.js';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import prisonerData from '../../data/prisoners.json';
import { drawEvidence } from './evidenceCards.js';
import { drawDayCounter } from './hillStrip.js';
import { LAYOUT } from './layout.js';
import { drawQuestionButton } from './question.js';

// Brings in the next prisoner. Prisoners keep coming until the sun sets.
export function nextPrisoner (scene)
{
    // Clear away the last prisoner's box, cards and stamp.
    if (scene.prisonerParts)
    {
        scene.prisonerParts.destroy();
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

// The top half: a box with a stand-in figure, the prisoner's type and their plea.
// The bottom of the box is left free for their answer to a QUESTION (see showAnswer).
export function drawPrisoner (scene, prisoner)
{
    const box = LAYOUT.prisonerBox;
    const top = box.y - box.height / 2;

    const frame = scene.add.rectangle(box.x, box.y, box.width, box.height, toNumber(palette.earth));
    frame.setStrokeStyle(1, toNumber(palette.wood));

    // The stage: the window above the name where the prisoner stands. The verdict
    // animations happen in here, and anything outside it is cut off.
    scene.stage = makeStage(scene, { x: box.x - box.width / 2 + 1, y: top + 1, width: box.width - 2, height: LAYOUT.stageHeight });

    // A plain greybox figure where the prisoner's portrait will go later.
    // (x, y) is the point between its feet.
    scene.figure = makeFigure(scene, box.x, top + LAYOUT.stageHeight - 2);
    scene.stage.add(scene.figure);

    const name = addPixelText(scene, box.x, top + LAYOUT.stageHeight + 12, prisoner.name, palette.gold, 3);

    const plea = addPixelParagraph(scene, box.x, top + LAYOUT.stageHeight + 33, prisoner.plea, palette.bone, 1, box.width - 27);

    scene.prisonerParts.add([ frame, scene.stage, name, plea ]);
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
