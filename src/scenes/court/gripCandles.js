// GRIP as candles: the candles in the throne hall are Vlad's hold on power, one candle per
// Grip point. When Grip drops, a candle goes out with a puff of smoke; when it rises, one
// lights again. With SHOW NUMBERS ON, the old GRIP pips in the top bar show as well
// (hillStrip.js). The candle spots and looks are in src/data/show.json "candles".
import { pick } from '../../effects/blood.js';
import { addCandleFlame } from '../../effects/candleFlame.js';
import { toNumber } from '../../ui/colors.js';
import palette from '../../data/palette.json';
import show from '../../data/show.json';
import { DEPTH } from './layout.js';

const look = show.candles;

// Puts a flickering flame and a hidden "snuffed" patch on every candle spot.
// scene.candles keeps one entry per candle: { spot, flame: [parts], cover, lit }.
export function createGripCandles (scene)
{
    scene.candles = look.spots.map((spot) =>
    {
        // A candle that is not in the painting gets a wax body too.
        if (spot.drawn)
        {
            scene.add.rectangle(spot.x, spot.y, 3, 7, toNumber(palette.bone)).setOrigin(0.5, 0).setDepth(DEPTH.candles);
        }

        // The sooty patch that hides the painted flame once the candle is out, with a black wick.
        const c = look.cover;
        const shadow = scene.add.rectangle(spot.x, spot.y, c.width, c.height, toNumber(palette[c.color]), c.alpha).setOrigin(0.5, 1);
        const wick = scene.add.rectangle(spot.x, spot.y, 1, 2, toNumber(palette.night)).setOrigin(0.5, 1);
        const cover = scene.add.container(0, 0, [ shadow, wick ]).setDepth(DEPTH.candles).setVisible(false);

        const flame = addCandleFlame(scene, spot, look.flame, DEPTH.candles);

        return { spot, flame, cover, lit: true };
    });

    drawGripCandles(scene, false);
    startWisps(scene);
}

// Now and then a thin wisp of smoke rises from one of the candles that are out, so an
// unlit candle reads as snuffed, not just dark.
function startWisps (scene)
{
    const w = look.wisp;

    const next = () =>
    {
        scene.time.delayedCall(pick(w.everyMs), () =>
        {
            const out = scene.candles.filter((candle) => !candle.lit);

            if (out.length > 0)
            {
                const spot = out[Math.floor(Math.random() * out.length)].spot;
                const wisp = scene.add.rectangle(spot.x, spot.y - 2, 1, 3, toNumber(palette.dusk)).setOrigin(0.5, 1).setDepth(DEPTH.candles);

                scene.tweens.add({
                    targets: wisp,
                    y: spot.y - 2 - w.rise,
                    alpha: 0,
                    duration: w.ms,
                    onUpdate: () => wisp.setY(Math.round(wisp.y)),
                    onComplete: () => wisp.destroy()
                });
            }

            next();
        });
    };

    next();
}

// Lights the first `scene.grip` candles and puts the rest out.
// With `animate` true, a candle that just went out puffs smoke and one that just lit flares.
export function drawGripCandles (scene, animate = true)
{
    if (!scene.candles)
    {
        return;
    }

    scene.candles.forEach((candle, index) =>
    {
        const lit = index < scene.grip;

        if (lit === candle.lit)
        {
            return;
        }

        candle.lit = lit;
        candle.flame.forEach((part) => part.setVisible(lit));
        candle.cover.setVisible(!lit);

        if (animate)
        {
            if (lit)
            {
                flare(scene, candle.spot);
            }
            else
            {
                puffSmoke(scene, candle.spot);
            }
        }
    });
}

// A candle goes out: a few small grey-blue puffs rise from the wick and fade away in steps
// (plain square pixels, no blur).
function puffSmoke (scene, spot)
{
    const s = look.smoke;

    for (let i = 0; i < s.puffs; i++)
    {
        const size = i % 2 === 0 ? 2 : 1;
        const color = i % 3 === 0 ? palette.bone : palette.dusk;
        const puff = scene.add.rectangle(spot.x + (i % 3) - 1, spot.y - 2, size, size, toNumber(color)).setDepth(DEPTH.candles);

        scene.tweens.add({
            targets: puff,
            y: spot.y - 2 - pick(s.rise),
            x: puff.x + (i % 2 === 0 ? 2 : -2),
            alpha: 0,
            delay: i * 60,
            duration: pick(s.ms),
            onUpdate: () => puff.setPosition(Math.round(puff.x), Math.round(puff.y)),
            onComplete: () => puff.destroy()
        });
    }
}

// A candle lights again: a small bright flash round the wick for a moment.
function flare (scene, spot)
{
    const flash = scene.add.rectangle(spot.x, spot.y - 4, 5, 7, toNumber(palette.gold)).setDepth(DEPTH.candles);
    scene.time.delayedCall(90, () => flash.setSize(3, 5).setPosition(spot.x, spot.y - 3));
    scene.time.delayedCall(180, () => flash.destroy());
}
