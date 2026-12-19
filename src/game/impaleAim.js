// Where the stake goes. The camera is on the positive-Z side of the court.
// The stake comes up out of the floor under his pelvis, runs up through his body and bursts
// out of his mouth, its point sticking out 'tipOut' beyond. It is aimed from his drawn body
// (posedShape in src/three/models.js), never from Tripo's bones, which sit away from the mesh.
//   root   where he stands (his feet)
//   shape  { pelvis, neck, mouth }: where those are, measured from his feet in the impaled pose
import * as THREE from 'three';
export function impaleAim (root, shape, settings)
{
    const { pelvis, mouth, neck } = shape;
    // In at the bottom of his pelvis, straight below it (between his legs), under the floor line.
    const entry = new THREE.Vector3(root.x + pelvis.x, root.y - settings.entryDrop, root.z + pelvis.z - settings.entryBack);
    // Up the middle of him, through his neck, to his mouth's height: his head is then thrown
    // back onto the point (impale3d.js), so it comes out of his open mouth, never in front of him.
    const exit = new THREE.Vector3(root.x + mouth.x, root.y + mouth.y, root.z + neck.z + settings.mouthForward);
    const direction = exit.clone().sub(entry);
    const length = direction.length();
    direction.normalize();
    const tip = exit.clone().addScaledVector(direction, settings.tipOut);
    return { entry, exit, direction, length, tip, stakeEnd: length + settings.tipOut - settings.stakeLength };
}
