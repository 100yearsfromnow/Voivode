import {masonry,pine,fence,cottage} from '../../three/architecture.js';
import style from '../../data/architecture.json';

// A Wallachian fortress with visible masonry courses, arched apertures, tiered
// roofs, barbican, parapets and the road climbing through a pine-covered ravine.
export function buildCastle(scene)
{
    const p=style.fortress, b=masonry(scene), box=b.box, add=b.add;
    const stone=(i)=>p.stone[(i+p.stone.length)%p.stone.length];
    const tower=(x,z,w,h,roofed=true)=>{
        const top=h+.12,face=z+w/2;
        box(stone(0),x,h/2,z,w,h,w);
        for(const y of [.18,h*.45,h*.83,h-.095])
            box(p.trim,x,y,z,w+.13,.12,w+.13);
        for(let row=0;row<Math.floor(h/.29);row++){
            const y=.18+row*.29;
            const cols=Math.max(2,Math.floor(w/.29)),bw=w/cols;
            for(let col=0;col<cols;col++){
                const offset=(col-(cols-1)/2)*bw;
                box(stone((row*7+col*3)%4),x+offset,y,face+.015,bw-.023,.255,.046);
                box(stone((row*3+col)%4),x+w/2+.015,y,z+offset,.046,.255,bw-.023);
            }
        }
        for(let row=0;row<Math.floor(h/.29);row++)for(const side of [-1,1]){
            const y=.18+row*.29;
            box(stone(row%4),x+side*(w/2-.065),y,face+.027,.18,.26,.10);
            box(stone((row+1)%4),x+side*w/2,y,z+w*.37,.10,.26,.17);
        }
        for(let j=0;j<3;j++){
            const y=.65+j*(h-.9)/3;
            lancet(x,y,face+.042, w*.23,.48);
        }
        box(p.trim,x,top,z,w+.25,.24,w+.25);
        for(const side of [-1,1])for(let j=0;j<4;j++){
            const q=(j-1.5)*w/3.6;
            box(stone(j),x+q,top+.25,z+side*w*.49,.20,.33,.23);
            box(stone(j),x+side*w*.49,top+.25,z+q,.23,.33,.20);
        }
        if(roofed){
            // Polygonal stepped roof with metal ridge and tiered shingle courses.
            for(let j=0;j<6;j++){
                const q=1-j/6;
                add('taper',j%2?p.tile:p.roof,x,top+.26+(j+.40)*w*.19,z,w*1.42*q,w*.24,w*1.42*q,0,Math.PI/4,0);
            }
            add('cone',p.roof,x,top+w*1.42,z,w*.24,w*.38,w*.24);
            add('round',p.iron,x,top+w*1.67,z,.035,.32,.035);
            box(p.cloth,x+.13,top+w*1.72,z,.27,.12,.025,0,.18,0);
        }
    };
    function lancet(x,y,z,w,h){
        box(p.deep,x,y,z,w,h*.72,.06);
        add('diamond',p.deep,x,y+h*.34,z,w,h*.49,.07);
        box(p.light,x,y,z+.041,w*.54,h*.53,.025);
        box(p.iron,x,y,z+.062,.035,h*.68,.025);
        for(const side of [-1,1])box(p.trim,x+side*w*.58,y,z+.032,.07,h*.79,.09);
        box(p.trim,x,y-h*.39,z+.05,w*1.4,.07,.13);
    }
    // Deep multi-tiered terrain, rocky shelves and a winding access bridge.
    for(let i=0;i<17;i++){
        const x=(i%7-3)*1.65+Math.sin(i*9)*.5,z=-2+Math.floor(i/7)*2.3;
        add('rock',style.landscape.rocks[i%3],x,-1.0+Math.sin(i)*.24,z,3.8,3.9+(i%3)*.75,4.7,0,i*.7,.12);
    }
    for(let i=0;i<13;i++){
        const side=i%2?1:-1,x=side*(3.8+(i%4)*.66),z=1.2-Math.floor(i/2)*1.13;
        pine(b,x,-.65+Math.sin(i)*.20,z,.72+(i%3)*.40,i);
    }
    for(let i=0;i<12;i++){
        const x=(i-5.5)*2.2,z=-9-(i%3)*3;
        add('rock',i%2?'#373743':'#464451',x,-2.2,z,8.9,4.2+(i%5)*.8,7.9,0,i*.53,0);
    }
    // Foundation at y=0 gives a clean ground contact on the rocky ridge.
    for(const side of [-1,1]){
        box(stone(1),side*2.55,1.14,.28,.64,2.28,3.0);
        box(p.trim,side*2.55,2.25,.28,.78,.16,3.16);
        for(let j=0;j<8;j++)box(stone(j),side*2.55,2.49,-1.04+j*.38,.54,.32,.23);
        tower(side*2.55,-1.25,1.13,3.70+(side>0?.30:0));
        tower(side*2.55,1.68,1.23,3.14);
    }
    tower(0,-1.25,2.10,5.25);
    tower(-1.30,-.4,.85,3.92);
    // Front wall and its arched entrance, with a projecting barbican.
    for(const side of [-1,1]){
        box(stone(0),side*1.57,1.15,1.71,1.83,2.30,.70);
        lancet(side*1.67,1.60,2.09,.23,.49);
        box(p.trim,side*.78,.85,2.12,.25,1.70,.23);
        for(let j=0;j<5;j++)box(stone(j),side*(.82+j*.30),2.49,2.06,.21,.36,.30);
    }
    box(stone(1),0,2.0,1.71,1.49,.60,.7);
    box(p.trim,0,2.31,1.72,5.12,.14,.84);
    for(let i=0;i<9;i++){
        const a=(i+.5)*Math.PI/9;
        box(p.trim,Math.cos(a)*.74,1.34+Math.sin(a)*.65,2.13,.28,.23,.27,0,0,a-Math.PI/2);
    }
    box(p.deep,0,.71,1.84,1.15,1.43,.05);
    for(let i=0;i<8;i++)box(p.wood,(i-3.5)*.135,.72,2.06,.128,1.44,.12);
    for(const y of [.35,1.10])box(p.iron,0,y,2.135,1.12,.075,.07);
    for(let i=0;i<11;i++)box(p.trim,0,.01,2.30+i*.23,1.40,.13,.20);
    for(const x of [-.69,.69])fence(b,x,.06,3.52,2.62,Math.PI/2);
    cottage(b,-3.7,-.65,-1.9,.6,.2,1);
    cottage(b,3.7,-.75,-2.0,.64,-.4,2);
    b.finish();
}
