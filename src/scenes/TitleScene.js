// The title screen: Vlad's castle in a thunderstorm (rain, lightning flashes) with the
// VOIVODE logo dripping blood, a bright pulsing "TAP TO BEGIN", and the SOUND and GORE options. A bat
// flies across the sky now and then. Its pieces live in src/scenes/title/;
// its numbers in src/data/title.json.
import { loadLegend } from '../game/legend.js';
import legendData from '../data/legend.json';
import Phaser from 'phaser';
import { startScene } from './sceneLoader.js';
import { playSceneLoops, loadSounds, muteAll, readySounds } from '../sound/sound.js';
import { fire } from '../game/gameEvents.js';
import { chooseScore, restoreScore } from '../sound/score.js';
import { loadArt } from '../ui/art.js';
import { royalText, ink } from '../ui/royalUI.js';
import { addButton } from '../ui/button.js';
import { getGore, setGore, getSoundOn, setSoundOn } from '../settings.js';
import { drawTitleArt } from './title/titleArt.js';
import { startLogoDrips } from './title/logoDrips.js';
import { DEPTH } from './title/layout.js';
import title from '../data/title.json';
import palette from '../data/palette.json';
import {startupReady} from '../ui/startupStatus.js';
import { hideLoadedWorld, ensureWorld } from '../three/worldLoader.js';

export class TitleScene extends Phaser.Scene
{
    constructor ()
    {
        super('Title');
    }

    // Loads the art pictures (public/assets) and the sounds (audio/raw) once, before the game
    // starts. Every later scene can then use them by name. (The 3D models load by
    // themselves from the moment the game starts: src/three/models.js.)
    preload ()
    {
        loadArt(this,'Title');
        loadSounds(this,'Title');
    }

    create ()
    {
        hideLoadedWorld();   // a 2D screen: no 3D world under it
        // The sounds are loaded: trim and level them once, then start the title's rain.
        readySounds(this.game);
        playSceneLoops(this);

        const { width, height } = this.scale;

        const cinematic = false; // Immediate fallback while the lightweight 3D engine starts.
        this.cameras.main.setBackgroundColor(cinematic ? 'rgba(0,0,0,0)' : palette.night);

        // Phaser reuses this scene object, so forget a button from an earlier visit.
        this.goreButton = null;
        this.soundButton = null;
        this.scoreButton = null;

        // The castle, the rain, the lightning and the bats.
        drawTitleArt(this, cinematic);

        // The logo, centred, in the upper part of the screen, with blood running off it.
        if (!cinematic)
        {
            const logo = this.add.image(0, title.logo.top, 'title_logo').setOrigin(0, 0).setDepth(DEPTH.logo);
            logo.x = Math.floor((width - logo.width) / 2);
            startLogoDrips(this, logo);
            // All platforms use the same lightweight title; no character/prop downloads.
            this.time.delayedCall(100, async () => {
                if(!this.sys.isActive()||this.starting)return;
                try {
                    const [engine,cinema]=await Promise.all([ensureWorld(this.game),import('./title/cinematic3d.js')]);
                    if(!this.sys.isActive()||this.starting)return;
                    if(cinema.startCinematicTitle(this)){
                        this.cinematic=true;this.titleWorld=engine.world;
                        this.castle.setVisible(false);logo.setVisible(false);
                        this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
                    }
                }catch(error){console.warn('Painted title remains available',error);}
            });
        }

        this.add.rectangle(180, 540, 360, 200, 0x100d12, 0.92).setDepth(DEPTH.text - 0.1);
        // Once the lifetime Forest of the Impaled has stakes, show how far it is to 20,000.
        const legend = loadLegend();
        const motto = legend.forest > 0
            ? `FOREST OF THE IMPALED  ·  ${legend.forest.toLocaleString('en-US')} / ${legendData.goal.toLocaleString('en-US')}`
            : 'WALLACHIA  ·  1462';
        royalText(this, width / 2, 453, motto, { size: 13, maxWidth: 330, color: ink.gold }).setDepth(DEPTH.text);
        this.drawTapToBegin();
        this.drawGoreButton();
        this.drawSoundButton();
        this.drawScoreButton(false);
        addButton(this, 256, 617, 'TROPHIES', () => startScene(this,'Trophies'), 2, { width: 144, height: 36, primary: false }).setDepth(DEPTH.text);
        startupReady('Title');
        restoreScore(this.game, (loaded) => { if (this.sys.isActive()) this.drawScoreButton(loaded); });
    }

    // "TAP TO BEGIN" under the logo: big and bright, on a dark strip, with a red pixel
    // outline. It pulses (no smooth fading, to keep it pixel art): the words and their
    // outline switch between two bright looks.
    drawTapToBegin ()
    {
        const start = addButton(this, 180, 493, 'BEGIN YOUR REIGN', () =>
        {
            if (this.starting) return;
            this.starting = true;
            startScene(this,'Story');
        }, 3, { width: 280, height: 54 });
        start.setDepth(DEPTH.text);
        this.starting = false;
    }

    // The score remains on this device. No public upload or remote song URL is used.
    drawScoreButton (loaded)
    {
        this.scoreButton?.destroy();
        this.scoreButton = addButton(this, 104, 617, loaded ? 'PERSONAL SCORE' : 'SOUNDTRACK', () =>
        {
            chooseScore(this.game, (ok, message) =>
            {
                if (!this.sys.isActive()) return;
                this.drawScoreButton(ok);
                if (message) console.info(message);
            });
        }, 2, { width: 144, height: 36, primary: false });
        this.scoreButton.setDepth(DEPTH.text);
    }

    // The GORE option at the bottom: FULL (blood) or REDUCED (dark dust instead).
    // Tapping it switches between the two. The choice is remembered for next time.
    drawGoreButton ()
    {
        if (this.goreButton)
        {
            this.goreButton.destroy();
        }

        this.goreButton = addButton(this, 256, 569, `GORE: ${getGore()}`, () =>
        {
            setGore(getGore() === 'FULL' ? 'REDUCED' : 'FULL');
            this.drawGoreButton();
        }, title.gore.size, { width: 144, height: 44 });

        this.goreButton.setDepth(DEPTH.text);
    }

    // The SOUND option, just above GORE: ON or OFF. The choice is remembered for next time.
    drawSoundButton ()
    {
        if (this.soundButton)
        {
            this.soundButton.destroy();
        }

        this.soundButton = addButton(this, 104, 569, `SOUND: ${getSoundOn() ? 'ON' : 'OFF'}`, () =>
        {
            setSoundOn(!getSoundOn());
            muteAll(this.game, !getSoundOn());
            this.drawSoundButton();
        }, title.sound.size, { width: 144, height: 44 });

        this.soundButton.setDepth(DEPTH.text);
    }
}

