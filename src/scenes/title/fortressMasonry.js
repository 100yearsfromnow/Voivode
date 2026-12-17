// A simple running bond: the alternate course starts with a half stone.
// Clipping the two ends keeps every stone inside the actual wall face.
export function stoneCourse(width,nominal,row)
{
    const count=Math.max(2,Math.round(width/nominal));
    const block=width/count,half=width/2;
    const stones=[];
    for(let start=-half-(row%2)*block/2;start<half-1e-8;start+=block){
        const left=Math.max(-half,start),right=Math.min(half,start+block);
        stones.push({x:(left+right)/2,width:right-left});
    }
    return stones;
}

// Face of a solid wall, in local metres. The stones are just shallow relief
// on a continuous mortar-coloured core; no visible corner holes or floating blocks.
export function courseFace(batch,style,x,y,z,width,height,turn,seed)
{
    const rows=Math.max(1,Math.round(height/style.courseHeight));
    const rowHeight=height/rows,cos=Math.cos(turn),sin=Math.sin(turn);
    for(let row=0;row<rows;row++){
        const stones=stoneCourse(width,style.blockWidth,row);
        for(let col=0;col<stones.length;col++){
            const stone=stones[col];
            // Deterministic, low-contrast irregular mineral variation, not a checkerboard.
            const shade=Math.abs(Math.sin(seed*19.37+row*7.91+col*13.63));
            const index=Math.min(style.stone.length-1,Math.floor(shade*style.stone.length));
            batch.box(style.stone[index],x+stone.x*cos+style.relief*sin/4,
                y+(row+.5)*rowHeight,z-stone.x*sin+style.relief*cos/4,
                stone.width-style.joint,rowHeight-style.joint,style.relief,0,turn,0);
        }
    }
}

// A four-sided hipped roof: one continuous solid plane on each side, with
// thin overlapping shingle courses just proud of the surface. No stacked cones.
export function hippedRoof(batch,style,x,y,z,towerWidth)
{
    const r=style.roof;
    const width=towerWidth+r.overhang,height=towerWidth*r.pitch;
    batch.box(r.eaves,x,y-r.eaveDepth/2,z,width,r.eaveDepth,width);
    batch.add('hip',r.base,x,y+height/2,z,width,height,width);
    const courses=Math.max(4,Math.round(height/r.courseHeight));
    for(let row=1;row<courses;row++){
        const t=row/courses,span=width*(1-t);
        for(const side of [-1,1]){
            const edge=side*(span/2+r.projection/2);
            const h=y+t*height;
            batch.box(r.course,x,h,z+edge,span,r.ribHeight,r.projection*2);
            batch.box(r.course,x+edge,h,z,r.projection*2,r.ribHeight,span);
        }
    }
    return y+height;
}
