// Two matching, hollow masonry portals. All of the stone, seams and recessed
// passage are one shared, vertex-coloured mesh, without another light or texture.
import * as THREE from 'three';
import juice from '../../data/juice.json';

export function portalGeometry(E)
{
    const P=E.portal, r=E.doorWidth/2, spring=E.doorHeight-r, outer=r+P.rimWidth;
    const positions=[],colors=[],palette=P.stone.map(c=>new THREE.Color(c));
    const mortar=new THREE.Color(P.mortar),trim=new THREE.Color(P.trim);
    const near=new THREE.Color(P.revealNear),far=new THREE.Color(P.revealFar);
    const floorNear=new THREE.Color(P.floorNear),floorFar=new THREE.Color(P.floorFar);
    const point=(a,rad,z)=>[Math.cos(a)*rad,spring+Math.sin(a)*rad,z];
    function triangle(a,b,c,col)
    {
        positions.push(...a,...b,...c);
        for(let i=0;i<3;i++)colors.push(col.r,col.g,col.b);
    }
    function quad(a,b,c,d,col)
    {
        triangle(a,b,c,col);triangle(a,c,d,col);
    }
    function brick(x0,x1,y0,y1,z0,z1,col)
    {
        const a=[x0,y0,z1],b=[x1,y0,z1],c=[x1,y1,z1],d=[x0,y1,z1];
        const e=[x0,y0,z0],f=[x1,y0,z0],g=[x1,y1,z0],h=[x0,y1,z0];
        quad(a,b,c,d,col);quad(f,e,h,g,col);quad(e,a,d,h,col);
        quad(b,f,g,c,col);quad(d,c,g,h,col);quad(e,f,b,a,col);
    }
    // Real wedge-shaped voussoirs with radial sides and curved, faceted edges.
    // A continuous core is behind them, so joints are mortar, never holes.
    function band(inner,out,zFront,zBack,a,b,segments,col)
    {
        for(let i=0;i<segments;i++){
            const t=a+(b-a)*i/segments,u=a+(b-a)*(i+1)/segments;
            const A=point(t,inner,zFront),B=point(t,out,zFront),C=point(u,out,zFront),D=point(u,inner,zFront);
            const a0=point(t,inner,zBack),b0=point(t,out,zBack),c0=point(u,out,zBack),d0=point(u,inner,zBack);
            quad(A,B,C,D,col);quad(d0,c0,b0,a0,col);
            quad(B,b0,c0,C,col);quad(A,D,d0,a0,col);
            if(i===0)quad(a0,b0,B,A,col);
            if(i===segments-1)quad(D,C,c0,d0,col);
        }
    }
    const segments=P.blocks*2;
    band(r,outer,0,-P.rimDepth,0,Math.PI,segments,mortar);
    for(let i=0;i<P.blocks;i++){
        const a=i*Math.PI/P.blocks,b=(i+1)*Math.PI/P.blocks;
        const gap=P.joint/(2*(r+outer)*.5);
        band(r+.003,outer-.003,P.moulding,0,a+gap,b-gap,2,palette[(i*3+1)%palette.length]);
    }
    // Slim projecting outer moulding, with matching capitals and footings.
    band(outer-P.moulding,outer+P.moulding,P.moulding*1.3,-P.rimDepth*.6,0,Math.PI,segments,trim);
    for(const side of [-1,1]){
        const range=(a,b)=>side>0?[a,b]:[-b,-a];
        let [x0,x1]=range(r,outer);
        brick(x0,x1,0,spring,-P.rimDepth,0,mortar);
        for(let i=0;i<P.jambCourses;i++){
            const y0=i*spring/P.jambCourses,y1=(i+1)*spring/P.jambCourses;
            brick(x0+.003,x1-.003,y0+P.joint/2,y1-P.joint/2,0,P.moulding,palette[(i*2+side+1)%palette.length]);
        }
        [x0,x1]=range(r,outer+P.moulding);
        brick(x0,x1,spring-.075,spring+.015,-P.rimDepth*.65,P.moulding*1.45,trim);
        brick(x0,x1,0,.12,-P.rimDepth*.65,P.moulding*1.45,trim);
    }

    // The reveal is a real barrel-vaulted chamber extending behind the frame.
    // Darker stone farther inside gives depth without artificial screen overlays.
    const D=P.depth, step=(D-P.rimDepth)/P.depthCourses;
    for(let row=0;row<P.depthCourses;row++){
        const z0=-P.rimDepth-row*step,z1=z0-step;
        const t=(row+.5)/P.depthCourses;
        const col=near.clone().lerp(far,t);
        const floor=floorNear.clone().lerp(floorFar,t);
        const joint=Math.min(P.joint,step*.15);
        for(let i=0;i<segments;i++){
            const a=i*Math.PI/segments,b=(i+1)*Math.PI/segments;
            // Inward-facing surfaces along the opening; the outside shell stops
            // stray views through the arch when the camera is shaken.
            quad(point(a,r,z0),point(b,r,z0),point(b,r,z1),point(a,r,z1),col);
            quad(point(a,outer,z1),point(b,outer,z1),point(b,outer,z0),point(a,outer,z0),mortar);
        }
        for(const side of [-1,1]){
            const x=side*r;
            for(let j=0;j<P.jambCourses;j++){
                const y0=j*spring/P.jambCourses,y1=(j+1)*spring/P.jambCourses;
                const tint=col.clone().multiplyScalar(1+(j%3-1)*.075);
                // The masonry is not protruding into the characters' path.
                const a=[x,y0+joint/2,z0-joint/2],b=[x,y1-joint/2,z0-joint/2];
                const c=[x,y1-joint/2,z1+joint/2],d=[x,y0+joint/2,z1+joint/2];
                // Solid backing, plus subtle courses lifted toward the stone (not the aisle).
                const back=x+side*.004;
                quad([back,y0,z0],[back,y1,z0],[back,y1,z1],[back,y0,z1],far);
                quad(a,b,c,d,tint);
            }
            const xOuter=side*outer;
            quad([xOuter,0,z0],[xOuter,spring,z0],[xOuter,spring,z1],[xOuter,0,z1],mortar);
        }
        // A paved threshold, sharing the existing floor height.
        for(let j=0;j<3;j++){
            const x0=-r+2*r*j/3,x1=-r+2*r*(j+1)/3;
            const yy=.012, g=joint/2;
            quad([x0+g,yy,z0-g],[x1-g,yy,z0-g],[x1-g,yy,z1+g],[x0+g,yy,z1+g],
                floor.clone().multiplyScalar(1+(j%3-1)*.08));
        }
    }
    // Short illuminated threshold between the front face and inner masonry.
    quad([-r,.012,P.moulding], [r,.012,P.moulding], [r,.012,-P.rimDepth], [-r,.012,-P.rimDepth],floorNear);
    // A deep shadow at the far end, behind the departure fade, not a black decal
    // in the plane of the doorway. It also hides the window behind the passage.
    const rear=new THREE.Color(E.doorDark);
    quad([-r,0,-D],[r,0,-D],[r,spring,-D],[-r,spring,-D],rear);
    for(let i=0;i<segments;i++)
        triangle([0,spring,-D],point(i*Math.PI/segments,r,-D),point((i+1)*Math.PI/segments,r,-D),rear);
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
}

export function buildEntranceDoors(parent,E=juice.prisoner.entrance)
{
    const geometry=portalGeometry(E);
    const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94,flatShading:true,side:THREE.DoubleSide});
    const batch=new THREE.InstancedMesh(geometry,material,2);
    batch.name='palace-portals';
    for(const [i,side] of [-1,1].entries())
        batch.setMatrixAt(i,new THREE.Matrix4().makeTranslation(side*E.doorX,0,E.doorZ-E.portal.frontOffset));
    batch.instanceMatrix.needsUpdate=true;
    batch.computeBoundingSphere();
    parent.add(batch);
    let disposed=false;
    return ()=>{
        if(disposed)return;
        disposed=true;
        batch.removeFromParent();batch.dispose();geometry.dispose();material.dispose();
    };
}
