// Sunset, when Vlad survived the day: two seconds of victory on the big hill (his forest
// of stakes, the army running in panic), then he picks a ring: 1 of 3, tap one, plus one
// more pick for every 3 coins on the desk. Each ring slides onto his finger. Then dawn.
import Phaser from 'phaser';
import { ringOffer, spendCoinsOnPicks } from '../game/run.js';
import { soldiersFor } from '../game/army.js';
import { fire } from '../game/gameEvents.js';
import { addPixelText, addPixelParagraph } from '../ui/pixelFont.js';
import { toNumber } from '../ui/colors.js';
import { crowCircling } from '../effects/crows.js';
import palette from '../data/palette.json';
import { drawHillBackground, drawForest, addArmy, armyFlees } from './hill/hillArt.js';
import { drawHands, drawRings } from './day/hands.js';
import { LAYOUT } from './day/layout.js';

const VICTORY_MS = 2000;

export class SunsetScene extends Phaser.Scene
{
    constructor ()
    {
        super('Sunset');
    }

    create (data)
    {
        this.run = data.run;

        // Phaser keeps the same scene object from one sunset to the next, so the flags
        // from the last sunset must be cleared here, or nextDay() and pick() would think
        // they had already run (this froze the game after the 2nd sunset).
        this.leaving = false;
        this.picking = false;
        this.offer = null;

        this.cameras.main.setBackgroundColor(palette.night);
        fire(this, 'sunset');

        // The victory: the forest, the army fleeing, crows over the hill.
        drawHillBackground(this);
        drawForest(this, this.run.forest, 5, 600);
        const today = soldiersFor(this.run.day);
        const soldiers = addArmy(this, today.count * 3, today.kinds, 2);
        this.time.delayedCall(300, () => armyFlees(this, soldiers, 900));
        for (let i = 0; i < 3; i++) crowCircling(this, { x: 0, y: 120, width: 360, height: 120 }, 3, true);

        this.picksLeft = spendCoinsOnPicks(this.run);
        this.time.delayedCall(VICTORY_MS, () => this.startPicking());
    }

    // A dark sheet over the hill, Vlad's hands at the bottom, and the first offer.
    startPicking ()
    {
        this.add.rectangle(0, 0, 360, 640, toNumber(palette.night), 0.78).setOrigin(0, 0).setDepth(20);
        addPixelText(this, 180, 70, 'TAKE A RING', palette.gold, 3).setDepth(21);
        drawHands(this, 21);
        this.showOffer();
    }

    // Three rings to choose from (or the next day, if no picks or rings are left).
    showOffer ()
    {
        const offer = this.picksLeft > 0 ? ringOffer(this.run) : [];

        if (offer.length === 0)
        {
            this.time.delayedCall(500, () => this.nextDay());
            return;
        }

        this.offer?.destroy();
        this.offer = this.add.container(0, 0).setDepth(22);

        offer.forEach((ring, index) =>
        {
            const y = 150 + index * 104;
            const box = this.add.rectangle(180, y, 330, 92, toNumber(palette.earth)).setStrokeStyle(2, toNumber(palette.brass));
            const picture = this.add.image(72, y, ring.picture).setScale(2);
            const words = addPixelParagraph(this, 250, 0, ring.power, palette.bone, 2, 180);
            words.setY(Math.round(y - words.height / 2));

            box.setInteractive();
            box.once(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.pick(ring, picture));
            this.offer.add([ box, picture, words ]);
        });
    }

    // He takes `ring`: it flies down to his hand and slides onto a finger.
    pick (ring, picture)
    {
        if (this.picking) return;
        this.picking = true;

        this.run.rings.push(ring.id);
        fire(this, 'ringPicked', { ring: ring.id });

        const target = LAYOUT.hands.left;
        this.offer.remove(picture);
        picture.setDepth(23).setScale(1);
        this.offer.destroy();

        this.tweens.add({
            targets: picture,
            x: target.x + 80,
            y: target.y + 30,
            duration: 380,
            ease: 'Quad.easeIn',
            onComplete: () =>
            {
                picture.destroy();
                drawRings(this);
                this.picksLeft -= 1;
                this.picking = false;
                this.time.delayedCall(700, () => this.showOffer());
            }
        });
    }

    nextDay ()
    {
        if (this.leaving) return;
        this.leaving = true;
        this.run.day += 1;
        this.scene.start('Day', { run: this.run });
    }
}
