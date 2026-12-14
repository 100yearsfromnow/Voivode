# Voivode

Voivode is a fast, bloody portrait pixel-art game played from Vlad III's desk. Guards drag prisoners in; you SWIPE UP to impale them. Every run is Vlad's descent into Dracula.

## Rules

- **One feature per session.** Finish, test and ship one thing at a time.
- **All game content lives in JSON files in `src/data`.** Prisoners, days, the army, the chalice, rings and every feel number go there, never hard-coded in scenes. Code reads the JSON; designers edit the JSON.
- **Anyone gets it in 5 seconds.** No numbers on screen, and no words during a day except the prisoners' 2-3 word shouts, the big banners (DAY 3, DOUBLE!, BLOODBATH) and the three tutorial arrows. Show, don't tell.
- **Every impaling must feel amazing**: instant response (a swipe counts the moment the finger moves), a tiny freeze at impact, a heavy shake, blood, crows. Never make the player wait: prisoners keep coming.
- **No smoothing or anti-aliasing anywhere.** Keep `pixelArt: true` and `roundPixels: true`. Text uses the pixel font in `src/ui/pixelFont.js`, not browser fonts. Scale art by whole numbers only (the one exception: the lunging assassin grows smoothly). No blur or smooth filters; a "glow" is a blinking one-pixel outline (`src/ui/outline.js`), red light is dithered red pixels (`src/effects/redDither.js`). The only filter is the grey of withering (a colour matrix on the camera).
- **Colours.** Interface colours come from `src/data/palette.json`, read by name such as `palette.gold`. Never type a hex colour into code; use `toNumber` from `src/ui/colors.js`. Art images use the art palette in `src/data/artPalette.json` (made by `npm run art`).
- **Art.** Never edit `public/assets` by hand. Put paintings in `art/raw` (magenta `#FF00FF` background), describe them in `art/artRecipe.json`, and run `npm run art`. Art is drawn at scale 1 (it is already game-sized).
- **Sound comes later.** Every moment fires a named game event (`src/game/gameEvents.js`: `game.events.on('voivode:impale', ...)`). Fire one for anything new.
- **Keep code simple and commented for a beginner.** Short functions, plain names, a comment saying what each part does and why.

## The game

A run is a string of days. Each day lasts 45 seconds on the hourglass. Survive to sunset, pick a ring, and the next day is harder. Fall, and Vlad's head goes to the Sultan.

- **Title** (`TitleScene`, `src/scenes/title/`, `title.json`): the dimmed hall, the logo dripping blood, TAP TO BEGIN, the GORE: FULL / REDUCED button, a bat flying past the window now and then.
- **Story** (`StoryScene`, `story.json`): 2 cards, tap or SKIP: "1462. You are Vlad." / "Feed on fear. Become Dracula."
- **A day** (`DayScene`, pieces in `src/scenes/day/`, rules in `src/game/day.js`), from Vlad's desk as in `art/reference/layout_target.png`: the hall (prisoners kneel in front of the desk, the army in the window), the desk top (chalice and coins on the left, hourglass on the right), the carved desk front, Vlad's hands with their rings. That's the whole interface.
  - **SWIPE UP** on a prisoner impales him: the stake bursts up, he jolts (jolted pose), a 60 ms freeze, a heavy shake, blood, crows burst off (bats from stage 4), a new stake on the hill in the window, the army stumbles back. He hangs for a moment and sinks away. **SWIPE ASIDE** sends a prisoner away: only for YOUR MAN and BRIBERS (anyone else sent away is a mistake, like an escape). A swipe aims at the prisoner nearest where the finger started.
  - **Prisoner kinds** (`cast.json`, rules in `src/game/prisoner.js`, drawing in `src/scenes/day/prisonerViews.js`): KNEELER begs. RUNNER kneels, then bolts sideways (walking pose): impale him before he's out of view. ASSASSIN pulls a dagger (drawn in code) and lunges, growing bigger over 1.5 s: impale him before he reaches the desk. ARMOURED (the rebel soldier) needs 2 swipes (sparks on the first). NOBLE (Noble, Noblewoman) pours more blood and knocks the army back twice as far. YOUR MAN carries Vlad's eagle banner (any male character): swipe him aside; impaling him cracks the screen and the army lurches forward. BRIBER holds up a bag of gold: swipe aside to take it (a coin lands on the desk) or impale him; 1 in 3 is an assassin: his dagger glints for 0.5 s, then he lunges (also if you try to take his gold).
  - **Days** (`days.json`): day 1 kneelers, nobles and one runner (the 3rd prisoner); assassins and your man from day 2; bribers and armoured from day 3; two at once from day 4; three from day 7. Each day the army creeps faster.
  - **Shouts**: each prisoner shouts 2-3 words as he comes in (`cast.json` "shouts"); an assassin's "Die, tyrant!" when he draws.
  - **Tutorial** (`tutorial.json`, `src/scenes/day/tutorial.js`): day 1's first prisoner shows an arrow "SWIPE UP!"; the first full chalice "DRINK"; the first messenger or briber "SWIPE ASIDE". Nothing else.
