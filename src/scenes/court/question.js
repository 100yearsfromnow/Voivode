// The QUESTION button. Vlad asks the prisoner one question. It costs questionCostSeconds of
// daylight (court.json) and can be asked once per prisoner. The answer comes from prisoners.json:
// a guilty prisoner's answer has a small slip in it, an innocent one's is plain.
import Phaser from 'phaser';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import { spendDaylight } from './dayClock.js';
import { LAYOUT } from './layout.js';
import { drawPrisonerText } from './prisonerPanel.js';

// A button on the desk, above the rulebook. drawQuestionButton colours it.
export function createQuestionButton (scene)
{
    const q = LAYOUT.question;

    scene.questionBox = scene.add.rectangle(q.x, q.y, q.width, q.height, toNumber(palette.blood));
    scene.questionBox.setInteractive();
    scene.questionBox.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => askQuestion(scene));

    scene.questionWords = scene.add.container(0, 0);
    scene.questionLook = null; // nothing drawn yet (the scene is reused each day)
    drawQuestionButton(scene);
}

// True if the QUESTION button can be used right now: a prisoner is at the desk, they have
// not been asked yet, and there is more daylight left than the question costs.
export function canAsk (scene)
{
    return scene.state === 'judging' && !scene.asked && scene.timeLeft > rules.questionCostSeconds;
}

// Draws the button. When it can be used it is clearly lit: dark red with a thick gold
// border and bright words. When it can't (no prisoner at the desk, already asked, or not
// enough daylight left) it goes grey: dark iron with dull dusk words and border.
export function drawQuestionButton (scene)
{
    const q = LAYOUT.question;
    const ready = canAsk(scene);

    // Only redraw when something changed (this is also called every frame, see CourtScene.update).
    const look = `${ready} ${scene.asked}`;
    if (scene.questionLook === look)
    {
        return;
    }
    scene.questionLook = look;

    scene.questionBox.setFillStyle(toNumber(ready ? palette.blood : palette.iron));
    scene.questionBox.setStrokeStyle(ready ? 3 : 1, toNumber(ready ? palette.gold : palette.dusk));

    scene.questionWords.removeAll(true);
    const cost = scene.asked ? 'ASKED' : `-${rules.questionCostSeconds} SEC`;
    scene.questionWords.add(addPixelText(scene, q.x, q.y - 8, 'QUESTION', ready ? palette.bone : palette.dusk, 2));
    scene.questionWords.add(addPixelText(scene, q.x, q.y + 9, cost, ready ? palette.gold : palette.dusk, 2));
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

// The prisoner's answer, in gold under their plea. The name and plea panel is drawn
// again with the answer in it; it is cleared when the next prisoner comes in.
export function showAnswer (scene)
{
    scene.prisonerAnswer = scene.prisoner.answer;
    drawPrisonerText(scene);
}
