# Voivode

Voivode is a portrait pixel-art roguelike where you play Vlad III, judging prisoners by day and holding off sieges with a forest of stakes.

## Rules

- **One feature per session.** Finish, test and ship one thing at a time.
- **All game content lives in JSON files in `src/data`.** Prisoners, combos, relics and armies go there, never hard-coded in scenes. Code reads the JSON; designers edit the JSON.
- **No smoothing or anti-aliasing anywhere.** Keep `pixelArt: true` and `roundPixels: true`. Text uses the pixel font in `src/ui/pixelFont.js`, not browser fonts. Scale art by whole numbers only. No blur, glow or smooth filters.
- **Colours.** Interface colours (boxes, text, bars, seals, blood) come from `src/data/palette.json`, read by name such as `palette.gold`. Never type a hex colour into code; use `toNumber` from `src/ui/colors.js` to turn a palette colour into the number Phaser shapes want. Art images may use a larger art palette.
- **Keep code simple and commented for a beginner.** Short functions, plain names, a comment saying what each part does and why.

## The game as it is now

A reign is a run of days. Each day has two parts, then the next day begins.

- **Story cards** (`StoryScene`, `src/data/story.json`) open every new reign, including after RESTART.
- **Dawn cards**: a new decree (one more each day until all 8 are in force), NEWS of spared prisoners coming back (consequences), and tonight's army with its STRENGTH.
- **Court, by day** (`CourtScene`). A **day clock** (sun bar) runs for `dayLengthSeconds` (90) and only moves while a prisoner is at the desk. Prisoners keep coming until sunset. Drag a wax seal onto the warrant:
  - **SPARE** (red): +1 loyalty, and the prisoner goes in the ledger and may come back.
  - **IMPALE** (black): a stake on the hill; impaling an innocent costs 2 loyalty.
  - **JAIL** (dusk wax with iron bars): no stake, no loyalty change, never comes back; 2 cells a day.
  - At **sunset** the prisoner at the desk is sent away; this counts as sparing them.
  - **QUESTION** costs 8 seconds of daylight, once per prisoner; a guilty answer has a slip in it.
  - **Evidence**: a guilty prisoner carries exactly one card that breaks a decree in force (`src/data/decrees.json`). The **RULEBOOK** lists the decrees in force. The sun keeps moving while reading.
  - **Verdict animations** (`src/effects/verdictAnimations.js`) play in the prisoner box: walk in, walk off, impale, jail. Impaling also sprays blood on the desk (`src/effects/blood.js`, gore setting on the title screen).
  - Day 1 shows short **hints** (`src/data/hints.json`).
- **Siege, by night** (`SiegeScene`). Each stake scores Chips (fresh stakes full, older ones less), combos from the day's verdicts (`src/data/combos.json`) add Chips or Mult, and the score must beat the army's STRENGTH (`src/data/armies.json`). Win: choose one of 3 **relics** (`src/data/relics.json`, worn as 5 rings). Lose, or loyalty reaches 0: the reign ends.
- **Consequences** (`src/consequences/consequences.js`, `src/data/consequences.json`): spared prisoners may return at a later dawn to betray or repay you.
- **Debug menu** (`src/debug/debugMenu.js`, `src/data/debug.json`): triple-tap the top-left corner of the court. Jump to a day, change loyalty, show guilt, turn animations off, give or take relics, fire an EVENT, skip to sunset. Set `enabled` to false for players.
- Player words: the code says boyar and Resolve, the player sees **Noble** and **STRENGTH**.

## Tech

- Phaser 4 + Vite, plain JavaScript (no TypeScript).
- Before writing Phaser code, read the skill files in `node_modules/phaser/skills` (start with `phaser4-core/SKILL.md`). Phaser 4 differs from Phaser 3.
- Canvas is 360x640 portrait (`GAME_WIDTH` / `GAME_HEIGHT` in `src/main.js`). It is blown up by the biggest whole number that fits the screen in real device pixels (`devicePixelRatio`), so every game pixel is the same size, and centred on `#140C0C` (see `fitWholePixels` in `src/main.js`). Must work with touch in phone browsers.
- Lay screens out in 360x640 game pixels; the centre is (180, 320). Pixel font sizes are whole numbers: size 1 for small text, 3 for headings and buttons.
- Vite `base` is `'./'` so the game loads from any path.
- Installable web app: `public/manifest.webmanifest`, icons in `public/icons`, service worker template in `src/pwa/sw.js` (the build fills in the file list; see `vite.config.js`).

## Layout

- `src/main.js`: game config and scene list
- `src/scenes/`: one file per scene. A scene connects its pieces; the pieces live in a folder named after it:
  - `src/scenes/court/`: `layout.js` (positions and draw order), `hillStrip.js`, `dayClock.js`, `prisonerPanel.js`, `evidenceCards.js`, `seals.js` (warrant, wax pots, dragging), `courtBlood.js`, `rulebook.js`, `question.js`, `rings.js`, `verdicts.js`, `dawnCards.js`
  - `src/scenes/siege/`: `layout.js`, `scoreBoard.js`, `comboBanner.js`, `relicOffer.js`, `ending.js`
  - Each piece is plain functions that take the scene as `scene` and keep their state on it (for example `scene.timeLeft`). Keep a piece under about 300 lines; split it when it grows.
- `src/court/`, `src/siege/`, `src/relics/`, `src/consequences/`: game rules with no drawing (making prisoners, decrees, scoring, relic effects, returns)
- `src/effects/`: blood, the red background speckle and the verdict animations
- `src/debug/`: the debug menu
- `src/ui/`: shared helpers: pixel font, button, colours, relic box, hints
- `src/data/`: all game content and tuning numbers as JSON
- `scripts/checkEvidence.js`: the evidence checker behind `npm run check`
- `.github/workflows/deploy.yml`: builds and deploys to GitHub Pages on every push to `main`

## Commands

- `npm install` once, then `npm run dev` to play locally (open the address it prints; `--host` lets a phone on the same Wi-Fi open it too).
- `npm run build` makes the `dist` folder; `npm run preview` serves it.
- `npm run check` makes 36,000 random prisoners and checks that every evidence card matches the decrees. Run it after any change to `decrees.json`, `prisoners.json` or the evidence code.
