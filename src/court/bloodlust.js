// BLOODLUST: how many prisoners Vlad has impaled in a row. These are the rules only, with
// no drawing, so the court and the balance script (scripts/sim.js) use exactly the same ones.
// The numbers and the banners are in src/data/streaks.json.
//
// The streak is kept on the run as run.bloodlust (a plain number), so it carries over from
// one day to the next. The banners reached today are kept in run.bloodlustBanners (their ids);
// each gives its bonus once at tonight's siege.
import streaks from '../data/streaks.json';

// The streak after one verdict.
//   streak:  the streak before this verdict
//   verdict: 'spare', 'impale', 'jail' or 'sunset'
// An impaling adds 1. A verdict listed in streaks.json "resetOn" (spare, fine, jail) sets it to 0.
// Anything else (the prisoner sent away at sunset) leaves it as it is.
export function bloodlustAfterVerdict (streak, verdict)
{
    if (verdict === 'impale')
    {
        return streak + 1;
    }

    if (streaks.resetOn.includes(verdict))
    {
        return 0;
    }

    return streak;
}

// The banner reached at exactly this streak (e.g. BLOODBATH at 3), or null.
export function bannerAt (streak)
{
    return streaks.banners.find((banner) => banner.at === streak) ?? null;
}

// Remembers a banner reached today, so its bonus is paid at tonight's siege.
// A banner reached twice in one day (after a spare broke the streak) pays only once.
export function rememberBanner (run, banner)
{
    if (!run.bloodlustBanners.includes(banner.id))
    {
        run.bloodlustBanners.push(banner.id);
    }
}

// The banner's big words on one line, e.g. "FOREST OF THE DAMNED".
export function bannerName (banner)
{
    return banner.lines.join(' ');
}

// Tonight's siege bonuses from the banners reached today, shaped like combos
// ({ name, description, effect, isStreak }), so the siege applies and shows them the same way.
// They give no Grip.
export function bloodlustSteps (run)
{
    const ids = run.bloodlustBanners ?? [];

    return streaks.banners
        .filter((banner) => ids.includes(banner.id))
        .map((banner) => ({
            name: bannerName(banner),
            description: `${banner.at} impaled in a row`,
            // Banners give +Chips only, never Mult (streaks.json), so a long streak can't snowball the Mult.
            effect: { chips: banner.effect.chips ?? 0 },
            isStreak: true
        }));
}
