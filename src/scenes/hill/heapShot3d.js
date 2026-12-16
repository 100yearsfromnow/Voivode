// A brief close view of the same pile at sunset, before the existing battlefield.
import * as THREE from 'three';
import juice from '../../data/juice.json';
import {showWorld,aimCamera} from '../../three/world.js';
import {color,stoneMaterial} from '../../three/textures.js';
import {buildDeadPile,disposeDeadPile} from '../day/deadPile3d.js';
const P=juice.pile,H=juice.hall;
export function showHeapShot(scene,run)
{
    const owned=[];
    let pile;
    showWorld(w=>{
        const s=w.scene;s.background=color(juice.render.background);
        aimCamera(P.shotCamera,P.shotLook,P.shotFov);
        const surface=(width,height,look,seed)=>{
            const geometry=new THREE.PlaneGeometry(width,height),material=stoneMaterial(look,width,height,seed);
            owned.push(geometry,material,material.map);
            const mesh=new THREE.Mesh(geometry,material);s.add(mesh);return mesh;
        };
        const floor=surface(H.width,H.front-H.back,H.floorStone,3);floor.rotation.x=-Math.PI/2;floor.position.z=(H.front+H.back)/2;
        const wall=surface(H.front-H.back,H.height,H.stone,4);wall.rotation.y=Math.PI/2;wall.position.set(-H.width/2,H.height/2,(H.front+H.back)/2);
        const rear=surface(H.width,H.height,H.stone,6);rear.position.set(0,H.height/2,H.back);
        s.add(new THREE.HemisphereLight(color(P.light),color(P.floor),1.8));
        const key=new THREE.DirectionalLight(color(P.warm),2.6);key.position.set(1,3,1);s.add(key);
        const fill=new THREE.DirectionalLight(color(P.light),.75);fill.position.set(-2,2,2);s.add(fill);
        pile=buildDeadPile(s,run);
    });
    let closed=false;
    const close=()=>{
        if(closed)return;closed=true;
        scene.events.off('shutdown',close);
        disposeDeadPile(pile);owned.forEach(resource=>resource.dispose());
    };
    scene.events.once('shutdown',close);
    return close;
}
