// The title screen: Vlad's castle in a thunderstorm (rain, lightning flashes) with the
// VOIVODE logo dripping blood, a bright pulsing "TAP TO BEGIN", and the SOUND and GORE options. A bat
// flies across the sky now and then. Its pieces live in src/scenes/title/;
// its numbers in src/data/title.json.
import Phaser from 'phaser';
import { playSceneLoops, loadSounds, muteAll, readySounds } from '../sound/sound.js';
import { fire } from '../game/gameEvents.js';
import { loadArt } from '../ui/art.js';
import { addPixelText } from '../ui/pixelFont.js';
import { addButton } from '../ui/button.js';
import { toNumber } from '../ui/colors.js';
import { outlineTexture } from '../ui/outline.js';
import { getGore, setGore, getSoundOn, setSoundOn } from '../settings.js';
import { drawTitleArt } from './title/titleArt.js';
import { startLogoDrips } from './title/logoDrips.js';
import { DEPTH } from './title/layout.js';
import title from '../data/title.json';
import palette from '../data/palette.json';
import { hideWorld } from '../three/world.js';
import { startCinematicTitle } from './title/cinematic3d.js';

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
        loadArt(this);
        loadSounds(this);
    }

    create ()
    {
        hideWorld();   // a 2D screen: no 3D world under it
        // The sounds are loaded: trim and level them once, then start the title's rain.
        readySounds(this.game);
        playSceneLoops(this);

        const { width, height } = this.scale;

        const cinematic = startCinematicTitle(this);
        this.cameras.main.setBackgroundColor(cinematic ? 'rgba(0,0,0,0)' : palette.night);

        // Phaser reuses this scene object, so forget a button from an earlier visit.
        this.goreButton = null;
        this.soundButton = null;

        // The castle, the rain, the lightning and the bats.
        drawTitleArt(this, cinematic);

        // The logo, centred, in the upper part of the screen, with blood running off it.
        if (!cinematic)
        {
            const logo = this.add.image(0, title.logo.top, 'title_logo').setOrigin(0, 0).setDepth(DEPTH.logo);
            logo.x = Math.floor((width - logo.width) / 2);
            startLogoDrips(this, logo);
        }

        this.drawTapToBegin();

        // A tap (or click) anywhere starts the story cards, then the court. An invisible box covers the whole
        // screen to catch it. The GORE button sits on top of this box, so tapping it changes
        // the setting instead of starting the game.
        const tapArea = this.add.zone(width / 2, height / 2, width, height);
        tapArea.setInteractive();
        tapArea.once(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
        {
            fire(this, 'click');
            this.scene.start('Story');
        });

        this.drawGoreButton();
        this.drawSoundButton();
    }

    // "TAP TO BEGIN" under the logo: big and bright, on a dark strip, with a red pixel
    // outline. It pulses (no smooth fading, to keep it pixel art): the words and their
    // outline switch between two bright looks.
    drawTapToBegin ()
    {
        const tap = title.tap;
        const x = this.scale.width / 2;
        const bright = addPixelText(this, x, tap.y, tap.text, palette[tap.color], tap.size).setDepth(DEPTH.text);
        const pulse = addPixelText(this, x, tap.y, tap.text, palette[tap.pulseColor], tap.size).setDepth(DEPTH.text).setVisible(false);
        const outline = this.add.image(x, tap.y, outlineTexture(this, bright.texture.key, tap.outline)).setScale(tap.size).setDepth(DEPTH.text);
        const pulseOutline = this.add.image(x, tap.y, outlineTexture(this, pulse.texture.key, tap.pulseOutline)).setScale(tap.size)
            .setDepth(DEPTH.text).setVisible(false);
        this.add.rectangle(x, tap.y, bright.displayWidth + 24, bright.displayHeight + 16, toNumber(palette[tap.backing]), tap.backingAlpha)
            .setDepth(DEPTH.text - 0.1);

        let on = true;
        this.time.addEvent({
            delay: tap.pulseMs,
            loop: true,
            callback: () =>
            {
                on = !on;
                bright.setVisible(on);
                pulse.setVisible(!on);
                outline.setVisible(on);
                pulseOutline.setVisible(!on);
            }
        });
    }

    // The GORE option at the bottom: FULL (blood) or REDUCED (dark dust instead).
    // Tapping it switches between the two. The choice is remembered for next time.
    drawGoreButton ()
    {
        if (this.goreButton)
        {
            this.goreButton.destroy();
        }

        this.goreButton = addButton(this, this.scale.width / 2, title.gore.y, `GORE: ${getGore()}`, () =>
        {
            setGore(getGore() === 'FULL' ? 'REDUCED' : 'FULL');
            this.drawGoreButton();
        }, title.gore.size);

        this.goreButton.setDepth(DEPTH.text);
    }

    // The SOUND option, just above GORE: ON or OFF. The choice is remembered for next time.
    drawSoundButton ()
    {
        if (this.soundButton)
        {
            this.soundButton.destroy();
        }

        this.soundButton = addButton(this, this.scale.width / 2, title.sound.y, `SOUND: ${getSoundOn() ? 'ON' : 'OFF'}`, () =>
        {
            setSoundOn(!getSoundOn());
            muteAll(this.game, !getSoundOn());
            this.drawSoundButton();
        }, title.sound.size);

        this.soundButton.setDepth(DEPTH.text);
    }
}
