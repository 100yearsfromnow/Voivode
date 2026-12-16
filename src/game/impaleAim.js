// The camera is on the positive-Z side of the court. Aim through the body's
// root-based centreline, never through the offset Tripo bone transforms.
import * as THREE from 'three';
export function impaleAim(root, height, settings, side = 1)
{
    const entry = new THREE.Vector3(root.x-side*settings.shoulder*.3,root.y-settings.entryDrop,root.z-settings.entryBack);
    const exit = new THREE.Vector3(root.x+side*settings.shoulder,root.y+height*settings.exitHeight,root.z+settings.exitForward);
    const direction=exit.clone().sub(entry);
    const length=direction.length();
    direction.normalize();
    const tip=exit.clone().addScaledVector(direction,settings.tipOut);
    return {entry,exit,direction,length,tip,stakeEnd:length+settings.tipOut-settings.stakeLength};
}
