// A test scene to check touch and "game feel" on a phone.
// Two boxes at the bottom: red = spare the prisoner, black = impale.
// No art yet, just coloured boxes.
import Phaser from 'phaser';
import { addPixelText } from '../ui/pixelFont.js';
import palette from '../data/palette.json';

// Turns '#8C1C1C' into 0x8C1C1C, the number form Phaser shapes want.
const toNumber = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;

export class TestScene extends Phaser.Scene
{
    constructor ()
    {
        super('Test');
    }

    create ()
    {
        const { width, height } = this.scale;

        this.cameras.main.setBackgroundColor(palette.night);

        addPixelText(this, width / 2, 40, 'Judge the prisoner', palette.bone, 1);

        // Box size and position. Two boxes side by side near the bottom.
        const boxWidth = 110;
        const boxHeight = 80;
        const boxY = height - 70;

        const redBox = this.add.rectangle(width / 2 - 65, boxY, boxWidth, boxHeight, toNumber(palette.blood));
        const blackBox = this.add.rectangle(width / 2 + 65, boxY, boxWidth, boxHeight, toNumber(palette.iron));

        // A thin gold outline so the black box shows up on the dark background.
        blackBox.setStrokeStyle(1, toNumber(palette.brass));

        // Make the boxes tappable.
        redBox.setInteractive();
        blackBox.setInteractive();

        redBox.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.judge(redBox, 'SPARED', palette.bone));
        blackBox.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.judge(blackBox, 'IMPALED', palette.red));

        // The verdict word appears here. Empty at first.
        this.verdict = null;
    }

    // Called when a box is tapped.
    judge (box, word, color)
    {
        // Remove the last verdict word, if there is one.
        if (this.verdict)
        {
            this.verdict.destroy();
        }

        const { width, height } = this.scale;

        // Show the new word in the middle of the screen.
        this.verdict = addPixelText(this, width / 2, height / 2 - 20, word, color, 4);

        // Small screen shake: 150 milliseconds, moving up to 1% of the screen.
        this.cameras.main.shake(150, 0.01, true);

        // Make the tapped box "press in" a little, then spring back.
        box.setScale(1);
        this.tweens.add({
            targets: box,
            scale: 0.92,
            duration: 60,
            yoyo: true
        });

        // Make the word pop in.
        this.verdict.setScale(5);
        this.tweens.add({
            targets: this.verdict,
            scale: 4,
            duration: 120
        });
    }
}
