// One presentation model, shared by the court window and sunset panorama.
export function kingdomState (run, pressure = run.lastCourtDay?.pressure ?? 0)
{
    const threat = Math.max(0, Math.min(1, Number.isFinite(pressure) ? pressure : 0));
    const spared = Math.max(0, run.spared ?? 0);
    const wrong = Math.max(0, run.wrongfulVerdicts ?? 0);
    const condemned = Math.max(0, run.forest ?? 0);
    const fear = wrong / Math.max(1, spared + wrong);
    const severity = threat >= 0.8 ? 2 : threat >= 0.48 ? 1 : 0;
    const mood = severity === 2 ? 'AT THE GATES' : severity === 1 ? 'UNDER THREAT' : 'FRONTIER SECURE';
    const lights = Math.max(0, Math.min(1, 0.85 + Math.min(0.15, spared * 0.035) - fear * 0.4 - threat * 0.55));
    const smoke = Math.max(0, Math.min(1, (threat - 0.30) * 1.35 + fear * 0.18));
    return { threat, severity, mood, lights, smoke, fear, condemned, spared, wrong };
}
