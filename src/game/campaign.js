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
