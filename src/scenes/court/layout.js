// Where things sit on the court screen, and which parts are drawn on top of which.
// Kept together in one file so the layout is easy to change.
//
// Screen layout (360 x 640), top to bottom:
//   the hill: one small mark per standing stake
//   loyalty pips and day counter
//   tonight's army and its STRENGTH (the score needed to beat it)
//   sun bar (the sun moves left to right; at the right end it sets)
//   prisoner box: type, plea, and their answer if Vlad asked a QUESTION
//   evidence cards (tap to enlarge): up to 2, or up to 3 from day 4
//   RULEBOOK (the decrees in force)                  JAIL pot (grey seal, 2 cells a day)
//   QUESTION (costs daylight, once per prisoner)
//   red pot (spare)          warrant                 black pot (impale)
//   5 ring slots: the relics Vlad wears (tap one to read it)

export const LAYOUT = {
    hillY: 8,
    pipsY: 27,
    armyY: 43,
    sunBar: { y: 57, left: 13, width: 333 },
    prisonerBox: { x: 180, y: 186, width: 333, height: 233 }, // tall, to leave room for the prisoner's art
    stageHeight: 123, // the window at the top of the prisoner box where the prisoner stands
    cardsY: 364,
    cardHeight: 117,
    cardHeightForThree: 120, // three cards are narrower, so they get a little taller
    rulebook: { x: 51, y: 441, width: 75, height: 29 },
    question: { x: 51, y: 476, width: 75, height: 32 },
    warrant: { x: 180, y: 523, width: 147, height: 99 },
    redPot: { x: 51, y: 539 },
    blackPot: { x: 309, y: 539 },
    jailPot: { x: 309, y: 445 },
    rings: { y: 617, radius: 16, gap: 43 }
};

// Draw order: bigger numbers are drawn on top.
//   background: the red speckle behind the court (see courtBlood.js)
//   splats:     blood stains on the desk, under the warrant and pots
//   seal:       the wax seals, so they stay above the desk while dragged
//   spray:      blood flying through the air, over everything on the desk
//   overlay:    full-screen cards (evidence, rulebook, relics, dawn news)
//   verdict:    the GUILTY / INNOCENT panel and the revolt screen
export const DEPTH = { background: -2, splats: -1, seal: 10, spray: 20, overlay: 50, verdict: 60 };
