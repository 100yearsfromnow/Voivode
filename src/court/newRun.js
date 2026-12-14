// A "run" is one whole reign, from day 1 until Vlad wins or falls.
// Everything that must carry over from one day to the next lives in this one object,
// which the court and the siege hand back and forth.
import { countsAsInnocent } from './makePrisoner.js';
import goldRules from '../data/gold.json';
import rules from '../data/court.json';

// Returns a fresh run: day 1, starting grip, an empty hill and empty statistics.
export function newRun ()
{
    return {
        day: 1,
        grip: rules.grip.start,

        // The hill: one entry per standing stake (see makeStake below).
        stakes: [],

        // The last day whose new decree was put in dawnCards, so it is announced only once.
        decreeCardDay: 1,

        // STAKES (src/court/stakes.js): the day's own stakes still left (filled up at dawn
        // from court.json 'stakesPerDay'), and extra stakes bought at THE FEAST (kept until used).
        stakesToday: rules.stakesPerDay,
        boughtStakes: 0,

        // GOLD: paid by fined prisoners and as interest; spent at THE FEAST (src/gold/gold.js).
        gold: goldRules.start,

        // Relics Vlad wears, as ids from src/data/relics.json, in ring order (at most 5).
        relics: [],
        ringsSeen: [],        // which rings Vlad has already seen on his hand ('slot:relic id'); a new one slides on with a glint

        // Consequences (src/consequences/consequences.js):
        ledger: [],        // every spared prisoner: type, guilty or innocent, day spared, when they return
        today: null,       // what today's news changed (Resolve, hidden cards, rumours, siege bonuses)
        laterGrip: [],  // grip changes still to come at later dawns

        // Cards shown at dawn before the first prisoner: { title, text }.
        // Other parts of the game can push cards here; the court shows them after the NEWS.
        dawnCards: [],

        // BLOODLUST (src/court/bloodlust.js): prisoners impaled in a row. It carries over
        // from day to day. bloodlustBanners: banners reached today (BLOODBATH...), as ids
        // from src/data/streaks.json; each gives a bonus at tonight's siege.
        bloodlust: 0,
        bloodlustBanners: [],

        // First-day hints already shown this reign (ids from src/data/hints.json).
        hintsSeen: [],

        // Numbers for the summary card at the end of the run.
        stats: {
            impaled: 0,          // prisoners impaled in total
            innocentsImpaled: 0, // of those, how many were innocent
            bestCombo: null      // { name, gain }: the combo that added the most score at once
        }
    };
}

// Turns an impaled prisoner into a stake for the hill.
// `day` is the day it went up. `sieges` counts how many sieges it has stood through
// (0 = brand new); src/data/siege.json says how much it scores at each one.
// An innocent (or a man with a dragon token) is worth less on a stake: only
// court.json 'innocentChipsShare' of their Chips (half), rounded down.
export function makeStake (prisoner, day)
{
    const share = countsAsInnocent(prisoner) ? rules.innocentChipsShare : 1;

    return {
        type: prisoner.type,
        name: prisoner.name,
        chips: Math.floor(prisoner.chips * share),
        day: day,
        sieges: 0
    };
}
