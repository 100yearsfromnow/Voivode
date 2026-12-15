// Shared royal menu buttons: generous hit targets and a tactile pressed state.
import Phaser from 'phaser';
import { fire } from '../game/gameEvents.js';
import { royalPanel, royalText, ink } from './royalUI.js';

export function addButton (scene, x, y, label, onTap, size = 3, options = {})
{
    const primary = options.primary ?? size >= 3;
    const width = options.width ?? (primary ? 264 : Math.max(84, Math.min(306, label.length * 9 + 28)));
    const height = options.height ?? (primary ? 52 : 44);
    const panel = royalPanel(scene, 0, 0, width, height, { fill: primary ? ink.wine : ink.dark, border: primary ? ink.gold : ink.dim });
    const text = royalText(scene, 0, 0, label, { size: primary ? 21 : 14, maxWidth: width - 24, color: primary ? ink.ivory : ink.gold });
    const hit = scene.add.zone(0, 0, width, height).setInteractive({ useHandCursor: true });
    const button = scene.add.container(x, y, [panel, text, hit]);
    hit.on('pointerover', () => panel.setAlpha(0.88));
    hit.on('pointerout', () => { panel.setAlpha(1); button.setScale(1); });
    hit.on('pointerdown', () => button.setScale(0.98));
    hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (...args) =>
    {
        button.setScale(1);
        panel.setAlpha(1);
        onTap(...args);
        fire(scene, 'click');
    });
    return button;
}

// Existing call sites keep their signature, but use the same royal design.
export function addPlaqueButton (scene, x, y, picture, label, onTap, size = 3, textDrop = 6)
{
    return addButton(scene, x, y, label, onTap, size, { primary: true, width: 264 });
}
