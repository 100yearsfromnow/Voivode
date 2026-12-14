// The warrant and the wax pots: SPARE (red), IMPALE (black) and JAIL (with iron bars).
// Drag a seal from its pot onto the warrant to give a verdict; stamp() then plays the
// verdict animation and calls giveVerdict (src/scenes/court/verdicts.js).
import Phaser from 'phaser';
import { debugOptions } from '../../debug/debugMenu.js';
import { playSpare, playImpale, playJail } from '../../effects/verdictAnimations.js';
import { toNumber } from '../../ui/colors.js';
import { hideHint } from '../../ui/hints.js';
import { addPixelText } from '../../ui/pixelFont.js';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import { impale } from './courtBlood.js';
import { closeCard } from './evidenceCards.js';
import { LAYOUT, DEPTH } from './layout.js';
import { giveVerdict } from './verdicts.js';

// The warrant: the paper the seal is pressed onto.
export function createWarrant (scene)
{
    const w = LAYOUT.warrant;

    scene.warrant = scene.add.rectangle(w.x, w.y, w.width, w.height, toNumber(palette.bone));
    scene.warrant.setStrokeStyle(1, toNumber(palette.brass));

    addPixelText(scene, w.x, w.y - w.height / 2 + 10, 'WARRANT', palette.earth, 1);

    // A hint in the middle of the paper. The wax mark covers it once a seal is pressed.
    addPixelText(scene, w.x, w.y + 6, 'Drag a seal here', palette.brass, 1);
}

// A wax pot with a seal sitting on top. The seal can be dragged onto the warrant.
//   verdict: 'spare', 'impale' or 'jail'
//   label: the word under the pot, or null to draw only the seal (the jail pot draws its own)
// Returns the seal.
export function createPot (scene, spot, verdict, waxColor, label)
{
    // The pot.
    if (label)
    {
        const pot = scene.add.rectangle(spot.x, spot.y + 14, 48, 36, toNumber(palette.wood));
        pot.setStrokeStyle(1, toNumber(palette.brass));
        addPixelText(scene, spot.x, spot.y + 44, label, palette.bone, 1);
    }

    // The seal: a round blob of wax, sitting in the mouth of the pot.
    const seal = scene.add.circle(spot.x, spot.y - 6, 15, toNumber(waxColor));
    seal.setStrokeStyle(2, toNumber(palette.brass));
    seal.setDepth(DEPTH.seal);

    seal.setInteractive({ draggable: true });

    // While dragging, the seal follows the finger.
    seal.on(Phaser.Input.Events.GAMEOBJECT_DRAG, (pointer, dragX, dragY) =>
    {
        seal.setPosition(dragX, dragY);
    });

    // When let go: if it is over the warrant, stamp it. Either way, send the seal home.
    seal.on(Phaser.Input.Events.GAMEOBJECT_DRAG_END, () =>
    {
        if (isOverWarrant(scene, seal.x, seal.y))
        {
            stamp(scene, verdict, waxColor);
        }

        seal.setPosition(spot.x, spot.y - 6);
    });

    return seal;
}

// The JAIL pot: a grey seal (the greyest colour in the palette, with iron bars) in a
// charcoal pot. Jailing gives no stake and no loyalty change, and the prisoner never comes
// back. Only jailCellsPerDay prisoners (court.json) can be jailed each day; then the seal is
// locked until the next day. The court scene starts afresh each day, so the cells empty at dawn.
export function createJailPot (scene)
{
    const spot = LAYOUT.jailPot;

    // A smaller pot than the other two: it sits higher on the desk, above the black pot.
    const pot = scene.add.rectangle(spot.x, spot.y + 14, 44, 22, toNumber(palette.iron));
    pot.setStrokeStyle(1, toNumber(palette.brass));

    scene.jailSeal = createPot(scene, { x: spot.x, y: spot.y + 6 }, 'jail', palette.dusk, null);
    scene.jailSeal.setRadius(13);

    // Three iron bars across the grey wax, so it reads as a cell door. They are drawn
    // on top of the seal and follow it while it is dragged (see drawJailBars).
    scene.jailBars = scene.add.container(0, 0);
    scene.jailBars.setDepth(DEPTH.seal);
    scene.jailSeal.on(Phaser.Input.Events.GAMEOBJECT_DRAG, () => drawJailBars(scene));
    scene.jailSeal.on(Phaser.Input.Events.GAMEOBJECT_DRAG_END, () => drawJailBars(scene));

    drawJailPot(scene);
}

// The bars on the jail seal, wherever the seal is right now.
export function drawJailBars (scene)
{
    scene.jailBars.removeAll(true);

    const x = Math.round(scene.jailSeal.x);
    const y = Math.round(scene.jailSeal.y);

    [ -6, 0, 6 ].forEach((offset) =>
    {
        scene.jailBars.add(scene.add.rectangle(x + offset, y, 2, 18, toNumber(palette.iron)));
    });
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
    scene.jailLabel = addPixelText(scene, spot.x, spot.y + 34, label, locked ? palette.red : palette.bone, 1);

    if (locked)
    {
        scene.jailSeal.disableInteractive();
        scene.jailSeal.setFillStyle(toNumber(palette.earth));
        scene.jailSeal.setStrokeStyle(2, toNumber(palette.wood));
    }

    drawJailBars(scene);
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

    // Stop the clock and close any open card while the stamp plays out.
    // A first-day hint goes too, so it never hides the verdict animation.
    scene.state = 'waiting';
    closeCard(scene);
    hideHint(scene);

    const w = LAYOUT.warrant;
    const mark = scene.add.circle(w.x, w.y + 6, 23, toNumber(waxColor));
    mark.setStrokeStyle(1, toNumber(palette.night));

    const words = { spare: 'SPARED', impale: 'IMPALED', jail: 'JAILED' };
    const word = words[verdict];
    const text = addPixelText(scene, w.x, w.y + 6, word, palette.bone, 1);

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
// then calls onDone. The clock is already paused: stamp() set the state to 'waiting'.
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
    else if (verdict === 'spare')
    {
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
