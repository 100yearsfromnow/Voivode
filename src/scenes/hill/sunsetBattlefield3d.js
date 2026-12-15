// A full 3D sunset shot, using the same world renderer and animated character assets
// as the court. Shared low-poly geometry for the distant landscape, no extra downloads.
import * as THREE from 'three';
import { showWorld, aimCamera } from '../../three/world.js';
import { makeCharacter, makeProp, modelForType } from '../../three/models.js';
import { kingdomState } from '../../game/kingdom.js';

export function showSunsetBattlefield (scene, run)
{
    const state = kingdomState(run);
    const owned = [];
    const own = (resource) => { owned.push(resource); return resource; };
    showWorld(w =>
    {
        const sky = state.severity === 2 ? 0x59404b : 0x6b5360;
        w.scene.background = new THREE.Color(sky);
        w.scene.fog = new THREE.FogExp2(sky,0.036);
        aimCamera([0,5.6,13.8],[0,1.25,-5.5],43);
        w.scene.add(new THREE.HemisphereLight(0xc7c7dd,0x48332d,2.0));
        const sun = new THREE.DirectionalLight(0xffc28c,2.8);
        sun.position.set(-8,8,-5);w.scene.add(sun);
        const rim = new THREE.DirectionalLight(0xa8bbd9,1.0);rim.position.set(6,4,8);w.scene.add(rim);
        const mat = (color,roughness=1) => own(new THREE.MeshStandardMaterial({color,roughness}));
        const box = own(new THREE.BoxGeometry(1,1,1));
        const cone = own(new THREE.ConeGeometry(1,1,4));
        const sphere = own(new THREE.SphereGeometry(1,9,6));
        const cyl = own(new THREE.CylinderGeometry(1,1,1,8));
        const stone=mat(0x726a61), timber=mat(0x413029), roofs=mat(0x503b36), field=mat(0x454b39), road=mat(0x75634c);
        function mesh(g,m,x,y,z,sx,sy,sz,parent=w.scene)
        {
            const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;
        }
        const landscape=own(new THREE.PlaneGeometry(75,75,48,48));
        landscape.rotateX(-Math.PI/2);
        const terrain=(x,z)=>0.17*Math.sin(x*.48)*Math.cos(z*.28)+Math.max(0,-z-13)*.12;
        const points=landscape.attributes.position;
        for(let i=0;i<points.count;i++)points.setY(i,terrain(points.getX(i),points.getZ(i)));
        landscape.computeVertexNormals();mesh(landscape,field,0,0,0,1,1,1);
        mesh(box,road,0,.018,-3,2.4,.035,28);
        // Layered Carpathian ridgelines.
        for(let i=0;i<11;i++)
        {
            const x=(i-5)*5.5,z=-25-(i%3)*4;
            mesh(sphere,mat(i%2?0x46434e:0x51505a),x,1.2,z,7.8,3.2+(i%4)*.8,6.3);
        }
        const disc=own(new THREE.MeshBasicMaterial({color:0xffbc85,fog:false}));
        mesh(sphere,disc,-5,7.5,-29,1.05,1.05,1.05);
        const houseLights=[];
        for(let i=0;i<12;i++)
        {
            const side=i<6?-1:1, j=i%6;
            const x=side*(3.5+(j%3)*1.35),z=-8-Math.floor(j/3)*3.0-(j%3)*.8;
            const y=terrain(x,z);
            mesh(box,stone,x,y+.43,z,1.1,.86,.82);
            mesh(cone,roofs,x,y+1.06,z,.83,.6,.68).rotation.y=Math.PI/4;
            mesh(box,timber,x,y+.28,z+.42,.22,.53,.05);
            const light=own(new THREE.MeshBasicMaterial({color:state.lights>(i+1)/13?0xf3bd72:0x322b2d}));
            mesh(box,light,x-.34,y+.53,z+.43,.19,.23,.04);
            mesh(box,light,x+.34,y+.53,z+.43,.19,.23,.04);
            houseLights.push(light);
            if(state.severity===2 && j%3===0)
                mesh(cone,own(new THREE.MeshBasicMaterial({color:0xe7803b})),x,y+1.1,z+.25,.28,.58,.28);
        }
        // Fortified church in the distance, with a cross silhouette.
        mesh(box,stone,-2,1.0,-15,1.8,1.8,1.45);
        mesh(box,stone,-2,2.3,-15,.65,1.5,.65);
        mesh(cone,roofs,-2,3.25,-15,.55,.65,.55).rotation.y=Math.PI/4;
        mesh(box,timber,-2,3.75,-15,.08,.52,.08);
        mesh(box,timber,-2,3.85,-15,.39,.08,.08);
        // A separate execution enclosure. The count stays true to the run; the
        // visible instances are capped so endless mode never exhausts phone memory.
        const bone=mat(0xb9ad94), poleMat=mat(0x79634b);
        const count=Math.min(80,Math.max(0,state.condemned));
        const poles=new THREE.InstancedMesh(cyl,poleMat,count||1);
        const skulls=new THREE.InstancedMesh(sphere,bone,count||1);
        const dummy=new THREE.Object3D();
        poles.count=skulls.count=count;
        for(let i=0;i<count;i++)
        {
            const row=Math.floor(i/8),col=i%8,x=-5.3+col*.54,z=3.0-row*.46;
            dummy.position.set(x,.65,z);dummy.scale.set(.045,1.3,.045);dummy.rotation.set(0,0,(i%3-1)*.06);dummy.updateMatrix();poles.setMatrixAt(i,dummy.matrix);
            dummy.position.set(x,.12,z+.18);dummy.scale.set(.14,.12,.13);dummy.rotation.set(0,i*.8,0);dummy.updateMatrix();skulls.setMatrixAt(i,dummy.matrix);
        }
        w.scene.add(poles,skulls);
        // Three actual skinned characters with their existing fleeing animation.
        // A procedural distant rank uses instancing rather than dozens of skeletons.
        const runners=[];
        for(let i=0;i<4;i++)
        {
            const c=makeCharacter(modelForType(i%2?'pretenders_man':'messenger'),1.65);
            if(!c.body)continue;
            c.root.position.set((i-1.5)*.95,0,2-i*.70);
            c.root.rotation.y=Math.PI+(i%2?-.18:.18);
            w.scene.add(c.root);
            const clip=c.clips.flee;
            if(clip){const a=c.mixer.clipAction(clip);a.play();a.time=clip.duration*(i/4);}
            runners.push(c);
        }
        const farCount=18,rank=new THREE.InstancedMesh(box,mat(0x51443b),farCount);
        w.scene.add(rank);
        let elapsed=0;
        w.onFrame=dt=>{
            elapsed+=dt;
            aimCamera([Math.sin(elapsed*.16)*.48,5.6+elapsed*.035,13.8-elapsed*.10],[0,1.25,-5.5],43);
            runners.forEach((c,i)=>{c.mixer.update(dt);c.root.position.z-=dt*(1.5+i*.12);c.root.position.x+=(i<2?-.12:.12)*dt;});
            for(let i=0;i<farCount;i++)
            {
                const x=(i%6-2.5)*.42,z=-4-Math.floor(i/6)*.55-elapsed*.95;
                dummy.position.set(x,.30+terrain(x,z),z);dummy.rotation.set(0,0,Math.sin(elapsed*9+i)*.055);dummy.scale.set(.17,.56,.16);dummy.updateMatrix();rank.setMatrixAt(i,dummy.matrix);
            }
            rank.instanceMatrix.needsUpdate=true;
        };
        scene.events.once('shutdown',()=>{
            runners.forEach(c=>{c.mixer.stopAllAction();c.mixer.uncacheRoot(c.body);});
            owned.forEach(r=>r.dispose());
            poles.dispose();skulls.dispose();rank.dispose();
        });
    });
}
