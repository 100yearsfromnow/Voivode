// The title screen: the word VOIVODE, "Tap to begin", and the GORE option.
import Phaser from 'phaser';
import { loadArt } from '../ui/art.js';
import { addPixelText } from '../ui/pixelFont.js';
import { addButton } from '../ui/button.js';
import { getGore, setGore } from '../settings.js';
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

        // The game's name, big and gold.
        addPixelText(this, width / 2, height / 2 - 53, 'VOIVODE', palette.gold, 7);

        // The hint below it, smaller, gently blinking.
        const hint = addPixelText(this, width / 2, height / 2 + 40, 'Tap to begin', palette.bone, 3);

        this.tweens.add({
            targets: hint,
            alpha: 0.3,
            duration: 700,
            yoyo: true,
            repeat: -1
        });

        // A tap (or click) anywhere starts the story cards, then the court. An invisible box covers the whole
        // screen to catch it. The GORE button sits on top of this box, so tapping the
        // button changes the setting instead of starting the game.
        const tapArea = this.add.zone(width / 2, height / 2, width, height);
        tapArea.setInteractive();
        tapArea.once(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
        {
            this.scene.start('Story');
        });

        this.drawGoreButton();
    }

    // The GORE option near the bottom: FULL (blood) or REDUCED (dark dust instead).
    // Tapping it switches between the two. The choice is remembered for next time.
    drawGoreButton ()
    {
        if (this.goreButton)
        {
            this.goreButton.destroy();
        }

        this.goreButton = addButton(this, this.scale.width / 2, 560, `GORE: ${getGore()}`, () =>
        {
            setGore(getGore() === 'FULL' ? 'REDUCED' : 'FULL');
            this.drawGoreButton();
        });
    }
}
