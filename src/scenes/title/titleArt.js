// The title screen's background: Vlad's castle on its crag at dusk (castle_exterior),
// dimmed, with light rain blowing across it and, now and then, a storm like the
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
import { world } from '../../three/world.js';

const storm = title.storm;

// Draws the whole background and starts its small animations.
export function drawTitleArt (scene, cinematic = false)
{
    // The castle, dimmed by a grey tint (a tint multiplies every colour, so 0.6 makes it
    // a bit darker). A lightning flash takes the tint off for a moment.
    scene.castle = scene.add.image(0, 0, title.background).setOrigin(0, 0).setDepth(DEPTH.background);
    scene.castle.setTint(grey(title.dim));
    scene.castle.setVisible(!cinematic);
    scene.cinematic = cinematic;

    // Rain: a tile of thin streaks repeated over the whole screen, moved on every frame.
    const rain = title.rain;
    makeRainTile(scene);
    scene.rain = scene.add.tileSprite(0, 0, 360, 640, RAIN_TILE).setOrigin(0, 0).setDepth(DEPTH.rain).setAlpha(rain.alpha);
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

// The name of the rain tile picture, drawn once by makeRainTile.
const RAIN_TILE = 'title_rain_tile';

// Draws the rain tile once: title.rain.streaks thin streaks, one pixel wide, leaning
// the way the wind blows. A streak that runs off one edge comes back on the opposite
// edge, so the tile repeats with no seams.
function makeRainTile (scene)
{
    if (scene.textures.exists(RAIN_TILE)) return;

    const rain = title.rain;
    const [width, height] = rain.tile;
    const lean = rain.drift / rain.fallSpeed; // pixels sideways for each pixel down
    const g = scene.make.graphics({ add: false });
    g.fillStyle(toNumber(palette[rain.color]));

    for (let i = 0; i < rain.streaks; i++)
    {
        const x = Phaser.Math.Between(0, width - 1);
        const y = Phaser.Math.Between(0, height - 1);
        const length = pick(rain.length);

        // One pixel for each step down, shifted sideways by the lean.
        for (let step = 0; step < length; step++)
        {
            const px = Phaser.Math.Wrap(x + Math.round(step * lean), 0, width);
            const py = (y + step) % height;
            g.fillRect(px, py, 1, 1);
        }
    }

    g.generateTexture(RAIN_TILE, width, height);
    g.destroy();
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
    if (scene.cinematic && on) world.fx.lightning = step === 0 ? 0.8 : 0.3;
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
