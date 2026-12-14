# Voivode

A portrait pixel-art roguelike. You are Vlad III, Voivode of Wallachia: judge prisoners by day and hold off sieges by night with a forest of stakes.

## Play the latest version

**https://100yearsfromnow.github.io/Voivode/**

Open that link on your phone. Every change merged into `main` is published there automatically within a few minutes.

- **Install it:** on iPhone (Safari) tap Share, then *Add to Home Screen*. On Android (Chrome) tap the menu, then *Install app* or *Add to Home screen*. It then opens full screen, in portrait, like a normal app.
- **Offline:** after you have opened the game once, it keeps working without internet.
- **Getting a new version:** close and reopen the game. If it still looks old, reload the page once more.

## What's in it right now

This is a starter with placeholder screens, no art yet:

1. **Title screen:** tap anywhere to begin.
2. **Test scene:** tap the red box to *spare* or the black box to *impale*. It only tests touch and feel.

## Run it on your own computer

You need [Node.js](https://nodejs.org) (version 20 or newer).

```bash
npm install     # once, downloads Phaser and Vite
npm run dev     # starts the game; open the address it prints
```

`npm run build` makes the website in the `dist` folder.

## How it is deployed

`.github/workflows/deploy.yml` builds the game and publishes it to GitHub Pages on every push to `main`. You can watch each run in the repository's **Actions** tab.
