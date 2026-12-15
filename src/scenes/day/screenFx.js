// Whole-screen effects in court:
//   the red flash round the edges while an assassin lunges, and the HEARTBEAT in the
//   last seconds of the day
//   BANNERS: big pixel words that slam onto the hall (DOUBLE!, BLOODBATH, DAY 3)
//   the CRACK: the screen cracks like glass (an impaled messenger) or red (the dagger)
import Phaser from 'phaser';
import { makeEdges, setEdges } from '../../effects/edgePulse.js';
import { addPixelText } from '../../ui/pixelFont.js';
import { toNumber } from '../../ui/colors.js';
import feel from '../../data/feel.json';
import palette from '../../data/palette.json';
import { DEPTH } from './layout.js';

export function createScreenFx (scene)
{
    scene.edges = makeEdges(scene, feel.danger.width, DEPTH.edge);
}

// Every frame: the red edges. (The frenzy's red and the grey of withering are in the 3D
// picture's shader: src/three/world.js, set by DayScene.redAndGrey.)
export function updateScreenFx (scene, day)
{
    // Red edges: a flash while an assassin lunges, else the heartbeat near sunset.
    const lunging = day.prisoners.some((p) => p.state === 'lunging');
    let level = 0;

    if (lunging)
    {
        level = Math.floor(scene.time.now / feel.danger.flashMs) % 2 ? feel.danger.level : feel.danger.level / 2;
    }
    else if (day.lastSecondsSaid && !day.over)
    {
        const h = feel.heartbeat;
        const beat = Math.floor((scene.time.now % h.beatMs) / h.stepMs);
        level = h.levels[beat] ?? 0;
    }

    setEdges(scene, scene.edges, level, palette.red);
}

// ---------------------------------------------------------------- Banners

// Big pixel words slam onto the hall: they start too big and step down to their size,
// then the screen shakes and they hold for a moment.
export function slamBanner (scene, words, shake = 0.02, color = palette[feel.banner.color])
{
    const b = feel.banner;
    const size = Math.max(2, Math.min(b.maxSize, Math.floor(340 / (words.length * 6))));
    let current = size + b.startExtraSize;

    scene.bannerTimers?.forEach((t) => t.remove());
    scene.bannerTimers = [];
    if (scene.banner) { scene.tweens.killTweensOf(scene.banner); scene.banner.destroy(); }

    const shadow = addPixelText(scene, 2, 2, words, palette[b.shadow], current);
    const front = addPixelText(scene, 0, 0, words, color, current);
    const banner = scene.add.container(180, b.y, [ shadow, front ]).setDepth(DEPTH.banner);
    scene.banner = banner;

    const timer = scene.time.addEvent({
        delay: b.slamStepMs,
        repeat: b.startExtraSize - 1,
        callback: () =>
        {
            current -= 1;
            shadow.setScale(current);
            front.setScale(current);

            if (current === size)
            {
                if (shake > 0) scene.cameras.main.shake(180, shake);
            }
        }
    });

    const hold = scene.time.delayedCall(b.slamStepMs * b.startExtraSize + b.holdMs, () =>
    {
        timer.remove();
        if (banner.active) scene.tweens.add({ targets: banner, alpha: 0, duration: 150, onComplete: () =>
        {
            if (scene.banner === banner) scene.banner = null;
            banner.destroy();
        } });
    });
    scene.bannerTimers = [ timer, hold ];
}

// ---------------------------------------------------------------- Cracks

// The screen cracks from (x, y): jagged lines out in every direction, in `colorName`.
// They fade after `ms`. Returns the crack.
export function crackScreen (scene, x, y, colorName, ms = feel.messenger.crackMs)
{
    const g = scene.add.graphics().setDepth(DEPTH.crack);
    g.fillStyle(toNumber(palette[colorName]));

    for (let i = 0; i < feel.messenger.lines; i++)
    {
        let angle = (i / feel.messenger.lines) * Math.PI * 2 + Math.random() * 0.4;
        let px = x;
        let py = y;

        // Each line goes out in short straight bits, turning a little each time.
        for (let piece = 0; piece < 8; piece++)
        {
            const length = Phaser.Math.Between(14, 34);
            for (let s = 0; s < length; s++)
            {
                g.fillRect(Math.round(px + Math.cos(angle) * s), Math.round(py + Math.sin(angle) * s), 1, 1);
            }
            px += Math.cos(angle) * length;
            py += Math.sin(angle) * length;
            angle += (Math.random() - 0.5) * 0.8;
        }
    }

    if (ms)
    {
        scene.tweens.add({ targets: g, alpha: 0, delay: ms * 0.6, duration: ms * 0.4, onComplete: () => g.destroy() });
    }

    return g;
}
