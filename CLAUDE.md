# Voivode

Voivode is a portrait pixel-art roguelike where you play Vlad III, judging prisoners by day and holding off sieges with a forest of stakes.

## Rules

- **One feature per session.** Finish, test and ship one thing at a time.
- **All game content lives in JSON files in `src/data`.** Prisoners, combos, relics and armies go there, never hard-coded in scenes. Code reads the JSON; designers edit the JSON.
- **No smoothing or anti-aliasing anywhere.** Keep `pixelArt: true` and `roundPixels: true`. Text uses the pixel font in `src/ui/pixelFont.js`, not browser fonts. Scale art by whole numbers only. No blur, glow or smooth filters.
- **Colours.** Interface colours (boxes, text, bars, seals, blood) come from `src/data/palette.json`, read by name such as `palette.gold`. Never type a hex colour into code; use `toNumber` from `src/ui/colors.js` to turn a palette colour into the number Phaser shapes want. Art images use the 32-colour art palette in `src/data/artPalette.json` (palette.json plus in-between shades, made by `npm run art`).
- **Art.** Never edit `public/assets` by hand. Put paintings in `art/raw` (magenta `#FF00FF` background), describe them in `art/artRecipe.json`, and run `npm run art`. Art is drawn at scale 1 (it is already game-sized). Cards, buttons and text always sit on top of the art, on a dark backing where needed.
- **Keep code simple and commented for a beginner.** Short functions, plain names, a comment saying what each part does and why.

## The game as it is now

A reign is a run of days. Each day has two parts, then the next day begins.

