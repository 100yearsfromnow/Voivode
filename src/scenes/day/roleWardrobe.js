// Distinct costumes using low-poly, shared geometric attachments. Attach to the
// real skeleton rather than floating at a fixed world position. The models face +X
// in their source rest pose; makeCharacter rotates them to face the player.
import * as THREE from 'three';
const cache = new Map();
const m = (color, metalness=0) => new THREE.MeshStandardMaterial({color, roughness:0.8, metalness});
function part (g, geometry, material, x=0,y=0,z=0)
{
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x,y,z); g.add(mesh); return mesh;
}
function costume (type)
{
    const g = new THREE.Group();
    if (type === 'priest')
    {
        const dark = m('#24242a'), gold = m('#a9874b',0.25);
        part(g,new THREE.CylinderGeometry(0.075,0.093,0.095,12),dark,0,0.035,0);
        part(g,new THREE.CylinderGeometry(0.095,0.095,0.012,12),dark,0,-0.01,0);
        part(g,new THREE.BoxGeometry(0.009,0.035,0.006),gold,0,0.04,0.078);
        part(g,new THREE.BoxGeometry(0.025,0.009,0.006),gold,0,0.043,0.078);
    }
    else if (type === 'ottoman_envoy')
    {
        const cloth = m('#d9cbb0'), trim=m('#8b3830');
        for (let i=0;i<3;i++)
        {
            const wrap=part(g,new THREE.TorusGeometry(0.077-i*0.008,0.024,7,18),cloth,0,i*0.026,0);
            wrap.rotation.x=Math.PI/2;
            wrap.rotation.y=(i-1)*0.13;
        }
        part(g,new THREE.SphereGeometry(0.061,12,8),trim,0,0.048,0).scale.y=0.75;
    }
    else if (type === 'saxon_merchant')
    {
        const felt=m('#453127'), band=m('#af874c',0.1);
        part(g,new THREE.CylinderGeometry(0.070,0.090,0.06,12),felt,0,0.024,0);
        part(g,new THREE.CylinderGeometry(0.111,0.111,0.013,12),felt,0,-0.006,0).scale.z=0.85;
        part(g,new THREE.CylinderGeometry(0.09,0.09,0.013,12),band,0,0.007,0);
    }
    else if (type === 'spy' || type === 'thief' || type === 'beggar')
    {
        const cloth=m(type==='spy'?'#222c31':type==='thief'?'#4b403d':'#76644c');
        // Open-face cowl: back and sides only, leaving the testimony and expression visible.
        const hood=part(g,new THREE.SphereGeometry(0.101,14,10,Math.PI/2,Math.PI,0,Math.PI*0.78),cloth,0,-0.026,0);
        hood.rotation.y=Math.PI/2;
        hood.scale.set(1.06,1.20,1.02);
        part(g,new THREE.TorusGeometry(0.083,0.009,5,16,Math.PI),cloth,0,-0.007,0.04).rotation.z=Math.PI;
    }
    else if (type === 'messenger')
    {
        const felt=m('#672624'), gold=m('#a9874b');
        part(g,new THREE.CylinderGeometry(0.072,0.085,0.052,12),felt,0,0.025,0);
        part(g,new THREE.CylinderGeometry(0.086,0.086,0.009,12),gold,0,0.003,0);
        part(g,new THREE.SphereGeometry(0.012,7,5),gold,0,0.025,0.084);
    }
    else return null;
    return g;
}
export function addRoleWardrobe (view)
{
    const type=view.prisoner.typeId;
    if (!cache.has(type)) cache.set(type,costume(type));
    const template=cache.get(type);
    if (!template || !view.body) return;
    let head=null;
    view.body.traverse(b=>{ if (b.isBone && /^(head|head01|head_01)$/i.test(b.name)) head=b; });
    if (!head) return;
    // Capture a rest-pose orientation and attach in head-local coordinates. The
    // ornament inherits the same animated head movement and the body scale.
    view.root.updateMatrixWorld(true);
    const anchor=new THREE.Group();
    const rotation=new THREE.Quaternion();
    head.getWorldQuaternion(rotation);
    anchor.quaternion.copy(rotation.invert());
    const height=view.body.scale.y;
    const ornament=template.clone(true);
    const headPosition=head.getWorldPosition(new THREE.Vector3());
    // Head bones in this rig sit near the skull base. Place the cap a small distance
    // above that joint, in the original upright character's coordinate space.
    const offset=new THREE.Vector3(0,0.075,0).applyQuaternion(anchor.quaternion);
    anchor.position.copy(offset);
    anchor.add(ornament);
    head.add(anchor);
}
