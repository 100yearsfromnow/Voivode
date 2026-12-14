// The warrant and the wax pots, in one row along the bottom: SPARE (red), FINE (gold: the
// prisoner pays gold and walks free), JAIL (with iron bars) and IMPALE (black).
// Drag a seal from its pot onto the warrant to give a verdict; stamp() then plays the
// verdict animation and calls giveVerdict (src/scenes/court/verdicts.js).
import Phaser from 'phaser';
import { debugOptions } from '../../debug/debugMenu.js';
import { playSpare, playImpale, playJail } from '../../effects/verdictAnimations.js';
import { toNumber } from '../../ui/colors.js';
import { hideHint } from '../../ui/hints.js';
import { addPixelText, addPixelParagraph } from '../../ui/pixelFont.js';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import { impale } from './courtBlood.js';
import { showSealHand, hideSealHand } from './courtArt.js';
import { closeCard } from './evidenceCards.js';
import { LAYOUT, DEPTH } from './layout.js';
import { giveVerdict } from './verdicts.js';

// The warrant: the sheet of paper the seal is pressed onto.
export function createWarrant (scene)
{
    const w = LAYOUT.warrant;

    scene.warrant = scene.add.image(w.x, w.y, 'paper');

    addPixelText(scene, w.x, w.y - w.height / 2 + 12, 'WARRANT', palette.earth, 1);

    // A hint in the middle of the paper. It hides once a seal is pressed (see stamp), so
    // the wax mark and the GUILTY / INNOCENT stamp are easy to read, and comes back for
    // the next prisoner (see showWarrantHint).
    scene.warrantHint = addPixelParagraph(scene, w.x, w.y - 22, 'Drag a seal here', palette.wood, 2, w.width - 12);
}

// Shows or hides the "Drag a seal here" words on the warrant.
export function showWarrantHint (scene, show)
{
    scene.warrantHint.setVisible(show);
}

// A word on a small dark strip, so it can be read over the desk art. It is drawn over
// Vlad's resting hands, so a hand never hides it.
function addLabel (scene, x, y, text, color)
{
    const width = text.length * 6 + 5;
    const back = scene.add.rectangle(x, y, width, 11, toNumber(palette.night));
    const words = addPixelText(scene, x, y, text, color, 1);

    return scene.add.container(0, 0, [ back, words ]).setDepth(DEPTH.rings);
}

// Where the middle of the seal's face is, measured from the middle of the seal picture.
const SEAL_FACE = { x: -10, y: 5 };

// A wax pot with a seal resting on its rim. The seal can be dragged onto the warrant.
//   potImage: the pot picture ('pot_red', 'pot_black', 'pot_grey' or 'pot_gold')
//   verdict: 'spare', 'impale', 'jail' or 'fine'
//   waxColor: the colour of the wax on the seal's face
//   label: the word under the pot
// Returns the seal.
export function createPot (scene, spot, potImage, verdict, waxColor, label)
{
    scene.add.image(spot.x, spot.y, potImage);

    if (label)
    {
        addLabel(scene, spot.x, spot.y + LAYOUT.potLabelBelow, label, palette.bone);
    }

    // The seal: the seal picture with a dab of the pot's wax on its face, resting on the rim.
    const home = { x: spot.x, y: spot.y - 18 };
    const picture = scene.add.image(0, 0, 'seal_stamp');
    const wax = scene.add.circle(SEAL_FACE.x, SEAL_FACE.y, 6, toNumber(waxColor));
    const seal = scene.add.container(home.x, home.y, [ picture, wax ]);
    seal.setDepth(DEPTH.seal);
    seal.setData('wax', wax);

    // A Container needs a size before it can be touched or dragged.
    seal.setSize(picture.width, picture.height);
    seal.setInteractive({ draggable: true });

    // Picking the seal up: Vlad's right hand takes it. The seal on the rim is hidden,
    // and the hand holding a seal follows the finger instead.
    seal.on(Phaser.Input.Events.GAMEOBJECT_DRAG_START, (pointer) =>
    {
        seal.setAlpha(0);
        showSealHand(scene, pointer.x, pointer.y, waxColor);
    });

    seal.on(Phaser.Input.Events.GAMEOBJECT_DRAG, (pointer, dragX, dragY) =>
    {
        seal.setPosition(dragX, dragY);
        showSealHand(scene, pointer.x, pointer.y, waxColor);
    });

    // When let go: if the seal's face (under the finger) is over the warrant, stamp it.
    // Either way, the seal goes back on its pot and the hand back on the desk.
    seal.on(Phaser.Input.Events.GAMEOBJECT_DRAG_END, (pointer) =>
    {
        hideSealHand(scene);
        seal.setPosition(home.x, home.y);
        seal.setAlpha(1);

        if (isOverWarrant(scene, pointer.x, pointer.y))
        {
            stamp(scene, verdict, waxColor);
        }
    });

    return seal;
}

