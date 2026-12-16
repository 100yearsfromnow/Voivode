// A full 3D sunset shot, using the same world renderer and animated character assets
// as the court. Shared low-poly geometry for the distant landscape, no extra downloads.
import * as THREE from 'three';
import { showWorld, aimCamera } from '../../three/world.js';
import { makeLodCharacter, makeFittedProp, modelForType } from '../../three/models.js';
import {makeFlyer,makeWalker,flap,disposeAmbient} from '../../three/ambient3d.js';
import { kingdomState } from '../../game/kingdom.js';
import { showBlood } from '../../settings.js';
import { terrainSize, terrainSegments, terrainVertex, terrainHeight as terrain } from '../../game/sunsetTerrain.js';

export function showSunsetBattlefield (scene, run, retreat = true)
{
    const state = kingdomState(run);
    scene.battlefield3d=true;
    const owned = [];
    const own = (resource) => { owned.push(resource); return resource; };
    showWorld(w =>
    {
        const sky=state.severity===2?0x97564c:0xb87857;
        const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;
        const ctx=canvas.getContext('2d'),gradient=ctx.createLinearGradient(0,0,0,256);
        gradient.addColorStop(0,'#30263e');gradient.addColorStop(.28,'#793b53');
        gradient.addColorStop(.52,'#cf593f');gradient.addColorStop(.69,'#ffc179');
        gradient.addColorStop(1,'#794947');ctx.fillStyle=gradient;ctx.fillRect(0,0,128,256);
        const skyTexture=own(new THREE.CanvasTexture(canvas));skyTexture.colorSpace=THREE.SRGBColorSpace;
        w.scene.background=skyTexture;w.scene.fog=new THREE.FogExp2(sky,.018);
        aimCamera([0,3.5,10.6],[0,2.25,-9],48);
        w.scene.add(new THREE.HemisphereLight(0xffb28a,0x39222c,1.3));
        const sun = new THREE.DirectionalLight(0xffa153,4.0);
        sun.position.set(-5,5,-29);w.scene.add(sun);
        const rim = new THREE.DirectionalLight(0xffb88a,.55);rim.position.set(6,4,8);w.scene.add(rim);
        const mat = (color,roughness=1) => own(new THREE.MeshStandardMaterial({color,roughness}));
        const box = own(new THREE.BoxGeometry(1,1,1));
        const cone = own(new THREE.ConeGeometry(1,1,4));
        const sphere = own(new THREE.SphereGeometry(1,9,6));
        const cyl = own(new THREE.CylinderGeometry(1,1,1,8));
        const stone=mat(0x726a61), timber=mat(0x413029), roofs=mat(0x503b36), field=mat(0x655340), road=mat(0x917252);
        function mesh(g,m,x,y,z,sx,sy,sz,parent=w.scene)
        {
            const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;
        }
        const landscape=own(new THREE.PlaneGeometry(terrainSize,terrainSize,terrainSegments,terrainSegments));
        landscape.rotateX(-Math.PI/2);
        const points=landscape.attributes.position;
        for(let i=0;i<points.count;i++)points.setY(i,terrainVertex(points.getX(i),points.getZ(i)));
        landscape.computeVertexNormals();mesh(landscape,field,0,0,0,1,1,1);
        // Road follows the terrain instead of floating above it.
        const track=own(new THREE.PlaneGeometry(2.4,28,4,40));track.rotateX(-Math.PI/2);
        const tp=track.attributes.position;for(let i=0;i<tp.count;i++){const z=tp.getZ(i)-3;tp.setZ(i,z);tp.setY(i,terrain(tp.getX(i),z)+.018);}track.computeVertexNormals();mesh(track,road,0,0,0,1,1,1);
        // Layered Carpathian ridgelines.
        for(let i=0;i<11;i++)
        {
            const x=(i-5)*5.5,z=-25-(i%3)*4;
            mesh(sphere,mat(i%2?0x46434e:0x51505a),x,1.2,z,7.8,3.2+(i%4)*.8,6.3);
        }
        const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128;
        const gc=glowCanvas.getContext('2d'),glow=gc.createRadialGradient(64,64,0,64,64,64);
        glow.addColorStop(0,'rgba(255,255,214,1)');glow.addColorStop(.17,'rgba(255,240,171,1)');
        glow.addColorStop(.20,'rgba(255,206,116,.95)');glow.addColorStop(.34,'rgba(255,151,65,.52)');
        glow.addColorStop(1,'rgba(255,82,38,0)');gc.fillStyle=glow;gc.fillRect(0,0,128,128);
        const glowTex=own(new THREE.CanvasTexture(glowCanvas));glowTex.colorSpace=THREE.SRGBColorSpace;
        const halo=new THREE.Sprite(own(new THREE.SpriteMaterial({map:glowTex,transparent:true,depthWrite:false,fog:false})));
        halo.position.set(-5,6.4,-28);halo.scale.set(12,12,1);w.scene.add(halo);
        const cloudCanvas=document.createElement('canvas');cloudCanvas.width=128;cloudCanvas.height=32;
        const cc=cloudCanvas.getContext('2d');cc.scale(1,.25);
        const cg=cc.createRadialGradient(64,64,8,64,64,64);
        cg.addColorStop(0,'rgba(78,38,57,.9)');cg.addColorStop(.55,'rgba(128,53,62,.65)');cg.addColorStop(1,'rgba(110,41,48,0)');
        cc.fillStyle=cg;cc.fillRect(0,0,128,128);
        const cloudTex=own(new THREE.CanvasTexture(cloudCanvas));cloudTex.colorSpace=THREE.SRGBColorSpace;
        const cloudMat=own(new THREE.SpriteMaterial({map:cloudTex,transparent:true,depthWrite:false,fog:false}));
        const clouds=Array.from({length:7},(_,i)=>{const c=new THREE.Sprite(cloudMat);c.position.set((i-3)*4.8,8.5+(i%3)*1.25,-25-i%2*3);c.scale.set(7+i%3*2,.65+i%2*.4,1);w.scene.add(c);return c;});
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
        // A small roadside camp and animated animals, grounded to the actual terrain.
        const scenery=[];
        const propAt=(name,size,x,z,turn=0)=>{
            const p=makeFittedProp(name,size);if(!p.children.length)return;
            p.position.set(x,terrain(x,z),z);p.rotation.y=turn;
            p.traverse(o=>{if(o.isMesh)o.castShadow=false;});w.scene.add(p);scenery.push({root:p});
        };
        propAt('tent',1.9,4.5,-3.8,.3);propAt('tent',1.65,6.1,-6.1,-.45);
        propAt('ladder',1.7,5.1,-4.8,.7);
        if(showBlood()&&state.condemned>0){propAt('skull_stake',2.3,-2.6,1.4,-.2);propAt('skull_stake',2.0,3.1,-2.4,.45);}
        const animals=[{c:retreat?makeWalker('horse',1.65):null,x:.7,z:-10,speed:.65,phase:0,horse:true},{c:makeWalker('wolf',.76),x:-2.4,z:1.2,speed:.9,phase:2}].filter(a=>a.c);
        for(const a of animals)w.scene.add(a.c.root);
        const mount=animals.find(a=>a.horse);
        let rider=null;
        if(mount){
            const c=makeLodCharacter('janissary',1.45);
            if(c.body){
                const clip=c.clips.kneel_beg??c.clips.idle;
                if(clip){c.mixer.clipAction(clip).play();c.mixer.update(clip.duration*.45);}
                c.root.updateMatrixWorld(true);
                const b=new THREE.Box3().setFromObject(c.root,true);
                rider={c,offset:1.15-b.min.y};w.scene.add(c.root);
            }
        }
        // Fortified church in the distance, with a cross silhouette.
        const churchGround=terrain(-2,-15);
        mesh(box,stone,-2,churchGround+.9,-15,1.8,1.8,1.45);
        mesh(box,stone,-2,churchGround+2.3,-15,.65,1.5,.65);
        mesh(cone,roofs,-2,churchGround+3.25,-15,.55,.65,.55).rotation.y=Math.PI/4;
        mesh(box,timber,-2,churchGround+3.75,-15,.08,.52,.08);
        mesh(box,timber,-2,churchGround+3.85,-15,.39,.08,.08);
        // Every visible stake has a human silhouette. A few close figures reuse the
        // original clothed character sculpts; farther figures are batched anatomically
        // shaped silhouettes, avoiding hundreds of animated skeletons.
        const poleMat=mat(0x322026), cloth=mat(0x271b26), skin=mat(0x624047);
        const stain=mat(showBlood()?0x48211e:0x493e37);
        const count=Math.min(96,Math.max(0,Math.floor(state.condemned)));
        const poles=new THREE.InstancedMesh(cyl,poleMat,Math.max(1,count));
        const bodies=new THREE.InstancedMesh(sphere,cloth,Math.max(1,count*7));
        const heads=new THREE.InstancedMesh(sphere,skin,Math.max(1,count));
        const marks=new THREE.InstancedMesh(sphere,stain,Math.max(1,count));
        const dummy=new THREE.Object3D(), up=new THREE.Vector3(0,1,0);
        const pointA=new THREE.Vector3(),pointB=new THREE.Vector3(), direction=new THREE.Vector3();
        let bi=0,hi=0;
        function segment(mesh,index,a,b,radius,depth=radius)
        {
            pointA.fromArray(a);pointB.fromArray(b);
            dummy.position.copy(pointA).add(pointB).multiplyScalar(.5);
            direction.subVectors(pointB,pointA);
            dummy.scale.set(radius,direction.length()*.5+radius*.24,depth);
            dummy.quaternion.setFromUnitVectors(up,direction.normalize());
            dummy.updateMatrix();mesh.setMatrixAt(index,dummy.matrix);
        }
        const figures=[], shadowPositions=[];
        for(let i=0;i<count;i++)
        {
            const side=i%2===0?-1:1, row=Math.floor(i/8), lane=Math.floor(i/2)%4;
            const x=side*(1.78+lane*.68+Math.sin(i*3.17)*.13);
            const z=4.0-row*1.45-lane*2.55+Math.cos(i*1.9)*.22;
            const ground=terrain(x,z), height=3.15+(i%4)*.19, lift=ground+1.20+(i%3)*.1;
            // Cheap long projected shadows conform to the actual ground; no new shadow-map pass.
            const dx=x+5,dz=z+29,norm=Math.hypot(dx,dz),ux=dx/norm,uz=dz/norm;
            for(let j=0;j<5;j++){
                const a=j*.92,b=(j+1)*.92,wa=.14*(1-j*.13),wb=.14*(1-(j+1)*.13);
                const v=(t,width)=>{const px=x+ux*t-uz*width,pz=z+uz*t+ux*width;return [px,terrain(px,pz)+.035,pz];};
                shadowPositions.push(...v(a,-wa),...v(a,wa),...v(b,wb),...v(a,-wa),...v(b,wb),...v(b,-wb));
            }
            dummy.position.set(x,ground+height/2,z);dummy.rotation.set(0,0,0);dummy.scale.set(.065,height,.065);dummy.updateMatrix();poles.setMatrixAt(i,dummy.matrix);
            // The near bodies are actual character models, posed once, never animated
            // in place like a live prisoner. Position their feet above the terrain.
            let detailed=false;
            if(i<2)
            {
                const c=makeLodCharacter(modelForType(['thief','spy','pretenders_man','boyar'][i]),1.62);
                const clip=c.clips.impaled_spasm;
                if(c.body&&clip)
                {
                    c.mixer.clipAction(clip).play();
                    c.mixer.update(clip.duration*.49);
                    c.root.rotation.set(.12,side*.17,side*.10);
                    c.root.updateMatrixWorld(true);
                    const bounds=new THREE.Box3().setFromObject(c.root,true);
                    if(!bounds.isEmpty()&&Number.isFinite(bounds.min.y))
                    {
                        const centre=bounds.getCenter(new THREE.Vector3());
                        c.root.position.set(x-centre.x,lift-bounds.min.y,z+.12-centre.z);
                        w.scene.add(c.root);figures.push(c);detailed=true;
                    }
                }
            }
            if(!detailed)
            {
                // Slumped shoulders, head, tunic, four hanging limbs. All positions
                // share the same stake anchor, not a separate pile or offset row.
                const bend=side*(.07+(i%3)*.025);
                const hip=[x,lift+.63,z+.12], chest=[x+bend,lift+1.16,z+.14];
                segment(bodies,bi++,hip,chest,.22,.14);
                segment(bodies,bi++,[x-.16,lift+1.08,z+.14],[x-.25,lift+.78,z+.18],.072);
                segment(bodies,bi++,[x-.25,lift+.78,z+.18],[x-.18,lift+.42,z+.25],.056);
                segment(bodies,bi++,[x+.17,lift+1.08,z+.14],[x+.27,lift+.76,z+.20],.072);
                segment(bodies,bi++,[x+.27,lift+.76,z+.20],[x+.23,lift+.39,z+.28],.056);
                segment(bodies,bi++,[x-.10,lift+.65,z+.12],[x-.15,lift,z+.27],.105,.09);
                segment(bodies,bi++,[x+.10,lift+.65,z+.12],[x+.13,lift+.03,z+.29],.105,.09);
                dummy.position.set(x+bend+.045,lift+1.30,z+.23);dummy.rotation.set(.27,side*.2,side*.18);dummy.scale.set(.115,.145,.105);dummy.updateMatrix();heads.setMatrixAt(hi++,dummy.matrix);
            }
            dummy.position.set(x,ground+.025,z+.12);dummy.rotation.set(0,0,0);dummy.scale.set(.32,.023,.30);dummy.updateMatrix();marks.setMatrixAt(i,dummy.matrix);
        }
        poles.count=marks.count=count;bodies.count=bi;heads.count=hi;
        for(const batch of [poles,bodies,heads,marks]){batch.instanceMatrix.needsUpdate=true;batch.computeBoundingSphere();w.scene.add(batch);}
        if(shadowPositions.length){
            const geo=own(new THREE.BufferGeometry());geo.setAttribute('position',new THREE.Float32BufferAttribute(shadowPositions,3));
            mesh(geo,own(new THREE.MeshBasicMaterial({color:0x291b25,transparent:true,opacity:.48,depthWrite:false,side:THREE.DoubleSide})),0,0,0,1,1,1);
        }
        // Enemy retreat is distant and irregular, not a parade of oversized runners.
        // Use only real animated skinned models; no floating box placeholders.
        const runners=[];
        if(retreat)for(let i=0;i<6;i++)
        {
            const c=makeLodCharacter('janissary',1.65);
            const clip=c.clips.flee;
            if(!c.body||!clip)continue;
            const x=(i%3-1)*.8+Math.sin(i*4)*.26,z=-6-i*.92;
            c.root.updateMatrixWorld(true);
            const bounds = new THREE.Box3().setFromObject(c.root,true);
            const footOffset = Number.isFinite(bounds.min.y) ? -bounds.min.y : 0;
            c.root.position.set(x,terrain(x,z)+footOffset,z);
            // Remove planar root motion from the clip; world translation and heading
            // are controlled by the retreat path so feet do not slide sideways.
            const tracks=clip.tracks.map(track=>{
                const t=track.clone();
                if(/(?:^|[./])(?:Root|Hips|Pelvis|Hip)\.position$/i.test(t.name))
                    for(let k=0;k<t.values.length;k+=3){t.values[k]=t.values[0];t.values[k+2]=t.values[2];}
                return t;
            });
            const action=c.mixer.clipAction(new THREE.AnimationClip(clip.name+'-retreat',clip.duration,tracks));
            action.play();action.time=clip.duration*(i/6);action.setEffectiveTimeScale(.91+i*.035);
            c.root.rotation.y=Math.PI+(i%2?-.13:.13);
            w.scene.add(c.root);runners.push({c,footOffset,speed:1.15+i*.12,drift:(i%2?1:-1)*(.07+i*.014)});
        }
        // A few circling birds as small dark wing silhouettes.
        const birdMat=own(new THREE.MeshBasicMaterial({color:0x211d26,side:THREE.DoubleSide}));
        const wingGeo=own(new THREE.BufferGeometry());
        wingGeo.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.38,.035,.16,-.19,0,-.08,0,0,0,.19,0,-.08,.38,.035,.16],3));
        wingGeo.computeVertexNormals();
        const birds=Array.from({length:4},(_,i)=>{
            const f=makeFlyer('crow',.56);
            if(f){w.scene.add(f.root);return f;}
            const root=new THREE.Mesh(wingGeo,birdMat);w.scene.add(root);return {root,wings:[],frequency:3};
        });
        let elapsed=0;
        w.onFrame=dt=>{
            elapsed+=dt;
            const t=Math.min(8,elapsed);
            aimCamera([Math.sin(t*.19)*.70,3.5+t*.025,10.6-t*.12],[0,2.25,-9],48);
            clouds.forEach((c,i)=>{c.position.x=(i-3)*4.8+elapsed*(.10+i%3*.035);});
            runners.forEach(({c,speed,drift,footOffset})=>{
                c.mixer.update(dt);c.root.position.z-=dt*speed;c.root.position.x+=drift*dt;
                c.root.position.y=terrain(c.root.position.x,c.root.position.z)+footOffset;
            });
            for(const a of animals){
                const u=elapsed*a.speed*.32+a.phase, x=a.horse?a.x+Math.sin(u)*.35:a.x+Math.sin(u)*1.1,z=a.horse?a.z-elapsed*.68:a.z+Math.cos(u)*1.6;
                a.c.root.position.set(x,terrain(x,z)+a.c.footOffset,z);
                a.c.root.rotation.y=a.horse?Math.PI:Math.atan2(1.1*Math.cos(u),-1.6*Math.sin(u));a.c.mixer.update(dt);
                if(a.horse&&rider){rider.c.root.position.set(x,terrain(x,z)+rider.offset,z);rider.c.root.rotation.y=a.c.root.rotation.y;}
            }
            birds.forEach((bird,i)=>{const a=elapsed*.24+i*2.1;bird.root.position.set(Math.sin(a)*5.5,4.7+i*.19+Math.sin(a*2)*.25,-10+Math.cos(a)*4);bird.root.rotation.y=Math.atan2(5.5*Math.cos(a),-4*Math.sin(a));bird.root.rotation.z=Math.sin(elapsed*4+i)*.12;flap(bird,elapsed,i);});
        };
        scene.events.once('shutdown',()=>{
            scene.battlefield3d=false;
            [...figures,...runners.map(r=>r.c),...(rider?[rider.c]:[])].forEach(c=>{c.mixer.stopAllAction();c.mixer.uncacheRoot(c.body);});
            [...scenery,...animals.map(a=>a.c),...birds].forEach(disposeAmbient);
            owned.forEach(r=>r.dispose());
            poles.dispose();bodies.dispose();heads.dispose();marks.dispose();
        });
    });
}
