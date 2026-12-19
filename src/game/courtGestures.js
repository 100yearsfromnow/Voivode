// Timing and motion curves for visual-only gestures. No changes to judgement rules.
const timings = { condemn: 0.46, spare: 0.52, tribute: 0.48, drink: 0.74, clang: 0.32 };
export function courtGesture (kind, x = 180)
{
    if (!(kind in timings)) return null;
    return { kind, x: Math.max(0, Math.min(360, x)), time: 0, duration: timings[kind] };
}
export function gesturePose (gesture, left)
{
    const none = { reach: 0, lift: 0, inward: 0, curl: 0, roll: 0 };
    if (!gesture || gesture.time >= gesture.duration) return none;
    const p = Math.max(0, gesture.time / gesture.duration);
    const peak = Math.sin(Math.PI * p);
    const snap = Math.sin(Math.PI * Math.min(1, p * 1.45));
    if (!gestureUses(gesture, left)) return none;
    switch (gesture.kind)
    {
        case 'condemn': return { reach: snap, lift: 52 * snap, inward: 18 * snap, curl: -0.18 * peak, roll: -0.10 * peak };
        case 'spare': return { reach: 0.55 * peak, lift: 19 * peak, inward: -24 * peak, curl: -0.19 * peak, roll: 0.32 * peak };
        case 'tribute': return { reach: 0.60 * peak, lift: 16 * peak, inward: 25 * peak, curl: 0.32 * peak, roll: 0.15 * peak };
        case 'drink': return { reach: 0.7 * peak, lift: 45 * peak, inward: 42 * peak, curl: 0.36 * peak, roll: 0.18 * peak };
        case 'clang': return { reach: 0.35 * snap, lift: 16 * snap, inward: 8 * snap, curl: 0.22 * peak, roll: -0.15 * peak };
        default: return none;
    }
}

// Which hand a gesture moves: the drink takes both, anything else the hand on the side
// of the prisoner (left of the middle: the left hand).
export function gestureUses (gesture, left)
{
    return gesture.kind === 'drink' || (gesture.x < 180 ? left : !left);
}
