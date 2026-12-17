// The chalice: Vlad's bloodlust, the one meter of the game (0 = empty, 1 = full).
// Numbers in src/data/dracula.json "chalice" and "frenzy".
import dracula from '../data/dracula.json';
import { ringAmount } from './run.js';
import { boon } from './legend.js';

const c = dracula.chalice;

// How much one impaling pours in: more for a noble, more during a streak, more with the
// blood drop ring; less the further Vlad is into Dracula (the chalice grows with him).
export function pourAmount (run, noble, streak)
{
    const base = noble ? c.noblePour : c.pour;
    const streakBonus = 1 + c.streakPour * Math.min(streak, c.streakCap);

    return base * streakBonus * ringAmount(run, 'pour', 1) / c.size[String(run.stage)];
}

export function pourIntoChalice (run, noble, streak)
{
    run.chalice = Math.min(1, run.chalice + pourAmount(run, noble, streak));
}

// It slowly drains all the time (slower with the black serpent ring), but not while full:
// a full chalice waits to be drunk.
export function drainChalice (run, dt)
{
    if (run.chalice >= 1)
    {
        return;
    }

    run.chalice = Math.max(0, run.chalice - c.drain * ringAmount(run, 'drain', 1) * dt / c.size[String(run.stage)]);
}

// How long a frenzy lasts: longer at stage 5 (DRACULA), with the crown ring and with the
// Rank of the Dragon 'Night Terror'.
export function frenzySeconds (run)
{
    const f = dracula.frenzy;
    const base = run.stage >= 5 ? f.draculaSeconds : f.seconds;

    return base + ringAmount(run, 'frenzySeconds', 0) + boon(run, 'frenzySeconds');
}
