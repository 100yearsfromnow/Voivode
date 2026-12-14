# Voivode

A portrait pixel-art roguelike. You are Vlad III, Voivode of Wallachia: judge prisoners by day and hold off sieges by night with a forest of stakes.

## Play the latest version

**https://100yearsfromnow.github.io/Voivode/**

Open that link on your phone. Every change merged into `main` is published there automatically within a few minutes.

- **Install it:** on iPhone (Safari) tap Share, then *Add to Home Screen*. On Android (Chrome) tap the menu, then *Install app* or *Add to Home screen*. It then opens full screen, in portrait, like a normal app.
- **Offline:** after you have opened the game once, it keeps working without internet.
- **Getting a new version:** close and reopen the game. If it still looks old, reload the page once more.

## What's in it right now

A greybox (plain boxes and pixel text, no art yet):

1. **Title screen:** the VOIVODE logo over the throne hall. Tap anywhere to begin; the button at the bottom switches GORE between FULL and REDUCED.
2. **Court:** a day lasts 90 seconds; the sun crosses the bar at the top and prisoners keep coming until it sets. Read the plea and the evidence (tap a card to enlarge it), then drag the red seal (spare), the black seal (impale) or the grey seal (jail, 2 cells a day) onto the warrant. QUESTION costs 8 seconds of daylight: a guilty prisoner's answer has a slip in it. At sunset the prisoner at the desk is sent away (no Grip change, never comes back). Each prisoner's WORTH (their Chips) is shown under their name: higher rank, higher worth. Watch for tells in guilty evidence: a seal in the wrong colour (honest seals are red), a letter in a second hand, or the Sultan's monogram. GRIP (your hold on power, 10 pips, start 6) drops by 1 for every 2 prisoners spared in a row and for each innocent impaled; at 0 the nobles overthrow you.
3. **The hill:** every prisoner you impale becomes a stake. The thin strip at the top of the court shows one mark per standing stake (pale = fresh, brown = rotting). Below the Grip pips you can see tonight's army and its Resolve, the score you need to beat it.
4. **Siege:** at the end of each day the stakes score their Chips one by one (100% at their first siege, 50% at their second, then they fall). Combos from the order of the day's verdicts show as banners, the Mult slams on, and the score fills a bar against the army's Resolve. Win and the next day starts (+1 Grip for each combo, +1 more for scoring 2x the Resolve). Lose and the run ends with a summary card. Beat all 12 armies to win the reign.
5. **Consequences:** every prisoner you spare goes in a ledger. Spared guilty prisoners come back 1 or 2 days later to betray you (-2 Grip); spared innocents come back to repay you half of the time. Each return shows as a NEWS card at dawn, before the first prisoner. Changes to tonight's Resolve show next to the army in the court and the siege.

Where to change things (no code needed):

- `src/data/prisoners.json`: prisoner types, Chips, pleas and evidence
- `src/data/court.json`: court timer, chances and Grip
- `src/data/combos.json`: the combos, what triggers them and what they give
- `src/data/armies.json`: the 12 armies and their Resolve
- `src/data/siege.json`: stake rot, starting Mult, the win bonus and animation speed
- `npm run sim`: plays 2,000 reigns with a simple strategy and prints how often each day is won
- `src/data/consequences.json`: what spared prisoners do when they come back, the chances and the delay

## Run it on your own computer

You need [Node.js](https://nodejs.org) (version 20 or newer).

```bash
npm install     # once, downloads Phaser and Vite
npm run dev     # starts the game; open the address it prints
```

`npm run build` makes the website in the `dist` folder.

## How it is deployed

`.github/workflows/deploy.yml` builds the game and publishes it to GitHub Pages on every push to `main`. You can watch each run in the repository's **Actions** tab.
