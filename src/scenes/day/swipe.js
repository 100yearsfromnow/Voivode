// Each touch issues at most one verdict. The final release position is also checked
// so a quick flick is not lost when a mobile browser coalesces pointer-move events.
import Phaser from 'phaser';
import { classifySwipe, chaliceContains, tapTracker } from '../../game/gestures.js';
import { fire } from '../../game/gameEvents.js';
import { LAYOUT } from './layout.js';

const onChalice = (x, y) => chaliceContains(LAYOUT.chalice, x, y);
const primaryPress = (pointer) => pointer.wasTouch || pointer.button === 0;

// Both input paths use exactly the same cancellation and lifecycle events.
function listen (scene, { down, move, up, outside, reset })
{
    const input = scene.input, E = Phaser.Input.Events;
    const gameEvents = scene.game.events, C = Phaser.Core.Events;
    input.on(E.POINTER_DOWN, down);
    input.on(E.POINTER_MOVE, move);
    input.on(E.POINTER_UP, up);
    input.on(E.POINTER_UP_OUTSIDE, outside);
    gameEvents.on(C.BLUR, reset);
    gameEvents.on(C.HIDDEN, reset);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
    {
        reset();
        input.off(E.POINTER_DOWN, down);
        input.off(E.POINTER_MOVE, move);
        input.off(E.POINTER_UP, up);
        input.off(E.POINTER_UP_OUTSIDE, outside);
        gameEvents.off(C.BLUR, reset);
        gameEvents.off(C.HIDDEN, reset);
    });
}

// The chalice is a dedicated tap control; a drag or OS-cancelled touch must
// never drink it, even when the cup was already full at touch-down.
export function listenForChaliceTap (scene, onDrink)
{
    const taps = tapTracker(onChalice);
    const ready = () => scene.run.chalice >= 1 && !scene.day?.over && !(scene.day?.frenzyLeft > 0);
    listen(scene, {
        down(pointer) { if (primaryPress(pointer)) taps.down(pointer, ready()); },
        move(pointer) { if (pointer.isDown) taps.move(pointer); },
        up(pointer) { if (primaryPress(pointer) && taps.up(pointer) && ready()) onDrink(); },
        outside: taps.cancel,
        reset: taps.reset
    });
}

export function listenForSwipes (scene, onUp, onAside, onTouch)
{
    const starts = new Map();
    const down = (pointer) =>
    {
        if (!primaryPress(pointer) || pointer.wasCanceled || starts.has(pointer.id)
            || onChalice(pointer.x, pointer.y)) return;
        starts.set(pointer.id, { x: pointer.x, y: pointer.y, done: false });
        onTouch(true);
    };
    const commit = (pointer) =>
    {
        const start = starts.get(pointer.id);
        if (!start || start.done || pointer.wasCanceled || scene.day.over) return;
        const direction = classifySwipe(pointer.x - start.x, pointer.y - start.y);
        if (!direction) return;
        start.done = true;
        if (direction === 'up')
        {
            fire(scene, 'swipe', { direction });
            onUp(start.x);
        }
        else
        {
            fire(scene, 'swipeAside');
            onAside(start.x, direction === 'right' ? 1 : -1);
        }
    };
    const move = (pointer) => { if (pointer.isDown) commit(pointer); };
    const cancel = (pointer) =>
    {
        starts.delete(pointer.id);
        onTouch(starts.size > 0);
    };
    const lift = (pointer) =>
    {
        // Phaser sends TOUCH_CANCEL through POINTER_UP, too. Its last location
        // can be far from the start; the cancelled motion must not judge anyone.
        if (!primaryPress(pointer)) return;
        if (!pointer.wasCanceled) commit(pointer);
        cancel(pointer);
    };
    const reset = () =>
    {
        starts.clear();
        onTouch(false);
    };
    // main.js already allocates the three touch pointers; no new allocation here.
    listen(scene, { down, move, up: lift, outside: cancel, reset });
}
