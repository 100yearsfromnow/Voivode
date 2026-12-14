// The story at the start of every new reign: a few short cards that say who you are
// and how the game works. Tap anywhere to go to the next card. SKIP goes straight
// to the court. The words live in src/data/story.json.
import Phaser from 'phaser';
import { addPixelText, addPixelParagraph } from '../ui/pixelFont.js';
import { addButton } from '../ui/button.js';
import storyData from '../data/story.json';
import palette from '../data/palette.json';

// Turns '#8C1C1C' into 0x8C1C1C, the number form Phaser shapes want.
const toNumber = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;

export class StoryScene extends Phaser.Scene
{
    constructor ()
    {
        super('Story');
    }

    create ()
    {
        this.cameras.main.setBackgroundColor(palette.night);

        // An invisible box over the whole screen catches taps to go to the next card.
        // The SKIP button is drawn on top of it, so tapping SKIP doesn't also turn a card.
        const tapArea = this.add.zone(135, 240, 270, 480);
        tapArea.setInteractive();
        tapArea.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.showCard(this.cardIndex + 1));

        addButton(this, 228, 24, 'SKIP', () => this.startReign(), 1);

        this.cardIndex = -1;
        this.showCard(0);
    }

    // Shows card number `index` (0 = the first). After the last card, the reign begins.
    showCard (index)
    {
        if (index >= storyData.cards.length)
        {
            this.startReign();
            return;
        }

        if (this.card)
        {
            this.card.destroy();
        }

        this.cardIndex = index;
        this.card = this.drawCard(storyData.cards[index], index + 1, storyData.cards.length);
    }

    // One card: a paper sheet with the story words, "2 / 4" under it and a reminder to tap.
    // Returns a Container so the whole card can be removed in one go.
    drawCard (text, number, total)
    {
        const words = addPixelParagraph(this, 135, 0, text, palette.earth, 2, 220);
        const paperHeight = words.height + 48;
        const top = Math.round(220 - paperHeight / 2);

        const paper = this.add.rectangle(135, 220, 240, paperHeight, toNumber(palette.bone));
        paper.setStrokeStyle(2, toNumber(palette.red));

        words.setY(top + 24);

        const counter = addPixelText(this, 135, top + paperHeight + 14, `${number} / ${total}`, palette.brass, 1);
        const hint = addPixelText(this, 135, 420, 'Tap to continue', palette.bone, 1);

        return this.add.container(0, 0, [ paper, words, counter, hint ]);
    }

    // Starts a fresh reign in the court. Passing {} means "no old run: make a new one".
    startReign ()
    {
        if (this.started)
        {
            return; // a fast double tap could otherwise start the court twice
        }

        this.started = true;
        this.scene.start('Court', {});
    }
}
