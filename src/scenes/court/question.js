// The ASK button, just under the prisoner's speech scroll. Vlad asks the prisoner one
// question. It costs questionCostSeconds of daylight (court.json) and can be asked once per
// prisoner. The answer comes from prisoners.json: a guilty prisoner's answer has a small
// slip in it, an innocent one's is plain. It shows in the speech scroll.
import Phaser from 'phaser';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import { showNumbers } from '../../settings.js';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import { spendDaylight } from './dayClock.js';
import { LAYOUT, DEPTH } from './layout.js';
import { drawPrisonerText } from './prisonerPanel.js';

// The button: a box that drawQuestionButton colours and moves under the scroll.
export function createQuestionButton (scene)
{
    const a = LAYOUT.ask;

    scene.askTop = LAYOUT.scroll.top; // moved under the scroll whenever the scroll is drawn
    scene.questionBox = scene.add.rectangle(a.left, scene.askTop, a.width, a.height, toNumber(palette.blood));
    scene.questionBox.setOrigin(0, 0).setDepth(DEPTH.words);
    scene.questionBox.setInteractive();
    scene.questionBox.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => askQuestion(scene));

    scene.questionWords = scene.add.container(0, 0).setDepth(DEPTH.words);
    scene.questionLook = null; // nothing drawn yet (the scene is reused each day)
    drawQuestionButton(scene);
}

// True if ASK can be used right now: a prisoner is at the desk, they have not been asked
// yet, and there is more daylight left than the question costs.
export function canAsk (scene)
{
    return scene.state === 'judging' && !scene.asked && scene.timeLeft > rules.questionCostSeconds;
}

// Draws the button. When it can be used it is clearly lit: dark red with a gold border and
// "ASK -8S" in gold. Once asked it reads ASKED in dull colours. With no prisoner kneeling
// (one walking in, or a verdict playing out) it is hidden.
export function drawQuestionButton (scene)
{
    const a = LAYOUT.ask;
    const ready = canAsk(scene);
    const shown = scene.state === 'judging';

    // Only redraw when something changed (this is also called every frame, see CourtScene.update).
    const look = `${ready} ${scene.asked} ${shown} ${scene.askTop}`;
    if (scene.questionLook === look)
    {
        return;
    }
    scene.questionLook = look;

    scene.questionBox.setVisible(shown).setY(scene.askTop);
    scene.questionBox.setFillStyle(toNumber(ready ? palette.blood : palette.iron));
    scene.questionBox.setStrokeStyle(ready ? 2 : 1, toNumber(ready ? palette.gold : palette.dusk));

    scene.questionWords.removeAll(true);

    if (shown)
    {
        // "ASK -8S" (the daylight it costs) with SHOW NUMBERS ON; just "ASK" with it OFF.
        const cost = showNumbers() ? ` -${rules.questionCostSeconds}S` : '';
        const label = scene.asked ? 'ASKED' : `ASK${cost}`;
        scene.questionWords.add(addPixelText(scene, a.left + a.width / 2, scene.askTop + a.height / 2, label, ready ? palette.gold : palette.dusk, 2));
    }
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

// The prisoner's answer, in the speech scroll in place of the plea.
export function showAnswer (scene)
{
    scene.prisonerAnswer = scene.prisoner.answer;
    drawPrisonerText(scene);
}
