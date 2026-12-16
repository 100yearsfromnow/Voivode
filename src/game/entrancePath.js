// The world path owns movement; animation clips only move the limbs.
// Smooth cubic curves have no corner or speed discontinuity near the desk.
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>t*t*(3-2*t);
function curve(a,b,c,d,t){
    const u=1-t;
    return u*u*u*a+3*u*u*t*b+3*u*t*t*c+t*t*t*d;
}
function tangent(a,b,c,d,t){
    const u=1-t;
    return 3*u*u*(b-a)+6*u*t*(c-b)+3*t*t*(d-c);
}
export function angleTowards(from,to,t){
    const delta=Math.atan2(Math.sin(to-from),Math.cos(to-from));
    return from+delta*clamp(t);
}
export function entrancePose(homeX,side,progress,metres,P){
    const e=P.entrance,t=clamp(progress),u=smooth(t),home=(homeX-180)*metres;
    const xs=[side*e.doorX,side*e.aisleX,home,home];
    const zs=[e.doorZ,e.aisleZ,P.kneelZ-1.7,P.kneelZ];
    const turn=Math.atan2(tangent(...xs,u),tangent(...zs,u));
    return {x:curve(...xs,u),z:curve(...zs,u),turn:angleTowards(turn,0,smooth(clamp((t-.72)/.28)))};
}
// Start at the last rendered position, even if a running character was dismissed.
export function departurePose(start,side,progress,P){
    const e=P.entrance,t=clamp(progress),u=smooth(t);
    const xs=[start.x,start.x*.75,side*e.aisleX,side*e.doorX];
    const zs=[start.z,start.z-1.5,e.aisleZ,e.doorZ-.55];
    const facing=Math.atan2(tangent(...xs,u),tangent(...zs,u));
    return {x:curve(...xs,u),z:curve(...zs,u),turn:angleTowards(start.turn,facing,smooth(clamp(t/.22))),opacity:1-smooth(clamp((t-.87)/.13))};
}

// Escaped runners finish outside the screen, never curve back in.
export function runnerExitPose(start,side,progress){const t=clamp(progress);return {x:start.x+side*.65*t,z:start.z,turn:angleTowards(start.turn,side*Math.PI/2,smooth(t)),opacity:1-smooth(t)};}
