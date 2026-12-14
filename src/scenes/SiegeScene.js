// The siege: placeholder screen shown at the end of each court day.
// For now it only lists the prisoners impaled today and how many Chips each is worth.
// The real siege (and scoring the Chips) comes in part 2.
import Phaser from 'phaser';
import { addPixelText } from '../ui/pixelFont.js';
import { addButton } from '../ui/button.js';
import palette from '../data/palette.json';

export class SiegeScene extends Phaser.Scene
{
    constructor ()
    {
        super('Siege');
    }

    // The court passes in { day, loyalty, impaled }.
    init (data)
    {
        this.day = data.day;
        this.loyalty = data.loyalty;
        this.impaled = data.impaled;
    }

    create ()
    {
        this.cameras.main.setBackgroundColor(palette.night);

        addPixelText(this, 135, 50, 'SIEGE', palette.red, 5);
        addPixelText(this, 135, 90, `END OF DAY ${this.day}`, palette.bone, 2);

        this.listImpaled();

        // Go back to court for the next day, keeping today's loyalty.
        addButton(this, 135, 420, 'NEXT DAY', () =>
        {
            this.scene.start('Court', { day: this.day + 1, loyalty: this.loyalty });
        });
    }

    // One row per impaled prisoner: their type on the left, their Chips on the right.
    listImpaled ()
    {
        addPixelText(this, 135, 130, 'IMPALED TODAY', palette.brass, 1);

        if (this.impaled.length === 0)
        {
            addPixelText(this, 135, 160, 'No one.', palette.bone, 2);
            return;
        }

        addPixelText(this, 246, 130, 'CHIPS', palette.brass, 1).setOrigin(1, 0.5);

        this.impaled.forEach((prisoner, index) =>
        {
            const y = 156 + index * 26;

            addPixelText(this, 24, y, prisoner.name, palette.bone, 2).setOrigin(0, 0.5);
            addPixelText(this, 246, y, String(prisoner.chips), palette.gold, 2).setOrigin(1, 0.5);
        });
    }
}
