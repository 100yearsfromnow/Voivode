// Where things sit on the court screen, and which parts are drawn on top of which.
// Kept together in one file so the layout is easy to change.
//
// Screen layout (360 x 640), top to bottom. The art (src/scenes/court/courtArt.js) sits
// behind everything: the throne hall fills the screen, the hill shows in its window, and
// the desk top fills the bottom half. Text and buttons always sit on top of the art.
//   dark top bar: grip pips, gold and day counter, the hill's stake count and tonight's army,
//                 then the sun bar (the sun moves left to right; at the right end it sets)
//   BLOODLUST tag just under the bar, at the left: impalings in a row
//   the hall window: the hill, with one small stake per standing stake
//   the prisoner, standing in the hall in front of the desk
//   name and plea (and their answer if Vlad asked a QUESTION), just above the cards
//   evidence cards (tap to enlarge): up to 2, or up to 3 from day 4
//   RULEBOOK (the book)   QUESTION        FINE pot (gold wax)   JAIL pot (grey wax, 2 cells a day)
//   red pot (spare)            warrant (the paper)    black pot (impale)
//   Vlad's resting hands at the bottom edge, with the 5 ring slots (the relics he wears)

export const LAYOUT = {
    topBar: { height: 48 },
    pipsY: 10,
    gripPips: { labelX: 31, firstX: 64, gap: 11, size: 9 }, // GRIP and its 10 pips
    goldX: 182,       // where "GOLD 12" starts, after the pips
    armyY: 24,
    hillCountX: 14,
    bloodlust: { x: 10, y: 58 }, // the BLOODLUST streak tag, just under the top bar (left edge, middle)
    sunBar: { y: 38, left: 13, width: 333 },
    prisonerBox: { x: 180, y: 180, width: 333, height: 248 }, // the area where the prisoner stands
    feetY: 318,       // where the prisoner's feet are: just behind the front edge of the desk
    stageBottom: 320, // the top edge of the desk: the prisoner is hidden below it
    textBottom: 304,  // the bottom of the name and plea panel, just above the cards
    windowStakes: { rows: 6, perRow: 9, bottomY: 150, rowGap: 10 }, // stakes in the hall window
    cardsY: 364,
    cardHeight: 117,
    cardHeightForThree: 120, // three cards are narrower, so they get a little taller
    rulebook: { x: 30, y: 466, width: 44, height: 62 },
    question: { x: 98, y: 466, width: 72, height: 32 },
    warrant: { x: 180, y: 524, width: 90, height: 111 },
    redPot: { x: 46, y: 574 },
    blackPot: { x: 314, y: 574 },
    jailPot: { x: 314, y: 474 },
    finePot: { x: 260, y: 474 },
    potLabelBelow: 30, // the word under each pot (SPARE, IMPALE, JAIL 2/2)
    hands: { leftX: 128, rightX: 232, topY: 566 },
    rings: { y: 617, radius: 16, gap: 43 }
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
//   rings:        the relic rings, on Vlad's hands
//   seal:         the wax seals, and the hand holding a seal while dragging
//   spray:        blood flying through the air, over everything on the desk
//   edgePulse:    the red pulse round the screen edges at a high BLOODLUST streak
//   overlay:      full-screen cards (evidence, rulebook, relics, dawn news)
//   verdict:      the GUILTY / INNOCENT panel and the revolt screen
export const DEPTH = {
    windowHill: -9, windowStakes: -8, hall: -7, background: -6, crows: -5.5, stage: -5, desk: -4,
    splats: -1, hands: 2, rings: 3, seal: 10, spray: 20, edgePulse: 45, overlay: 50, verdict: 60
};
