# Voivode

Voivode is a portrait pixel-art roguelike where you play Vlad III, judging prisoners by day and holding off sieges with a forest of stakes.

## Rules

- **One feature per session.** Finish, test and ship one thing at a time.
- **All game content lives in JSON files in `src/data`.** Prisoners, combos, relics and armies go there, never hard-coded in scenes. Code reads the JSON; designers edit the JSON.
- **No smoothing or anti-aliasing anywhere.** Keep `pixelArt: true` and `roundPixels: true`. Text uses the pixel font in `src/ui/pixelFont.js`, not browser fonts. Scale art by whole numbers only. No blur, glow or smooth filters.
- **Palette.** Use only these colours (also in `src/data/palette.json`):
  `#140C0C` `#3B2418` `#6B3E26` `#8C1C1C` `#C0281E` `#E0782C` `#F2B84B` `#C9962E` `#E8D9B5` `#1E2A4A` `#4A3A6A` `#1A1A1F`
- **Keep code simple and commented for a beginner.** Short functions, plain names, a comment saying what each part does and why.

## Tech

- Phaser 4 + Vite, plain JavaScript (no TypeScript).
- Before writing Phaser code, read the skill files in `node_modules/phaser/skills` (start with `phaser4-core/SKILL.md`). Phaser 4 differs from Phaser 3.
- Canvas is 270x480 portrait, scaled with `Phaser.Scale.FIT` and centred. Must work with touch in phone browsers.
- Vite `base` is `'./'` so the game loads from any path.
- Installable web app: `public/manifest.webmanifest`, icons in `public/icons`, service worker template in `src/pwa/sw.js` (the build fills in the file list; see `vite.config.js`).

## Layout

- `src/main.js`: game config and scene list
- `src/scenes/`: one file per scene
- `src/ui/`: shared helpers such as the pixel font
- `src/data/`: all game content as JSON
- `.github/workflows/deploy.yml`: builds and deploys to GitHub Pages on every push to `main`

## Commands

- `npm install` once, then `npm run dev` to play locally (open the address it prints; `--host` lets a phone on the same Wi-Fi open it too).
- `npm run build` makes the `dist` folder; `npm run preview` serves it.