- **THE CHALICE** (`dracula.json` "chalice", rules `src/game/chalice.js`, drawn in `deskThings.js`): the one meter. Each impaling pours blood in (nobles more, streaks faster); it slowly drains. The chalice grows with each stage, so later drinks take longer. Empty (and nobody impaled for 2 s): Vlad **withers**, the colours fade to grey and the army marches faster, until he impales again. Full: it glows and pulses; **tap it to drink**: a **DRACULA FRENZY** (`dracula.json` "frenzy"): the screen turns blood red, time slows, and for 5 seconds any swipe up impales everyone on screen at once (your man is just sent away), with more prisoners and extra blood, crows and bats. Then the chalice is empty.
- **Becoming Dracula**: each drink moves Vlad one stage on, for the rest of the run (`run.stage`, `dracula.json` "stages"), shown, never told: 1 PRINCE (his own hands, `hand_...`); 2 PALE (the same hands deathly white, `pale_...`, made by `npm run art`; swipes hit a wider area); 3 CLAWS (the vampire hands `vamp_...` from `hands_vampire.png`, with a dark flash as they change; each impaling slows time a moment); 4 SHADOW (bats hang from the ceiling and flap across the hall, blue candle flames, two faint red eyes in the window glass; assassins lunge slower); 5 DRACULA (a blood moon over the hill, many bats, the army trembles and creeps slower, frenzies last 8 s).
- **THE ARMY** (`army.json`, `days.json` "creep", rules `src/game/army.js`, drawn in `armyView.js`): marches down the hill in the window towards the castle (0 far, 1 the gate). Small far-away soldiers (`far_...`), full size when close; the window glass pulses red when it's near. Every impaling knocks it back; escapes, sending away the wrong one and impaling your man bring it closer; it also creeps by itself. **You lose** if it reaches the gate, or an assassin reaches the desk.
- **Feel** (`feel.json`): 2+ impalings within 1 s: slow motion and DOUBLE / TRIPLE. Streaks without a mistake: BLOODBATH (5), FOREST OF THE DAMNED (10), THE SULTAN WEEPS (20), DRACULA! (30), heavier shakes. A lunging assassin flashes the screen edges red. The last 10 seconds: the hourglass glows and a heartbeat pulses round the edges. Blood builds up on the floor, the desk (running down its front) and Vlad's sleeves through the day (`bloodPool.js`), clean at dawn.
- **Sunset** (`SunsetScene`): 2 seconds of victory on the big hill (`src/scenes/hill/hillArt.js`): Vlad's forest of stakes (one per impaling this run) and the army fleeing in panic, dropping weapons. Then **TAKE A RING**: tap 1 of 3, plus one more pick for every 3 coins (spent). Each ring slides onto a finger of whichever hands he has now (5 on the left hand, 4 on the right, `ringSpots` in `src/scenes/day/layout.js`). Then dawn.
- **Rings** (`rings.json`, 9 rings, pictures from `rings_sheet.png`): ruby (stakes rise faster), black onyx (time slows when assassins lunge), gold dragon (impalings knock the army further), silver skull (first escape each day forgiven), blood drop (the chalice fills faster), iron (soldiers need one swipe), wolf head (bribers never hide assassins), crown (frenzies last longer), black serpent (the chalice drains slower). The sheet's sapphire, emerald, bone, eagle, thorn, pearl and amber rings are spare.
- **Game over** (`EndScene`, `ending.json`): an assassin's dagger strikes and the screen cracks red, or the army's horns sound and the gate breaks. A black flash and a blade, then Vlad's head on a stake outside the Sultan's palace at dusk: "Your head was sent to the Sultan." (a dark silhouette with GORE: REDUCED). If he had reached stage 5: bats circle the stake, the head opens red eyes, "But Dracula never dies." Then the end screen: the forest on the hill, "Days survived", "Impaled", his hands as they ended, and PLAY AGAIN (a new run at once, no story).
- **GORE: REDUCED** swaps blood for dark dust everywhere (sprays, splats, drips, the floor and desk) and the head for a silhouette.
- **Testing**: in `npm run dev` the browser console has `game`, for example `game.scene.getScene('Day').run.stage = 4` or `.run.chalice = 1`. There is no debug menu.

