// The title screen's draw order (depth): bigger numbers are drawn on top.
export const DEPTH = {
    background: 0, // the castle
    lightning: 1,  // a bolt in the sky
    bats: 1.5,     // bats flying across the sky
    rain: 2,       // rain over everything behind the logo
    drips: 3,      // blood (or dust) falling from the logo, just behind it
    logo: 4,       // the VOIVODE logo
    flash: 4.5,    // the pale lightning flash
    text: 5        // TAP TO BEGIN and the GORE button
};
