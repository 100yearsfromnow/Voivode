// Lower the number of active skinned soldiers only when sustained frame times
// exceed the budget. Keep the four ram carriers and the leading assault rank.
export function gateCrowdBudget(active, samples, settings)
{
    if(samples.length<settings.qualitySamples)return active;
    const recent=samples.slice(-settings.qualitySamples);
    const average=recent.reduce((a,b)=>a+b,0)/recent.length;
    return average>settings.targetMs?Math.max(settings.minSoldiers,active-settings.drop):active;
}
export function gateDuration(timing)
{
    const hits=timing.hits ?? timing.pictures.length-1;
    return timing.hornsMs+hits*timing.chargeMs+Math.max(0,hits-1)*timing.recoilMs+timing.afterMs;
}
