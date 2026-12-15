// The final reputation reflects the whole reign, not only the last day.
// Becoming Dracula supersedes mortal reputations. A short or undecided reign is neutral.
import legacies from '../data/legacies.json';

export function legacyFor (run)
{
    if (run.stage >= legacies.dracula.stage) return { id: 'dracula', ...legacies.dracula };
    const spared = run.spared ?? 0;
    const wrong = run.wrongfulVerdicts ?? 0;
    const judged = spared + wrong;
    if (spared >= legacies.protector.minimumSpared && wrong / judged <= legacies.protector.maxWrongShare)
        return { id: 'protector', ...legacies.protector };
    if (wrong > 0 || run.stage >= 3) return { id: 'tyrant', ...legacies.tyrant };
    return { id: 'unfinished', ...legacies.unfinished };
}
