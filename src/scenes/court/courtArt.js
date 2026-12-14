// The court's art: the throne hall, the hill seen through its window (with a small stake
// for every stake standing on the hill), the desk (its top, carved front and near part),
// and Vlad's hands with his rings. The pictures come from public/assets (made by `npm run art`, see
// src/ui/art.js). Cards, buttons and text always sit on top of the art.
import { addArt, hallWindow } from '../../ui/art.js';
import { ownedRelics } from '../../relics/relics.js';
import { toNumber } from '../../ui/colors.js';
import effects from '../../data/effects.json';
import palette from '../../data/palette.json';
import { LAYOUT, DEPTH } from './layout.js';

// Draws the hall, the hill in its window, the desk and the resting hands.
export function drawCourtArt (scene)
{
    drawHallWithWindow(scene);

    // The desk, in three pieces from the top of the desk down to the bottom of the screen.
    // The prisoner kneels behind it, so it hides his knees.
    addArt(scene, 'desk_surface', 0, LAYOUT.deskTop, DEPTH.desk);
    addArt(scene, 'desk_front', 0, LAYOUT.deskFront, DEPTH.desk);
    addArt(scene, 'desk_near', 0, LAYOUT.deskNear, DEPTH.desk);

    drawHands(scene);
    drawRingsOnHand(scene);
}

// Draws the throne hall with the dusk hill showing through its window.
// Returns the hall picture. The title screen uses this too.
export function drawHallWithWindow (scene)
{
    const glass = hallWindow();

    // The hill goes behind the hall. The hall's window glass is see-through, so the
    // hill shows through it. The picture is a little bigger than the window, and centred.
    const hill = scene.add.image(glass.x + glass.width / 2, glass.y + glass.height / 2, 'window_hill');
    hill.setDepth(DEPTH.windowHill);

    return addArt(scene, 'court_hall', 0, 0, DEPTH.hall);
}

// Vlad's hands (hands_bare.png, made by npm run art). Each right-hand picture has a spot
// that sits on the point that matters (0..1 across and down the picture):
//   hand_reach  the fingertips, put just over the pot being touched
//   hand_hold   the middle of the seal's face, under the player's finger while dragging
//   hand_press  the middle of the seal's base, where it lands on the prisoner
const HAND_SPOT = {
    hand_reach: { x: 0.12, y: 0.25 },
    hand_hold: { x: 0.136, y: 0.78 },
    hand_press: { x: 0.166, y: 0.75 }
};

// Vlad's two bare hands rest on the near desk, either side of the wax pots. His rings
// (the relics) are drawn on the left hand's fingers (drawRingsOnHand). Tap a hand to see
// the rings large (rings.js). The right hand moves: it reaches for a pot you touch, holds
// the seal while you drag (showSealHand), and presses it down as it lands (pressSeal).
function drawHands (scene)
{
    const h = LAYOUT.hands;

    scene.leftHand = addArt(scene, 'hand_left', h.left.x, h.left.y, DEPTH.hands);
    scene.rightHand = addArt(scene, 'hand_right', h.right.x, h.right.y, DEPTH.hands);

    // The moving right hand: one picture, changed to reach, hold or press.
    scene.movingHand = scene.add.image(0, 0, 'hand_hold').setDepth(DEPTH.seal).setVisible(false);

    // A dab of wax on the seal's face in the hand, coloured like the pot it came from.
    scene.sealHandWax = scene.add.circle(0, 0, 5, 0).setDepth(DEPTH.seal);
    scene.sealHandWax.setVisible(false);
}

// Shows the moving right hand as `picture` with its spot at (x, y), and hides the
// resting one.
function showMovingHand (scene, picture, x, y, depth)
{
    const spot = HAND_SPOT[picture];

    scene.rightHand.setVisible(false);
    scene.movingHand.setTexture(picture).setOrigin(spot.x, spot.y).setDepth(depth);
    scene.movingHand.setPosition(Math.round(x), Math.round(y)).setVisible(true);
}

// A finger on a pot: the right hand reaches for it (its fingertips just over the pot).
// It stays behind the pots, so the pot is not hidden.
export function reachForPot (scene, potX, potY)
{
    if (scene.heldSeal || scene.pressing)
    {
        return;
    }

    showMovingHand(scene, 'hand_reach', potX, potY - 18, DEPTH.hands);
}

// The finger left the pot without dragging: the hand rests again.
export function stopReaching (scene)
{
    if (scene.heldSeal || scene.pressing)
    {
        return;
    }

    restRightHand(scene);
}

// While dragging a seal: the right hand holds it upright, its face under the finger.
export function showSealHand (scene, x, y, waxColor)
{
    showMovingHand(scene, 'hand_hold', x, y, DEPTH.seal);
    scene.sealHandWax.setFillStyle(toNumber(waxColor));
    scene.sealHandWax.setPosition(Math.round(x), Math.round(y)).setVisible(true);
}

// The seal is let go: the hand goes back to resting on the desk.
export function hideSealHand (scene)
{
    scene.sealHandWax.setVisible(false);
    restRightHand(scene);
}

