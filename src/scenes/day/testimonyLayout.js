// Allocate a separate readable lane for each living prisoner, in left-to-right
// order. The notch still points towards the actual kneeling place, even when
// a growing card has to slide away from an edge or a neighbouring prisoner.
export function testimonyLanes(homes, {margin,gap,maxWidth,notchInset}, screenWidth=360)
{
    const count=homes.length;
    if(!count)return [];
    const zone=(screenWidth-2*margin-(count-1)*gap)/count;
    const width=Math.floor(Math.min(zone,maxWidth));
    return homes.map((home,i)=>{
        const left=margin+i*(zone+gap),right=left+zone;
        const x=Math.round(Math.max(left+width/2,Math.min(right-width/2,home)));
        const notch=Math.max(-width/2+notchInset,Math.min(width/2-notchInset,home-x));
        return {x,width,notch};
    });
}
