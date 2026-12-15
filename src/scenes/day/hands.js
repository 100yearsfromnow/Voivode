// Vlad's hands on the near desk, with his rings, at the stage he has reached:
//   stage 1 PRINCE: his own hands (hand_...)
//   stage 2 PALE:   the same hands turned deathly white (pale_..., made by npm run art)
//   stage 3+ CLAWS: the vampire hands (vamp_..., from hands_vampire.png)
// The right hand reaches out while a finger is on the screen. The rings sit on the
// fingers (LAYOUT.ringSpots); a new one slides on with a glint. The ring screen
// (SunsetScene) and the end screen draw the hands too.
import { toNumber } from '../../ui/colors.js';
import effects from '../../data/effects.json';
import palette from '../../data/palette.json';
import { ringById } from '../../game/run.js';
import { LAYOUT, DEPTH } from './layout.js';

// The pictures for a stage: { left, right, reach }.
export function handPictures (stage)
{
    const prefix = stage >= 3 ? 'vamp' : stage === 2 ? 'pale' : 'hand';

    return { left: `${prefix}_left`, right: `${prefix}_right`, reach: `${prefix}_reach` };
}

// Puts both hands on the desk, with the rings. `depth` lets other screens lift them.
export function drawHands (scene, depth = DEPTH.hands)
{
    const h = LAYOUT.hands;
    const pictures = handPictures(scene.run.stage);

    scene.leftHand?.destroy();
    scene.rightHand?.destroy();

    scene.leftHand = scene.add.image(h.left.x, h.left.y, pictures.left).setOrigin(0, 0).setDepth(depth);
    scene.rightHand = scene.add.image(h.right.x, h.right.y, pictures.right).setOrigin(0, 0).setDepth(depth);
    scene.handDepth = depth;
    scene.handReaching = false;

    drawRings(scene);
}

// A finger is on the screen: the right hand reaches out (its claws, later on).
export function reach (scene, on)
{
    const pictures = handPictures(scene.run.stage);
    const h = LAYOUT.hands.right;

    if (!scene.rightHand?.active || scene.handReaching === on) return;
    scene.handReaching = on;
    scene.rightHand.setTexture(on ? pictures.reach : pictures.right);
    // The reaching picture is bigger: lift it so the wrist stays in the same place.
    scene.rightHand.setPosition(on ? h.x - 14 : h.x, on ? h.y - 8 : h.y);
    // The two painted poses have different finger placements. Hide right-hand rings
    // during the brief reach rather than leave them floating in the resting pose.
    scene.rightHandRings?.forEach((ring) => ring.setVisible(!on));
}

// The rings on his fingers, in the order he put them on. A ring he has not worn on his
// hand yet (just picked) slides down onto its finger with a glint.
export function drawRings (scene)
{
    scene.handRings?.destroy();
    scene.handRings = scene.add.container(0, 0).setDepth(scene.handDepth + 0.1);

    const run = scene.run;
    const spots = LAYOUT.ringSpots[run.stage >= 3 ? 'claws' : 'own'];
    run.ringsOnHand = run.ringsOnHand ?? [];
    let newOnes = 0;
    scene.rightHandRings = [];

    run.rings.forEach((id, slot) =>
    {
        const onLeft = slot < spots.left.length;
        const spot = onLeft ? spots.left[slot] : spots.right[slot - spots.left.length];
        const hand = onLeft ? LAYOUT.hands.left : LAYOUT.hands.right;

        if (!spot) return;

        const x = hand.x + spot.x;
        const y = hand.y + spot.y;
        const ring = scene.add.image(x, y, `${ringById(id).picture}_small`);
        scene.handRings.add(ring);
        if (!onLeft) { scene.rightHandRings.push(ring); ring.setVisible(!scene.handReaching); }

        if (!run.ringsOnHand.includes(id))
        {
            run.ringsOnHand.push(id);
            slideRingOn(scene, ring, x, y, newOnes * effects.ring.slideMs);
            newOnes += 1;
        }
    });
}

// A ring slides down its finger from above the fingertip, then glints.
function slideRingOn (scene, ring, x, y, delay)
{
    const timing = effects.ring;
    ring.setPosition(x, y - timing.slideFrom).setAlpha(0);

    scene.tweens.add({
        targets: ring,
        y,
        alpha: 1,
        delay: timing.firstDelayMs + delay,
        duration: timing.slideMs,
        ease: 'Quad.easeOut',
        onUpdate: () => ring.setY(Math.round(ring.y)),
        onComplete: () => glint(scene, x, y)
    });
}

// A small cross of light that blinks a few times.
export function glint (scene, x, y)
{
    const timing = effects.ring;
    const sparkle = scene.add.container(x + 2, y - 2, [
        scene.add.rectangle(0, 0, 1, 7, toNumber(palette.bone)),
        scene.add.rectangle(0, 0, 7, 1, toNumber(palette.bone)),
        scene.add.rectangle(0, 0, 3, 3, toNumber(palette.gold))
    ]).setDepth((scene.handDepth ?? DEPTH.hands) + 0.2);

    scene.tweens.add({
        targets: sparkle,
        alpha: 0,
        duration: timing.glintMs,
        yoyo: true,
        repeat: timing.glints - 1,
        onComplete: () => sparkle.destroy()
    });
}
