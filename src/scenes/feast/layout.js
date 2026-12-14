// Where things sit on THE FEAST screen, and which parts are drawn on top of which.
// Kept together in one file so the layout is easy to change.
//
// Screen layout (360 x 640), top to bottom:
//   THE FEAST, and Vlad's gold
//   the table among the stakes at dusk (greybox: plain shapes, no art yet)
//   4 relics for sale, each with its price
//   REROLL (with its price)   STAKE (with its price)   LEAVE
//   extra stakes bought so far
//   the rings Vlad wears

export const LAYOUT = {
    titleY: 26,
    goldY: 54,
    table: { top: 72, bottom: 214, y: 186, left: 34, right: 326 }, // the greybox picture
    waresTop: 254,    // the middle of the first relic box
    waresGap: 70,     // from one relic box to the next
    boxWidth: 320,
    messageY: 520,    // "NOT ENOUGH GOLD" and the like
    buttonsY: 556,
    rerollX: 66,
    stakeX: 190,      // BUY STAKE: an extra stake for the court (gold.json 'stakes')
    leaveX: 296,
    stakesY: 586,     // "EXTRA STAKES 1": stakes bought and not used yet
    ringsY: 606
};

// How dark the sheet over the hill picture is: 0 = not at all, 1 = the hill is hidden.
export const SHADE = 0.6;

// Draw order: bigger numbers are drawn on top.
//   hill:  the hill picture at the back
//   shade: the dark sheet over it
//   table: the greybox table, stakes and Vlad
//   (0)    the relics, words and buttons
//   panel: the "replace a ring" panel, over everything
export const DEPTH = { hill: -3, shade: -2, table: -1, panel: 50 };
