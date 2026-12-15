// Shared court typography and ornamental panels. Phaser renders native canvas text into
// its own layer, independent of the deliberately low-resolution 3D background.
import { toNumber } from './colors.js';
import palette from '../data/palette.json';

export const ink = { gold: '#d6b477', dim: '#937649', ivory: '#f4e5c8', muted: '#c0ab8b', wine: '#54211e', dark: '#1b1110', paper: '#e5cf9f' };

export function royalText (scene, x, y, label, options = {})
{
    const { size = 20, minSize = 12, maxWidth = 318, color = ink.ivory, bold = true, serif = true } = options;
    const text = scene.add.text(Math.round(x), Math.round(y), label, {
        fontFamily: serif ? 'Cinzel, Georgia, serif' : 'Arial, sans-serif',
        fontSize: size + 'px', fontStyle: bold ? 'bold' : 'normal', color,
        align: 'center', resolution: 4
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
        lineSpacing, wordWrap: { width: maxWidth, useAdvancedWrap: true }, resolution: 3
    }).setOrigin(0.5, 0);
}

// Render a high-density engraved relief texture. The directional highlights and
// dark lower edges give the metal actual depth cues without a per-button GPU scene.
function plaqueTexture(scene,width,height,fill,border,corners)
{
    const key='relief-'+[width,height,fill,border,corners].join('-');
    if(scene.textures.exists(key))return key;
    const scale=3,texture=scene.textures.createCanvas(key,Math.ceil(width*scale),Math.ceil(height*scale));
    const ctx=texture.context;ctx.scale(scale,scale);
    const shape=(inset,cut)=>{ctx.beginPath();ctx.moveTo(inset+cut,inset);ctx.lineTo(width-inset-cut,inset);ctx.lineTo(width-inset,inset+cut);ctx.lineTo(width-inset,height-inset-cut);ctx.lineTo(width-inset-cut,height-inset);ctx.lineTo(inset+cut,height-inset);ctx.lineTo(inset,height-inset-cut);ctx.lineTo(inset,inset+cut);ctx.closePath();};
    const metal=ctx.createLinearGradient(0,0,0,height);metal.addColorStop(0,'#f5d99a');metal.addColorStop(.12,'#927145');metal.addColorStop(.48,border);metal.addColorStop(.83,'#3f2a1a');metal.addColorStop(1,'#b9935c');
    shape(0,8);ctx.fillStyle=metal;ctx.fill();
    shape(3,6);ctx.fillStyle='#1a1310';ctx.fill();
    shape(5,5);const face=ctx.createLinearGradient(0,0,width*.15,height);const paper=fill===ink.paper;face.addColorStop(0,paper?'#f4e2b7':'#49312b');face.addColorStop(.35,fill);face.addColorStop(1,paper?'#bda174':'#100c0c');ctx.fillStyle=face;ctx.fill();
    ctx.save();shape(6,5);ctx.clip();ctx.globalAlpha=.09;
    for(let i=0;i<width;i+=3){ctx.strokeStyle=i%2?'#c6a17b':'#000000';ctx.beginPath();ctx.moveTo(i,0);ctx.bezierCurveTo(i+3,height*.3,i-3,height*.7,i+2,height);ctx.stroke();}
    ctx.restore();
    shape(7,4);ctx.strokeStyle='#9b7850';ctx.lineWidth=.6;ctx.stroke();
    if(corners){for(const x of [10,width-10])for(const y of [10,height-10]){const gem=ctx.createRadialGradient(x-1,y-1,0,x,y,3);gem.addColorStop(0,'#f9e6b6');gem.addColorStop(.45,'#b28b50');gem.addColorStop(1,'#49301c');ctx.fillStyle=gem;ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();}}
    texture.refresh();return key;
}
export function royalPanel(scene,x,y,width,height,{fill=ink.dark,border=ink.dim,alpha=.96,corners=true}={})
{
    const shadow=scene.add.rectangle(0,3,width+3,height+3,0x080505,.65);
    const surface=scene.add.image(0,0,plaqueTexture(scene,width,height,fill,border,corners)).setDisplaySize(width,height).setAlpha(alpha);
    return scene.add.container(x,y,[shadow,surface]);
}
