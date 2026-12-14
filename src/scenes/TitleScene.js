// The title screen: the throne hall at night with the VOIVODE logo dripping blood,
// "TAP TO BEGIN" and the GORE and SHOW NUMBERS options. Its pieces live in src/scenes/title/;
// its numbers in src/data/title.json.
import Phaser from 'phaser';
import { loadArt } from '../ui/art.js';
import { addPixelText } from '../ui/pixelFont.js';
import { addButton } from '../ui/button.js';
import { toNumber } from '../ui/colors.js';
import { getGore, setGore, getShowNumbers, setShowNumbers } from '../settings.js';
import { drawTitleArt } from './title/titleArt.js';
import { startLogoDrips } from './title/logoDrips.js';
import { DEPTH } from './title/layout.js';
import title from '../data/title.json';
import palette from '../data/palette.json';

export class TitleScene extends Phaser.Scene
{
    constructor ()
    {
        super('Title');
    }

    // Loads the art pictures (public/assets) once, before the game starts.
    // Every later scene can then use them by name.
    preload ()
    {
        loadArt(this);
    }

    create ()
    {
        const { width, height } = this.scale;

        this.cameras.main.setBackgroundColor(palette.night);

        // The hall, the hill and its stakes, candles and crows.
        drawTitleArt(this);

        // The logo, centred, in the upper part of the screen, with blood running off it.
        const logo = this.add.image(0, title.logo.top, 'title_logo').setOrigin(0, 0).setDepth(DEPTH.logo);
        logo.x = Math.floor((width - logo.width) / 2);
        startLogoDrips(this, logo);

        this.drawTapToBegin();

        // A tap (or click) anywhere starts the story cards, then the court. An invisible box covers the whole
        // screen to catch it. The GORE and SHOW NUMBERS buttons sit on top of this box, so tapping
        // a button changes the setting instead of starting the game.
        const tapArea = this.add.zone(width / 2, height / 2, width, height);
        tapArea.setInteractive();
        tapArea.once(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
        {
            this.scene.start('Story');
        });

        this.drawGoreButton();
        this.drawNumbersButton();
    }

    // "TAP TO BEGIN" under the logo, on a dark strip so it reads well over the carpet.
    // It gently fades down and back up, over and over.
    drawTapToBegin ()
    {
        const tap = title.tap;
        const words = addPixelText(this, this.scale.width / 2, tap.y, tap.text, palette[tap.color], tap.size);
        const backing = this.add.rectangle(this.scale.width / 2, tap.y, words.displayWidth + 16, words.displayHeight + 10,
            toNumber(palette[tap.backing]), tap.backingAlpha);

        backing.setDepth(DEPTH.text);
        words.setDepth(DEPTH.text);

        this.tweens.add({
            targets: words,
            alpha: tap.lowAlpha,
            duration: tap.pulseMs,
            ease: 'Sine.easeInOut',
            yoyo: true,
            repeat: -1
        });
    }

    // The GORE option at the bottom: FULL (blood) or REDUCED (dark dust instead).
    // Tapping it switches between the two. The choice is remembered for next time.
    drawGoreButton ()
    {
        if (this.goreButton)
        {
            this.goreButton.destroy();
        }

        this.goreButton = addButton(this, this.scale.width / 2, title.gore.y, `GORE: ${getGore()}`, () =>
        {
            setGore(getGore() === 'FULL' ? 'REDUCED' : 'FULL');
            this.drawGoreButton();
        }, title.gore.size);

        this.goreButton.setDepth(DEPTH.text);
    }

    // The SHOW NUMBERS option, just under GORE: OFF (the default: candles, skulls, coins and
    // soldiers instead of numbers) or ON (the numbers come back too). Tapping it switches.
    drawNumbersButton ()
    {
        if (this.numbersButton)
        {
            this.numbersButton.destroy();
        }

        this.numbersButton = addButton(this, this.scale.width / 2, title.numbers.y, `SHOW NUMBERS: ${getShowNumbers()}`, () =>
        {
            setShowNumbers(getShowNumbers() === 'OFF' ? 'ON' : 'OFF');
            this.drawNumbersButton();
        }, title.numbers.size);

        this.numbersButton.setDepth(DEPTH.text);
    }
}
