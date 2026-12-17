// One persistent evidence card per prisoner. Reflow only when a card appears,
// changes, or leaves; never allocate text textures every frame.
import { royalParagraph, ink } from '../../ui/royalUI.js';
import { toNumber } from '../../ui/colors.js';
import { pickOne } from '../../game/random.js';
import cast from '../../data/cast.json';
import campaign from '../../data/campaign.json';
import { LAYOUT, DEPTH } from './layout.js';
import { testimonyLanes } from './testimonyLayout.js';

const C=LAYOUT.testimony;

export function shout(scene,view,kind,initial=false)
{
    const previous=view.testimonyCard;
    // A later action is new evidence, not a replacement for the confession.
    const warning=initial?'':campaign.warnings[kind]??'';
    if(!initial&&previous&&previous.warning===warning)return;
    const p=view.prisoner;
    view.testimonyCard={
        message:previous?.message||p.testimony||pickOne(cast.shouts[kind]??cast.shouts.kneeler),
        name:p.name||'',
        protected:p.kind==='civilian'||p.kind==='messenger',
        warning,
        revision:(previous?.revision??0)+1
    };
    syncTestimony(scene);
}

export function syncTestimony(scene)
{
    const views=[...scene.views.values()].filter(v=>v.testimonyCard&&!v.dying&&
        !['arriving','leaving','gone','impaled'].includes(v.prisoner.state))
        .sort((a,b)=>a.prisoner.homeX-b.prisoner.homeX);
    const signature=views.map(v=>v.prisoner.id+':'+v.testimonyCard.revision).join('|');
    if(scene.testimonySignature===signature)return;
    scene.testimonySignature=signature;
    const lanes=testimonyLanes(views.map(v=>v.prisoner.homeX),C);
    for(let i=0;i<views.length;i++){
        const v=views[i];
        v.shout?.destroy();
        v.shout=makeCard(scene,v.testimonyCard,lanes[i]);
    }
}

function makeCard(scene,card,lane)
{
    const {width,x,notch,row}=lane;
    const options={maxWidth:width-2*C.padding,lineSpacing:2};
    const label=card.name?royalParagraph(scene,0,0,card.name,{...options,size:C.nameSize,bold:true,color:ink.gold}):null;
    const words=royalParagraph(scene,0,0,card.message,{...options,size:C.bodySize,color:card.protected?ink.gold:ink.ivory});
    const warning=card.warning?royalParagraph(scene,0,0,card.warning,{...options,size:C.warningSize,bold:true,color:ink.gold}):null;
    const lines=[label,words,warning].filter(Boolean);
    const height=2*C.padding+lines.reduce((sum,t)=>sum+t.displayHeight,0)+(lines.length-1)*C.lineGap;
    let y=-height+C.padding;
    for(const line of lines){
        line.setOrigin(.5,0).setY(Math.round(y));
        y+=line.displayHeight+C.lineGap;
    }
    const border=card.protected?ink.gold:ink.dim;
    const backdrop=scene.add.rectangle(0,-height/2,width,height,toNumber(ink.dark),.97)
        .setStrokeStyle(1,toNumber(border));
    const pointer=scene.add.graphics();
    pointer.fillStyle(toNumber(border),1);
    pointer.fillTriangle(notch-C.notchHalf,-height,notch+C.notchHalf,-height,notch,-height-C.notchHeight);
    const bottom=row===1?C.lowerTop+height:C.bottom;
    return scene.add.container(x,bottom,[backdrop,pointer,...lines]).setDepth(DEPTH.shout);
}
