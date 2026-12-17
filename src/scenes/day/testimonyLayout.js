// Separate readable lanes in a 360px court. When three prisoners are present,
// the outer pair stay by the hall; the middle card sits on the clear central
// desk surface. Three narrow columns would hide faces behind tall text panels.
export function testimonyLanes(homes, {margin,gap,maxWidth,notchInset}, screenWidth=360)
{
    const count=homes.length;
    if(!count)return [];
    const columns=count===3?2:count;
    const zone=(screenWidth-2*margin-(columns-1)*gap)/columns;
    const width=Math.floor(Math.min(zone,maxWidth));
    function lane(home,i){
        const left=margin+i*(zone+gap),right=left+zone;
        const x=Math.round(Math.max(left+width/2,Math.min(right-width/2,home)));
        return {x,width,row:0,notch:Math.max(-width/2+notchInset,Math.min(width/2-notchInset,home-x))};
    }
    if(count===3){
        const x=screenWidth/2;
        return [lane(homes[0],0),{x,width:maxWidth,row:1,notch:homes[1]-x},lane(homes[2],1)];
    }
    return homes.map(lane);
}
