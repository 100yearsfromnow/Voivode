// Sunset, when Vlad survived the day: two seconds of victory on the big hill (his forest
// of stakes, the army running in panic), then he picks a ring (each shown big in a round
// gold frame): 1 of 3, tap one, plus one
// more pick for every 3 coins on the desk. Each ring slides onto his finger. Then dawn.
import Phaser from 'phaser';
import { playSceneLoops } from '../sound/sound.js';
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
import { hideWorld } from '../three/world.js';

export class SunsetScene extends Phaser.Scene
{
    constructor ()
    {
        super('Sunset');
    }

    create (data)
    {
        hideWorld();   // a 2D screen: no 3D world under it
        // The loops sound.json lists for this scene, if any (src/sound/sound.js).
        playSceneLoops(this);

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

    // A dark sheet over the hill, the TAKE A RING ribbon with the words under its eagle,
    // and the first offer. Vlad's hands are drawn now but hidden while he chooses (the
    // big framed rings fill the screen); they come back to catch the ring he takes.
    startPicking ()
    {
        this.add.rectangle(0, 0, 360, 640, toNumber(palette.night), sunset.sheetAlpha).setOrigin(0, 0).setDepth(20);
        this.add.image(sunset.bannerX, sunset.bannerY, sunset.banner).setDepth(21);
        addPixelText(this, sunset.bannerX, sunset.wordsY, sunset.words, palette[sunset.wordsColor], sunset.wordsSize).setDepth(21);
        drawHands(this, 21);
        this.showOffer();
    }

    // Shows or hides Vlad's hands and the rings on them.
    showHands (on)
    {
        [ this.leftHand, this.rightHand, this.handRings ].forEach((part) => part?.setVisible(on));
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

        this.showHands(false);
        this.offer?.destroy();
        this.offer = this.add.container(0, 0).setDepth(22);

        // Each ring big inside the round gold frame, the frames taking turns left and
        // right down the screen, with what the ring does beside it in 2 short lines.
        offer.forEach((ring, index) =>
        {
            const side = index % 2;
            const y = sunset.firstY + index * sunset.rowGap;
            const frameX = sunset.frameXs[side];
            const frame = this.add.image(frameX, y, sunset.frame);
            // The frame's hole sits a little below its middle (the cross is on top).
            const picture = this.add.image(frameX, y + 6, ring.picture + sunset.bigSuffix);
            const words = addPixelParagraph(this, sunset.powerXs[side], 0, ring.power, palette[sunset.powerColor], 2, sunset.powerWidth);
            words.setY(Math.round(y - words.height / 2));

            // The whole row is the button, so a thumb can't miss it.
            const row = this.add.zone(180, y, 360, sunset.rowGap).setInteractive();
            row.once(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.pick(ring, picture));
            this.offer.add([ frame, picture, words, row ]);
        });
    }

    // He takes `ring`: the offer goes, his hands come back, and the ring (now its normal
    // size) flies down to his hand and slides onto a finger.
    pick (ring, picture)
    {
        if (this.picking) return;
        this.picking = true;

        this.run.rings.push(ring.id);
        fire(this, 'ringPicked', { ring: ring.id });

        const target = LAYOUT.hands.left;
        this.offer.remove(picture);
        picture.setDepth(23).setTexture(ring.picture);
        this.offer.destroy();
        this.showHands(true);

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
