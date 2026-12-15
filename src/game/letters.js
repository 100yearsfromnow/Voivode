// Narrative only: choose one short dispatch after a completed day.
// Later runs are not interrupted every day, and no game rules change.
import letters from '../data/letters.json';
import { campaignResponse, chronicleEnding } from './campaign.js';

export function letterFor (run)
{
    if (run.day === 5) return { ...chronicleEnding(run), response: 'The siege continues. Defend your realm.' };
    const chapter = letters.chapters.find((entry) => entry.day === run.day);
    if (!chapter && (run.day <= letters.showThroughDay || run.day % letters.laterEvery !== 0)) return null;
    const daily = run.lastCourtDay ?? {};
    let response = '';
    if (daily.wrong > 0 && daily.spared > 0) response = letters.responses.mixed;
    else if (daily.wrong > 0) response = letters.responses.cruelty;
    else if (daily.spared > 0) response = letters.responses.mercy;
    else if (daily.drinks > 0) response = letters.responses.curse;
    return { ...(chapter ?? letters.later), response: campaignResponse(run) || response };
}
