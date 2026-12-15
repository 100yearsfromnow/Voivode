import Phaser from 'phaser';
import * as THREE from 'three';
import { showWorld, aimCamera } from '../three/world.js';
import { trophies, earnedTrophies } from '../game/trophies.js';
import { royalText, royalPanel, ink } from '../ui/royalUI.js';
import { addButton } from '../ui/button.js';
import { playSceneLoops } from '../sound/sound.js';

export class TrophyScene extends Phaser.Scene
{
    constructor(){super('Trophies');}
    create()
    {
        this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
        playSceneLoops(this);
        const earned=new Set(earnedTrophies().map(t=>t.id));
        const resources=[];
        const own=r=>{resources.push(r);return r;};
        showWorld(w=>{
            w.scene.background=new THREE.Color(0x171019);
            aimCamera([0,0,8],[0,0,0],45);
            w.foreground.add(new THREE.HemisphereLight(0xfbe2bf,0x4c3542,2.4));
            const key=new THREE.DirectionalLight(0xffe0aa,3.1);key.position.set(-80,600,300);w.foreground.add(key);
            const edge=new THREE.DirectionalLight(0xa3b8dc,1.7);edge.position.set(400,150,-100);w.foreground.add(edge);
            const metal=own(new THREE.MeshStandardMaterial({color:0xc6a05a,roughness:.35,metalness:.65}));
            const lock=own(new THREE.MeshStandardMaterial({color:0x4e4c50,roughness:.85,metalness:.15}));
            const ruby=own(new THREE.MeshStandardMaterial({color:0x691e2a,roughness:.4,metalness:.25}));
            const disc=own(new THREE.CylinderGeometry(27,28,7,40));disc.rotateX(Math.PI/2);
            const ring=own(new THREE.TorusGeometry(24,1.5,8,40));
            const gem=own(new THREE.OctahedronGeometry(11));
            const rays=own(new THREE.ConeGeometry(4,12,4));
            const medals=[];
            trophies.forEach((t,i)=>{
                const group=new THREE.Group();
                group.position.set(90+(i%2)*180,640-(150+Math.floor(i/2)*143),20);
                const material=earned.has(t.id)?metal:lock;
                group.add(new THREE.Mesh(disc,material));
                const rim=new THREE.Mesh(ring,material);rim.position.z=4;group.add(rim);
                const centerpiece=new THREE.Mesh(gem,earned.has(t.id)?ruby:lock);centerpiece.position.z=9;centerpiece.rotation.z=i*.25;group.add(centerpiece);
                for(let k=0;k<6;k++){const a=k*Math.PI/3;const ray=new THREE.Mesh(rays,material);ray.position.set(Math.sin(a)*15,Math.cos(a)*15,5);ray.rotation.z=-a;group.add(ray);}
                w.foreground.add(group);medals.push(group);
            });
            let time=0;w.onFrame=dt=>{time+=dt;medals.forEach((g,i)=>{g.rotation.y=Math.sin(time*.8+i)*.20;g.rotation.x=Math.sin(time*.5+i)*.07;});};
        });
        this.events.once('shutdown',()=>resources.forEach(r=>r.dispose()));
        royalText(this,180,32,'THE ROYAL TREASURY',{size:23,color:ink.gold});
        royalText(this,180,60,`${earned.size} OF ${trophies.length} HONOURS EARNED`,{size:13,color:ink.muted});
        trophies.forEach((t,i)=>{
            const x=90+(i%2)*180,y=150+Math.floor(i/2)*143;
            royalText(this,x,y+42,t.title,{size:14,maxWidth:162,color:earned.has(t.id)?ink.gold:ink.muted});
            royalText(this,x,y+62,earned.has(t.id)?'UNLOCKED':'LOCKED',{size:12,color:ink.ivory});
            // The description is split naturally into two readable lines.
            const words=t.description.split(' ');let line='',lines=[];
            for(const word of words){if((line+' '+word).trim().length>23 && line){lines.push(line);line=word;}else line=(line+' '+word).trim();}
            if(line)lines.push(line);
            lines.slice(0,2).forEach((v,k)=>royalText(this,x,y+77+k*13,v,{size:11,bold:false,maxWidth:164,color:ink.muted,serif:false}));
        });
        addButton(this,180,610,'RETURN TO THE CASTLE',()=>this.scene.start('Title'),2,{width:300,height:42});
    }
}
