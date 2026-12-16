import * as THREE from 'three';
export function torchGlow(owned){
 const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d');
 const g=ctx.createRadialGradient(32,36,1,32,36,29);
 g.addColorStop(0,'rgba(255,255,219,1)');g.addColorStop(.25,'rgba(255,218,110,.95)');g.addColorStop(.55,'rgba(255,102,24,.55)');g.addColorStop(1,'rgba(255,40,0,0)');
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
 const material=new THREE.SpriteMaterial({map,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.84});
 owned.push(map,material);return material;
}
export function shieldFace(owned){
 const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');
 const gradient=ctx.createRadialGradient(51,45,4,64,64,64);gradient.addColorStop(0,'#b68a4e');gradient.addColorStop(.25,'#7e3329');gradient.addColorStop(.72,'#3b2927');gradient.addColorStop(1,'#191c20');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
 for(const [radius,width,colour] of [[59,8,'#34383a'],[52,2,'#bd9c67'],[38,2,'#8d7048'],[14,6,'#a28b69']]){ctx.beginPath();ctx.arc(64,64,radius,0,Math.PI*2);ctx.lineWidth=width;ctx.strokeStyle=colour;ctx.stroke();}
 for(let i=0;i<12;i++){const a=i*Math.PI/6,x=64+Math.cos(a)*55,y=64+Math.sin(a)*55;ctx.fillStyle='#bba47c';ctx.beginPath();ctx.arc(x,y,2.1,0,Math.PI*2);ctx.fill();}
 for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.save();ctx.translate(64,64);ctx.rotate(a);ctx.strokeStyle='#b88e55';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(17,0);ctx.quadraticCurveTo(32,-12,45,0);ctx.quadraticCurveTo(32,12,17,0);ctx.stroke();ctx.restore();}
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
 const material=new THREE.MeshStandardMaterial({map,roughness:.57,metalness:.26});owned.push(map,material);return material;
}
