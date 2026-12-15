import assert from 'node:assert/strict';
import {terrainSize,terrainSegments,terrainVertex,terrainHeight} from '../src/game/sunsetTerrain.js';
const step=terrainSize/terrainSegments, half=terrainSize/2;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9, `${a} != ${b}`);
for(let i=0;i<=terrainSegments;i++)for(let j=0;j<=terrainSegments;j++){
    const x=i*step-half,z=j*step-half;
    close(terrainHeight(x,z),terrainVertex(x,z));
}
for(let i=0;i<terrainSegments;i++)for(let j=0;j<terrainSegments;j++){
    const x=i*step-half,z=j*step-half;
    const h00=terrainVertex(x,z),h10=terrainVertex(x+step,z),h01=terrainVertex(x,z+step),h11=terrainVertex(x+step,z+step);
    close(terrainHeight(x+.25*step,z+.25*step),.5*h00+.25*h10+.25*h01);
    close(terrainHeight(x+.75*step,z+.75*step),.5*h11+.25*h10+.25*h01);
    close(terrainHeight(x+.5*step,z+.5*step),.5*(h10+h01));
}
console.log('Sunset terrain: all grid vertices and both triangle interiors match.');
