// The end of a run. If the army reached the gate: its horns sound and the gate breaks.
// (If an assassin reached Vlad, the court already showed his dagger and the red crack.)
// Then a black flash and a blade, and Vlad's head on a stake outside the Sultan's palace
// at dusk. If he had become DRACULA, bats circle the stake and the head opens its red
// eyes: "But Dracula never dies." Then the end screen: his forest on the hill, the days
// survived, the dead, his hand, and PLAY AGAIN. Words and times in src/data/ending.json.
import Phaser from 'phaser';
import { newRun } from '../game/run.js';
import { soldiersFor } from '../game/army.js';
import { fire } from '../game/gameEvents.js';
import { addPixelText, addPixelParagraph } from '../ui/pixelFont.js';
import { addButton } from '../ui/button.js';
import { toNumber } from '../ui/colors.js';
import { showBlood } from '../settings.js';
import { makeBat } from '../effects/bats.js';
import ending from '../data/ending.json';
import palette from '../data/palette.json';
import { drawHillBackground, drawForest, drawWall, addArmy, armyCharges } from './hill/hillArt.js';
import { drawHands } from './day/hands.js';

export class EndScene extends Phaser.Scene
{
    constructor ()
    {
        super('End');
    }

    // data.run: the run that ended; data.cause: 'assassin' or 'army'.
    create (data)
    {
        this.run = data.run;
        this.cameras.main.setBackgroundColor(palette.night);
        fire(this, 'gameOver', { cause: data.cause });

        if (data.cause === 'army')
        {
            this.gateFalls(() => this.blackAndBlade());
        }
        else
        {
            this.blackAndBlade();
        }
    }

    // The army charges the gate; its horns sound and the gate bursts apart.
    gateFalls (then)
    {
        drawHillBackground(this);
        drawForest(this, this.run.forest, 5);
        const planks = drawWall(this, 10);
        const today = soldiersFor(this.run.day);
        const soldiers = addArmy(this, today.count * 3, today.kinds, 6);

        fire(this, 'hornsSound');
        this.cameras.main.shake(ending.gateMs, 0.004);

        armyCharges(this, soldiers, () =>
        {
            fire(this, 'gateBreaks');
            this.cameras.main.shake(300, 0.03);
            planks.forEach((plank) => this.tweens.add({
                targets: plank,
                x: plank.x + Phaser.Math.Between(-80, 80),
                y: plank.y + Phaser.Math.Between(-60, 30),
                alpha: 0,
                duration: 500
            }));
            this.time.delayedCall(ending.gateMs / 2, then);
        });
    }

    // Black, and the sound and flash of a blade.
    blackAndBlade ()
    {
        this.children.removeAll(true);
        fire(this, 'blade');

        const slash = this.add.rectangle(180, 320, 420, 2, toNumber(palette.bone)).setAngle(-28);
        this.tweens.add({ targets: slash, alpha: 0, duration: ending.blackMs });
        this.time.delayedCall(ending.blackMs, () => this.headOnStake());
    }

    // ---------------------------------------------------------------- The Sultan's palace

    headOnStake ()
    {
        this.children.removeAll(true);
        fire(this, 'headOnStake');
        drawPalace(this);

        // The stake in the foreground, and the head on it.
        const head = ending.head;
        const headWidth = head.pixels[0].length * head.scale;
        const headX = 180 - headWidth / 2;
        const headY = 250;
        this.add.rectangle(180, headY + head.pixels.length * head.scale - 6, 6, 400, toNumber(palette.wood)).setOrigin(0.5, 0);
        drawHead(this, headX, headY, false);

        this.add.rectangle(180, 485, 360, 70, toNumber(palette.night));
        const words = addPixelParagraph(this, 180, 470, ending.sentText, palette.bone, 3, 330);

        if (this.run.stage >= 5)
        {
            this.time.delayedCall(ending.eyesAfterMs, () => this.draculaWakes(headX, headY, words));
        }
        else
        {
            this.time.delayedCall(ending.headMs, () => this.endScreen());
        }
    }

