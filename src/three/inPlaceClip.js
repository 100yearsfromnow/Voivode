import * as THREE from 'three';
// Tripo locomotion clips contain Hip translation. The game already moves the
// character root; playing the same planar movement twice causes a rush forward
// and a snap back at the loop boundary. Preserve vertical motion (kneeling,
// standing and footfall) in the rig's actual coordinate system.
export function inPlaceClip(root,clip){
    root.updateMatrixWorld(true);
    const tracks=clip.tracks.map(source=>{
        const binding=THREE.PropertyBinding.parseTrackName(source.name);
        if(binding.propertyName!=='position'||!/(?:^|[:_])(?:hip|hips|pelvis|root|armature)$/i.test(binding.nodeName??''))return source;
        const node=THREE.PropertyBinding.findNode(root,binding.nodeName);
        if(!node)return source;
        const matrix=node.parent?.matrixWorld??new THREE.Matrix4();
        const linear=new THREE.Matrix3().setFromMatrix4(matrix),inverse=linear.clone().invert();
        const rest=node.position.clone(),v=new THREE.Vector3(),track=source.clone();
        const stride=track.values.length/track.times.length;
        if(stride!==3&&stride!==9)return source;
        for(let i=0;i<track.values.length;i+=3){
            const tangent=stride===9&&i%9!==3;
            v.fromArray(track.values,i);
            if(!tangent)v.sub(rest);
            v.applyMatrix3(linear);v.x=0;v.z=0;v.applyMatrix3(inverse);
            if(!tangent)v.add(rest);
            v.toArray(track.values,i);
        }
        // Preserve glTF cubic-spline interpolation when present.
        track.createInterpolant=source.createInterpolant;
        return track;
    });
    return new THREE.AnimationClip(clip.name,clip.duration,tracks,clip.blendMode);
}
