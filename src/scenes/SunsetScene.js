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
import sunset from '../data/sunset.json';
import { drawHillBackground, drawForest, addArmy, armyFlees } from './hill/hillArt.js';
import { drawHands, drawRings } from './day/hands.js';
import { LAYOUT } from './day/layout.js';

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

        // The victory: the forest, the army fleeing, crows over the rainy dusk hill.
        drawHillBackground(this, sunset.background, sunset.shade);
        drawForest(this, this.run.forest, 5, sunset.forestGrowMs);
        const today = soldiersFor(this.run.day);
        const soldiers = addArmy(this, today.count * 3, today.kinds, 2);
        this.time.delayedCall(sunset.fleeAfterMs, () => armyFlees(this, soldiers, sunset.fleeWithinMs));
        for (let i = 0; i < sunset.crows; i++) crowCircling(this, { x: 0, y: 120, width: 360, height: 120 }, 3, true);

        this.picksLeft = spendCoinsOnPicks(this.run);
        this.time.delayedCall(sunset.victoryMs, () => this.startPicking());
    }

    // A dark sheet over the hill, the TAKE A RING ribbon, Vlad's hands at the bottom, and
    // the first offer. The words sit on the ribbon either side of its eagle.
    startPicking ()
    {
        this.add.rectangle(0, 0, 360, 640, toNumber(palette.night), sunset.sheetAlpha).setOrigin(0, 0).setDepth(20);
        this.add.image(sunset.bannerX, sunset.bannerY, sunset.banner).setDepth(21);
        sunset.words.forEach((part) => addPixelText(this, sunset.bannerX + part.x, sunset.bannerY + part.y, part.text, palette.bone, 2).setDepth(21));
        drawHands(this, 21);
        this.showOffer();
    }

    // Three rings to choose from (or the next day, if no picks or rings are left).
    showOffer ()
    {
        const offer = this.picksLeft > 0 ? ringOffer(this.run) : [];

        if (offer.length === 0)
        {
            this.time.delayedCall(sunset.leaveMs, () => this.nextDay());
            return;
        }

        this.offer?.destroy();
        this.offer = this.add.container(0, 0).setDepth(22);

        // Each ring on a wooden plaque: its picture on the left, what it does on the right.
        offer.forEach((ring, index) =>
        {
            const y = sunset.firstCardY + index * sunset.cardGap;
            const middle = y + sunset.contentDrop;
            const card = this.add.image(180, y, sunset.card);
            const picture = this.add.image(sunset.ringX, middle, ring.picture).setScale(sunset.ringScale);
            const words = addPixelParagraph(this, sunset.powerX, 0, ring.power, palette.bone, 2, sunset.powerWidth);
            words.setY(Math.round(middle - words.height / 2));

            card.setInteractive();
            card.once(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.pick(ring, picture));
            this.offer.add([ card, picture, words ]);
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
            duration: sunset.flyMs,
            ease: 'Quad.easeIn',
            onComplete: () =>
            {
                picture.destroy();
                drawRings(this);
                this.picksLeft -= 1;
                this.picking = false;
                this.time.delayedCall(sunset.nextOfferMs, () => this.showOffer());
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
