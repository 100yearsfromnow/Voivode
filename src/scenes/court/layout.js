// Where things sit on the court screen, and which parts are drawn on top of which.
// Kept together in one file so the layout is easy to change.
//
// Screen layout (270 x 480), top to bottom:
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
    hillY: 6,
    pipsY: 20,
    armyY: 32,
    sunBar: { y: 43, left: 10, width: 250 },
    prisonerBox: { x: 135, y: 132, width: 250, height: 160 },
    cardsY: 262,
    cardHeight: 88,
    cardHeightForThree: 96, // three cards are narrower, so they get a little taller
    rulebook: { x: 38, y: 326, width: 56, height: 22 },
    question: { x: 38, y: 354, width: 56, height: 24 },
    warrant: { x: 135, y: 392, width: 110, height: 74 },
    redPot: { x: 38, y: 404 },
    blackPot: { x: 232, y: 404 },
    jailPot: { x: 232, y: 334 },
    rings: { y: 463, radius: 12, gap: 32 }
};

// Draw order: bigger numbers are drawn on top.
//   background: the red speckle behind the court (see courtBlood.js)
//   splats:     blood stains on the desk, under the warrant and pots
//   seal:       the wax seals, so they stay above the desk while dragged
//   spray:      blood flying through the air, over everything on the desk
//   overlay:    full-screen cards (evidence, rulebook, relics, dawn news)
//   verdict:    the GUILTY / INNOCENT panel and the revolt screen
export const DEPTH = { background: -2, splats: -1, seal: 10, spray: 20, overlay: 50, verdict: 60 };
