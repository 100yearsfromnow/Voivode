// Where things sit on the siege screen, and which parts are drawn on top of which.
// Kept together in one file so the layout is easy to change.
//
// Screen layout (360 x 640), top to bottom:
//   title, army and STRENGTH
//   list of stakes as they score
//   CHIPS box  x  MULT box
//   combo banner (appears over the middle)
//   score, and the bar against STRENGTH
//   result and button

export const LAYOUT = {
    titleY: 24,
    armyY: 53,
    resolveY: 69,
    listTop: 96,       // the first stake row
    listHeight: 200,   // room for the stake rows, before the CHIPS and MULT boxes
    chipsBox: { x: 96, y: 333 },
    multBox: { x: 264, y: 333 },
    bannerY: 408,
    scoreY: 448,
    barY: 496,
    barWidth: 307,
    resultY: 539,
    buttonY: 608
};

// How dark the sheet over the hill picture is: 0 = not at all, 1 = the hill is hidden.
export const SHADE = 0.55;

// Draw order: bigger numbers are drawn on top.
//   hill:  the hill picture at the back
//   shade: the dark sheet over it
//   (0)    the words, boxes and bar
//   flood: the crimson flood on the last day, behind the words
//   flee:  the beaten army running away, over the score board
export const DEPTH = { hill: -2, shade: -1, flood: -0.5, flee: 30, banner: 40, relicOffer: 50, ending: 60 };