## Tech

- Phaser 4 + Vite, plain JavaScript (no TypeScript).
- Before writing Phaser code, read the skill files in `node_modules/phaser/skills` (start with `phaser4-core/SKILL.md`). Phaser 4 differs from Phaser 3.
- Canvas is 360x640 portrait (`GAME_WIDTH` / `GAME_HEIGHT` in `src/main.js`), blown up by the biggest whole number that fits the screen in real device pixels, centred on `#140C0C` (`fitWholePixels`). Touch first, up to 3 fingers at once. Must stay at 60 frames per second on a phone: prisoners' looks are made once per game (`prepareLooks`), blood builds up in three Graphics layers, not thousands of objects.
- Lay screens out in 360x640 game pixels; the centre is (180, 320). Pixel font sizes are whole numbers: 2 for shouts and small words, 3 for headings and buttons.
- Vite `base` is `'./'`. Installable web app: `public/manifest.webmanifest`, icons in `public/icons`, service worker `src/pwa/sw.js`.

## Layout

- `src/main.js`: game config and scene list (Title, Story, Day, Sunset, End)
- `src/game/`: the rules, with no drawing, shared by the game and `npm run sim`: `run.js` (a run, rings, stages), `day.js` (one day: time, spawning, swipes, drinking, the end), `prisoner.js` (one prisoner's behaviour), `chalice.js`, `army.js`, `random.js`, `gameEvents.js` (the named events)
- `src/scenes/`: one file per scene; a scene's pieces live in a folder named after it. Each piece is plain functions that take the scene as `scene` and keep their state on it. Keep a piece under about 300 lines.
  - `src/scenes/day/`: `layout.js` (positions, draw order), `hallArt.js` (hall, window stakes, candles, stage signs), `hands.js` (hands per stage, rings), `armyView.js`, `prisonerViews.js`, `impaleFx.js`, `bloodPool.js`, `deskThings.js` (chalice, coins, hourglass), `screenFx.js` (frenzy, wither, edges, banners, cracks), `swipe.js`, `tutorial.js`
  - `src/scenes/hill/hillArt.js`: the big hill, forest, wall and gate, the army fleeing or charging (sunset and the end)
  - `src/scenes/title/`: `layout.js`, `titleArt.js`, `logoDrips.js`
- `src/effects/`: blood, crows, bats, candle flames, dithered red, edge bands, prisoner looks
- `src/ui/`: pixel font, button, colours, outline glow, art loading
- `src/data/`: all content and tuning: `cast.json` (types, kinds, shouts), `days.json`, `army.json`, `dracula.json` (chalice, frenzy, stages), `rings.json`, `feel.json`, `effects.json`, `ending.json`, `tutorial.json`, `story.json`, `title.json`, `variants.json` (prisoner looks), `palette.json`; made by `npm run art`: `art.json`, `artPalette.json`
- `art/raw/`: the paintings (`hands_bare.png` and `hands_vampire.png` share the same 6 poses in the same order; `bats.png`: wings up, level, down, hanging). `art/reference/`: mock-ups, not used by the game. `art/artRecipe.json`: what `npm run art` makes (a `null` name in a sheet's rows = a drawing the game doesn't use; see the file's own notes for its tools)
- `public/assets/`: the game art made by `npm run art` (do not edit by hand)
- `scripts/buildArt.js` (`npm run art`), `scripts/sim.js` (`npm run sim`), `scripts/checkData.js` (`npm run check`)
- `.github/workflows/deploy.yml`: builds and deploys to GitHub Pages on every push to `main`

## Commands

- `npm install` once, then `npm run dev` to play locally (`--host` lets a phone on the same Wi-Fi open it).
- `npm run build` makes `dist`; `npm run preview` serves it.
- `npm run art` remakes all game art in `public/assets` (plus `artPalette.json` and `art.json`) from `art/raw`. Run it after changing a painting or `art/artRecipe.json`, and commit what it makes.
- `npm run sim` plays 1,000 runs (`npm run sim -- 300` for fewer) with each of three pretend players, using the real rules in `src/game/`: NOVICE, AVERAGE and SHARP (reaction time, swipe speed, how often they impale their own man or send the wrong one away, lapses of attention). It prints days survived, the stage each reaches and when, and what killed them. Run it after changing `cast.json`, `days.json`, `army.json`, `dracula.json`, `feel.json` impale timings or `rings.json`. Targets: AVERAGE survives about 5-8 days and reaches stage 3 or 4; SHARP survives 15+ days and becomes DRACULA around day 10.
- `npm run check` checks that the JSON files fit together (every picture exists, every kind has shouts, every ring kind is known). Run it after editing them.
