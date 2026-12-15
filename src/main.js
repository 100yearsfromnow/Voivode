// The starting point of the game. It creates the Phaser game and lists the scenes.
import Phaser from 'phaser';
import { TitleScene } from './scenes/TitleScene.js';
import { StoryScene } from './scenes/StoryScene.js';
import { DayScene } from './scenes/DayScene.js';
import { SunsetScene } from './scenes/SunsetScene.js';
import { EndScene } from './scenes/EndScene.js';
import { TrophyScene } from './scenes/TrophyScene.js';
import palette from './data/palette.json';
import { startSound } from './sound/sound.js';
import { createWorld, placeWorld, renderWorld, world } from './three/world.js';
import { loadModels } from './three/models.js';
import { warmPictures } from './three/textures.js';

// The size of the game in game pixels. Every scene lays itself out inside this.
const GAME_WIDTH = 360;
const GAME_HEIGHT = 640;

async function boot ()
{
    try {
        const face = new FontFace('Cinzel', `url(${import.meta.env.BASE_URL}fonts/Cinzel.ttf)`, {weight:'400 900'});
        document.fonts.add(await face.load());
    } catch (_) { /* Local font unavailable: Georgia fallback. */ }
const game = new Phaser.Game({
    type: Phaser.AUTO,           // use WebGL, or Canvas if the phone can't do WebGL
    parent: 'game',              // the <div id="game"> in index.html
    backgroundColor: palette.night,
    // See-through: the 3D world (src/three/world.js) is drawn on its own canvas underneath.
    transparent: true,

    // Pixel art settings: no smoothing, and every pixel lands on a whole screen pixel.
    pixelArt: false,
    antialias: true,
    roundPixels: false,

    // Up to 3 fingers at once (a swipe with each).
    input: { activePointers: 3 },

    scale: {
        width: GAME_WIDTH,       // the game is drawn at 360 x 640 (portrait)...
        height: GAME_HEIGHT,
        mode: Phaser.Scale.NONE, // ...then blown up by a whole number (see fitWholePixels below)
        autoCenter: Phaser.Scale.NO_CENTER
    },

    // The first scene in the list starts first.
    scene: [ TitleScene, StoryScene, DayScene, SunsetScene, EndScene, TrophyScene ]
});

// Makes every game pixel exactly the same size on screen: a square of 1, 2, 3... real screen
// pixels, never a fraction. Phones have more real pixels than the browser admits to
// (devicePixelRatio, often 2 or 3), so the sum is done in real pixels.
// The canvas is then centred, and the dark page colour (#140C0C) shows around it.
function fitWholePixels ()
{
    const parent = document.getElementById('game');
    const zoom = Math.min(parent.clientWidth / GAME_WIDTH, parent.clientHeight / GAME_HEIGHT);
    if (!(zoom > 0)) return;
    const width = GAME_WIDTH * zoom;
    const height = GAME_HEIGHT * zoom;
    const left = (parent.clientWidth - width) / 2;
    const top = (parent.clientHeight - height) / 2;
    if (game.scale.zoom !== zoom) game.scale.setZoom(zoom);
    // Both layers share the same absolute origin. Margins on a relative canvas can
    // collapse into the container, visibly offsetting the 3D layer on iOS.
    Object.assign(game.canvas.style, { position: 'absolute', left: left + 'px', top: top + 'px', margin: '0', width: width + 'px', height: height + 'px', imageRendering: 'auto' });
    placeWorld(left, top, width, height);
    game.scale.updateBounds();
}

// The 3D world: its canvas goes under Phaser's, and the models start loading at once, so
// they are in long before the first day. After each Phaser frame the 3D world draws too,
// following the shake and turn of the top scene's camera.
createWorld(document.getElementById('game'));
loadModels();
warmPictures();
game.events.on(Phaser.Core.Events.POST_RENDER, () =>
{
    const top = game.scene.getScenes(true)[0];
    renderWorld(top ? top.cameras.main : null, game.loop.delta);
});

// Fit once the game has started, and again whenever the window changes size (turning the
// phone, resizing the browser, zooming the page, moving to another screen).
game.events.once(Phaser.Core.Events.READY, fitWholePixels);

// Sound: every game event plays its effects from now on (src/sound/sound.js).
game.events.once(Phaser.Core.Events.READY, () => startSound(game));
window.addEventListener('resize', fitWholePixels);

// Register the service worker (src/pwa/sw.js) so the game works offline.
// Only on the built website: while developing it would just get in the way.
if ('serviceWorker' in navigator && import.meta.env.PROD)
{
    const register = () => navigator.serviceWorker.register('./sw.js').catch(console.warn);
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
}

// While developing (npm run dev), let the browser console reach the game: handy for testing.
// For example: game.scene.getScene('Day').run.stage = 4
if (import.meta.env.DEV)
{
    window.game = game;
    window.world = world;   // the 3D world (src/three/world.js)
}

// When you edit code during `npm run dev`, throw away the old game before the new one starts.
if (import.meta.hot)
{
    import.meta.hot.dispose(() => game.destroy(true));
}

}
boot();