// The JAIL pot: grey wax, with iron bars on the seal's face so it reads as a cell door.
// Jailing gives no stake and no grip change, and the prisoner never comes back.
// Only jailCellsPerDay prisoners (court.json) can be jailed each day; then the seal is
// locked until the next day. The court scene starts afresh each day, so the cells empty at dawn.
export function createJailPot (scene)
{
    scene.jailSeal = createPot(scene, LAYOUT.jailPot, 'pot_grey', 'jail', palette.dusk, null);

    // Three iron bars across the wax on the seal's face. They are part of the seal,
    // so they move with it.
    [ -3, 0, 3 ].forEach((offset) =>
    {
        const bar = scene.add.rectangle(SEAL_FACE.x + offset, SEAL_FACE.y, 1, 10, toNumber(palette.iron));
        scene.jailSeal.add(bar);
    });

    drawJailPot(scene);
}

// The FINE pot: gold wax. The prisoner pays their fine in gold (prisoners.json 'fine')
// and walks free. No stake; they go in the ledger like a spared prisoner, so a guilty one
// can still come back to betray Vlad.
export function createFinePot (scene)
{
    createPot(scene, LAYOUT.finePot, 'pot_gold', 'fine', palette.gold, 'FINE');
}

// The label under the jail pot ("JAIL 2/2" = 2 of 2 cells free), and the locked look
// once the cells are full: dark wax, no dragging, "JAIL FULL" in red.
export function drawJailPot (scene)
{
    const spot = LAYOUT.jailPot;
    const cells = rules.jailCellsPerDay;
    const free = cells - scene.cellsUsed;
    const locked = free <= 0;

    if (scene.jailLabel)
    {
        scene.jailLabel.destroy();
    }

    const label = locked ? 'JAIL FULL' : `JAIL ${free}/${cells}`;
    scene.jailLabel = addLabel(scene, spot.x, spot.y + LAYOUT.potLabelBelow, label, locked ? palette.red : palette.bone);

    if (locked)
    {
        scene.jailSeal.disableInteractive();
        scene.jailSeal.getData('wax').setFillStyle(toNumber(palette.earth));
    }
}

// True if the point (x, y) is inside the warrant.
export function isOverWarrant (scene, x, y)
{
    return scene.warrant.getBounds().contains(x, y);
}

// Leaves a wax mark on the warrant, then gives the verdict.
// Then the verdict animation plays on the prisoner (impaling adds blood: see impale below).
export function stamp (scene, verdict, waxColor)
{
    if (scene.state !== 'judging')
    {
        return;
    }

    // No more seals for this prisoner, and close any open card while the stamp plays out.
    // A first-day hint goes too, so it never hides the verdict animation.
    scene.state = 'waiting';
    closeCard(scene);
    hideHint(scene);
    showWarrantHint(scene, false);

    // The wax mark sits low on the paper, leaving room above it for the GUILTY / INNOCENT
    // stamp that comes after the verdict animation (see showTruth in verdicts.js).
    const w = LAYOUT.warrant;
    const mark = scene.add.circle(w.x, w.y + LAYOUT.waxY, 21, toNumber(waxColor));
    mark.setStrokeStyle(1, toNumber(palette.night));

    const words = { spare: 'SPARED', impale: 'IMPALED', jail: 'JAILED', fine: 'FINED' };
    const word = words[verdict];
    // Dark letters on the gold wax, light letters on the others, so the word can be read.
    const wordColor = verdict === 'fine' ? palette.night : palette.bone;
    const text = addPixelText(scene, w.x, w.y + LAYOUT.waxY, word, wordColor, 1);

    // Part of this prisoner's things, so it is cleared with them.
    scene.prisonerParts.add([ mark, text ]);

    if (verdict === 'impale')
    {
        impale(scene);
    }
    else
    {
        animateVerdict(scene, verdict, () => giveVerdict(scene, verdict));
    }
}

// Plays the verdict's animation on the prisoner (see src/effects/verdictAnimations.js),
// then calls onDone. The sun keeps moving while it plays: stamp() set the state to
// 'waiting', which only stops more seals being pressed.
export function animateVerdict (scene, verdict, onDone)
{
    // Unless a spared prisoner walks off one way, the next one comes in from the left.
    scene.enterFrom = 'left';

    if (debugOptions.cutawayOff)
    {
        // Debug menu: animations off.
        onDone();
    }
    else if (verdict === 'impale')
    {
        playImpale(scene, scene.stage, scene.figure, onDone);
    }
    else if (verdict === 'jail')
    {
        playJail(scene, scene.stage, scene.figure, onDone);
    }
    else if (verdict === 'spare' || verdict === 'fine')
    {
        // A fined prisoner pays and walks off, just like a spared one.
        // Walk off to a random side; the next prisoner comes in from the other one.
        const side = Phaser.Math.Between(0, 1) === 0 ? 'left' : 'right';
        scene.enterFrom = side === 'left' ? 'right' : 'left';
        playSpare(scene, scene.stage, scene.figure, side, onDone);
    }
    else
    {
        onDone();
    }
}
