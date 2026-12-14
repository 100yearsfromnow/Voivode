// The wax pots, in a row on the near desk between Vlad's hands: SPARE (red), FINE (gold:
// the prisoner pays gold and walks free), JAIL (grey) and IMPALE (black).
// Drag from a pot onto the prisoner to give a verdict: the wax splats on him, then
// stamp() plays the verdict animation and calls giveVerdict (src/scenes/court/verdicts.js).
// The pots' names show only on day 1, or while a finger is on a pot or holds its seal
// (always with SHOW NUMBERS ON). A locked pot's warning (NO STAKES, FULL) always shows.
import Phaser from 'phaser';
import { debugOptions } from '../../debug/debugMenu.js';
import { playSpare, playImpale, playJail } from '../../effects/verdictAnimations.js';
import { startFear, stopFear } from '../../effects/prisonerFigure.js';
import { toNumber } from '../../ui/colors.js';
import { hideHint } from '../../ui/hints.js';
import { addPixelText } from '../../ui/pixelFont.js';
import { showNumbers } from '../../settings.js';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import { impale } from './courtBlood.js';
import { showSealHand, hideSealHand, reachForPot, stopReaching, pressSeal } from './courtArt.js';
import { closeCard } from './evidenceCards.js';
import { LAYOUT, DEPTH } from './layout.js';
import { drawQuestionButton } from './question.js';
import { giveVerdict } from './verdicts.js';

// A pot's label: a small word under the pot, on the dark near desk.
function addLabel (scene, x, y, text, color)
{
    return addPixelText(scene, x, y, text, color, 1).setDepth(DEPTH.words);
}

// A wax pot. Touch it and drag: Vlad's right hand picks up the seal, dipped in this pot's
// wax, and follows the finger. Let go over the prisoner to give the verdict.
//   potImage: the pot picture ('pot_red', 'pot_black', 'pot_grey' or 'pot_gold')
//   verdict: 'spare', 'impale', 'jail' or 'fine'
//   waxColor: the colour of the wax
//   label: the word under the pot (or null, for the jail pot, which draws its own)
// Returns the pot. Its 'wax' data is the colour its seal carries now (a locked pot's goes dark).
export function createPot (scene, verdict, potImage, waxColor, label)
{
    const x = LAYOUT.pots.xs[verdict];
    const pot = scene.add.image(x, LAYOUT.pots.y, potImage).setDepth(DEPTH.pots);
    pot.setData('wax', waxColor);

    if (label)
    {
        setPotLabel(scene, verdict, addLabel(scene, x, LAYOUT.pots.labelY, label, palette.bone), false);
    }

    pot.setInteractive({ draggable: true });

    // The seal lies in the pot (seal_angles.png, lying).
    const seal = scene.add.image(x + LAYOUT.potSeal.x, LAYOUT.pots.y + LAYOUT.potSeal.y, 'seal_lying').setDepth(DEPTH.pots + 0.1);
    scene.potSeals = scene.potSeals ?? {};
    scene.potSeals[verdict] = seal;
    pot.setData('seal', seal);

    // A finger (or the mouse) on the pot shows its name, stands its seal upright and makes
    // Vlad's right hand reach for it.
    pot.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () =>
    {
        showPotName(scene, verdict, true);
        if (!scene.heldSeal)
        {
            seal.setTexture('seal_upright');
            reachForPot(scene, x, LAYOUT.pots.y);
        }
    });
    pot.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () =>
    {
        showPotName(scene, verdict, false);
        if (scene.heldSeal !== verdict)
        {
            seal.setTexture('seal_lying');
            stopReaching(scene);
        }
    });

    // Picking the seal up: the resting right hand leaves the desk, and the hand holding
    // the seal follows the finger instead. The pot's name shows while its seal is held.
    pot.on(Phaser.Input.Events.GAMEOBJECT_DRAG_START, (pointer) =>
    {
        showPotName(scene, verdict, true);
        scene.heldSeal = verdict;
        seal.setVisible(false); // the seal is in Vlad's hand now
        showSealHand(scene, pointer.x, pointer.y, waxColor);
    });

    // The pot itself stays put; only the hand moves.
    // Held over the prisoner, the seal frightens him (the IMPALE seal most of all).
    pot.on(Phaser.Input.Events.GAMEOBJECT_DRAG, (pointer) =>
    {
        showSealHand(scene, pointer.x, pointer.y, waxColor);

        if (scene.state === 'judging' && scene.figure)
        {
            if (isOverPrisoner(pointer.x, pointer.y)) startFear(scene, scene.figure, verdict === 'impale');
            else stopFear(scene.figure);
        }
    });

    // When let go: if the seal (under the finger) is over the prisoner, press it on him.
    // Either way, the hand goes back to resting on the desk.
    pot.on(Phaser.Input.Events.GAMEOBJECT_DRAG_END, (pointer) =>
    {
        hideSealHand(scene);
        scene.heldSeal = null;
        showPotName(scene, verdict, false);
        seal.setTexture('seal_lying').setVisible(true);

        if (scene.figure)
        {
            stopFear(scene.figure);
        }

        if (isOverPrisoner(pointer.x, pointer.y) && scene.state === 'judging')
        {
            pressSeal(scene, pointer.x, pointer.y);
            stamp(scene, verdict, waxColor, pointer.x, pointer.y);
        }
    });

    return pot;
}

// The JAIL pot: grey wax. Jailing gives no stake and no grip change, and the prisoner
// never comes back. Only jailCellsPerDay prisoners (court.json) can be jailed each day;
// then the pot is locked until the next day. The court scene starts afresh each day, so
// the cells empty at dawn.
export function createJailPot (scene)
{
    scene.jailSeal = createPot(scene, 'jail', 'pot_grey', palette.dusk, null);
    drawJailPot(scene);
}

