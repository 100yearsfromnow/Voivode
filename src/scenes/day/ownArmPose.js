// Posing Vlad's own arms (stage 1, cut from the Vlad model in courtHand3d.js) on the desk:
// the shoulder below the corner of the screen, a two-bone reach to the wrist, the palm
// flat, the fingers relaxed. `place` comes from handRest.js restPlace.
import * as THREE from 'three';
import juice from '../../data/juice.json';

const H = juice.hands;
const V = new THREE.Vector3();
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();
const Q = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const Q3 = new THREE.Quaternion();

// Rotate a joint so its child points at a world-space target, preserving the rig's
// original bind rotations rather than assuming that every joint starts at zero.
function aim (joint, child, target)
{
    joint.getWorldPosition(A);
    child.getWorldPosition(B);
    B.sub(A).normalize();
    C.copy(target).sub(A).normalize();
    Q.setFromUnitVectors(B, C);
    joint.getWorldQuaternion(Q2);
    Q.multiply(Q2);
    joint.parent.getWorldQuaternion(Q3).invert();
    joint.quaternion.copy(Q3.multiply(Q));
    joint.updateWorldMatrix(false, true);
}

// Turns the hand on its wrist: the fingers along `F` (forward along the desk) and the
// index finger on the inner side (`I`), so the palm lies flat on the wood.
function orientPalm (arm, F, I)
{
    const mid = arm.digits[1][0];
    arm.wrist.getWorldPosition(V);
    aim(arm.wrist, mid, V.clone().addScaledVector(F, 80));
    // Roll round the fingers' line until index-minus-little points across to I.
    arm.wrist.getWorldPosition(A);
    mid.getWorldPosition(B).sub(A).normalize();
    arm.digits[0][0].getWorldPosition(A);
    arm.digits[3][0].getWorldPosition(C);
    A.sub(C).addScaledVector(B, -A.dot(B)).normalize();
    C.copy(I).addScaledVector(B, -I.dot(B)).normalize();
    V.crossVectors(A, C);
    Q.setFromAxisAngle(B, Math.atan2(B.dot(V), A.dot(C)));
    arm.wrist.getWorldQuaternion(Q2);
    Q.multiply(Q2);
    arm.wrist.parent.getWorldQuaternion(Q3).invert();
    arm.wrist.quaternion.copy(Q3.multiply(Q));
    arm.wrist.updateWorldMatrix(false, true);
}

// Puts one arm where `place` says (handRest.js restPlace): the shoulder stays below the
// corner of the screen, the elbow bends out and down to it, the forearm lies low and the
// wrist comes to rest on the desk; the palm lies flat and the fingers relax onto the wood.
export function pose (arm, place)
{
    for (const [bone, rest] of arm.rest) bone.quaternion.copy(rest);
    arm.root.position.copy(arm.home);
    arm.root.updateMatrixWorld(true);

    // Two-bone reach: the elbow is where the upper arm and the forearm meet, bent towards
    // the outside of the screen and towards Vlad (so it stays out of view).
    const S = arm.shoulder.getWorldPosition(new THREE.Vector3());
    const to = place.wrist.clone().sub(S);
    const d = THREE.MathUtils.clamp(to.length(), Math.abs(arm.upper - arm.lower) + 1, arm.upper + arm.lower - 0.5);
    to.normalize();
    const pole = new THREE.Vector3((arm.left ? -1 : 1) * H.own.elbowPole[0], H.own.elbowPole[1], H.own.elbowPole[2]);
    pole.addScaledVector(to, -pole.dot(to)).normalize();
    const along = (arm.upper * arm.upper - arm.lower * arm.lower + d * d) / (2 * d);
    const elbowAt = S.clone().addScaledVector(to, along).addScaledVector(pole, Math.sqrt(Math.max(0, arm.upper * arm.upper - along * along)));
    aim(arm.shoulder, arm.elbow, elbowAt);
    aim(arm.elbow, arm.wrist, place.wrist);
    orientPalm(arm, place.F, place.I);

    // Bend each finger round the palm's width (F x N, the same for both hands), joint by
    // joint, and fan it out a little round N. Palm width supplies a consistent bend axis
    // even when the original Tripo finger bind rotations differ left and right.
    const width = new THREE.Vector3().crossVectors(place.F, place.N).normalize();
    arm.digits.forEach((chain, i) =>
    {
        chain.forEach((bone, j) =>
        {
            const share = j === 0 ? 1 : place.tipShare;
            bone.getWorldQuaternion(Q2);
            Q.setFromAxisAngle(width, -place.curl[i] * share);
            if (j === 0) Q.multiply(Q3.setFromAxisAngle(place.N, (arm.left ? -1 : 1) * place.spread[i]));
            Q.multiply(Q2);
            bone.parent.getWorldQuaternion(Q3).invert();
            bone.quaternion.copy(Q3.multiply(Q));
            bone.updateWorldMatrix(false, true);
        });
    });
}

// The knuckle and fingertip of each finger, for staying clear and for the shadow.
export function armBones (arm)
{
    return arm.digits.map((chain) =>
    {
        const knuckle = chain[0].getWorldPosition(new THREE.Vector3());
        const last = chain[2].getWorldPosition(new THREE.Vector3());
        // The tip is beyond the last joint, about as far as from the middle joint.
        return [ knuckle, last.clone().lerp(chain[1].getWorldPosition(new THREE.Vector3()), -1) ];
    });
}
