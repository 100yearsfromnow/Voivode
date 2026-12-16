// Walk down the carpet from the far aisle, not from outside the screen.
export function entrancePose(homeX,side,progress,metres,P)
{
    const e=P.entrance,t=Math.max(0,Math.min(1,progress)),home=(homeX-180)*metres;
    if(t===1)return {x:home,z:P.kneelZ,turn:0};
    // Two connected segments with smooth velocity at the join.
    const join=.38,lerp=(a,b,k)=>a+(b-a)*k;
    if(t<join){
        const u=t/join;
        return {x:lerp(side*e.doorX,side*e.aisleX,u),z:lerp(e.doorZ,e.aisleZ,u),turn:Math.atan2(side*(e.aisleX-e.doorX),e.aisleZ-e.doorZ)};
    }
    const u=(t-join)/(1-join),ease=u<.8?u:1-(1-u)**2/.2;
    return {x:lerp(side*e.aisleX,home,ease),z:lerp(e.aisleZ,P.kneelZ,ease),turn:Math.atan2(home-side*e.aisleX,P.kneelZ-e.aisleZ)*(1-u)};
}
