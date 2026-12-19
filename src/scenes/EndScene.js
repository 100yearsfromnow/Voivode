// The end of a run. If the army reached the gate: its horns sound, it charges, the gate
// cracks and then smashes (src/scenes/end/gate3d.js), then a black flash and a blade.
// (If an assassin reached Vlad, the hall already showed his dagger, the blood on his eyes,
// his fall and the red and black: src/scenes/day/deathFall.js.) Then
// Vlad's head on a stake under the blood moon (src/scenes/end/head3d.js). If he had
// become DRACULA, bats circle the stake and the head opens its red eyes: "But Dracula
// never dies." Then the end screen: his forest on the hill, the tally (a stake for each
// day survived, a pile of skulls for the dead: src/scenes/end/tally.js), the lifetime Forest of
// the Impaled counting up to the next Rank of the Dragon (src/scenes/end/forestPanel.js), his hands, and PLAY AGAIN. Words and times in src/data/ending.json.
import Phaser from 'phaser';
import { startScene } from './sceneLoader.js';
import { loadEndingModels, atMost } from '../three/models.js';
import { warmOffline } from '../pwa/offline.js';
import { playSceneLoops, loadSounds, readySounds } from '../sound/sound.js';
import { newRun } from '../game/run.js';
import { fire } from '../game/gameEvents.js';
import { royalText, royalParagraph, royalPanel, ink } from '../ui/royalUI.js';
import { addPixelParagraph } from '../ui/pixelFont.js';
import { legacyFor } from '../game/legacy.js';
import legacies from '../data/legacies.json';
import { addPlaqueButton } from '../ui/button.js';
import { toNumber } from '../ui/colors.js';
import ending from '../data/ending.json';
import palette from '../data/palette.json';
import { drawHillBackground, drawForest } from './hill/hillArt.js';
import { gateFalls } from './end/gate3d.js';
import { drawHeadOnStake, openEyes, circlingBats } from './end/head3d.js';
import { hideWorld } from '../three/world.js';
import { drawHands } from './day/hands.js';
import { refreshCourtHand, updateCourtHand, removeCourtHand } from './day/courtHand3d.js';
import { showSunsetBattlefield } from './hill/sunsetBattlefield3d.js';
import { drawTally } from './end/tally.js';
import { drawForestPanel } from './end/forestPanel.js';
import { loadLegend, saveLegend, plantReign, endReign } from '../game/legend.js';

export class EndScene extends Phaser.Scene
{
    constructor ()
    {
        super('End');
    }

    // data.run: the run that ended; data.cause: 'assassin' or 'army'.
    preload () { loadSounds(this,'End'); }

    create (data)
    {
        readySounds(this.game);
        // Fetched during the day; never wait long for any still on their way (ending.json "modelWaitMs").
        atMost(loadEndingModels(), ending.modelWaitMs).then(() => { if(this.sys.isActive()) this.build(data); });
    }

    build (data)
    {
        warmOffline();
        // The loops sound.json lists for this scene, if any (src/sound/sound.js).
        this.run = data.run;
        // Plant this reign's last stakes in the lifetime forest and save it at once, so
        // nothing is lost if the game is closed during the ending (src/game/legend.js).
        // `reignEnded` stops a second build of this scene from counting the reign twice.
        this.legend = loadLegend();
        if (!this.run.reignEnded)
        {
            plantReign(this.legend, this.run, false);
            endReign(this.legend);
            saveLegend(this.legend);
            this.run.reignEnded = true;
        }
        playSceneLoops(this);
        this.courtHand = null;
        this.dying = false;
        this.events.once('shutdown', () => removeCourtHand(this));
        // See-through, so the 3D gate and head show (the end screen sets its own colour).
        this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
        fire(this, 'gameOver', { cause: data.cause });

        if (data.cause === 'army')
        {
            gateFalls(this, this.run, () => this.blackAndBlade());
        }
        else
        {
            // The hall faded to black as he fell: the head fades in out of the black.
            this.headOnStake();
            const black = Phaser.Display.Color.HexStringToColor(palette.night);
            this.cameras.main.fadeIn(ending.dagger.fadeInMs, black.red, black.green, black.blue);
        }
    }

