// The story at the start of a new run from the title screen: two short cards. Tap
// anywhere for the next card; SKIP goes straight to the court. Words in src/data/story.json.
import { loadLegend } from '../game/legend.js';
import Phaser from 'phaser';
import { startScene } from './sceneLoader.js';
import { playSceneLoops } from '../sound/sound.js';
import { toNumber } from '../ui/colors.js';
import { royalText, royalParagraph, royalPanel, ink } from '../ui/royalUI.js';
import { addButton } from '../ui/button.js';
import storyData from '../data/story.json';
import { newRun } from '../game/run.js';
import palette from '../data/palette.json';
import {startupReady} from '../ui/startupStatus.js';
import { hideLoadedWorld } from '../three/worldLoader.js';

export class StoryScene extends Phaser.Scene
{
    constructor ()
    {
        super('Story');
    }

    create ()
    {
        hideLoadedWorld();   // a 2D screen: no 3D world under it
        // The loops sound.json lists for this scene, if any (src/sound/sound.js).
        // Audio must never prevent the first story card from appearing.
        try{playSceneLoops(this);}catch(error){console.warn('Story audio unavailable',error);}

        this.cameras.main.setBackgroundColor(palette.night);

        // An invisible box over the whole screen catches taps to go to the next card.
        // The SKIP button is drawn on top of it, so tapping SKIP doesn't also turn a card.
        const tapArea = this.add.zone(180, 320, 360, 640);
        tapArea.setInteractive();
        tapArea.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.showCard(this.cardIndex + 1));

        addButton(this, 304, 32, 'SKIP', () => this.startReign(), 1, { width: 84 }).setDepth(10);

        // Phaser reuses this scene object, so clear what an earlier visit left behind.
        this.started = false;
        this.card = null;
        this.cardIndex = -1;
        this.showCard(0);
        startupReady('Story');
        // No 3D renderer or large model burst while the phone displays the story.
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
        const words = royalParagraph(this, 180, 0, text, { size: 20, color: palette.earth, maxWidth: 266, lineSpacing: 7 });
        const paperHeight = Math.max(220, words.height + 100);
        const top = Math.round(300 - paperHeight / 2);
        const paper = royalPanel(this, 180, 300, 316, paperHeight, { fill: ink.paper, border: ink.dim });
        const heading = royalText(this, 180, top + 30, 'THE CHRONICLE', { size: 15, color: palette.earth });
        words.setY(top + 56);
        const counter = royalText(this, 180, top + paperHeight - 21, `${number} / ${total}`, { size: 13, color: palette.earth });
        const hint = royalText(this, 180, 567, 'Tap to continue', { size: 16, color: ink.gold });
        return this.add.container(0, 0, [ paper, heading, words, counter, hint ]);

    }

    // Starts a new run in the court.
    startReign ()
    {
        if (this.started)
        {
            return; // a fast double tap could otherwise start the court twice
        }

        this.started = true;
        startScene(this,'Day', { run: newRun(loadLegend()) });
    }
}
