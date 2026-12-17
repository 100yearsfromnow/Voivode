// A single pixel-textured ground mesh and two low-poly, layered ridges. The
// road is part of the ground itself, so it cannot float above or cut through it.
import * as THREE from 'three';
import { terrainSize, terrainSegments, terrainVertex } from '../../game/sunsetTerrain.js';
import sunset from '../../data/sunset.json';

const P = sunset.landscape;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mix = (a,b,t) => a+(b-a)*t;
function noise(x,z)
{
    // Stable integer hash: the same village ground on every visit.
    let h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function roadMask(x,z)
{
    const edge = P.roadHalfWidth + .12*Math.sin(z*1.44) + .07*Math.sin(z*4.8);
    return clamp((edge-Math.abs(x))/.24+.5,0,1);
}

export function groundTexture()
{
    const n = P.textureSize, data = new Uint8Array(n*n*4);
    const colors = Object.fromEntries(Object.entries(P.ground).map(([key,col]) => [key,
        new THREE.Color(col).convertLinearToSRGB().toArray().map(v=>v*255)]));
    for(let row=0;row<n;row++) for(let col=0;col<n;col++){
        const x=(col+.5)/n*terrainSize-terrainSize/2, z=terrainSize/2-(row+.5)/n*terrainSize;
        const m=roadMask(x,z);
        const patch=clamp(.5+.26*Math.sin(x*.81+Math.sin(z*.42))+.24*Math.cos(z*.52-x*.19),0,1);
        const grain=mix(noise(col,row),noise(Math.floor(col/2),Math.floor(row/2)),.36);
        const rut=clamp(1-Math.abs(Math.abs(x)-P.wheelTrack)/.20,0,1);
        // Olive meadow, dusty edges, two old wagon ruts and small gravel flecks.
        const k=(row*n+col)*4;
        for(let c=0;c<3;c++){
            const grass=mix(colors.meadow[c],colors.dryGrass[c],patch);
            const road=mix(colors.earth[c],colors.rut[c],rut*.85);
            const speck=(grain-.5)*(m>.5?P.gravelVariation:P.grassVariation);
            data[k+c]=Math.round(clamp(mix(grass,road,m)+speck,0,255));
        }
        data[k+3]=255;
    }
    const tex=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);
    tex.colorSpace=THREE.SRGBColorSpace;
    tex.magFilter=THREE.NearestFilter;
    tex.minFilter=THREE.NearestMipmapNearestFilter;
    tex.generateMipmaps=true;
    tex.needsUpdate=true;
    return tex;
}

export function buildSunsetLandscape(scene,own)
{
    const land=own(new THREE.PlaneGeometry(terrainSize,terrainSize,terrainSegments,terrainSegments));
    land.rotateX(-Math.PI/2);
    const points=land.attributes.position;
    for(let i=0;i<points.count;i++) points.setY(i,terrainVertex(points.getX(i),points.getZ(i)));
    land.computeVertexNormals();
    const field=new THREE.Mesh(land,own(new THREE.MeshStandardMaterial({
        map:own(groundTexture()),roughness:1
    })));
    scene.add(field);
    // Each ridge is a continuous strip of faceted slopes, not overlapping
    // spheres. The crest is lower over the valley; the farther layer is cooler.
    for(const ridge of P.ridges){
        const vertices=[], colors=[];
        const shade = new THREE.Color(ridge.shadow), lit = new THREE.Color(ridge.light);
        const crest = ridge.heights.map((y,i)=>[i*P.ridgeStep-P.ridgeStep*(ridge.heights.length-1)/2,y,ridge.z+(i%2)*1.4]);
        const foot=([x,,z],i)=>[x+(i%2?1.2:-.8),ridge.base,z+ridge.depth];
        const shoulder=([x,y,z],i)=>[x+(i%2?.42:-.3),mix(ridge.base,y,.54+.12*noise(i,17)),z+ridge.depth*.48];
        function tri(a,b,c,t){
            vertices.push(...a,...b,...c);
            const tint=shade.clone().lerp(lit,t);
            for(let i=0;i<3;i++) colors.push(tint.r,tint.g,tint.b);
        }
        for(let i=0;i<crest.length-1;i++){
            const a=crest[i],b=crest[i+1],c=foot(a,i),d=foot(b,i+1);
            const e=shoulder(a,i),f=shoulder(b,i+1);
            tri(c,d,e,.22+.20*noise(i,41));
            tri(e,d,f,.30+.21*noise(i,65));
            tri(e,f,a,.42+.22*noise(i,92));
            tri(a,f,b,.48+.25*noise(i,114));
        }
        const g=own(new THREE.BufferGeometry());
        g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
        g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
        const material=own(new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false}));
        scene.add(new THREE.Mesh(g,material));
    }
}
