// One solid gatehouse wall, with an open arch and continuous stone texture.
// The texture spans the whole facade in world units, not one repeat per slice.
import * as THREE from 'three';

export function gateOpeningTop(x, doorWidth, doorHeight, archRise)
{
    const half=doorWidth/2;
    return doorHeight-archRise+archRise*Math.sqrt(Math.max(0,1-(x/half)**2));
}

export function makeGateWallGeometry({wallWidth,wallHeight,wallDepth,doorWidth,doorHeight,archRise},textureSpan)
{
    const halfWall=wallWidth/2,halfDoor=doorWidth/2;
    const spring=doorHeight-archRise;
    const outline=new THREE.Shape();
    outline.moveTo(-halfWall,0);
    outline.lineTo(-halfDoor,0);
    outline.lineTo(-halfDoor,spring);
    // The arch is part of the silhouette; there is no invisible panel in the opening.
    const steps=20;
    for(let i=1;i<=steps;i++){
        const angle=Math.PI*(1-i/steps);
        outline.lineTo(halfDoor*Math.cos(angle),spring+archRise*Math.sin(angle));
    }
    outline.lineTo(halfDoor,0);
    outline.lineTo(halfWall,0);
    outline.lineTo(halfWall,wallHeight);
    outline.lineTo(-halfWall,wallHeight);
    outline.closePath();

    const geometry=new THREE.ExtrudeGeometry(outline,{depth:wallDepth,bevelEnabled:false});
    geometry.translate(0,0,-wallDepth/2);
    // ExtrudeGeometry's default UVs use world coordinates. Compensate for the
    // reference span in the shared stone material so the bricks stay proportional.
    const uv=geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/textureSpan,uv.getY(i)/textureSpan);
    uv.needsUpdate=true;
    return geometry;
}
