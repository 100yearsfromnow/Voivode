import * as THREE from 'three';
const LIMIT=28;
function texture(seed){
 const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');
 let n=seed;const rand=()=>((n=(n*16807)%2147483647)/2147483647);
 const spot=(x,y,r,a)=>{const g=ctx.createRadialGradient(x,y,r*.15,x,y,r);g.addColorStop(0,'rgba(255,255,255,'+a+')');g.addColorStop(.65,'rgba(255,255,255,'+(a*.85)+')');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);};
 spot(64,64,32,.9);
 for(let i=0;i<15;i++){const a=rand()*Math.PI*2,r=12+rand()*24;spot(64+Math.cos(a)*r,64+Math.sin(a)*r,7+rand()*12,.65+rand()*.3);}
 for(let i=0;i<13;i++){const a=rand()*Math.PI*2,r=35+rand()*19;spot(64+Math.cos(a)*r,64+Math.sin(a)*r,1.5+rand()*4,.6+rand()*.4);}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
export function createDeskDecals(parent){
 const textures=[17,29,71].map(texture),geometry=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2);
 const items=Array.from({length:LIMIT},(_,i)=>{
  const material=new THREE.MeshBasicMaterial({map:textures[i%textures.length],color:0x790e0b,transparent:true,opacity:.88,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const mesh=new THREE.Mesh(geometry,material);mesh.visible=false;parent.add(mesh);return {mesh,age:0};
 });
 return {items,textures,geometry,next:0};
}
export function stampDesk(decals,x,y,z,size,surface){
 const item=decals.items[decals.next++%LIMIT],m=item.mesh;
 // Keep the entire texture inside the desk surface.
 const r=Math.min(size*1.25,x-surface.minX,surface.maxX-x,z-surface.minZ,surface.maxZ-z);
 if(r<.006)return;
 item.age=0;m.position.set(x,y+.006,z);m.rotation.y=Math.random()*Math.PI*2;m.scale.set(r,1,r*(.75+Math.random()*.25));m.material.color.setHex(0x790e0b);m.visible=true;
}
export function ageDesk(decals,dt){
 for(const item of decals.items){if(!item.mesh.visible)continue;item.age+=dt;item.mesh.material.color.setHex(0x790e0b).multiplyScalar(1-.36*Math.min(1,item.age/12));}
}
export function disposeDesk(decals){if(!decals)return;for(const i of decals.items){i.mesh.removeFromParent();i.mesh.material.dispose();}decals.geometry.dispose();decals.textures.forEach(t=>t.dispose());}
