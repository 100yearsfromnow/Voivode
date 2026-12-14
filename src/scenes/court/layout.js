// Where things sit on the court screen, and which parts are drawn on top of which.
// Kept together in one file so the layout is easy to change.
// The picture to match is art/reference/layout_target.png: a few big things, information
// shown by objects on the desk, and text only when you tap something.
//
// Screen layout (360 x 640), top to bottom:
//     0 -  24  a thin see-through bar: DAY and ARMY (with SHOW NUMBERS ON also the GRIP
//              pips and the army's strength). Just under it at the left, today's queue as
//              little people ("2/8" with SHOW NUMBERS ON). The hall's candles are the Grip.
//    24 - 300  the hall. The prisoner kneels in the middle, big, with his knees hidden
//              behind the desk edge. His plea is in a speech scroll beside his head (tap
//              him to see it again), with the ASK button under the scroll.
//   300 - 395  the desk top: the chalice of blood (BLOODLUST) and the pile of gold coins
//              on the left, the evidence objects, the open RULEBOOK, the hourglass (the day
//              clock) on the right with today's stakes in a bundle beside it.
//   395 - 523  the carved desk front, with the brass name plate (name, skulls for WORTH,
//              coins for FINE).
//              The day 1 hints show here too, over the carving.
//   523 - 640  the near desk: Vlad's hands at the sides (tap one to see his rings, the
//              relics) and the four wax pots between them: SPARE, FINE, JAIL, IMPALE.
//
// To give a verdict, drag from a pot onto the prisoner. The GUILTY / INNOCENT stamp
// then lands in the hall, where the prisoner knelt.

export const LAYOUT = {
    topBar: { height: 24, alpha: 0.6 },
    barY: 12,          // the middle of the top bar's words
    gripPips: { labelX: 4, firstX: 55, gap: 9, size: 7 }, // GRIP and its 10 pips
    dayX: 190,         // the middle of "DAY 1"
    armyX: 356,        // the right end of "ARMY 200"
    queueCount: { x: 6, y: 32 }, // today's queue (or "2/8") just under the bar
    debugGuilt: { x: 355, y: 32 },
    windowStakes: { rows: 6, perRow: 9, bottomY: 150, rowGap: 10 }, // stakes on the hill in the hall window

    // The hall: the prisoner kneels in the middle. The stage is where he and the verdict
    // animations are drawn; anything outside it is cut off.
    stage: { x: 0, y: 24, width: 360, height: 276 },
    prisonerX: 180,
    feetY: 338,        // below the desk edge, so his knees are hidden behind the desk
    deskTop: 300,      // the top edge of the desk
    // Where a seal can be dropped on the prisoner (his body), and where the stamp lands.
    dropZone: { x: 90, y: 100, width: 180, height: 200 },
    truthStamp: { x: 180, y: 200 },

    // The speech scroll beside his head, and the ASK button under it.
    scroll: { left: 6, top: 42, width: 130, textWidth: 118, pad: 6, tailTo: { x: 164, y: 168 } },
    ask: { left: 6, width: 92, height: 22, gap: 5 },

    // The desk top. The art pieces: desk_surface, desk_front and desk_near (npm run art).
    deskFront: 395,
    deskNear: 523,

    chalice: { x: 28, bottom: 354, mouthY: 5, mouthRadius: 16 }, // the cup; mouthY is from its top
    coins: { x: 30, y: 373, countX: 55 },     // where to tap the gold, and the count beside it (SHOW NUMBERS ON)
    evidence: { spots: [ [ 88, 333 ], [ 146, 357 ], [ 204, 333 ] ] }, // the middle of each object
    rulebook: { x: 272, y: 352, labelY: 386 }, // the open book, and RULES under it
    hourglass: { x: 335, bottom: 352 },        // its middle, and the bottom of its base
    // The bundle of today's stakes (one standing stake per stake left, 'gap' pixels apart,
    // 'height' tall), and its count (SHOW NUMBERS ON).
    stakes: { x: 330, y: 377, bottom: 394, height: 34, gap: 5, mostShown: 9, countX: 356 },

    // The brass name plate on the desk front.
    namePlate: { x: 180, y: 421, width: 200, height: 46 },
    hintBottom: 517,   // the bottom edge of the day 1 hint strip, over the carving

    // The near desk: the wax pots in a row, their labels, and Vlad's hands.
    pots: { y: 572, labelY: 601, xs: { spare: 102, fine: 154, jail: 206, impale: 258 } },
    hands: { left: { x: -30, y: 497 }, right: { x: 266, y: 497 } },
    // Where Vlad's rings sit on his left hand (from the hand picture's top-left corner),
    // in the order he puts them on: ring finger, middle, index, little finger, thumb.
    ringSpots: [ { x: 64, y: 26 }, { x: 78, y: 24 }, { x: 92, y: 28 }, { x: 47, y: 33 }, { x: 109, y: 51 } ],
    // The small seal lying on each wax pot (from the pot's middle), and standing in it
    // while a finger is on the pot.
    potSeal: { x: 9, y: -14 }
};

// Draw order: bigger numbers are drawn on top.
//   windowHill:   the hill picture, seen through the hall window
//   windowStakes: the stakes on that hill, and their drips of blood
//   hall:         the throne hall (its window glass is see-through)
//   candles:      the candle flames in the hall, and the dark patches over those that are out (Grip)
//   background:   the red speckle over the hall (see courtBlood.js)
//   crows:        the crows flying in the hall window (more with a bigger BLOODLUST streak)
//   stage:        the prisoner and their verdict animation
//   desk:         the desk (top, carved front, near part), in front of the prisoner
//   splats:       blood stains on the desk, under the objects
//   objects:      the chalice, coins, evidence, rulebook, hourglass, stakes, name plate
//   hands:        Vlad's resting hands
//   pots:         the wax pots, in front of his fingers
//   words:        the speech scroll, ASK, the GUILTY / INNOCENT stamp, small labels
//   seal:         the hand holding a seal while dragging, and the wax it leaves
//   spray:        blood flying through the air
//   tip:          the small notes shown when you tap the chalice, coins, hourglass or stakes
//   edgePulse:    the red pulse round the screen edges at a high BLOODLUST streak
//   hint:         the day 1 hint strip
//   overlay:      full-screen cards (evidence close-up, rulebook, rings, dawn news)
//   verdict:      the streak banners and the revolt screen
export const DEPTH = {
    windowHill: -9, windowStakes: -8, hall: -7, candles: -6.5, background: -6, crows: -5.5, stage: -5, desk: -4,
    splats: -3.5, objects: -3, hands: -1, pots: -0.5, words: 5, seal: 10, spray: 20, tip: 30, edgePulse: 45,
    hint: 46, overlay: 50, verdict: 60
};