    // Black, and the sound and flash of a blade.
    blackAndBlade ()
    {
        this.tweens.killAll();
        this.children.removeAll(true);
        hideWorld();
        fire(this, 'blade');

        const slash = this.add.rectangle(180, 320, 420, 2, toNumber(palette.bone)).setAngle(-28);
        this.tweens.add({ targets: slash, alpha: 0, duration: ending.blackMs });
        this.time.delayedCall(ending.blackMs, () => this.headOnStake());
    }

    // ---------------------------------------------------------------- His head on a stake

    headOnStake ()
    {
        this.children.removeAll(true);
        fire(this, 'headOnStake');
        const spot = drawHeadOnStake(this);

        const head = ending.head;
        this.add.rectangle(180, head.textY, 360, head.bandHeight, toNumber(palette.night), 0.8).setDepth(7);
        const words = this.addWords(ending.sentText, palette.bone);

        if (this.run.stage >= 5)
        {
            this.time.delayedCall(ending.eyesAfterMs, () => this.draculaWakes(spot, words));
        }
        else
        {
            this.time.delayedCall(ending.headMs, () => this.endScreen());
        }
    }

    // The words under the head, centred on the dark band.
    addWords (text, color)
    {
        const words = royalParagraph(this, 180, 0, text, { color, size: 22, maxWidth: 310 }).setDepth(8);
        return words.setY(Math.round(ending.head.textY - words.height / 2));
    }

    // Bats circle the stake, the eyes open red, and the words change.
    draculaWakes (spot, words)
    {
        circlingBats(this, ending.bats);

        this.time.delayedCall(700, () =>
        {
            fire(this, 'draculaEyes');
            openEyes(this, spot);
            words.destroy();
            this.addWords(ending.draculaText, palette.red);
        });

        this.time.delayedCall(700 + ending.eyesMs + 800, () => this.endScreen());
    }

    update (time, delta) { updateCourtHand(this, Math.min(delta, 50)/1000); }

    // ---------------------------------------------------------------- The end screen

    endScreen ()
    {
        hideWorld();
        this.children.removeAll(true);
        this.tweens.killAll();
        this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
        const screen = ending.endScreen;
        showSunsetBattlefield(this, this.run, false);

        // The tally in pictures: a stake for each day he lasted, a pile of skulls for the dead.
        drawTally(this, this.run, 6);

        // The lifetime Forest of the Impaled counting up towards the next Rank of the Dragon.
        drawForestPanel(this, this.run, this.legend, 6);

        // One brief epilogue, below the tally and above the replay button.
        const legacy = legacyFor(this.run);
        const l = legacies.layout;
        royalPanel(this, 180, l.bandY, 320, l.bandHeight).setDepth(8);
        royalText(this, 180, l.titleY + 9, legacy.title, { size: 23, maxWidth: 290, color: legacy.color === 'red' ? '#ef9b84' : ink.gold }).setDepth(9);
        royalParagraph(this, 180, l.bodyY + 7, legacy.body, { size: 16, maxWidth: 286 }).setDepth(9);

        // His hands, as he ended: his own, pale or clawed, with his rings.
        this.run.ringsOnHand = [ ...this.run.rings ];
        drawHands(this, 6);
        refreshCourtHand(this);

        // PLAY AGAIN on the red plaque.
        const again = addPlaqueButton(this, screen.buttonX, screen.buttonY, screen.button, ending.playAgain, () =>
        {
            fire(this, 'playAgain');
            startScene(this,'Day', { run: newRun(loadLegend()) });
        }, 3, screen.textDrop);
        again.setDepth(10);
    }
}
