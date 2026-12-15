// Each touch issues at most one verdict. The final release position is also checked
// so a quick flick is not lost when a mobile browser coalesces pointer-move events.
import Phaser from 'phaser';
import { classifySwipe } from '../../game/gestures.js';
import { fire } from '../../game/gameEvents.js';
import { LAYOUT } from './layout.js';

export function listenForSwipes (scene, onUp, onAside, onTouch)
{
    const starts = new Map();
    const input = scene.input;
    const E = Phaser.Input.Events;
    const c = LAYOUT.chalice;

    const down = (pointer) =>
    {
        // The full chalice is a dedicated tap control, never a judgement gesture.
        const cup = Math.abs(pointer.x - c.x) <= c.tap.width / 2
            && pointer.y >= c.bottom - c.tap.height && pointer.y <= c.bottom;
        if (cup) return;
        starts.set(pointer.id, { x: pointer.x, y: pointer.y, done: false });
        onTouch(true);
    };
    const commit = (pointer) =>
    {
        const start = starts.get(pointer.id);
        if (!start || start.done || scene.day.over) return;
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
    const lift = (pointer) =>
    {
        commit(pointer);
        starts.delete(pointer.id);
        onTouch(starts.size > 0);
    };
    const cancel = (pointer) =>
    {
        starts.delete(pointer.id);
        onTouch(starts.size > 0);
    };
    const reset = () =>
    {
        starts.clear();
        onTouch(false);
    };

    // main.js already allocates the three touch pointers. Never allocate more each day.
    input.on(E.POINTER_DOWN, down);
    input.on(E.POINTER_MOVE, move);
    input.on(E.POINTER_UP, lift);
    input.on(E.POINTER_UP_OUTSIDE, cancel);
    scene.game.events.on(Phaser.Core.Events.BLUR, reset);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
    {
        starts.clear();
        input.off(E.POINTER_DOWN, down);
        input.off(E.POINTER_MOVE, move);
        input.off(E.POINTER_UP, lift);
        input.off(E.POINTER_UP_OUTSIDE, cancel);
        scene.game.events.off(Phaser.Core.Events.BLUR, reset);
    });
}
