// The cards shown at dawn, before the first prisoner: a new decree, NEWS of spared
// prisoners coming back (src/consequences/consequences.js), and tonight's army.
// Tap to go from one card to the next.
import Phaser from 'phaser';
import { resolveLabel } from '../../consequences/consequences.js';
import { newDecreeOn } from '../../court/decrees.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText, addPixelParagraph } from '../../ui/pixelFont.js';
import armyData from '../../data/armies.json';
import decreeData from '../../data/decrees.json';
import palette from '../../data/palette.json';
import { DEPTH } from './layout.js';

// At dawn on day 2 and after, a new decree comes into force: put its card in the
// queue of dawn cards shown before the first prisoner. `decreeCardDay` remembers which
// day was already announced, so the card is not queued twice for the same day.
export function announceNewDecree (scene)
{
    const decree = newDecreeOn(scene.day);

    if (!decree || scene.run.decreeCardDay === scene.day)
    {
        return;
    }

    scene.run.decreeCardDay = scene.day;
    const card = decreeData.dawnCard;
    scene.run.dawnCards.push({ kind: 'decree', title: card.title, text: decree.text, effect: card.note });
}

// The dawn card for tonight's army: its name, who they are, and how strong they are.
export function armyCard (scene)
{
    const army = armyData.armies[scene.day - 1];

    return {
        title: armyData.dawnCard.title,
        text: `${army.name}: ${army.about}`,
        effect: resolveLabel(scene.run, army),
        good: false
    };
}

// Shows the cards one at a time; tapping anywhere goes to the next.
// `onDone` runs after the last card (straight away if there are none).
//   cards: [ { title, text, effect, good } ]
//   effect (optional) is drawn under the text; good = true for good news (blue), false for bad (red)
export function showDawnCards (scene, cards, onDone, index = 0)
{
    if (scene.dawnCard)
    {
        scene.dawnCard.destroy();
        scene.dawnCard = null;
    }

    if (index >= cards.length)
    {
        onDone();
        return;
    }

    scene.state = 'waiting';
    scene.dawnCard = drawDawnCard(scene, cards[index], index + 1, cards.length);

    // Wait a moment before taps count, so a tap meant for the last screen doesn't skip the card.
    scene.time.delayedCall(250, () =>
    {
        if (!scene.dawnCard)
        {
            return;
        }

        const shade = scene.dawnCard.getAt(0);
        shade.setInteractive();
        shade.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => showDawnCards(scene, cards, onDone, index + 1));
    });
}

// One NEWS card: a dark sheet, DAWN and the day, then a paper card with the news on it.
// Returns the Container. Its first part is the dark sheet, which catches the taps.
export function drawDawnCard (scene, card, number, total)
{
    const shade = scene.add.rectangle(180, 320, 360, 640, toNumber(palette.night));

    // The news and its effect, measured first so the paper can be made to fit them.
    const mainColor = card.good ? palette.sky : palette.blood;
    const words = addPixelParagraph(scene, 180, 0, card.text, palette.earth, 3, 293);
    const effect = card.effect ? addPixelParagraph(scene, 180, 0, card.effect, mainColor, 3, 293) : null;
    const effectHeight = effect ? effect.height + 14 : 0;
    const paperHeight = words.height + effectHeight + 85;
    const top = 307 - paperHeight / 2;

    // DAWN and the day sit above the paper, moved up if the paper is tall (a long decree).
    const heading = addPixelText(scene, 180, Math.min(120, top - 21), `DAWN  DAY ${scene.day}`, palette.gold, 3);

    const paper = scene.add.rectangle(180, 307, 320, paperHeight, toNumber(palette.bone));
    paper.setStrokeStyle(3, toNumber(card.good ? palette.gold : palette.red));

    const title = addPixelText(scene, 180, top + 24, card.title, mainColor, 3);
    words.setY(top + 53);

    const parts = [ shade, heading, paper, title, words ];

    if (effect)
    {
        effect.setY(top + 53 + words.height + 19);
        parts.push(effect);
    }

    if (total > 1)
    {
        parts.push(addPixelText(scene, 180, top + paperHeight + 19, `${number} / ${total}`, palette.brass, 1));
    }

    parts.push(addPixelText(scene, 180, 560, 'Tap to continue', palette.bone, 1));

    const container = scene.add.container(0, 0, parts);
    container.setDepth(DEPTH.overlay);
    return container;
}
