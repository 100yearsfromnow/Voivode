# Voivode

A fast, bloody portrait pixel-art game. You are Vlad III, Voivode of Wallachia. Swipe up to impale, and turn into Dracula.

## Play the latest version

**https://100yearsfromnow.github.io/Voivode/**

Open that link on your phone. Every change merged into `main` is published there automatically within a few minutes.

- **Install it:** on iPhone (Safari) tap Share, then *Add to Home Screen*. On Android (Chrome) tap the menu, then *Install app* or *Add to Home screen*. It then opens full screen, in portrait, like a normal app.
- **Offline:** after you have opened the game once, it keeps working without internet.
- **Getting a new version:** close and reopen the game. If it still looks old, reload the page once more.

## What's in it right now

- The main title uses a live 3D fortress and an extruded original Voivode emblem, with a painted fallback if WebGL is unavailable.
- The court, villages, fortified church, siege and sunset use shared batched 3D architecture and animated characters.
## How to play

- **Swipe up** on a prisoner to impale him. Every stake knocks the army in the window back.
- **Swipe aside** only for your own man (the eagle banner) and bribers (take the gold).
- Runners bolt and assassins lunge: impale them first.
- The **chalice** fills with blood. When it glows, **tap it to drink**: a Dracula frenzy, and Vlad changes a little more.
- Survive until the hourglass runs out, explore the town at sunset for as long as you like, then tap Continue, pick a ring, and face a harder day.

Where to change things (no code needed): the JSON files in `src/data` (see CLAUDE.md for what each one holds). `npm run sim` checks the balance; `npm run check` checks the files fit together.

uter

You need [Node.js](https://nodejs.org) (version 20 or newer).

```bash
npm install     # once, downloads Phaser and Vite
npm run dev     # starts the game; open the address it prints
```

`npm run build` makes the website in the `dist` folder.

## How it is deployed

`.github/workflows/deploy.yml` builds the game and publishes it to GitHub Pages on every push to `main`. You can watch each run in the repository's **Actions** tab.

