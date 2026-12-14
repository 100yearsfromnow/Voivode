// Where things sit on the siege screen, and which parts are drawn on top of which.
// Kept together in one file so the layout is easy to change.
//
// Screen layout (360 x 640), top to bottom:
//    0 - 105  SIEGE, the army's name (and with SHOW NUMBERS ON its STRENGTH and the sums)
//   90 - 300  the army standing on the hill: more soldiers for a stronger army
//  360 - 440  the combo banners, over the middle
//  400 - 505  Vlad's stakes on the near slope, each glowing in turn as it scares them
//  505 - 545  the result
//  560 - 640  the castle wall and its gate, with the button over it

export const LAYOUT = {
    titleY: 24,
    armyY: 52,         // the army's name
    resolveY: 70,      // its STRENGTH (SHOW NUMBERS ON)
    armyBottom: 300,   // the feet of the army's front row
    bannerY: 400,
    // The stakes on the near slope: 'perRow' in a row, rows 'rowGap' apart, each stake drawn
    // 'scale' times the size ('height' is at scale 1).
    stakes: { bottom: 505, rowGap: 22, columnGap: 24, perRow: 13, height: 20, scale: 2 },
    scoreY: 98,        // "SCORE 360 / 290" under the STRENGTH (SHOW NUMBERS ON)
    resultY: 526,
    wall: { top: 566, gateX: 180, gateWidth: 54 },
    buttonY: 608
};

// How dark the sheet over the hill picture is: 0 = not at all, 1 = the hill is hidden.
export const SHADE = 0.35;

// Draw order: bigger numbers are drawn on top.
//   hill:   the hill picture at the back
//   shade:  the dark sheet over it
//   flood:  the crimson flood on the last day, behind everything else
//   army:   the soldiers on the hill (and running away)
//   stakes: Vlad's stakes on the near slope
//   wall:   the castle wall and gate
//   (0)     words and buttons
//   charge: soldiers charging the gate, over the wall
//   banner: the combo banners
//   ending: the end-of-reign screen
export const DEPTH = { hill: -5, shade: -4, flood: -3.5, army: -3, stakes: -2, wall: -1, charge: 20, banner: 40, ending: 60 };
