// Shared court typography and ornamental panels. Phaser renders native canvas text into
// its own layer, independent of the deliberately low-resolution 3D background.
import { toNumber } from './colors.js';
import palette from '../data/palette.json';

export const ink = { gold: '#d6b477', dim: '#937649', ivory: '#f4e5c8', muted: '#c0ab8b', wine: '#54211e', dark: '#1b1110', paper: '#e5cf9f' };

export function royalText (scene, x, y, label, options = {})
{
    const { size = 20, minSize = 12, maxWidth = 318, color = ink.ivory, bold = true, serif = true } = options;
    const text = scene.add.text(Math.round(x), Math.round(y), label, {
        fontFamily: serif ? 'Georgia, Times New Roman, serif' : 'Arial, sans-serif',
        fontSize: size + 'px', fontStyle: bold ? 'bold' : 'normal', color,
        align: 'center', resolution: 2
    }).setOrigin(0.5);
    let px = size;
    while (text.width > maxWidth && px > minSize) text.setFontSize(--px);
    if (text.width > maxWidth) text.setScale(maxWidth / text.width);
    return text;
}

export function royalParagraph (scene, x, y, label, options = {})
{
    const { size = 18, maxWidth = 284, color = ink.ivory, bold = false, serif = true, lineSpacing = 5 } = options;
    return scene.add.text(x, y, label, {
        fontFamily: serif ? 'Georgia, Times New Roman, serif' : 'Arial, sans-serif',
        fontSize: size + 'px', fontStyle: bold ? 'bold' : 'normal', color, align: 'center',
        lineSpacing, wordWrap: { width: maxWidth, useAdvancedWrap: true }, resolution: 2
    }).setOrigin(0.5, 0);
}

// Framed walnut/crimson panels with restrained brass inlay, no external texture dependency.
export function royalPanel (scene, x, y, width, height, { fill = ink.dark, border = ink.dim, alpha = 0.96, corners = true } = {})
{
    const backing = scene.add.rectangle(0, 2, width + 4, height + 4, 0x080505, 0.6);
    const body = scene.add.rectangle(0, 0, width, height, toNumber(fill), alpha).setStrokeStyle(1, toNumber(border));
    const inner = scene.add.rectangle(0, 0, width - 8, height - 8, 0, 0).setStrokeStyle(1, toNumber(border), 0.45);
    const parts = [backing, body, inner];
    if (corners)
    {
        for (const sx of [-1, 1]) for (const sy of [-1, 1])
            parts.push(scene.add.rectangle(sx * (width / 2 - 5), sy * (height / 2 - 5), 4, 4, toNumber(ink.gold)).setAngle(45));
    }
    return scene.add.container(x, y, parts);
}
