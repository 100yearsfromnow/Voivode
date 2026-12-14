// THE FEAST: after each siege won, Vlad dines at a long table among the stakes at dusk,
// and spends his gold on relics.
//
// What the player can do:
//   - tap one of the 4 relics for sale to buy it (its price is on its tag). With all 5
//     rings full, first choose which ring to give up.
//   - REROLL: new relics on the table. It costs 2 gold, then 1 more each time.
//   - STAKE: an extra stake for the court (3 gold, at most 2 at each Feast). Bought stakes
//     are kept until used, once the day's own stakes run out (src/court/stakes.js).
//   - LEAVE: on to the next day in court.
//
// This file connects the pieces. They live in src/scenes/feast/:
//   layout.js   where everything sits on the screen, and draw order
//   table.js    the greybox picture of the table among the stakes
//   wares.js    the relics for sale, buying, REROLL, extra stakes, and replacing a ring
//
// The shop's rules (prices, rerolls) are in src/feast/feast.js, and the numbers in
// src/data/gold.json. Each relic's 'rarity' (src/data/relics.json) sets its price.
import Phaser from 'phaser';
import { newFeast } from '../feast/feast.js';
import { addArt } from '../ui/art.js';
import { addButton } from '../ui/button.js';
import { toNumber } from '../ui/colors.js';
import { addPixelText } from '../ui/pixelFont.js';
import palette from '../data/palette.json';
import { LAYOUT, DEPTH, SHADE } from './feast/layout.js';
import { drawFeastTable } from './feast/table.js';
import { drawShop } from './feast/wares.js';

export class FeastScene extends Phaser.Scene
{
    constructor ()
    {
        super('Feast');
    }

    // The siege passes in { run }: the whole reign so far, with the gold just earned.
    init (data)
    {
        this.run = data.run;

        // The relics on the table, and how many rerolls so far (src/feast/feast.js).
        this.feast = newFeast(this.run);

        this.shopParts = null; // what drawShop drew last, so it can be redrawn
        this.message = null;   // the short line under the relics, if one is showing
    }

    create ()
    {
        this.cameras.main.setBackgroundColor(palette.night);

        // The hill at dusk behind everything, darkened so the words stand out.
        addArt(this, 'siege_hill', 0, 0, DEPTH.hill);
        this.add.rectangle(180, 320, 360, 640, toNumber(palette.night), SHADE).setDepth(DEPTH.shade);

        addPixelText(this, 180, LAYOUT.titleY, 'THE FEAST', palette.red, 4);
        drawFeastTable(this);

        addPixelText(this, 180, LAYOUT.waresTop - 46, 'TAP A RELIC TO BUY IT', palette.brass, 1);
        drawShop(this);

        // LEAVE: the feast is over, on to the next day.
        addButton(this, LAYOUT.leaveX, LAYOUT.buttonsY, 'LEAVE', () =>
        {
            this.run.day += 1;
            this.scene.start('Court', { run: this.run });
        }, 2);
    }
}
