// The title screen's background: Vlad's castle on its crag at dusk (castle_exterior),
// dimmed, with heavy rain blowing across it and, now and then, a storm like the
// hill_storm painting: a bolt of lightning cracks the sky, the whole screen flashes
// pale and the castle is lit up for a blink. A bat flies across the sky now and then.
// All numbers are in src/data/title.json.
import Phaser from 'phaser';
import { toNumber } from '../../ui/colors.js';
import { pick } from '../../effects/blood.js';
import { batFlyPast } from '../../effects/bats.js';
import { fire } from '../../game/gameEvents.js';
import title from '../../data/title.json';
import palette from '../../data/palette.json';
import { DEPTH } from './layout.js';

const storm = title.storm;

// Draws the whole background and starts its small animations.
export function drawTitleArt (scene)
{
    // The castle, dimmed by a grey tint (a tint multiplies every colour, so 0.6 makes it
    // a bit darker). A lightning flash takes the tint off for a moment.
    scene.castle = scene.add.image(0, 0, title.background).setOrigin(0, 0).setDepth(DEPTH.background);
    scene.castle.setTint(grey(title.dim));

    // Rain: the rain picture repeated over the whole screen, moved on every frame.
    const rain = title.rain;
    scene.rain = scene.add.tileSprite(0, 0, 360, 640, rain.picture).setOrigin(0, 0).setDepth(DEPTH.rain).setAlpha(rain.alpha);
    scene.rainFallen = { x: 0, y: 0 };
    const onUpdate = (time, delta) => moveRain(scene, delta / 1000);
    scene.events.on(Phaser.Scenes.Events.UPDATE, onUpdate);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, onUpdate));

    // The bolt (hidden until a strike) and the pale flash over everything.
    scene.bolt = scene.add.image(0, 0, storm.bolts[0]).setOrigin(0.5, 0).setScale(storm.boltScale)
        .setDepth(DEPTH.lightning).setVisible(false);
    scene.flash = scene.add.rectangle(0, 0, 360, 640, toNumber(palette[storm.flashColor])).setOrigin(0, 0)
        .setDepth(DEPTH.flash).setAlpha(0);

    scene.time.delayedCall(storm.firstAfterMs, () => strike(scene));
    startBats(scene);
}

// A grey tint `level` (0..1) bright.
function grey (level)
{
    const value = Math.round(255 * level);
    return Phaser.Display.Color.GetColor(value, value, value);
}

// The rain falls and blows sideways. Whole pixels only, so it stays sharp.
function moveRain (scene, dt)
{
    if (!scene.rain?.scene) return;
    scene.rainFallen.x += title.rain.drift * dt;
    scene.rainFallen.y += title.rain.fallSpeed * dt;
    scene.rain.tilePositionX = -Math.round(scene.rainFallen.x);
    scene.rain.tilePositionY = -Math.round(scene.rainFallen.y);
}

// ---------------------------------------------------------------- Lightning

// One strike (exported so it can be tried from the console): a random bolt in one of the patches of open sky, flickering on and off;
// the screen flashes pale and the castle is fully lit while the bolt shows. Then thunder,
// and the next strike.
export function strike (scene)
{
    if (!scene.bolt.scene) return; // the title screen has gone

    const spot = Phaser.Utils.Array.GetRandom(storm.skySpots);
    scene.bolt.setTexture(Phaser.Utils.Array.GetRandom(storm.bolts));
    scene.bolt.setPosition(spot.x, spot.top).setFlipX(Math.random() < 0.5);

    fire(scene, 'lightning');
    flicker(scene, 0);

    scene.time.delayedCall(pick(storm.thunderAfterMs), () => fire(scene, 'thunder'));
    scene.time.delayedCall(pick(storm.everyMs), () => strike(scene));
}

// Even steps of storm.flicker: the bolt on, the castle lit, the screen pale (palest on
// the first). Odd steps: dark again.
function flicker (scene, step)
{
    if (!scene.bolt.scene) return;

    if (step >= storm.flicker.length)
    {
        scene.bolt.setVisible(false);
        scene.flash.setAlpha(0);
        scene.castle.setTint(grey(title.dim));
        return;
    }

    const on = step % 2 === 0;
    scene.bolt.setVisible(on);
    scene.flash.setAlpha(on ? (step === 0 ? storm.flashAlpha : storm.flashAlpha / 3) : 0);
    scene.castle.setTint(on ? grey(1) : grey(title.dim));
    scene.time.delayedCall(storm.flicker[step], () => flicker(scene, step + 1));
}

// ---------------------------------------------------------------- Bats

// Now and then a bat flies across the sky over the castle.
function startBats (scene)
{
    const sky = title.bats.sky;

    const next = (delay) =>
    {
        scene.time.delayedCall(delay, () =>
        {
            batFlyPast(scene, sky, DEPTH.bats, pick(title.bats.speed));
            next(pick(title.bats.everyMs));
        });
    };

    next(title.bats.firstAfterMs);
}