- **Title screen** (`TitleScene`, pieces in `src/scenes/title/`, numbers in `src/data/title.json`): the throne hall dimmed, the dusk hill in its window with a few stakes, the VOIVODE logo (`title_logo`, made from `art/raw/logo.png`) in the upper part with blood dripping from its bottom edge (dark dust with GORE: REDUCED), flickering candles, a crow flying past the window now and then, TAP TO BEGIN pulsing under the logo and the small GORE: FULL / REDUCED button at the bottom.
- **Story cards** (`StoryScene`, `src/data/story.json`) open every new reign, including after RESTART.
- **Dawn cards**: a new decree (one more each day until all 8 are in force), NEWS of spared prisoners coming back (consequences), and tonight's army with its STRENGTH.
- **GRIP** (`src/court/grip.js`, `grip` in `src/data/court.json`): Vlad's hold on power, 10 pips, starting at 9. At 0 the nobles overthrow him. The game is a dark power fantasy: cruelty is rewarded, weakness punished. Grip goes DOWN by 1 for every 2 prisoners spared in a row (a FINE counts as a spare; jail and the sunset send-away are skipped; an impaling breaks the run; each day starts fresh), by 1 for impaling an innocent ("people whisper"; the stake also scores only half Chips, `innocentChipsShare` in `court.json`), and by 2 for every betrayal (`betrayalGrip` in `consequences.json`). It goes UP by 1 for each combo at the siege and by 1 for crushing an army (2x its STRENGTH), but a whole siege wins at most +1 (`maxGripGain` in `siege.json`; a combo's own Grip loss still counts), plus the Wallachian Banner relic. The Dread Banner relic stops it falling below 2 while 8+ stakes stand (`changeGripBy` in `grip.js`: use it for every Grip change). The panel above the prisoner says when a verdict cost Grip.
- **Court, by day** (`CourtScene`). Each day a **queue** of `prisonersPerDay` (8) prisoners waits by a door in the hall, shown as small figures (`src/scenes/court/queue.js`). A **day clock** (sun bar) runs for `dayLengthSeconds` (75) and never pauses once the first prisoner comes in: it keeps moving while prisoners walk in, during verdict animations and while cards are open (only the debug menu stops it). The day ends when the queue is empty or the sun sets, whichever comes first. Drag a wax seal onto the warrant. The four wax pots sit in one row along the bottom: SPARE, FINE, JAIL, IMPALE:
  - **SPARE** (red): the prisoner goes in the ledger and may come back; every 2nd spare in a row costs 1 Grip.
  - **IMPALE** (black): a stake on the hill worth the prisoner's full Chips if guilty, half if innocent; impaling an innocent costs 1 Grip.
  - **STAKES** (`src/court/stakes.js`, court side in `src/scenes/court/stakePile.js`): Vlad has `stakesPerDay` (4, `court.json`) stakes a day, shown as "STAKES n" and a small pile of stakes under the rings. Each impaling uses one; with none left the IMPALE seal is locked ("NO STAKES") until tomorrow. The Forest Axe relic gives +2 a day. Stakes bought at THE FEAST (`run.boughtStakes`) are used after the day's own run out and keep until used.
  - **JAIL** (dusk wax with iron bars): no stake, no Grip change, never comes back; 2 cells a day.
  - **FINE** (gold wax, `pot_gold`): the prisoner pays gold and walks free: Beggar 1, Thief 2, Spy 3, Rebel's man 4, Noble 5, Priest 5, Saxon merchant 6, Turkish envoy 8 (`fine` in `prisoners.json`, shown as "FINE n GOLD" under WORTH). No stake. It counts as a spare everywhere (the 2-in-a-row Grip run, combos, the ledger, so a guilty one can come back to betray) except that a fined innocent never comes back to repay. It ends the Bloodlust streak.
  - At **sunset** the prisoner at the desk is sent away: no Grip change, not in the ledger (`timeoutsJoinLedger` false). For combos it still counts as a spare.
  - **WORTH**: each prisoner's Chips, by rank, shown under their name: Beggar 5, Thief 10, Saxon merchant 25, Spy 30, Noble 50, Rebel's man 60, Turkish envoy 80, Priest 100 (`prisoners.json`).
  - **QUESTION** costs 8 seconds of daylight, once per prisoner; a guilty answer has a slip in it. The button is lit (gold border, bright words) when it can be used and grey when it cannot. The 5 relic rings sit beside the warrant, clear of Vlad's hands.
  - **Evidence**: a guilty prisoner carries exactly one card that breaks a decree in force (`src/data/decrees.json`). The **RULEBOOK** lists the decrees in force. The sun keeps moving while reading.
  - **Art** (`src/scenes/court/courtArt.js`): the throne hall is the background, the hill shows through its window with one small stake per standing stake, and the desk top fills the bottom half. Wax pots, the seal, the paper warrant and the rulebook are pictures; while dragging a seal, Vlad's hand holding it follows the finger.
  - **Verdict animations** (`src/effects/verdictAnimations.js`) play where the prisoner stands, behind the desk: walk in, walk off, impale, jail. A prisoner type with `art` poses in `prisoners.json` (so far only the Noble/boyar) uses them: kneeling, walking, jolted, slumped. Others are a plain box figure. Impaling also sprays blood on the desk (`src/effects/blood.js`, gore setting on the title screen).
  - After the verdict animation, **GUILTY** or **INNOCENT** is stamped in big letters on the warrant, and the speech panel says what happened (fine, jail, lost Grip, secret). Nothing covers the prisoner.
  - **Readable on a phone**: plea, answer, evidence and rulebook text is size 2 or bigger. The name, WORTH and plea sit in a speech panel above the prisoner's head (a QUESTION's answer replaces the plea); evidence cards are full-width strips on the desk.
  - Day 1 shows short **hints** (`src/data/hints.json`) in a slim strip just above the desk, never over the evidence.
