// The impaling, which must feel amazing every time:
//   the stake bursts up from below the desk, the prisoner jolts upwards (his jolted
//   picture), everything freezes for a blink at the moment of impact, the screen shakes
//   hard, blood bursts, crows burst off (bats too from stage 4), a new stake stands on the
//   hill in the window and the army stumbles back. He hangs there for a moment, then
//   sinks away and the place is free for the next one.
// Also the armoured soldier's CLANG. Numbers in src/data/feel.json "impale" and "clang".
import Phaser from 'phaser';
import { spray, drip, pick } from '../../effects/blood.js';
import { crowBurst } from '../../effects/crows.js';
import { batBurst } from '../../effects/bats.js';
import { toNumber } from '../../ui/colors.js';
import { ringAmount } from '../../game/run.js';
import feel from '../../data/feel.json';
import palette from '../../data/palette.json';
import { DEPTH } from './layout.js';
import { addBlood } from './bloodPool.js';
import { addWindowStake } from './hallArt.js';
import { stumbleArmy } from './armyView.js';

const settings = feel.impale;

// Plays the impaling of the prisoner drawn by `view`. `event` is the rules' 'impale' event
// (event.frenzy: more blood).
export function playImpale (scene, view, event)
{
    view.dying = true;
    view.extras.dagger?.destroy();
    view.extras.purse?.destroy();
    dropBanner(scene, view);

    const fig = view.figure;
    const picture = view.picture.setTexture(view.art.jolt).setY(0);
    const height = picture.height;
    const stakeMs = settings.stakeMs * ringAmount(scene.run, 'stakeSpeed', 1);

    // The stake: a pale pole with a dark edge and a point, behind him, starting low (the
    // desk hides it), shooting up until its tip is just above his head.
    const pole = scene.add.rectangle(0, 6, 5, 320, toNumber(palette[settings.stakeColor])).setOrigin(0.5, 0);
    const edge = scene.add.rectangle(2, 6, 1, 320, toNumber(palette[settings.stakeShade])).setOrigin(0.5, 0);
    const tip = scene.add.rectangle(0, 0, 3, 6, toNumber(palette[settings.stakeColor])).setOrigin(0.5, 0);
    const stake = scene.add.container(0, 60, [ pole, edge, tip ]);
    fig.addAt(stake, 0);

    scene.tweens.add({ targets: stake, y: -height - 14 - settings.jolt, duration: stakeMs, ease: 'Quad.easeOut' });
    scene.tweens.add({ targets: picture, y: -settings.jolt, duration: stakeMs, ease: 'Back.easeOut' });

    // The moment of impact.
    scene.time.delayedCall(stakeMs, () => impact(scene, view, event, height));

    // He hangs there, then sinks away with the stake.
    scene.time.delayedCall(stakeMs + settings.hangMs, () =>
    {
        scene.tweens.add({
            targets: fig,
            y: fig.y + 330,
            duration: settings.sinkMs,
            ease: 'Quad.easeIn',
            onComplete: () => { fig.destroy(); view.shout?.destroy(); scene.views.delete(view.prisoner.id); }
        });
    });
}

// Freeze, shake, blood, crows, the stake on the hill, the army stumbling.
function impact (scene, view, event, height)
{
    const x = view.figure.x;
    const chestY = view.figure.y - Math.round(height * 0.6);
    const streakShake = Math.min(0.02, (event.streak ?? 0) * 0.001);

    scene.freeze(feel.impale.freezeMs);
    scene.cameras.main.shake(settings.shakeMs, settings.shake + streakShake + (event.frenzy ? 0.01 : 0));

    spray(scene, x, chestY, event.frenzy ? settings.frenzyBurst : settings.burst, { depth: DEPTH.spray });
    spray(scene, x, chestY - 30, { ...settings.burst, count: 14, distance: [ 6, 24 ] }, { depth: DEPTH.spray });

    for (let i = 0; i < pick(settings.drips); i++)
    {
        drip(scene, x + Phaser.Math.Between(-14, 14), chestY + Phaser.Math.Between(-10, 20), Phaser.Math.Between(20, 60), 700);
    }

    addBlood(scene, x, event.frenzy ? 1.6 : 1);

    for (let i = 0; i < settings.crows; i++)
    {
        crowBurst(scene, x, chestY - 40, DEPTH.flyers);
    }

    if (scene.run.stage >= 4)
    {
        for (let i = 0; i < settings.bats; i++) batBurst(scene, x, chestY - 20, DEPTH.flyers);
    }

    addWindowStake(scene, scene.run.forest - 1);
    stumbleArmy(scene, view.prisoner.noble ? 2 : 1);
}

// The messenger's banner falls to the floor when he is impaled.
function dropBanner (scene, view)
{
    const banner = view.extras.banner;

    if (!banner)
    {
        return;
    }

    scene.tweens.killTweensOf(banner);
    scene.tweens.add({ targets: banner, y: 80, alpha: 0, duration: 400, ease: 'Quad.easeIn' });
}

// The armoured soldier takes the first swipe: CLANG. Sparks fly, he rocks back, a small
// shake; his armour flashes white for a moment.
export function playClang (scene, view)
{
    const c = feel.clang;
    const x = view.figure.x;
    const y = view.figure.y - Math.round(view.picture.height * 0.55);

    scene.cameras.main.shake(c.shakeMs, c.shake);
    view.picture.setTint(toNumber(palette.bone)).setTintMode(Phaser.TintModes.FILL);
    scene.time.delayedCall(70, () => view.picture.clearTint());

    for (let i = 0; i < c.sparks; i++)
    {
        const spark = scene.add.rectangle(x, y, 2, 2, toNumber(i % 2 ? palette.gold : palette.bone)).setDepth(DEPTH.spray);
        const angle = Math.random() * Math.PI * 2;

        scene.tweens.add({
            targets: spark,
            x: Math.round(x + Math.cos(angle) * Phaser.Math.Between(10, 30)),
            y: Math.round(y + Math.sin(angle) * Phaser.Math.Between(10, 30)),
            alpha: 0,
            duration: 260,
            onComplete: () => spark.destroy()
        });
    }

    scene.tweens.add({ targets: view.picture, y: -6, duration: 70, yoyo: true });
}
