// The QUESTION button. Vlad asks the prisoner one question. It costs questionCostSeconds of
// daylight (court.json) and can be asked once per prisoner. The answer comes from prisoners.json:
// a guilty prisoner's answer has a small slip in it, an innocent one's is plain.
import Phaser from 'phaser';
import { toNumber } from '../../ui/colors.js';
import { addPixelText, addPixelParagraph } from '../../ui/pixelFont.js';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import { spendDaylight } from './dayClock.js';
import { LAYOUT } from './layout.js';

// A small button on the desk, under the rulebook. drawQuestionButton colours it.
export function createQuestionButton (scene)
{
    const q = LAYOUT.question;

    scene.questionBox = scene.add.rectangle(q.x, q.y, q.width, q.height, toNumber(palette.blood));
    scene.questionBox.setInteractive();
    scene.questionBox.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => askQuestion(scene));

    scene.questionWords = scene.add.container(0, 0);
    drawQuestionButton(scene);
}

// True if the QUESTION button can be used right now: a prisoner is at the desk, they have
// not been asked yet, and there is more daylight left than the question costs.
export function canAsk (scene)
{
    return scene.state === 'judging' && !scene.asked && scene.timeLeft > rules.questionCostSeconds;
}

// Draws the button lit (red with gold edge) when it can be used, dark when it can't.
export function drawQuestionButton (scene)
{
    const q = LAYOUT.question;
    const ready = canAsk(scene);

    scene.questionBox.setFillStyle(toNumber(ready ? palette.blood : palette.earth));
    scene.questionBox.setStrokeStyle(1, toNumber(ready ? palette.gold : palette.wood));

    scene.questionWords.removeAll(true);
    const color = ready ? palette.bone : palette.wood;
    scene.questionWords.add(addPixelText(scene, q.x, q.y - 7, 'QUESTION', color, 1));
    scene.questionWords.add(addPixelText(scene, q.x, q.y + 5, scene.asked ? 'ASKED' : `-${rules.questionCostSeconds} SEC`, color, 1));
}

// Asks the prisoner at the desk: costs daylight, then shows their answer.
export function askQuestion (scene)
{
    if (!canAsk(scene) || scene.bigCard || scene.rulebook)
    {
        return;
    }

    scene.asked = true;
    spendDaylight(scene, rules.questionCostSeconds);
    showAnswer(scene);
    drawQuestionButton(scene);
}

// The prisoner's answer, in gold at the bottom of the prisoner box. It belongs to this
// prisoner's things, so it is cleared when the next prisoner comes in.
export function showAnswer (scene)
{
    const box = LAYOUT.prisonerBox;
    const top = box.y - box.height / 2;
    const words = addPixelParagraph(scene, box.x, top + LAYOUT.stageHeight + 78, scene.prisoner.answer, palette.gold, 1, box.width - 27);
    scene.prisonerParts.add(words);
}