    // Bats circle the stake, the eyes open red, and the words change.
    draculaWakes (headX, headY, words)
    {
        for (let i = 0; i < ending.bats; i++)
        {
            const bat = makeBat(this, 180, headY, 5, true);
            const angle = { value: (i / ending.bats) * Math.PI * 2 };
            this.tweens.add({
                targets: angle,
                value: angle.value + Math.PI * 2,
                duration: 2200,
                repeat: -1,
                onUpdate: () => bat.setPosition(Math.round(180 + Math.cos(angle.value) * 110), Math.round(headY + 40 + Math.sin(angle.value) * 60))
            });
        }

        this.time.delayedCall(700, () =>
        {
            fire(this, 'draculaEyes');
            drawHead(this, headX, headY, true);
            words.destroy();
            addPixelParagraph(this, 180, 470, ending.draculaText, palette.red, 3, 330);
        });

        this.time.delayedCall(700 + ending.eyesMs + 800, () => this.endScreen());
    }

    // ---------------------------------------------------------------- The end screen

    endScreen ()
    {
        this.children.removeAll(true);
        this.tweens.killAll();
        drawHillBackground(this);
        drawForest(this, this.run.forest, 5);

        this.add.rectangle(180, 87, 340, 70, toNumber(palette.night), 0.75);
        addPixelText(this, 180, 70, `${ending.daysText}${this.run.day - 1}`, palette.bone, 3);
        addPixelText(this, 180, 104, `${ending.impaledText}${this.run.impaled}`, palette.red, 3);

        // His hands, as he ended: his own, pale or clawed, with his rings.
        this.run.ringsOnHand = [ ...this.run.rings ];
        drawHands(this, 6);

        const again = addButton(this, 180, 440, ending.playAgain, () =>
        {
            fire(this, 'playAgain');
            this.scene.start('Day', { run: newRun() });
        }, 3);
        again.setDepth(10);
    }
}

// The Sultan's palace at dusk: bands of sky, then domes and minarets in black.
function drawPalace (scene)
{
    const p = ending.palace;
    let y = 0;

    p.sky.forEach(([ color, height ]) =>
    {
        scene.add.rectangle(0, y, 360, height, toNumber(palette[color])).setOrigin(0, 0);
        y += height;
    });

    const black = toNumber(palette[p.ground]);
    scene.add.rectangle(0, p.wallTop, 360, 640 - p.wallTop, black).setOrigin(0, 0);

    p.domes.forEach(([ x, width, height ]) =>
    {
        for (let dy = 0; dy < height; dy++)
        {
            const half = Math.round((width / 2) * Math.sqrt(1 - (1 - dy / height) ** 2));
            scene.add.rectangle(x - half, p.wallTop - height + dy, half * 2, 1, black).setOrigin(0, 0);
        }
        scene.add.rectangle(x, p.wallTop - height - 10, 2, 10, black).setOrigin(0.5, 0);
    });

    p.minarets.forEach(([ x, width, height ]) =>
    {
        scene.add.rectangle(x, p.wallTop - height, width, height, black).setOrigin(0.5, 0);
        scene.add.rectangle(x, p.wallTop - height * 0.7, width + 6, 3, black).setOrigin(0.5, 0);
        scene.add.rectangle(x, p.wallTop - height - 8, 2, 8, black).setOrigin(0.5, 0);
    });
}

// Vlad's head from ending.json "head" pixels, top-left at (x, y). `eyesOpen`: red eyes.
// With GORE: REDUCED it is a dark silhouette.
function drawHead (scene, x, y, eyesOpen)
{
    const head = ending.head;
    const s = head.scale;

    head.pixels.forEach((row, ry) =>
    {
        row.split('').forEach((letter, rx) =>
        {
            if (letter === '.') return;
            const color = showBlood() ? palette[head.colors[letter]] : palette.iron;
            scene.add.rectangle(x + rx * s, y + ry * s, s, s, toNumber(color)).setOrigin(0, 0);
        });
    });

    if (eyesOpen)
    {
        head.eyes.forEach(([ ex, ey ]) => scene.add.rectangle(x + ex * s, y + ey * s, s, s, toNumber(palette.red)).setOrigin(0, 0));
    }
    else if (showBlood())
    {
        // A drop of blood under the neck.
        scene.add.rectangle(x + 5 * s, y + head.pixels.length * s, 2, 6, toNumber(palette.red)).setOrigin(0, 0);
    }
}