- **GOLD** (`run.gold`, rules in `src/gold/gold.js`, numbers in `src/data/gold.json`): shown as "GOLD n" in the court's top bar. Earned from fines; after each siege won, +1 interest for every 5 gold held (max 5), then the Tax Collector relic's +1 per stake still standing.
- **BLOODLUST** (`src/court/bloodlust.js`, `src/data/streaks.json`, court side in `src/scenes/court/bloodlust.js`): impalings in a row, kept as `run.bloodlust`. A SPARE, FINE or JAIL resets it to 0 (`resetOn` in `streaks.json`); the sunset send-away leaves it alone; it carries over to the next day. Shown as "BLOODLUST n" just under the top bar. The bigger it is, the bigger the blood bursts and the more drips, crows over the hill in the window (`src/effects/crows.js`) and red light; from 5 the screen edges pulse red (`src/effects/edgePulse.js`). Numbers in `effects.json` "bloodlust". At 3, 5, 8 and 12 a banner slams on (BLOODBATH, FOREST OF THE DAMNED, THE SULTAN WEEPS, DRACULA) and gives +Chips at tonight's siege, once per day (`run.bloodlustBanners`; never Mult, no Grip).
- **Siege, by night** (`SiegeScene`), over the dusk hill picture. Each stake scores Chips (fresh stakes full, older ones less), combos from the day's verdicts (`src/data/combos.json`) add Chips or Mult (and Grip, at most +1 a night). Only Holy Wrath (x2), Message to the Sultan (x1.5), Iron Justice (4+ impaled, all guilty: x1.5) and Forest of the Impaled (x2) multiply the Mult; the streak combos (Show of Strength, Clean Streets) give Chips, and the score must beat the army's STRENGTH (`src/data/armies.json`, tuned with `npm run sim`). The bigger the Mult, the bigger the blood splash and shake as it lands; on day 12 the screen floods crimson (`src/scenes/siege/slamEffects.js`, `effects.json` "siegeSlam" and "flood"). A beaten army flees in comic panic, shouting and dropping banners (`src/scenes/siege/armyFlees.js`, `effects.json` "flee", shouts in `armies.json` "fleeShouts"). Win: interest and tax are paid, then on to THE FEAST. Lose, or Grip reaches 0: the reign ends.
- **THE FEAST** (`FeastScene`, rules in `src/feast/feast.js`, numbers in `gold.json`), after each siege won: Vlad dines at a long table among the stakes at dusk (greybox shapes in `src/scenes/feast/table.js` until there is a painting). 4 **relics** (`src/data/relics.json`, worn as 5 rings) are for sale; each relic's `rarity` sets its price (common 4, uncommon 6, rare 8, legendary 10 gold) and how often it shows up. REROLL costs 2 gold, then 1 more each time (back to 2 at the next Feast). STAKE buys an extra stake for 3 gold, at most 2 per Feast (`stakes` in `gold.json`). With 5 rings full, buying one means choosing a ring to give up. LEAVE starts the next day.
- **Relics** (13, each `effect.kind` explained in `relics.json` "_kinds"): Forest Axe gives +2 stakes a day. The 6 tyrant relics are Iron Crown (x1.5 Mult per 5 stakes), Blood Chalice (+1 Mult per impaling in the Bloodlust streak), Noble Hunter (Nobles and Rebel's men score double Chips), Tax Collector (+1 gold per stake standing at dawn), Dread Banner (Grip floor 2 with 8+ stakes) and Sultan's Nightmare (armies 20% weaker, shown on the STRENGTH line).
- **Consequences** (`src/consequences/consequences.js`, `src/data/consequences.json`): spared prisoners may return at a later dawn to betray (always -2 Grip, plus the event's own effect) or repay you.
- **Prisoner text** is dark comedy: desperate, funny, short pleas and QUESTION answers. Each guilty answer keeps its slip (the clue) word for word.
- **GORE: REDUCED** swaps every blood effect (sprays, bursts, splash, flood) for dark dust and drops the drips. Crows, red light, edge pulse and banners stay.
- **Debug menu** (`src/debug/debugMenu.js`, `src/data/debug.json`): triple-tap the top-left corner of the court. Jump to a day, change Grip, show guilt, turn animations off, give or take relics, add gold, fire an EVENT, skip to sunset. Set `enabled` to false for players.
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
  - `src/scenes/court/`: `layout.js` (positions and draw order), `courtArt.js` (hall, window hill and stakes, desk, hands), `hillStrip.js` (top bar), `bloodlust.js` (streak counter, crows, red light, edge pulse, banners), `dayClock.js`, `prisonerPanel.js` (prisoner and speech panel), `queue.js` (door and waiting prisoners), `evidenceCards.js`, `seals.js` (warrant, wax pots, dragging), `courtBlood.js`, `rulebook.js`, `question.js`, `rings.js`, `stakePile.js` (stakes left today, locks IMPALE), `verdicts.js`, `dawnCards.js`
  - `src/scenes/siege/`: `layout.js`, `scoreBoard.js`, `comboBanner.js`, `slamEffects.js`, `armyFlees.js`, `ending.js`
  - `src/scenes/title/`: `layout.js` (draw order), `titleArt.js` (dimmed hall, window stakes, candle flames, passing crows), `logoDrips.js` (blood or dust from the logo)
  - `src/scenes/feast/`: `layout.js`, `table.js` (greybox table among the stakes), `wares.js` (relics for sale, REROLL, STAKE, replacing a ring)
  - Each piece is plain functions that take the scene as `scene` and keep their state on it (for example `scene.timeLeft`). Keep a piece under about 300 lines; split it when it grows.
- `src/court/`, `src/siege/`, `src/relics/`, `src/consequences/`, `src/gold/`, `src/feast/`: game rules with no drawing (making prisoners, decrees, Grip, stakes per day, scoring, siege Grip, relic effects, returns, gold, the Feast shop)
- `src/effects/`: blood, the red background speckle, crows, the red edge pulse and the verdict animations
- `src/debug/`: the debug menu
- `src/ui/`: shared helpers: pixel font, button, colours, relic box, hints, art (`art.js` loads the pictures in the title screen)
- `art/raw/`: the original paintings and sheets; `art/raw/hall_window_mask.png` marks the hall's window glass in magenta. `art/reference/`: mock-ups, not used by the game
- `art/artRecipe.json`: what `npm run art` makes from each painting (size, crop, how sheets are named, `recolours`: a new image made by repainting the grey parts of another, like the gold FINE pot from the grey jail pot, `cutouts`: pictures already on a see-through background, like the logo, and `icons`: the app icons in `public/icons`, made from the eagle in `art/raw/logo_eagle.png`)
- `public/assets/`: the game art made by `npm run art` (do not edit by hand); `src/data/art.json` lists the pictures and where the hall window is
- `src/data/`: all game content and tuning numbers as JSON
- `scripts/checkEvidence.js`: the evidence checker behind `npm run check`
- `scripts/buildArt.js`: the art maker behind `npm run art`
- `scripts/sim.js`: the balance check behind `npm run sim`
- `.github/workflows/deploy.yml`: builds and deploys to GitHub Pages on every push to `main`

## Commands

- `npm install` once, then `npm run dev` to play locally (open the address it prints; `--host` lets a phone on the same Wi-Fi open it too).
- `npm run build` makes the `dist` folder; `npm run preview` serves it.
- `npm run art` remakes all game art in `public/assets` (plus `src/data/artPalette.json` and `src/data/art.json`) from `art/raw`. Run it after adding or changing a painting or `art/artRecipe.json`, and commit what it makes.
- `npm run sim` plays 2,000 reigns with each of three pretend players, using the real game rules: CAREFUL (reads the clues: impales those who look guilty), GREEDY (impales the top-worth half, guilty or not) and BUTCHER (impales everyone while stakes last). All fine the ones they let go, never twice in a row, and buy the dearest relic they can afford, then extra stakes, at the Feast. It prints how often each day is won, how reigns end (army or overthrown), the average gold and rings at dawn, and a summary table. Run it after changing armies, Chips, combos, Grip, stakes, gold, prices or relics. Targets: GREEDY reaches day 6 about 60% of the time, BUTCHER does worse than GREEDY, and under 10% of reigns beat the Sultan (day 12).
- `npm run check` makes 36,000 random prisoners and checks that every evidence card matches the decrees. Run it after any change to `decrees.json`, `prisoners.json` or the evidence code.
