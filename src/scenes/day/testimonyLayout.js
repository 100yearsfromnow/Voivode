// Separate readable lanes in a 360px court. When three prisoners are present,
// the outer pair stay by the hall; the middle card sits on the clear central
// desk surface. Three narrow columns would hide faces behind tall text panels.
export function testimonyLanes(homes, {margin,gap,maxWidth,notchInset}, screenWidth=360)
{
    const count=homes.length;
    if(!count)return [];
    const centre=screenWidth/2;
    // If one outer prisoner departs, keep the centre card under the centre
    // prisoner rather than shifting it all the way to the newly empty flank.
    const stagger=count>=2&&homes.includes(centre);
    const columns=stagger?2:count;
    const zone=(screenWidth-2*margin-(columns-1)*gap)/columns;
    const width=Math.floor(Math.min(zone,maxWidth));
    function lane(home,i){
        const left=margin+i*(zone+gap),right=left+zone;
        const x=Math.round(Math.max(left+width/2,Math.min(right-width/2,home)));
        return {x,width,row:0,notch:Math.max(-width/2+notchInset,Math.min(width/2-notchInset,home-x))};
    }
    if(stagger)return homes.map(home=>home===centre?
        {x:centre,width:maxWidth,row:1,notch:0}:lane(home,home<centre?0:1));
    return homes.map(lane);
}
