// The storm outside and the fire inside the throne hall: rain falling behind the window
// glass, lightning that now and then strikes over the hill (a white flash, the candles
// and torches dimmed for a moment), and burning torches on the pillars either side of the
// window. Numbers in src/data/effects.json "storm" and "torches".
//
// The rain and the lightning are drawn behind the hall picture, which is solid except for
// its window glass, so they only show in the window.
import { hallWindow } from '../../ui/art.js';
import { toNumber } from '../../ui/colors.js';
import { fire } from '../../game/gameEvents.js';
import { pick } from '../../effects/blood.js';
import { inRange } from '../../game/random.js';
import effects from '../../data/effects.json';
import palette from '../../data/palette.json';
import { DEPTH } from './layout.js';

const storm = effects.storm;
const torches = effects.torches;

// Starts the rain, the lightning and the torches (called with the hall, each dawn).
export function createWeather (scene)
{
    const glass = hallWindow();

    // Rain: the rain picture repeated over the window, scrolled every frame.
    scene.rain = scene.add.tileSprite(glass.x, glass.y, glass.width, glass.height, storm.rain)
        .setOrigin(0, 0).setDepth(DEPTH.rain).setAlpha(storm.rainAlpha);
    scene.rainFallen = { x: 0, y: 0 };

    // The white glass for a lightning flash, and the bolt itself.
    scene.windowFlash = scene.add.rectangle(glass.x, glass.y, glass.width, glass.height, toNumber(palette.bone))
        .setOrigin(0, 0).setDepth(DEPTH.windowFlash).setAlpha(0);
    scene.bolt = scene.add.image(0, 0, storm.bolts[0]).setOrigin(0.5, 0).setDepth(DEPTH.lightning).setVisible(false);

    scene.torches = torches.spots.map((spot) => addTorch(scene, spot));

    scene.lightningTimer = scene.time.delayedCall(inRange(storm.firstAfter) * 1000, () => strike(scene));
}

// Moves the rain on by `dt` seconds (called every frame). Whole pixels only, so it stays sharp.
export function updateWeather (scene, dt)
{
    scene.rainFallen.x += storm.drift * dt;
    scene.rainFallen.y += storm.fallSpeed * dt;
    scene.rain.tilePositionX = -Math.round(scene.rainFallen.x);
    scene.rain.tilePositionY = -Math.round(scene.rainFallen.y);
}

// ---------------------------------------------------------------- Lightning

// One strike (also callable from the console for testing): the bolt flickers over the hill, the glass and the screen flash white, the
// flames dim. Then the thunder, and the next strike is set up.
export function strike (scene)
{
    const glass = hallWindow();
    const boltName = storm.bolts[Math.floor(Math.random() * storm.bolts.length)];
    scene.bolt.setTexture(boltName);
    scene.bolt.setPosition(Math.round(glass.x + Math.random() * glass.width), glass.y + storm.boltTop);
    scene.bolt.setFlipX(Math.random() < 0.5);

    fire(scene, 'lightning');
    flicker(scene, 0);
    flashScreen(scene);
    dimFlames(scene);

    scene.time.delayedCall(pick(storm.thunderAfterMs), () => fire(scene, 'thunder'));
    scene.lightningTimer = scene.time.delayedCall(inRange(storm.every) * 1000, () => strike(scene));
}

// Shows the bolt on even steps of storm.flicker and hides it on odd ones. The glass is
// white on the first step only, then a faint glow while the bolt is on.
function flicker (scene, step)
{
    if (step >= storm.flicker.length)
    {
        scene.bolt.setVisible(false);
        scene.windowFlash.setAlpha(0);
        return;
    }

    const on = step % 2 === 0;
    scene.bolt.setVisible(on);
    scene.windowFlash.setAlpha(on ? (step === 0 ? storm.windowFlashAlpha : storm.windowFlashAlpha / 3) : 0);
    scene.time.delayedCall(storm.flicker[step], () => flicker(scene, step + 1));
}

// The whole screen goes pale for a blink.
function flashScreen (scene)
{
    const flash = scene.add.rectangle(180, 320, 360, 640, toNumber(palette.bone)).setDepth(DEPTH.flash).setAlpha(storm.screenFlashAlpha);
    scene.time.delayedCall(storm.screenFlashMs, () => flash.destroy());
}

// The candle flames drop low and the torches darken (a dusk-blue tint, so their brackets
// stay solid), then they slowly come back.
function dimFlames (scene)
{
    const flames = (scene.candleFlames ?? []).flat().filter((part) => part.scene);
    flames.forEach((part) => part.setAlpha(storm.dimTo));
    scene.tweens.add({ targets: flames, alpha: 1, duration: storm.dimMs, ease: 'Quad.easeIn' });

    scene.torches.forEach((torch) => torch.setTint(toNumber(palette[storm.torchDim])));
    scene.time.delayedCall(storm.dimMs, () => scene.torches.forEach((torch) => torch.scene && torch.clearTint()));
}

// ---------------------------------------------------------------- Torches

// A torch on a pillar, its flame burning through the torch pictures in turn.
function addTorch (scene, spot)
{
    const torch = scene.add.image(spot.x, spot.bottom, torches.pictures[0]).setDepth(DEPTH.candles);
    torch.setOrigin(spot.flip ? 1 : 0, 1).setFlipX(spot.flip);
    let frame = Math.floor(Math.random() * torches.pictures.length);

    const burn = () =>
    {
        if (!torch.scene) return; // the day is over
        frame = (frame + 1) % torches.pictures.length;
        torch.setTexture(torches.pictures[frame]);
        scene.time.delayedCall(pick(torches.frameMs), burn);
    };

    burn();
    return torch;
}