function restRightHand (scene)
{
    scene.movingHand.setVisible(false);
    scene.rightHand.setVisible(true);
}

// The seal lands on the prisoner at (x, y): it tips onto him (the tilted seal), then the
// hand presses it down, then lifts it away and rests again. Times in effects.json "seal".
export function pressSeal (scene, x, y)
{
    const timing = effects.seal;
    scene.pressing = true;

    const tilted = scene.add.image(Math.round(x), Math.round(y), 'seal_tilted').setOrigin(0.3, 0.85).setDepth(DEPTH.seal);
    scene.rightHand.setVisible(false);

    scene.time.delayedCall(timing.tiltMs, () =>
    {
        tilted.destroy();
        showMovingHand(scene, 'hand_press', x, y, DEPTH.seal);
    });

    scene.time.delayedCall(timing.tiltMs + timing.pressMs, () =>
    {
        scene.pressing = false;
        restRightHand(scene);
    });
}

// ---------------------------------------------------------------- Rings on the fingers

// The relics Vlad wears, as small rings on his left hand's fingers, in ring order
// (run.relics; LAYOUT.ringSpots says where each finger is). A ring he has not seen on
// his hand yet (just won at the Feast, or given in the debug menu) slides down onto its
// finger with a glint. Call it again whenever the relics change.
export function drawRingsOnHand (scene)
{
    if (scene.handRings)
    {
        scene.handRings.destroy();
    }

    scene.handRings = scene.add.container(0, 0).setDepth(DEPTH.hands + 0.1);
    scene.run.ringsSeen = scene.run.ringsSeen ?? [];

    const h = LAYOUT.hands.left;
    let newOnes = 0;

    ownedRelics(scene.run).forEach((relic, slot) =>
    {
        const spot = LAYOUT.ringSpots[slot];
        const x = h.x + spot.x;
        const y = h.y + spot.y;
        const ring = scene.add.image(x, y, `${relic.ring}_small`);
        scene.handRings.add(ring);

        // The same relic in the same finger as before: already on.
        const seenKey = `${slot}:${relic.id}`;

        if (scene.run.ringsSeen.includes(seenKey))
        {
            return;
        }

        scene.run.ringsSeen.push(seenKey);
        slideRingOn(scene, ring, x, y, newOnes * effects.ring.slideMs);
        newOnes += 1;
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

// A glint: a small cross of light that blinks a few times on the ring.
function glint (scene, x, y)
{
    const timing = effects.ring;
    const color = toNumber(palette.bone);
    const sparkle = scene.add.container(x + 2, y - 2, [
        scene.add.rectangle(0, 0, 1, 7, color),
        scene.add.rectangle(0, 0, 7, 1, color),
        scene.add.rectangle(0, 0, 3, 3, toNumber(palette.gold))
    ]).setDepth(DEPTH.hands + 0.2);

    scene.tweens.add({
        targets: sparkle,
        alpha: 0,
        duration: timing.glintMs,
        yoyo: true,
        repeat: timing.glints - 1,
        onComplete: () => sparkle.destroy()
    });
}

// ---------------------------------------------------------------- Stakes in the window

// One small stake on the hill in the window for each stake Vlad has standing.
// Fresh stakes (put up today, full Chips tonight) are pale bone.
// Rotting stakes (they stood through one siege already, half Chips tonight) are brown.
export function drawWindowStakes (scene)
{
    if (scene.windowStakes)
    {
        scene.windowStakes.destroy();
    }

    scene.windowStakes = scene.add.container(0, 0);
    scene.windowStakes.setDepth(DEPTH.windowStakes);

    scene.run.stakes.forEach((stake, index) =>
    {
        const spot = stakeSpot(index);
        const color = stake.sieges === 0 ? palette.bone : palette.wood;

        // A stake is 2 pixels wide and 9 tall, standing on its spot.
        const pole = scene.add.rectangle(spot.x, spot.y, 2, 9, toNumber(color)).setOrigin(0.5, 1);
        scene.windowStakes.add(pole);
    });
}

// Where stake number `index` stands on the hill in the window: { x, y } of its foot.
// The stakes stand in rows across the window, starting at the bottom row and going
// up the hill. Every other row is shifted by half a gap, so they look like a forest.
// When every spot is taken, new stakes go in the first spots again.
export function stakeSpot (index)
{
    const glass = hallWindow();
    const s = LAYOUT.windowStakes;
    const spot = index % (s.rows * s.perRow);
    const row = Math.floor(spot / s.perRow);
    const column = spot % s.perRow;
    const gap = Math.floor((glass.width - 8) / s.perRow);
    const shift = row % 2 === 1 ? Math.floor(gap / 2) : 0;

    // A small fixed wobble (the same every time for the same stake), so the rows
    // don't look ruler-straight.
    const wobble = [ 0, 2, -1, 1, -2, 1, 0, -1, 2 ][spot % 9];

    return {
        x: glass.x + 6 + column * gap + shift,
        y: s.bottomY - row * s.rowGap + wobble
    };
}
