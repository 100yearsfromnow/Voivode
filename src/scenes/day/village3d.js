// A small, original 3D settlement seen through the court window. Uses shared
// geometry and materials, without introducing downloads or extra dynamic lights.
import * as THREE from 'three';
import { kingdomState } from '../../game/kingdom.js';
import juice from '../../data/juice.json';

const W = juice.window;
const housePlans = [
    [-2.30,1.58,0.77],[-1.89,1.46,0.87],[-1.46,1.65,0.68],
    [1.34,1.54,0.73],[1.79,1.43,0.89],[2.24,1.64,0.70],
    [-2.54,2.04,0.53],[2.58,2.02,0.54]
];
const box = new THREE.BoxGeometry(1,1,1);
const roof = new THREE.CylinderGeometry(0,0.74,0.55,4,1);
const smokeShape = new THREE.SphereGeometry(1,7,5);
const emberShape = new THREE.ConeGeometry(0.10,0.27,5);
const materials = {
    plaster: new THREE.MeshBasicMaterial({color:0x85776a}),
    wood: new THREE.MeshBasicMaterial({color:0x463b36}),
    roof: new THREE.MeshBasicMaterial({color:0x503b35}),
    church: new THREE.MeshBasicMaterial({color:0xb9a589}),
    cross: new THREE.MeshBasicMaterial({color:0xd1b47a}),
    dark: new THREE.MeshBasicMaterial({color:0x332c2b})
};
function piece (group, geometry, material, x,y,z,sx=1,sy=1,sz=1)
{
    const mesh = new THREE.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    mesh.scale.set(sx,sy,sz);
    group.add(mesh);
    return mesh;
}
export function buildVillage (scene, view, run)
{
    const group = new THREE.Group();
    group.position.set(0,W.y,view.z+0.08);
    scene.add(group);
    const houses = [];
    housePlans.forEach(([x,y,s],i) =>
    {
        const house = new THREE.Group();
        house.position.set(x,y,0);
        house.scale.setScalar(s);
        group.add(house);
        piece(house,box,materials.plaster,0,0.15,0,0.38,0.30,0.23);
        piece(house,roof,materials.roof,0,0.39,0,0.38,0.36,0.29).rotation.y=Math.PI/4;
        piece(house,box,materials.wood,0,0.10,0.12,0.065,0.19,0.012);
        piece(house,box,materials.wood,0,0.27,0.127,0.37,0.025,0.015);
        const windowMat = new THREE.MeshBasicMaterial({color:0xffc16b});
        for (const side of [-1,1])
            piece(house,box,windowMat,side*0.113,0.17,0.127,0.065,0.080,0.018);
        piece(house,box,materials.dark,0.11,0.43,-0.02,0.053,0.19,0.06);
        const smokeMat = new THREE.MeshBasicMaterial({color:0x4e4b50,transparent:true,opacity:0,depthWrite:false});
        const smoke = Array.from({length:3},(_,j)=>piece(house,smokeShape,smokeMat,0.11,0.62+j*0.17,-0.02,0.095,0.14,0.055));
        const fireMat = new THREE.MeshBasicMaterial({color:0xff863a,transparent:true,opacity:0,depthWrite:false});
        const fire = piece(house,emberShape,fireMat,0.03,0.32,0.15,1,1,1);
        houses.push({house,windowMat,smokeMat,smoke,fire,fireMat,i});
    });
    // Orthodox-style church, a recognisable silhouette amidst the houses.
    const church = new THREE.Group(); church.position.set(-0.96,1.81,0.04); church.scale.setScalar(0.71); group.add(church);
    piece(church,box,materials.church,0,0.19,0,0.37,0.38,0.27);
    piece(church,box,materials.church,0,0.51,0,0.17,0.35,0.17);
    piece(church,roof,materials.roof,0,0.72,0,0.19,0.26,0.19).rotation.y=Math.PI/4;
    piece(church,box,materials.cross,0,0.87,0,0.023,0.14,0.02);
    piece(church,box,materials.cross,0,0.91,0,0.10,0.022,0.02);
    view.village={group,houses,run,time:0};
    updateVillage(view,0,0);
}
export function updateVillage (view, pressure, dt)
{
    if (!view.village) return;
    const v=view.village;
    const state=kingdomState(v.run,pressure);
    v.time+=dt;
    v.houses.forEach(({windowMat,smokeMat,smoke,fire,fireMat,i}) =>
    {
        const threshold=(i+1)/9;
        const lit=state.lights>=threshold;
        windowMat.color.setHex(lit?0xffc16b:0x382f31);
        const threatened=state.smoke>threshold*0.75;
        smokeMat.opacity=threatened?Math.min(0.48,state.smoke*0.68):0;
        smoke.forEach((p,j)=>{
            const rise=(v.time*0.24+j/3)%1;
            p.position.y=0.55+rise*0.64;
            p.position.x=0.11+rise*0.22;
            p.scale.set(0.07+rise*0.12,0.10+rise*0.11,0.055);
        });
        const burning=state.severity===2 && i%3===0;
        fire.visible=burning;
        fireMat.opacity=burning?0.85:0;
        fire.scale.y=0.75+0.25*Math.sin(v.time*10+i);
    });
}
