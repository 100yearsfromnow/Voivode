// The court's art: the throne hall, the hill seen through its window (with a small stake
// for every stake standing on the hill), the desk (its top, carved front and near part),
// and Vlad's hands. The pictures come from public/assets (made by `npm run art`, see
// src/ui/art.js). Cards, buttons and text always sit on top of the art.
import { addArt, hallWindow } from '../../ui/art.js';
import { toNumber } from '../../ui/colors.js';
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

// Where the middle of the seal's face is in the hand_seal picture (0..1 across and down).
const SEAL_FACE = { x: 0.09, y: 0.39 };

// Vlad's two hands rest on the near desk, either side of the wax pots. The left hand is
// empty; the right hand holds the seal. Both wear his rings: tap a hand to see the relics
// (see rings.js). While a seal is dragged, the right hand leaves the desk and follows the
// finger instead (see showSealHand).
function drawHands (scene)
{
    const h = LAYOUT.hands;

    scene.leftHand = addArt(scene, 'hand_left', h.left.x, h.left.y, DEPTH.hands);
    scene.rightHand = addArt(scene, 'hand_seal', h.right.x, h.right.y, DEPTH.hands);

    // The hand holding a seal while dragging. Its origin is the middle of the seal's face,
    // so the face sits right under the player's finger.
    scene.sealHand = scene.add.image(0, 0, 'hand_seal').setOrigin(SEAL_FACE.x, SEAL_FACE.y).setDepth(DEPTH.seal);
    scene.sealHand.setVisible(false);

    // A dab of wax on the seal's face in the hand, coloured like the pot it came from.
    scene.sealHandWax = scene.add.circle(0, 0, 7, 0).setDepth(DEPTH.seal);
    scene.sealHandWax.setVisible(false);
}

// While dragging a seal: the right hand leaves the desk and holds the seal under the finger.
export function showSealHand (scene, x, y, waxColor)
{
    scene.rightHand.setVisible(false);
    scene.sealHand.setPosition(Math.round(x), Math.round(y)).setVisible(true);
    scene.sealHandWax.setFillStyle(toNumber(waxColor));
    scene.sealHandWax.setPosition(Math.round(x), Math.round(y)).setVisible(true);
}

// The seal is let go: the hand goes back to resting on the desk.
export function hideSealHand (scene)
{
    scene.sealHand.setVisible(false);
    scene.sealHandWax.setVisible(false);
    scene.rightHand.setVisible(true);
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
