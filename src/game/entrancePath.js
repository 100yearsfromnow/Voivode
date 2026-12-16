// A continuous route from the far door, around the throne, down the carpet.
export function entrancePosition(progress,homeX,kneelZ,config)
{
    const t=Math.max(0,Math.min(1,progress));
    const a=config.door,b=config.corner,c=config.carpet,d=[homeX,0,kneelZ];
    const u=1-t;
    return [0,1,2].map(i=>u*u*u*a[i]+3*u*u*t*b[i]+3*u*t*t*c[i]+t*t*t*d[i]);
}
