// Where things sit in court (the DayScene), and which parts are drawn on top of which.
// The picture to match is art/reference/layout_target.png: the throne hall, the desk and
// Vlad's hands. During a day the only things to read are pictures: the hourglass, the
// chalice, the coins, the hands with their rings, and the army in the window.
//
// Screen layout (360 x 640), top to bottom:
//     0 - 300  the hall. Prisoners kneel in front of the desk (their knees hidden behind
//              its edge). The army marches down the hill in the window behind them.
//   300 - 395  the desk top: the chalice on the left with the coins beside it, the
//              hourglass on the right.
//   395 - 523  the carved desk front (blood runs down it as the day goes on)
//   523 - 640  Vlad's hands, with his rings

export const LAYOUT = {
    feetY: 338,            // where a kneeling prisoner's knees are, behind the desk edge
    deskTop: 300,
    deskFront: 395,
    deskNear: 523,
    // Evidence cards rest on a shared baseline over the hall, away from the chalice.
    testimony: { bottom: 342, lowerTop: 354, margin: 8, gap: 8, maxWidth: 224, padding: 6,
        nameSize: 12, bodySize: 15, warningSize: 12, lineGap: 4, notchInset: 10, notchHalf: 5, notchHeight: 7 },

    chalice: { x: 30, bottom: 440, mouthY: 5, mouthRadius: 16, mouthHeight: 2, tap: { width: 70, height: 96 } },
    coins: { x: 62, bottom: 392, perStack: 6, stacks: 6, gap: 12, rise: 3 },
    hourglass: { x: 333, bottom: 440 },

    // Vlad's hands at the bottom corners, and where his rings sit on each hand picture
    // (from its top-left corner): his own hands (and the pale ones), then the claws. The
    // first 5 rings go on the left hand (ring finger, middle, index, little, thumb),
    // the next 4 on the right (ring, middle, index, little).
    hands: { left: { x: -30, y: 497 }, right: { x: 266, y: 497 } },
    ringSpots: {
        own: {
            left: [ { x: 64, y: 26 }, { x: 78, y: 24 }, { x: 92, y: 28 }, { x: 47, y: 33 }, { x: 109, y: 51 } ],
            right: [ { x: 59, y: 27 }, { x: 45, y: 25 }, { x: 30, y: 30 }, { x: 76, y: 35 } ]
        },
        claws: {
            left: [ { x: 60, y: 32 }, { x: 74, y: 28 }, { x: 87, y: 32 }, { x: 43, y: 40 }, { x: 103, y: 62 } ],
            right: [ { x: 57, y: 32 }, { x: 43, y: 30 }, { x: 29, y: 34 }, { x: 73, y: 40 } ]
        }
    },
    sleeves: [ { x: -10, y: 585, width: 110, height: 55 }, { x: 262, y: 585, width: 110, height: 55 } ],

    // Stakes on the hill seen through the window: rows of small stakes, one per impaling.
    windowStakes: { rows: 6, perRow: 9, bottomY: 150, rowGap: 10 },
    // The blood moon (stage 5) and the red eyes in the glass (stage 4) in the window.
    moon: { x: 206, y: 48, radius: 11 },
    eyes: { x: 180, y: 96, gap: 9 },
    // Where the bats hang from the hall's ceiling (stage 4 and 5).
    batPerches: [ [ 40, 28 ], [ 98, 20 ], [ 258, 20 ], [ 318, 28 ], [ 70, 36 ], [ 290, 36 ], [ 20, 44 ], [ 340, 44 ], [ 122, 14 ] ]
};

// Draw order: bigger numbers are drawn on top.
export const DEPTH = {
    windowHill: -9, moon: -8.9, windowStakes: -8.6, windowArmy: -8.4, windowCrows: -8.3, eyes: -8.1, windowFlash: -7.6, lightning: -7.55, rain: -7.5,
    hall: -7, candles: -6.5, floorBlood: -6.2, bats: -6, dyingBody: -5.5, stage: -5, dust: -4.6, desk: -4, deskBlood: -3.6,
    objects: -3, frenzy: -1.5, hands: -1, rings: -0.9, sleeveBlood: -0.8, flyers: 2, shout: 5, spray: 20,
    crack: 32, banner: 40, edge: 45, tutorial: 46, flash: 60
};

