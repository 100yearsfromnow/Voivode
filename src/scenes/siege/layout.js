// Where things sit on the siege screen, and which parts are drawn on top of which.
// Kept together in one file so the layout is easy to change.
//
// Screen layout (270 x 480), top to bottom:
//   title, army and STRENGTH
//   list of stakes as they score
//   CHIPS box  x  MULT box
//   combo banner (appears over the middle)
//   score, and the bar against STRENGTH
//   result and button

export const LAYOUT = {
    titleY: 18,
    armyY: 40,
    resolveY: 52,
    listTop: 72,       // the first stake row
    listHeight: 150,   // room for the stake rows, before the CHIPS and MULT boxes
    chipsBox: { x: 72, y: 250 },
    multBox: { x: 198, y: 250 },
    bannerY: 306,
    scoreY: 336,
    barY: 372,
    barWidth: 230,
    resultY: 404,
    buttonY: 456
};

// Draw order: bigger numbers are drawn on top.
export const DEPTH = { banner: 40, relicOffer: 50, ending: 60 };
