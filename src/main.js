// The starting point of the game. It creates the Phaser game and lists the scenes.
import Phaser from 'phaser';
import { TitleScene } from './scenes/TitleScene.js';
import { StoryScene } from './scenes/StoryScene.js';
import { DayScene } from './scenes/DayScene.js';
import { SunsetScene } from './scenes/SunsetScene.js';
import { EndScene } from './scenes/EndScene.js';
import palette from './data/palette.json';
import { startSound } from './sound/sound.js';
import { createWorld, placeWorld, renderWorld, world } from './three/world.js';
import { loadModels } from './three/models.js';
import { warmPictures } from './three/textures.js';

// The size of the game in game pixels. Every scene lays itself out inside this.
const GAME_WIDTH = 360;
const GAME_HEIGHT = 640;

const game = new Phaser.Game({
    type: Phaser.AUTO,           // use WebGL, or Canvas if the phone can't do WebGL
    parent: 'game',              // the <div id="game"> in index.html
    backgroundColor: palette.night,
    // See-through: the 3D world (src/three/world.js) is drawn on its own canvas underneath.
    transparent: true,

    // Pixel art settings: no smoothing, and every pixel lands on a whole screen pixel.
    pixelArt: true,
    roundPixels: true,

    // Up to 3 fingers at once (a swipe with each).
    input: { activePointers: 3 },

    scale: {
        width: GAME_WIDTH,       // the game is drawn at 360 x 640 (portrait)...
        height: GAME_HEIGHT,
        mode: Phaser.Scale.NONE, // ...then blown up by a whole number (see fitWholePixels below)
        autoCenter: Phaser.Scale.NO_CENTER
    },

    // The first scene in the list starts first.
    scene: [ TitleScene, StoryScene, DayScene, SunsetScene, EndScene ]
});

// Makes every game pixel exactly the same size on screen: a square of 1, 2, 3... real screen
// pixels, never a fraction. Phones have more real pixels than the browser admits to
// (devicePixelRatio, often 2 or 3), so the sum is done in real pixels.
// The canvas is then centred, and the dark page colour (#140C0C) shows around it.
function fitWholePixels ()
{
    const ratio = window.devicePixelRatio || 1;
    const parent = document.getElementById('game');

    // The room there is, in real screen pixels.
    const roomWidth = Math.floor(parent.clientWidth * ratio);
    const roomHeight = Math.floor(parent.clientHeight * ratio);

    // The biggest whole number that fits both ways (at least 1).
    const pixelSize = Math.max(1, Math.floor(Math.min(roomWidth / GAME_WIDTH, roomHeight / GAME_HEIGHT)));

    // Phaser's zoom is measured in browser pixels, so divide by the ratio.
    const zoom = pixelSize / ratio;

    if (game.scale.zoom !== zoom)
    {
        game.scale.setZoom(zoom);
    }

    // Centre it. The gaps are worked out in whole real pixels too, so the canvas
    // starts exactly on a real pixel and no row or column comes out a different size.
    const gapLeft = Math.max(0, Math.floor((roomWidth - GAME_WIDTH * pixelSize) / 2));
    const gapTop = Math.max(0, Math.floor((roomHeight - GAME_HEIGHT * pixelSize) / 2));
    game.canvas.style.marginLeft = `${gapLeft / ratio}px`;
    game.canvas.style.marginTop = `${gapTop / ratio}px`;

    // The 3D canvas sits exactly under the game, the same size on screen.
    placeWorld(gapLeft / ratio, gapTop / ratio, GAME_WIDTH * pixelSize / ratio, GAME_HEIGHT * pixelSize / ratio);

    // Tell Phaser where the canvas now sits, so taps land on the right spot.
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
    window.addEventListener('load', () =>
    {
        navigator.serviceWorker.register('./sw.js');
    });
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
