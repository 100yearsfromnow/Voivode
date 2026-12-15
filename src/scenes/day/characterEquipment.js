// Small role-specific 3D props with shared geometry and materials. These do not change
// hitboxes or outcomes. Keep the face and the prisoner's shout readable.
import * as THREE from 'three';
import looks from '../../data/characterLooks.json';

const E = looks.equipment;
const templates = new Map();
const material = (color, metalness = 0) => new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.75 });
function add (group, geometry, mat, position, rotation = [0, 0, 0])
{
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.fromArray(position);
    mesh.rotation.fromArray(rotation);
    group.add(mesh);
    return mesh;
}
function shield ()
{
    const p = E.shield;
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(-p.width / 2, p.height * 0.35);
    shape.lineTo(p.width / 2, p.height * 0.35);
    shape.lineTo(p.width * 0.46, -p.height * 0.1);
    shape.quadraticCurveTo(p.width * 0.35, -p.height * 0.34, 0, -p.height * 0.5);
    shape.quadraticCurveTo(-p.width * 0.35, -p.height * 0.34, -p.width * 0.46, -p.height * 0.1);
    shape.closePath();
    add(g, new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false }), material(p.rim, 0.25), [0, 0, 0]);
    const wood = add(g, new THREE.ShapeGeometry(shape, 4), material(p.wood), [0, 0, 0.028]);
    wood.scale.set(0.84, 0.84, 1);
    add(g, new THREE.SphereGeometry(0.042, 8, 5), material(p.boss, 0.35), [0, 0, 0.042]).scale.z = 0.45;
    g.position.fromArray(p.at);
    g.rotation.z = -0.15;
    return g;
}
function pennant ()
{
    const p = E.pennant;
    const g = new THREE.Group();
    const brass = material(p.gold, 0.2);
    add(g, new THREE.CylinderGeometry(0.012, 0.014, p.height, 6), material(p.pole), [0, p.height / 2, 0]);
    add(g, new THREE.ConeGeometry(0.025, 0.075, 6), brass, [0, p.height + 0.025, 0]);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.22, -0.02);
    shape.lineTo(0.16, -0.13);
    shape.lineTo(0.22, -0.23);
    shape.lineTo(0, -0.25);
    shape.closePath();
    const cloth = material(p.cloth);
    cloth.side = THREE.DoubleSide;
    add(g, new THREE.ShapeGeometry(shape), cloth, [0.01, p.height - 0.1, 0]);
    add(g, new THREE.BoxGeometry(0.09, 0.018, 0.007), brass, [0.09, p.height - 0.23, 0.008]);
    add(g, new THREE.BoxGeometry(0.018, 0.11, 0.007), brass, [0.09, p.height - 0.23, 0.008]);
    g.position.fromArray(p.at);
    return g;
}
function purse ()
{
    const g = new THREE.Group();
    const leather = material(E.purse.leather);
    const cord = material(E.purse.cord, 0.15);
    add(g, new THREE.SphereGeometry(0.105, 8, 6), leather, [0, 0, 0]).scale.set(1, 0.82, 0.78);
    add(g, new THREE.CylinderGeometry(0.052, 0.038, 0.07, 8), leather, [0, 0.078, 0]);
    add(g, new THREE.TorusGeometry(0.045, 0.009, 4, 8), cord, [0, 0.065, 0], [Math.PI / 2, 0, 0]);
    return g;
}
export function roleEquipment (name)
{
    const factories = { shield, pennant, purse };
    if (!factories[name]) return null;
    if (!templates.has(name)) templates.set(name, factories[name]());
    return templates.get(name).clone(true);
}
