// Pure gesture classification, shared by the mobile input handler and regression tests.
import feel from '../data/feel.json';

export function classifySwipe (dx, dy, settings = feel.swipe)
{
    const x = Math.abs(dx);
    const y = Math.abs(dy);
    const { distance, axisBias, diagonalDistance } = settings;

    // Ignore a short wobble. A clear direction commits immediately.
    if (-dy >= distance && -dy >= x * axisBias) return 'up';
    if (x >= distance && x >= y * axisBias) return dx > 0 ? 'right' : 'left';

    // Wait for a little more movement on a diagonal to prevent accidental verdicts.
    if (Math.max(x, y) < diagonalDistance) return null;
    if (dy < 0 && y >= x) return 'up';
    if (x > y) return dx > 0 ? 'right' : 'left';
    return null;
}


// The chalice uses the same game-pixel hit area on touch and mouse.
export function chaliceContains (cup, x, y)
{
    return Math.abs(x - cup.x) <= cup.tap.width / 2
        && y >= cup.bottom - cup.tap.height && y <= cup.bottom;
}

// A tap must start and end on its control, without drifting beyond the slop
// or out of the control. Store each finger separately so two fingers cannot
// combine into one tap, and cancelling never counts as releasing.
export function tapTracker (contains, distance = feel.swipe.tapDistance)
{
    const starts = new Map();
    const valid = (pointer) =>
    {
        const start = starts.get(pointer.id);
        return Boolean(start && !pointer.wasCanceled && contains(pointer.x, pointer.y)
            && Math.hypot(pointer.x - start.x, pointer.y - start.y) <= distance);
    };
    return {
        down(pointer, enabled)
        {
            starts.delete(pointer.id);
            if (enabled && !pointer.wasCanceled && contains(pointer.x, pointer.y))
                starts.set(pointer.id, { x: pointer.x, y: pointer.y });
        },
        move(pointer) { if (!valid(pointer)) starts.delete(pointer.id); },
        up(pointer)
        {
            const accepted = valid(pointer);
            starts.delete(pointer.id);
            return accepted;
        },
        cancel(pointer) { starts.delete(pointer.id); },
        reset() { starts.clear(); }
    };
}
