// A wide dusk tableau drawn in Phaser graphics, in the same state as the court
// window. Persistent totals and the last day's actual siege pressure determine it.
import { kingdomState } from '../../game/kingdom.js';
import { royalText, royalPanel, ink } from '../../ui/royalUI.js';

const houses = [
    [42,188,0.79],[76,200,0.95],[106,184,0.76],[130,207,0.9],
    [241,207,0.85],[267,188,0.72],[299,200,0.94],[329,183,0.64]
];
export function drawKingdomPanorama (scene, run)
{
    const state=kingdomState(run);
    const g=scene.add.graphics().setDepth(-8);
    // Distant ridgelines and a valley road beneath the original sky.
    g.fillStyle(0x323742,0.9);
    g.fillPoints([{x:0,y:177},{x:42,y:155},{x:95,y:167},{x:143,y:139},{x:196,y:169},{x:241,y:151},{x:302,y:171},{x:360,y:145},{x:360,y:244},{x:0,y:244}],true);
    g.fillStyle(0x33382d,0.96);
    g.fillPoints([{x:0,y:214},{x:80,y:194},{x:171,y:223},{x:248,y:194},{x:360,y:211},{x:360,y:260},{x:0,y:260}],true);
    g.lineStyle(6,0x8d7b5d,0.48);
    g.beginPath();g.moveTo(176,251);g.lineTo(189,228);g.lineTo(175,210);g.strokePath();
    houses.forEach(([x,y,s],i)=>{
        const lit=state.lights >= (i+1)/9;
        g.fillStyle(0x9c8c75);g.fillRect(x-10*s,y-11*s,20*s,12*s);
        g.fillStyle(0x58423a);g.fillTriangle(x-13*s,y-11*s,x,y-23*s,x+13*s,y-11*s);
        g.fillStyle(0x493b32);g.fillRect(x-2*s,y-7*s,4*s,8*s);
        g.fillStyle(lit?0xe9ac56:0x3b3637);g.fillRect(x-8*s,y-8*s,4*s,4*s);g.fillRect(x+4*s,y-8*s,4*s,4*s);
        if(state.smoke>(i+1)/12)
        {
            for(let j=0;j<4;j++){g.fillStyle(0x56525b,0.20+state.smoke*0.12);g.fillCircle(x+6+j*2,y-26-j*8,3+j*2);}
        }
        if(state.severity===2 && i%3===0)
        {
            g.fillStyle(0xe66a2b,0.9);g.fillTriangle(x-5,y-12,x+1,y-27,x+6,y-12);
            g.fillStyle(0xffcc74);g.fillTriangle(x-1,y-13,x+1,y-21,x+3,y-13);
        }
    });
    // Small church in the centre of the settlement.
    g.fillStyle(0xb5a384);g.fillRect(161,184,27,25);g.fillRect(170,163,10,22);
    g.fillStyle(0x503b39);g.fillTriangle(157,184,174,171,192,184);g.fillTriangle(166,163,175,150,184,163);
    g.fillStyle(0xd2b579);g.fillRect(174,140,2,12);g.fillRect(170,144,10,2);

    // The accumulating execution grounds are a separate area on the near slope.
    // Small pale skull silhouettes and discarded shields, not a body in the court.
    const grounds=scene.add.graphics().setDepth(6);
    const count=Math.min(48,state.condemned);
    for(let i=0;i<count;i++)
    {
        const row=Math.floor(i/12), col=i%12;
        const x=38+col*7+(row%2)*3, y=465-row*6;
        grounds.fillStyle(0x2a2424,0.7);grounds.fillEllipse(x,y+3,8,4);
        grounds.fillStyle(0xb7a48a);grounds.fillEllipse(x,y,6.5,6);
        grounds.fillRect(x-1.5,y+1,3,3);
        grounds.fillStyle(0x4b4039);grounds.fillCircle(x-1.5,y-0.4,0.8);grounds.fillCircle(x+1.5,y-0.4,0.8);
    }
    royalText(scene,180,45,'WALLACHIA AT SUNSET',{size:20,color:ink.gold}).setDepth(8);
    royalText(scene,180,72,state.mood,{size:15,color:state.severity===2?'#ffae8c':state.severity===1?'#e0bd7c':ink.ivory}).setDepth(8);
    const panel=royalPanel(scene,180,594,324,65,{alpha:0.90}).setDepth(8);
    royalText(scene,180,580,`Condemned ${state.condemned}   ·   Spared ${state.spared}`,{size:16,maxWidth:302,color:ink.gold}).setDepth(9);
    royalText(scene,180,605,state.wrong>0?`Wrongful verdicts: ${state.wrong}`:'No wrongful verdicts',{size:14,maxWidth:300,color:ink.ivory}).setDepth(9);
    return panel;
}
