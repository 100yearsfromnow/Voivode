// Vite settings for Voivode.
// Vite is the tool that runs the game locally (npm run dev) and
// packs it into the "dist" folder for the website (npm run build).
import { defineConfig } from 'vite';
import { readFileSync, existsSync } from 'node:fs';

// The art pictures made by `npm run art`, listed in src/data/art.json.
const ART_FILES = Object.keys(JSON.parse(readFileSync('src/data/art.json', 'utf8')).images)
    .map((name) => `assets/${name}.png`);

// The 3D models in public/models, as listed in src/data/cast.json "models".
const MODELS = JSON.parse(readFileSync('src/data/cast.json', 'utf8')).models;
const MODEL_FILES = [ ...MODELS.characters, ...MODELS.props, ...(MODELS.heroes ?? []) ].map((name) => `${MODELS.folder}/${name}.glb`);

// Files in the "public" folder that the offline cache should also keep.
const PUBLIC_FILES = [
    'manifest.webmanifest',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/apple-touch-icon.png',
    ...ART_FILES,
    ...MODEL_FILES,
    ...[...MODELS.characters,'janissary',...["window","throne","pillar","banner","candelabra","brazier","cage","sconce","chains"]].map(n=>`models/lod/${n}.glb`).filter(n=>existsSync('public/'+n)),
    ...(existsSync('public/models/janissary.glb')?['models/janissary.glb']:[]),
    'fonts/Cinzel.ttf',
    ...['royal','court','dragon','elegy'].map(name => `audio/score/${name}.mp3`)
];

// A tiny home-made plugin: after building, it writes sw.js (the service worker)
// with the exact list of game files, so the game can be played offline.
function serviceWorkerPlugin ()
{
    return {
        name: 'voivode-service-worker',
        apply: 'build',
        generateBundle (options, bundle)
        {
            const files = [ './', ...PUBLIC_FILES, ...Object.keys(bundle) ];
            const template = readFileSync('src/pwa/sw.js', 'utf8');

            this.emitFile({
                type: 'asset',
                fileName: 'sw.js',
                source: template
                    .replace('__VERSION__', String(Date.now()))
                    .replace('__FILES__', JSON.stringify(files))
            });
        }
    };
}

export default defineConfig({
    // './' makes every link relative, so the game loads from any web address
    // (for example https://100yearsfromnow.github.io/Voivode/ or a test folder).
    base: './',
    plugins: [ serviceWorkerPlugin() ],
    build: {
        manifest: true,
        rollupOptions: {
            output: {
                manualChunks(id){
                    const path=id.replaceAll('\\\\','/');
                    if(path.includes('/node_modules/phaser/'))return 'phaser';
                    if(path.includes('/node_modules/three/'))return 'three';
                }
            }
        },
        chunkSizeWarningLimit: 1000
    }
});
