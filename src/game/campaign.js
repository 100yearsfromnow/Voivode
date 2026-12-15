import campaign from '../data/campaign.json';
import { pickOne } from './random.js';

export function chapterFor (day)
{
    return campaign.chapters.find((chapter) => chapter.day === day) ?? null;
}

export function caseFor (run, index)
{
    const cases = chapterFor(run.day)?.cases ?? [];
    const outcomes = run.caseOutcomes ?? {};
    return cases.filter((entry) =>
        (!entry.requires || outcomes[entry.requires.id] === entry.requires.outcome) &&
        (!entry.otherwise || outcomes[entry.otherwise.id] !== entry.otherwise.outcome)
    )[index] ?? null;
}

export function testimonyFor (run, kind)
{
    const pool = campaign.testimony[kind];
    if (!pool?.length) return '';
    const bags = run.testimonyBags ??= {};
    let bag = bags[kind] ?? [];
    if (!bag.length) bag = [...pool];
    const choices = bag.filter((line) => line !== run.lastTestimony);
    const line = pickOne(choices.length ? choices : bag);
    bags[kind] = bag.filter((value) => value !== line);
    run.lastTestimony = line;
    return line;
}

export function rememberCase (run, prisoner, outcome)
{
    if (!prisoner.caseId) return;
    const cases = run.caseOutcomes ??= {};
    if (!(prisoner.caseId in cases)) cases[prisoner.caseId] = outcome;
}

export function campaignResponse (run)
{
    const c = run.caseOutcomes ?? {};
    if (run.day === 1 && c.mara === 'spared') return 'Mara has promised grain for the royal guard.';
    if (run.day === 1 && c.mara === 'condemned') return 'The miller’s daughter will not return.';
    if (run.day === 2 && c.mara_return === 'spared') return 'Mara’s village stands with your soldiers.';
    if (run.day === 3 && c.priest === 'spared') return 'Father Petru promises to return at dawn.';
    if (run.day === 3 && c.priest === 'condemned') return 'The priest’s chapel falls silent.';
    if (run.day === 4 && c.priest_return === 'spared') return 'The priest begs you to resist the curse.';
    return '';
}

// Past verdicts alter tomorrow's starting siege pressure. Each benefit is modest,
// applied only on its scheduled day and never stacks repeatedly after a scene reload.
export function campaignAid (run)
{
    const outcomes = run.caseOutcomes ?? {};
    const support = {
        2: ['mara', 0.06, 'Village supplies arrived'],
        3: ['border_message', 0.08, 'Scouts warned the guard'],
        4: ['priest', 0.05, 'The wounded returned to duty'],
        5: ['priest_return', 0.06, 'The villages rallied']
    }[run.day];
    if (!support) return { pressure: 0, message: '' };
    const [id, amount, message] = support;
    if (outcomes[id] === 'spared') return { pressure: -amount, message };
    if (outcomes[id] === 'condemned') return { pressure: amount, message: 'Your verdict cost the court its allies' };
    return { pressure: 0, message: '' };
}

// A real climax after surviving chapter five, with the endless siege continuing.
// It is recorded separately from death-based reputation/legacy.
export function chronicleEnding (run)
{
    if (run.stage >= 5) return { title: 'THE DRAGON RISES', body: 'The enemy recoils from the legend of Dracula. Wallachia has survived the first siege, but the curse remains.' };
    if ((run.spared ?? 0) >= 3 && (run.wrongfulVerdicts ?? 0) <= 1)
        return { title: 'THE PEOPLE STAND', body: 'The villages and the royal guard hold the frontier together. Your mercy has become a source of strength.' };
    return { title: 'A THRONE OF FEAR', body: 'The first siege has been repelled. The throne survives, but the people fear what the coming dawn may bring.' };
}
