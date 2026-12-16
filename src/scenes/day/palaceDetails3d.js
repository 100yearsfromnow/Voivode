import {masonry} from '../../three/architecture.js';
import style from '../../data/architecture.json';
import juice from '../../data/juice.json';
const H=juice.hall;

// Moldings, relief, vaulted ribs and patterned paving in the original court.
// Everything is confined to the architecture, leaving the gameplay plane clear.
export function addPalaceDetails(scene)
{
    const p=style.court,b=masonry(scene),box=b.box,add=b.add,half=H.width/2;
    const depth=H.front-H.back,mid=(H.front+H.back)/2;
    for(const side of [-1,1]){
        const x=side*(half-.08);
        for(const [y,h,d] of [[.14,.28,.20],[.36,.09,.18],[1.35,.07,.11],[3.83,.12,.18],[4.94,.16,.30],[6.10,.20,.26]])
            box(y===1.35?p.gold:p.trim,x,y,mid,d,h,depth);
        // Deep vertical buttresses, moulded capital and base at each bay.
        H.pillars.z.forEach((z,i)=>{
            box(p.stone[i%3],side*(half-.17),2.60,z,.32,5.05,.48);
            for(const [y,w,h] of [[.15,.48,.20],[.35,.40,.13],[4.79,.50,.16],[4.98,.65,.17]])
                box(p.trim,side*(half-.23),y,z,.40,h,w);
            for(const offset of [-.28,.28])
                add('round',p.trim,side*(half-.32),2.60,z+offset,.13,4.20,.13);
            // Structural transverse vault ribs, from the two capitals toward the crown.
            for(let j=0;j<12;j++){
                const a=(j+.5)*Math.PI/24;
                box(p.stone[j%3],side*Math.cos(a)*3.48,4.78+Math.sin(a)*1.60,z,.52,.19,.24,0,0,-side*(Math.PI/2-a));
            }
        });
        // Recessed carved wall panels in the bays, with gilded diamond ornaments.
        for(const z of [-.25,-2.85,-5.45]){
            box(p.shadow,side*(half-.025),.83,z,.05,.77,1.58);
            for(const dz of [-.85,.85])box(p.trim,side*(half-.09),.83,z+dz,.10,.91,.11);
            for(const y of [.39,1.26])box(p.trim,side*(half-.09),y,z,.13,.10,1.82);
            for(const dz of [-.48,0,.48])add('diamond',p.gold,side*(half-.135),.83,z+dz,.09,.22,.22,0,side*Math.PI/2,0);
        }
        // Stone slab relief along the aisle edge; stays below the prisoner feet.
        for(let i=0;i<15;i++){
            const z=H.back+.42+i*.78;
            box(p.stone[i%3],side*1.30,.016,z,.36,.028,.62);
            box(p.trim,side*1.54,.018,z,.055,.030,.68);
        }
        // Rear buttress and carved pointed window surround.
        const [left,bottom,right,top]=H.window.hole,wx=side*(right+.30),z=H.back+.18;
        for(let i=0;i<10;i++)box(p.stone[i%3],wx,bottom+.20+i*.40,z,.22,.35,.31);
        box(p.gold,wx,bottom+.045,z+.17,.40,.07,.10);
        box(p.trim,wx,top+.15,z,.42,.17,.32);
        for(let i=0;i<7;i++){
            const a=(i+.5)*Math.PI/14;
            box(p.trim,side*Math.cos(a)*2.25,top+.20+Math.sin(a)*.72,z,.38,.19,.27,0,0,-side*(Math.PI/2-a));
        }
        // Tiered dais edges and the carved foundation below the throne.
        box(p.trim,side*1.17,.13,H.dais.z+.44,.17,.16,1.38);
        box(p.gold,side*1.17,.29,H.dais.z+.44,.13,.035,1.42);
    }
    for(let j=0;j<3;j++)box(p.stone[j],0,.035+j*.055,H.dais.z+H.dais.depth/2+.13+(2-j)*.19,2.45-j*.10,.07,.25);
    for(const z of H.pillars.z){
        add('diamond',p.gold,0,6.32,z,.18,.23,.24);
    }
    b.finish();
}
