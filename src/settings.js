// Player settings that are remembered between visits (saved in the browser's localStorage).
//
// GORE: 'FULL'    = blood sprays, drips and splats
//       'REDUCED' = the same moments, but with dark dust instead of blood

const GORE_KEY = 'voivode.gore';

// A copy kept in memory too, for browsers that block localStorage (some private modes).
let goreInMemory = null;

// Returns 'FULL' or 'REDUCED'. FULL is the default the first time the game is played.
export function getGore ()
{
    if (goreInMemory)
    {
        return goreInMemory;
    }

    try
    {
        goreInMemory = localStorage.getItem(GORE_KEY) === 'REDUCED' ? 'REDUCED' : 'FULL';
    }
    catch (error)
    {
        goreInMemory = 'FULL';
    }

    return goreInMemory;
}

// Saves the choice. `value` must be 'FULL' or 'REDUCED'.
export function setGore (value)
{
    goreInMemory = value;

    try
    {
        localStorage.setItem(GORE_KEY, value);
    }
    catch (error)
    {
        // Can't save to the browser: the choice still lasts until the page is closed.
    }
}

// True when blood should be shown (FULL gore), false for dust (REDUCED gore).
export function showBlood ()
{
    return getGore() === 'FULL';
}

// SHOW NUMBERS: 'OFF' = the game shows things instead of numbers (candles for Grip, skulls
//                       for worth, soldiers for an army's strength). The default.
//               'ON'  = the numbers come back as well (Grip pips, WORTH, prices, scores).
// Only what the player sees changes; the game's rules and sums are the same either way.

const NUMBERS_KEY = 'voivode.numbers';

// A copy kept in memory, like the gore setting above.
let numbersInMemory = null;

// Returns 'OFF' or 'ON'. OFF is the default the first time the game is played.
export function getShowNumbers ()
{
    if (numbersInMemory)
    {
        return numbersInMemory;
    }

    try
    {
        numbersInMemory = localStorage.getItem(NUMBERS_KEY) === 'ON' ? 'ON' : 'OFF';
    }
    catch (error)
    {
        numbersInMemory = 'OFF';
    }

    return numbersInMemory;
}

// Saves the choice. `value` must be 'OFF' or 'ON'.
export function setShowNumbers (value)
{
    numbersInMemory = value;

    try
    {
        localStorage.setItem(NUMBERS_KEY, value);
    }
    catch (error)
    {
        // Can't save to the browser: the choice still lasts until the page is closed.
    }
}

// True when the numbers should be shown (SHOW NUMBERS: ON).
export function showNumbers ()
{
    return getShowNumbers() === 'ON';
}
