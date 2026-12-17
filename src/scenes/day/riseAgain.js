// DRACULA NEVER DIES (rules: rise() in src/game/day.js, numbers in dracula.json "rise"):
// the first time a reign at stage 5 should end, the screen drops to black as if he fell,
// then the court bursts back in red: a banner, a long shake, a storm of bats and crows,
// while the shadows put everyone in the court on stakes.
import { slamBanner } from './screenFx.js';
import { DEPTH } from './layout.js';
import { toNumber } from '../../ui/colors.js';
import { crowBurst } from '../../effects/crows.js';
import { batBurst } from '../../effects/bats.js';
import palette from '../../data/palette.json';

export function riseAgain (scene)
{
    // A moment of black, as if he had fallen...
    const black = scene.add.rectangle(180, 320, 360, 640, toNumber(palette.night), 1).setDepth(DEPTH.flash);
    scene.tweens.add({ targets: black, alpha: 0, delay: 380, duration: 420, onComplete: () => black.destroy() });

    // ...then he is back, in blood.
    scene.time.delayedCall(380, () =>
    {
        scene.cameras.main.flash(260, 160, 0, 0);
        scene.cameras.main.shake(700, 0.04);
        slamBanner(scene, 'DRACULA NEVER DIES', 0, palette.red);
        for (let i = 0; i < 14; i++) batBurst(scene, 180, 240, DEPTH.flyers);
        for (let i = 0; i < 6; i++) crowBurst(scene, 180, 200, DEPTH.flyers);
    });
}
