// Swipes. A swipe counts the moment the finger has moved far enough (feel.json "swipe"):
// it never waits for the finger to lift, so the stake answers at once.
//   mostly up:       onUp(startX)
//   mostly sideways: onAside(startX, direction)   (-1 left, 1 right)
// Each finger makes at most one swipe until it lifts. Two fingers can swipe at once.
import Phaser from 'phaser';
import feel from '../../data/feel.json';
import { fire } from '../../game/gameEvents.js';

export function listenForSwipes (scene, onUp, onAside, onTouch)
{
    const starts = new Map();   // pointer id -> { x, y, done }

    scene.input.addPointer(2);

    scene.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer) =>
    {
        starts.set(pointer.id, { x: pointer.x, y: pointer.y, done: false });
        onTouch(true);
    });

    scene.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer) =>
    {
        const start = starts.get(pointer.id);

        if (!start || start.done || !pointer.isDown)
        {
            return;
        }

        const dx = pointer.x - start.x;
        const dy = pointer.y - start.y;
        const far = feel.swipe.distance;

        if (-dy >= far && -dy >= Math.abs(dx) * 0.8)
        {
            start.done = true;
            fire(scene, 'swipe', { direction: 'up' });
            onUp(start.x);
        }
        else if (Math.abs(dx) >= far && Math.abs(dx) > Math.abs(dy))
        {
            start.done = true;
            fire(scene, 'swipe', { direction: 'aside' });
            onAside(start.x, Math.sign(dx));
        }
    });

    const lift = (pointer) =>
    {
        starts.delete(pointer.id);
        onTouch(starts.size > 0);
    };

    scene.input.on(Phaser.Input.Events.POINTER_UP, lift);
    scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, lift);
}
