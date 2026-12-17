import {masonry,pine,fence,cottage} from '../../three/architecture.js';
import style from '../../data/architecture.json';
import {courseFace,hippedRoof} from './fortressMasonry.js';

// A Wallachian fortress with visible masonry courses, arched apertures, tiered
// roofs, barbican, parapets and the road climbing through a pine-covered ravine.
export function buildCastle(scene)
{
    const p=style.fortress, f=style.titleFortress, b=masonry(scene), box=b.box, add=b.add;
    const stone=i=>f.stone[(i+f.stone.length)%f.stone.length];
    // A solid rectangular core and running-bond faces, including the side
    // seen during the real camera orbit. Shallow relief sits on the solid core.
    function wall(x,y,z,w,h,d,seed,sideFace=false){
        box(f.mortar,x,y+h/2,z,w,h,d);
        courseFace(b,f,x,y,z+d/2,w,h,0,seed);
        // The title camera always stays in front and east of the castle. Keep
        // the solid unseen faces, but skip the invisible relief instances.
        if(sideFace)courseFace(b,f,x+w/2,y,z,d,h,Math.PI/2,seed+1);
    }
    const tower=(x,z,w,h)=>{
        const top=h+.12,face=z+w/2;
        wall(x,0,z,w,h,w,Math.round((x+5)*11+(z+5)*17),true);
        for(const y of [.18,h*.45,h*.83,h-.095])
            box(f.trim,x,y,z,w+.09,.105,w+.09);
        for(let j=0;j<3;j++){
            const y=.65+j*(h-.9)/3;
            lancet(x,y,face+.025,w*.23,.48);
        }
        // Narrow defensive slits on the shaded east face instead of a blank checkerboard.
        for(const y of [h*.34,h*.68])lancet(x+w/2+.025,y,z,w*.16,.46,Math.PI/2,false);
        // A continuous cornice and timber eaves support the steep hipped roof.
        box(f.trim,x,top,z,w+.20,.24,w+.20);
        const apex=hippedRoof(b,f,x,top+.19,z,w);
        add('round',p.iron,x,apex+.12,z,.035,.24,.035);
        box(p.cloth,x+.12,apex+.20,z,.24,.10,.025,0,.18,0);
    };
    function lancet(x,y,z,w,h,turn=0,lit=true){
        const cos=Math.cos(turn),sin=Math.sin(turn);
        const part=(kind,col,px,py,pz,sx,sy,sz)=>
            add(kind,col,x+px*cos+pz*sin,y+py,z-px*sin+pz*cos,sx,sy,sz,0,turn,0);
        const block=(...args)=>part('box',...args);
        block(p.deep,0,0,0,w,h*.72,.06);
        part('diamond',p.deep,0,h*.34,0,w,h*.49,.07);
        if(lit){
            block(p.light,0,0,.041,w*.54,h*.53,.025);
            block(p.iron,0,0,.062,.035,h*.68,.025);
        }
        for(const side of [-1,1])block(f.trim,side*w*.58,0,.032,.07,h*.79,.09);
        block(f.trim,0,-h*.39,.05,w*1.4,.07,.13);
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
        wall(side*2.55,0,.28,.64,2.28,3.0,2+side,true);
        box(f.trim,side*2.55,2.25,.28,.78,.16,3.16);
        for(let j=0;j<8;j++)box(stone(j),side*2.55,2.49,-1.04+j*.38,.54,.32,.23);
        tower(side*2.55,-1.25,1.13,3.70+(side>0?.30:0));
        tower(side*2.55,1.68,1.23,3.14);
    }
    tower(0,-1.25,2.10,5.25);
    tower(-1.30,-.4,.85,3.92);
    // Front wall and its arched entrance, with a projecting barbican.
    for(const side of [-1,1]){
        wall(side*1.57,0,1.71,1.83,2.30,.70,8+side);
        lancet(side*1.67,1.60,2.09,.23,.49);
        box(f.trim,side*.78,.85,2.12,.25,1.70,.23);
        for(let j=0;j<5;j++)box(stone(j),side*(.82+j*.30),2.49,2.06,.21,.36,.30);
    }
    wall(0,1.70,1.71,1.49,.60,.70,11);
    box(f.trim,0,2.31,1.72,5.12,.14,.84);
    for(let i=0;i<9;i++){
        const a=(i+.5)*Math.PI/9;
        box(f.trim,Math.cos(a)*.74,1.34+Math.sin(a)*.65,2.13,.28,.23,.27,0,0,a-Math.PI/2);
    }
    box(p.deep,0,.71,1.84,1.15,1.43,.05);
    for(let i=0;i<8;i++)box(p.wood,(i-3.5)*.135,.72,2.06,.128,1.44,.12);
    for(const y of [.35,1.10])box(p.iron,0,y,2.135,1.12,.075,.07);
    for(let i=0;i<11;i++)box(f.trim,0,.01,2.30+i*.23,1.40,.13,.20);
    for(const x of [-.69,.69])fence(b,x,.06,3.52,2.62,Math.PI/2);
    cottage(b,-3.7,-.65,-1.9,.6,.2,1);
    cottage(b,3.7,-.75,-2.0,.64,-.4,2);
    b.finish();
}

