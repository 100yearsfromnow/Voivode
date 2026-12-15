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
