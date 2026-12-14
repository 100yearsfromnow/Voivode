// The title screen's draw order (depth): bigger numbers are drawn on top.
// The hill, its stakes and the crows sit behind the hall, so they only show through
// the window glass (see drawHallWithWindow in ../court/courtArt.js, which uses the
// court's depths -9 for the hill and -7 for the hall).
// Everything else on the title screen sits in front of the hall.
export const DEPTH = {
    stakes: -8,   // stakes on the hill in the window
    crows: -7.5,  // crows flying past the window
    flames: 1,    // candle flames, bright on the dimmed hall
    drips: 2,     // blood (or dust) falling from the logo, just behind it
    logo: 3,      // the VOIVODE logo
    text: 5       // TAP TO BEGIN and the GORE button
};
