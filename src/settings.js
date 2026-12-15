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

// SOUND: on or off (the title's SOUND button). On is the default the first time.
const SOUND_KEY = 'voivode.sound';
let soundInMemory = null;

// Returns true when sound is on.
export function getSoundOn ()
{
    if (soundInMemory !== null)
    {
        return soundInMemory;
    }

    try
    {
        soundInMemory = localStorage.getItem(SOUND_KEY) !== 'OFF';
    }
    catch (error)
    {
        soundInMemory = true;
    }

    return soundInMemory;
}

// Saves the choice: true = on, false = off.
export function setSoundOn (on)
{
    soundInMemory = on;

    try
    {
        localStorage.setItem(SOUND_KEY, on ? 'ON' : 'OFF');
    }
    catch (error)
    {
        // Can't save to the browser: the choice still lasts until the page is closed.
    }
}
