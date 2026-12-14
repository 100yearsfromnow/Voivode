// Where things sit on the court screen, and which parts are drawn on top of which.
// Kept together in one file so the layout is easy to change.
//
// Screen layout (360 x 640), top to bottom. The art (src/scenes/court/courtArt.js) sits
// behind everything: the throne hall fills the screen, the hill shows in its window, and
// the desk top fills the bottom half. Text and buttons always sit on top of the art.
//   dark top bar: grip pips, gold, day and prisoner counter, the hill's stake count and
//                 tonight's army, then the sun bar (the sun moves left to right; at the right end it sets)
//   BLOODLUST tag just under the bar, at the left: impalings in a row
//   the speech panel: name, WORTH and plea (or their answer), above the prisoner's head
//   the prisoner, standing in the hall in front of the desk; the queue waits by the door
//   day 1 hints: a small strip just above the desk
//   evidence cards: full-width strips on the desk, up to 3 (tap to read large)
//   QUESTION button       warrant (the paper)       relic rings
//   RULEBOOK (the book)                             STAKES 4 and the pile of stakes
//   SPARE  FINE      Vlad's resting hands      JAIL  IMPALE   (the wax pots, one row)
//
// Everything stays out of the prisoner's way: the panel ends above their head, and the
// GUILTY / INNOCENT stamp lands on the warrant.

export const LAYOUT = {
    topBar: { height: 48 },
    pipsY: 10,
    gripPips: { labelX: 31, firstX: 64, gap: 11, size: 9 }, // GRIP and its 10 pips
    goldX: 182,       // where "GOLD 12" starts, after the pips
    armyY: 24,
    hillCountX: 14,
    bloodlust: { x: 10, y: 57 }, // the BLOODLUST streak tag, just under the top bar (left edge, middle)
    sunBar: { y: 38, left: 13, width: 333 },
    prisonerBox: { x: 180, y: 180, width: 333, height: 248 }, // the area where the prisoner stands
    feetY: 318,       // where the prisoner's feet are: just behind the front edge of the desk
    stageBottom: 320, // the top edge of the desk: the prisoner is hidden below it
    speech: { top: 63, width: 356, textWidth: 344 }, // the name and plea panel, above the prisoner's head
    windowStakes: { rows: 6, perRow: 9, bottomY: 150, rowGap: 10 }, // stakes in the hall window
    queue: { doorX: 16, firstX: 38, gap: 10, feetY: 290 }, // the door and the prisoners waiting by it
    hintBottom: 318,  // the bottom of the day 1 hint strip: just above the desk
    cards: { top: 324, width: 352, gap: 3, pad: 2 }, // evidence strips, one under another
    question: { x: 66, y: 473, width: 118, height: 40 },
    rulebook: { x: 66, y: 526, width: 44, height: 62 },
    warrant: { x: 180, y: 507, width: 90, height: 111 },
    stampY: -14,      // the GUILTY / INNOCENT stamp, from the middle of the warrant
    waxY: 30,         // the wax mark of the seal, from the middle of the warrant
    redPot: { x: 24, y: 600 },
    finePot: { x: 72, y: 600 },
    jailPot: { x: 288, y: 600 },
    blackPot: { x: 336, y: 600 },
    potLabelBelow: 29, // the word under each pot (SPARE, FINE, JAIL 2/2, IMPALE)
    // The pile of stakes left today, under the rings and above the JAIL and IMPALE pots:
    // "STAKES 4" and one small upright stake per stake (at most 'most' drawn), on a dark backing.
    stakePile: { x: 301, width: 110, labelX: 274, y: 541, firstX: 308, gap: 6, height: 16, most: 8 },
    hands: { leftX: 134, rightX: 226, topY: 570 },
    // The 5 relic rings, beside the warrant (3 on top, 2 below), clear of the hands.
    rings: { radius: 15, spots: [ [ 256, 473 ], [ 292, 473 ], [ 328, 473 ], [ 274, 509 ], [ 310, 509 ] ] }
};

// Draw order: bigger numbers are drawn on top.
//   windowHill:   the hill picture, seen through the hall window
//   windowStakes: the stakes on that hill, and their drips of blood
//   hall:         the throne hall (its window glass is see-through)
//   background:   the red speckle over the hall (see courtBlood.js)
//   crows:        the crows flying in the hall window (more with a bigger BLOODLUST streak)
//   stage:        the prisoner and their verdict animation
//   desk:         the desk top, in front of the prisoner
//   splats:       blood stains on the desk, under the warrant and pots
//   (0)           the warrant, pots, buttons, cards and text
//   hands:        Vlad's resting hands, over the bottom of the warrant
//   rings:        the relic rings, beside the warrant
//   seal:         the wax seals, and the hand holding a seal while dragging
//   spray:        blood flying through the air, over everything on the desk
//   edgePulse:    the red pulse round the screen edges at a high BLOODLUST streak
//   overlay:      full-screen cards (evidence, rulebook, relics, dawn news)
//   queue:        the door and the prisoners waiting by it, behind the prisoner at the desk
//   hint:         the day 1 hint strip, just above the desk
//   verdict:      the revolt screen
export const DEPTH = {
    windowHill: -9, windowStakes: -8, hall: -7, background: -6, crows: -5.5, queue: -5.2, stage: -5, desk: -4,
    splats: -1, hands: 2, rings: 3, seal: 10, spray: 20, edgePulse: 45, hint: 46, overlay: 50, verdict: 60
};
