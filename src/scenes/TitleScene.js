// The title screen: the word VOIVODE and "Tap to begin".
import Phaser from 'phaser';
import { addPixelText } from '../ui/pixelFont.js';
import palette from '../data/palette.json';

export class TitleScene extends Phaser.Scene
{
    constructor ()
    {
        super('Title');
    }

    create ()
    {
        const { width, height } = this.scale;

        this.cameras.main.setBackgroundColor(palette.night);

        // The game's name, big and gold.
        addPixelText(this, width / 2, height / 2 - 40, 'VOIVODE', palette.gold, 5);

        // The hint below it, smaller, gently blinking.
        const hint = addPixelText(this, width / 2, height / 2 + 30, 'Tap to begin', palette.bone, 2);

        this.tweens.add({
            targets: hint,
            alpha: 0.3,
            duration: 700,
            yoyo: true,
            repeat: -1
        });

        // A tap (or click) anywhere starts the test scene.
        this.input.once(Phaser.Input.Events.POINTER_UP, () =>
        {
            this.scene.start('Test');
        });
    }
}
