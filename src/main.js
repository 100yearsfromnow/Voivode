// The starting point of the game. It creates the Phaser game and lists the scenes.
import Phaser from 'phaser';
import { TitleScene } from './scenes/TitleScene.js';
import { StoryScene } from './scenes/StoryScene.js';
import { CourtScene } from './scenes/CourtScene.js';
import { SiegeScene } from './scenes/SiegeScene.js';
import palette from './data/palette.json';

const game = new Phaser.Game({
    type: Phaser.AUTO,           // use WebGL, or Canvas if the phone can't do WebGL
    parent: 'game',              // the <div id="game"> in index.html
    backgroundColor: palette.night,

    // Pixel art settings: no smoothing, and every pixel lands on a whole screen pixel.
    pixelArt: true,
    roundPixels: true,

    scale: {
        width: 270,              // the game is drawn at 270 x 480 (portrait)...
        height: 480,
        mode: Phaser.Scale.FIT,  // ...then stretched to fit the screen, keeping its shape
        autoCenter: Phaser.Scale.CENTER_BOTH
    },

    // The first scene in the list starts first.
    scene: [ TitleScene, StoryScene, CourtScene, SiegeScene ]
});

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
// For example: game.scene.start('Siege', { run: ..., verdicts: [...] })
if (import.meta.env.DEV)
{
    window.game = game;
}

// When you edit code during `npm run dev`, throw away the old game before the new one starts.
if (import.meta.hot)
{
    import.meta.hot.dispose(() => game.destroy(true));
}
