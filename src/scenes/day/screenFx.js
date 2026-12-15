// Whole-screen effects in court:
//   the FRENZY: a red vignette round the edges, and the hall (only the hall: the hands and
//   the desk stay clean) pulses red
//   WITHERING: the colours fade to grey while the chalice is empty (WebGL only)
//   the red flash round the edges while an assassin lunges, and the HEARTBEAT in the
//   last seconds of the day
//   BANNERS: big pixel words that slam onto the hall (DOUBLE!, BLOODBATH, DAY 3)
//   the CRACK: the screen cracks like glass (an impaled messenger) or red (the dagger)
import Phaser from 'phaser';
import { makeEdges, setEdges } from '../../effects/edgePulse.js';
import { addPixelText } from '../../ui/pixelFont.js';
import { toNumber } from '../../ui/colors.js';
import dracula from '../../data/dracula.json';
import feel from '../../data/feel.json';
import palette from '../../data/palette.json';
import { DEPTH } from './layout.js';

export function createScreenFx (scene)
{
    scene.frenzyLayer = scene.add.image(0, 0, vignetteTexture(scene)).setOrigin(0, 0).setDepth(DEPTH.frenzy).setVisible(false);

    scene.edges = makeEdges(scene, feel.danger.width, DEPTH.edge);
    scene.grey = 0;

    // The grey of withering is a colour filter on the camera (WebGL only; without
    // WebGL the colours just stay). It is switched off while not needed, to save work.
    if (scene.renderer.type === Phaser.WEBGL)
    {
        scene.greyFilter = scene.cameras.main.filters.internal.addColorMatrix();
        scene.greyFilter.active = false;
    }
}

// Every frame: the frenzy's red, the fade to grey, and the red edges.
export function updateScreenFx (scene, day, realDt)
{
    showFrenzy(scene, day.frenzyLeft > 0);

    // Fade to grey over witherFadeSeconds while withered, and back.
    const target = day.withered ? 1 : 0;
    const step = realDt / dracula.chalice.witherFadeSeconds;
    scene.grey = target > scene.grey ? Math.min(target, scene.grey + step) : Math.max(target, scene.grey - step * 3);

    if (scene.greyFilter)
    {
        scene.greyFilter.active = scene.grey > 0;
        scene.greyFilter.colorMatrix.grayscale(scene.grey * 0.9);
    }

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

// ---------------------------------------------------------------- The frenzy's red

// The red vignette, made once: rings of red that get stronger towards the edges and
// corners, in a few hard steps (no blur), all one colour from the palette.
function vignetteTexture (scene)
{
    const key = 'frenzyVignette';

    if (scene.textures.exists(key))
    {
        return key;
    }

    const v = dracula.frenzy.vignette;
    const w = scene.scale.width;
    const h = scene.scale.height;
    const texture = scene.textures.createCanvas(key, w, h);
    const ctx = texture.getContext();
    const color = Phaser.Display.Color.HexStringToColor(palette[v.color]);
    const image = ctx.createImageData(w, h);

    for (let y = 0; y < h; y++)
    {
        for (let x = 0; x < w; x++)
        {
            // How far out this pixel is: 0 in the centre, 1 at the middle of an edge,
            // more in the corners. Then which ring it is in.
            const dx = (x + 0.5 - w / 2) / (w / 2);
            const dy = (y + 0.5 - h / 2) / (h / 2);
            const out = (Math.hypot(dx, dy) / Math.SQRT2 - v.start) / (1 - v.start);
            const ring = Math.min(v.alphas.length - 1, Math.floor(out * v.alphas.length));
            const at = (y * w + x) * 4;

            image.data[at] = color.red;
            image.data[at + 1] = color.green;
            image.data[at + 2] = color.blue;
            image.data[at + 3] = out < 0 ? 0 : Math.round(v.alphas[ring] * 255);
        }
    }

    ctx.putImageData(image, 0, 0);
    texture.refresh();
    return key;
}

// During a frenzy: the vignette shows, and the hall picture (with the hill in its
// window) pulses red. The tint is taken off again when the frenzy ends.
function showFrenzy (scene, on)
{
    const t = dracula.frenzy.hallTint;
    const pictures = [ scene.hallPicture, scene.windowPicture ].filter(Boolean);

    scene.frenzyLayer.setVisible(on);

    if (!on)
    {
        if (scene.hallTinted) pictures.forEach((picture) => picture.clearTint());
        scene.hallTinted = false;
        return;
    }

    // A smooth pulse between 'least' and 'most' of the way from no tint to full red.
    const wave = (1 - Math.cos((scene.time.now / t.pulseMs) * Math.PI * 2)) / 2;
    const share = t.least + (t.most - t.least) * wave;
    const tint = Phaser.Display.Color.Interpolate.ColorWithColor(
        new Phaser.Display.Color(255, 255, 255),   // white: no tint at all
        Phaser.Display.Color.HexStringToColor(palette[t.color]), 100, Math.round(share * 100));

    pictures.forEach((picture) => picture.setTint(Phaser.Display.Color.GetColor(tint.r, tint.g, tint.b)));
    scene.hallTinted = true;
}

// ---------------------------------------------------------------- Banners

// Big pixel words slam onto the hall: they start too big and step down to their size,
// then the screen shakes and they hold for a moment.
export function slamBanner (scene, words, shake = 0.02, color = palette[feel.banner.color])
{
    const b = feel.banner;
    const size = Math.max(2, Math.min(b.maxSize, Math.floor(340 / (words.length * 6))));
    let current = size + b.startExtraSize;

    scene.banner?.destroy();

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
                scene.cameras.main.shake(180, shake);
            }
        }
    });

    scene.time.delayedCall(b.slamStepMs * b.startExtraSize + b.holdMs, () =>
    {
        timer.remove();
        scene.tweens.add({ targets: banner, alpha: 0, duration: 150, onComplete: () => banner.destroy() });
    });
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