// The FINE pot: gold wax. The prisoner pays their fine in gold (prisoners.json 'fine')
// and walks free. No stake; they go in the ledger like a spared prisoner, so a guilty one
// can still come back to betray Vlad.
export function createFinePot (scene)
{
    createPot(scene, 'fine', 'pot_gold', palette.gold, 'FINE');
}

// ---------------------------------------------------------------- Pot names

// Remembers the word under a pot (replacing the old one), and shows or hides it.
//   warning: true for NO STAKES or FULL, which always show
export function setPotLabel (scene, verdict, label, warning)
{
    if (!scene.potLabels)
    {
        scene.potLabels = {};
    }

    if (scene.potLabels[verdict] && scene.potLabels[verdict] !== label)
    {
        scene.potLabels[verdict].destroy();
    }

    label.setData('warning', warning);
    scene.potLabels[verdict] = label;
    showPotName(scene, verdict, false);
}

// Shows a pot's name if it should be seen right now: always with SHOW NUMBERS ON or on
// day 1, always for a warning, and otherwise only while `touched` (a finger on the pot) or
// while its seal is held.
export function showPotName (scene, verdict, touched)
{
    const label = scene.potLabels && scene.potLabels[verdict];

    if (!label || !label.active)
    {
        return;
    }

    const always = showNumbers() || scene.day === 1 || label.getData('warning');
    label.setVisible(always || touched || scene.heldSeal === verdict);
}

// The label under the jail pot ("JAIL", or "JAIL 2/2" with SHOW NUMBERS ON: 2 of 2 cells
// free), and the locked look once the cells are full: a dark pot that can't be dragged,
// "FULL" in red.
export function drawJailPot (scene)
{
    const cells = rules.jailCellsPerDay;
    const free = cells - scene.cellsUsed;
    const locked = free <= 0;

    const name = showNumbers() ? `JAIL ${free}/${cells}` : 'JAIL';
    const label = locked ? 'FULL' : name;
    scene.jailLabel = addLabel(scene, LAYOUT.pots.xs.jail, LAYOUT.pots.labelY, label, locked ? palette.red : palette.bone);
    setPotLabel(scene, 'jail', scene.jailLabel, locked);

    lockPot(scene.jailSeal, locked);
}

// A locked pot can't be dragged and is drawn dark. Unlocked, it is as painted.
export function lockPot (pot, locked)
{
    if (locked)
    {
        pot.disableInteractive();
        pot.setTint(toNumber(palette.dusk));
        pot.getData('seal')?.setTint(toNumber(palette.dusk));
    }
    else
    {
        pot.setInteractive({ draggable: true });
        pot.clearTint();
        pot.getData('seal')?.clearTint();
    }
}

// True if the point (x, y) is over the prisoner kneeling in the hall.
export function isOverPrisoner (x, y)
{
    const z = LAYOUT.dropZone;

    return x >= z.x && x <= z.x + z.width && y >= z.y && y <= z.y + z.height;
}

// The seal lands on the prisoner at (x, y): the wax splats on him, then the verdict
// animation plays (impaling adds blood: see impale in courtBlood.js), then the verdict.
export function stamp (scene, verdict, waxColor, x, y)
{
    if (scene.state !== 'judging')
    {
        return;
    }

    // No more seals for this prisoner, and close any open card while the verdict plays out.
    // A first-day hint goes too, so it never hides the verdict animation.
    scene.state = 'waiting';
    closeCard(scene);
    hideHint(scene);
    drawQuestionButton(scene);

    splatWax(scene, waxColor, x, y);

    if (verdict === 'impale')
    {
        impale(scene, x, y);
    }
    else
    {
        animateVerdict(scene, verdict, () => giveVerdict(scene, verdict));
    }
}

// A splat of wax on the prisoner where the seal landed: a round blob, a few spatters
// round it and two short runs downwards. It is part of the prisoner figure, so it moves
// with him in the verdict animation (and goes when he does).
function splatWax (scene, waxColor, x, y)
{
    const figure = scene.figure;
    const scale = figure.scaleX;
    const wax = toNumber(waxColor);
    const edge = toNumber(palette.night);
    const parts = [];

    // Where the splat lands, measured from the figure (whose own pixels may be blown up).
    const localX = Math.round((x - figure.x) / scale);
    const localY = Math.round((y - figure.y) / scale);
    const size = Math.max(2, Math.round(7 / scale)); // about 7 screen pixels round

    parts.push(scene.add.circle(0, 0, size + 1, edge));
    parts.push(scene.add.circle(0, 0, size, wax));

    // Spatters round the blob.
    for (let i = 0; i < 6; i++)
    {
        const angle = Math.random() * Math.PI * 2;
        const distance = size + 2 + Math.random() * size;
        const drop = Math.max(1, Math.round((1 + Math.random() * 2) / scale));
        parts.push(scene.add.rectangle(Math.round(Math.cos(angle) * distance), Math.round(Math.sin(angle) * distance), drop, drop, wax));
    }

    // Two runs of wax down from the blob.
    [ -Math.round(size / 2), Math.round(size / 3) ].forEach((dx) =>
    {
        parts.push(scene.add.rectangle(dx, 0, Math.max(1, Math.round(2 / scale)), size + Math.round((4 + Math.random() * 6) / scale), wax).setOrigin(0.5, 0));
    });

    const splat = scene.add.container(localX, localY, parts);
    figure.add(splat);

    // A small shake as the seal lands.
    scene.cameras.main.shake(80, 0.004);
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
