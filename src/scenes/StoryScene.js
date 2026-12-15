// The story at the start of a new run from the title screen: two short cards. Tap
// anywhere for the next card; SKIP goes straight to the court. Words in src/data/story.json.
import Phaser from 'phaser';
import { playSceneLoops } from '../sound/sound.js';
import { toNumber } from '../ui/colors.js';
import { addPixelText, addPixelParagraph } from '../ui/pixelFont.js';
import { addButton } from '../ui/button.js';
import storyData from '../data/story.json';
import { newRun } from '../game/run.js';
import palette from '../data/palette.json';
import { hideWorld } from '../three/world.js';

export class StoryScene extends Phaser.Scene
{
    constructor ()
    {
        super('Story');
    }

    create ()
    {
        hideWorld();   // a 2D screen: no 3D world under it
        // The loops sound.json lists for this scene, if any (src/sound/sound.js).
        playSceneLoops(this);

        this.cameras.main.setBackgroundColor(palette.night);

        // An invisible box over the whole screen catches taps to go to the next card.
        // The SKIP button is drawn on top of it, so tapping SKIP doesn't also turn a card.
        const tapArea = this.add.zone(180, 320, 360, 640);
        tapArea.setInteractive();
        tapArea.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.showCard(this.cardIndex + 1));

        addButton(this, 304, 32, 'SKIP', () => this.startReign(), 1);

        // Phaser reuses this scene object, so clear what an earlier visit left behind.
        this.started = false;
        this.card = null;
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
        const words = addPixelParagraph(this, 180, 0, text, palette.earth, 3, 293);
        const paperHeight = words.height + 64;
        const top = Math.round(293 - paperHeight / 2);

        const paper = this.add.rectangle(180, 293, 320, paperHeight, toNumber(palette.bone));
        paper.setStrokeStyle(3, toNumber(palette.red));

        words.setY(top + 32);

        const counter = addPixelText(this, 180, top + paperHeight + 19, `${number} / ${total}`, palette.brass, 1);
        const hint = addPixelText(this, 180, 560, 'Tap to continue', palette.bone, 1);

        return this.add.container(0, 0, [ paper, words, counter, hint ]);
    }

    // Starts a new run in the court.
    startReign ()
    {
        if (this.started)
        {
            return; // a fast double tap could otherwise start the court twice
        }

        this.started = true;
        this.scene.start('Day', { run: newRun() });
    }
}
