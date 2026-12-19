// Sunset, when Vlad survived the day: two seconds of victory on the big hill (his forest
// of stakes, the army running in panic), then he picks a ring (each shown big in a round
// gold frame): 1 of 3, tap one, plus one
// more pick for every 3 coins on the desk. Each ring slides onto his finger. Then dawn.
import Phaser from 'phaser';
import { startScene } from './sceneLoader.js';
import { loadSunsetModels, atMost } from '../three/models.js';
import { warmOffline } from '../pwa/offline.js';
import { playSceneLoops, loadSounds, readySounds } from '../sound/sound.js';
import { ringOffer, spendCoinsOnPicks } from '../game/run.js';
import { fire } from '../game/gameEvents.js';
import { royalText, royalParagraph, royalPanel, ink } from '../ui/royalUI.js';
import {addButton} from '../ui/button.js';
import { toNumber } from '../ui/colors.js';
import palette from '../data/palette.json';
import sunset from '../data/sunset.json';
import letters from '../data/letters.json';
import { letterFor } from '../game/letters.js';
import { awardTrophies } from '../game/trophies.js';
import { kingdomState } from '../game/kingdom.js';
import { showHeapShot } from './hill/heapShot3d.js';
import juice from '../data/juice.json';
import { showSunsetBattlefield } from './hill/sunsetBattlefield3d.js';
import { drawHands, drawRings } from './day/hands.js';
import { refreshCourtHand, updateCourtHand, removeCourtHand } from './day/courtHand3d.js';
import { LAYOUT } from './day/layout.js';
import { loadLegend, saveLegend, plantReign, captivesFor } from '../game/legend.js';

export class SunsetScene extends Phaser.Scene
{
    constructor ()
    {
        super('Sunset');
    }

    preload () { loadSounds(this,'Sunset'); }

    create (data)
    {
        readySounds(this.game);
        // Its models were fetched during the day; if some are still on their way, don't wait
        // more than a moment (sunset.json "modelWaitMs"): a long wait looked like a freeze.
        atMost(loadSunsetModels(), sunset.modelWaitMs).then(() => { if(this.sys.isActive()) this.build(data); });
    }

    build (data)
    {
        warmOffline();
        // The loops sound.json lists for this scene, if any (src/sound/sound.js).
        this.run = data.run;
        playSceneLoops(this);
        this.courtHand = null;
        this.dying = false;
        this.events.once('shutdown', () => removeCourtHand(this));

        // Phaser keeps the same scene object from one sunset to the next, so the flags
        // from the last sunset must be cleared here, or nextDay() and pick() would think
        // they had already run (this froze the game after the 2nd sunset).
        this.leaving = false;
        this.picking = false;
        this.offer = null;
        this.continuing=false;

        this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
        fire(this, 'sunset');

        // The day's impalings and its captured soldiers go into the lifetime Forest of the
        // Impaled (src/game/legend.js), saved now so a closed game loses nothing.
        const legend = loadLegend();
        plantReign(legend, this.run, true);
        saveLegend(legend);
        const captivesLine = `${captivesFor(this.run.day)} captives impaled for the forest`;

        const hasHeap = (this.run.deadPile?.count ?? 0) > 0;
        const closeHeap = hasHeap ? showHeapShot(this,this.run) : null;
        if (!hasHeap) showSunsetBattlefield(this, this.run);
        const realm = kingdomState(this.run);
        const report = this.run.lastCourtDay ?? {};
        const panel = royalPanel(this, 180, 55, 326, 82, {alpha:0.84}).setDepth(10);
        const title = royalText(this, 180, 31, `DAY ${this.run.day} SURVIVED`, { size: 23, color: ink.gold }).setDepth(11);
        const status = royalText(this, 180, 56, realm.mood, { size: 16, color: ink.ivory }).setDepth(11);
        const hint = royalText(this, 180, 79, hasHeap ? 'The cost of the reign' : captivesLine, { size: 15, bold: false, color: ink.muted }).setDepth(11);
        const tally = royalPanel(this, 180, 580, 326, 94, {alpha:0.86}).setDepth(10);
        const condemned = royalText(this, 95, 558, String(report.condemned ?? 0), { size: 34, color: ink.gold }).setDepth(11);
        const spared = royalText(this, 265, 558, String(report.spared ?? 0), { size: 34, color: ink.gold }).setDepth(11);
        const cLabel = royalText(this, 95, 584, 'Condemned today', { size: 14, bold: false }).setDepth(11);
        const sLabel = royalText(this, 265, 584, 'Spared today', { size: 14, bold: false }).setDepth(11);
        const total = royalText(this, 180, 611, `Reign: ${realm.condemned} condemned · ${realm.wrong} wrongful`, { size: 14, maxWidth: 304, color: ink.muted }).setDepth(11);
        this.battlefieldReport = [panel,title,status,hint,tally,condemned,spared,cLabel,sLabel,total];

        const showContinue=()=>{
            const button=addButton(this,180,500,'CONTINUE',()=>{
                if(this.continuing)return;
                this.continuing=true;this.showLetter();
            },2,{width:184,height:40}).setDepth(12);
            this.battlefieldReport.push(button);
        };
        if(hasHeap) this.time.delayedCall(Math.min(juice.pile.shotMs,sunset.victoryMs*.4),()=>{
            closeHeap();
            showSunsetBattlefield(this,this.run);
            hint.setText(captivesLine);
            showContinue();
        });
        else showContinue();
        this.picksLeft=spendCoinsOnPicks(this.run);
        // No time limit on the town view: the player decides when to continue.
    }

    // A single short dispatch. Tap anywhere to continue, or let it close automatically.
    // It sits between the victory shot and ring rewards; no controls during combat change.
    showLetter ()
    {
        this.battlefieldReport?.forEach(part => part.destroy());
        this.battlefieldReport = null;
        const letter = letterFor(this.run);
        if (!letter)
        {
            this.startPicking();
            return;
        }

        const l = letters.layout;
        const earth = toNumber(palette.earth);
        // The letter is a modal: prevent bright background objects showing through.
        const shade = this.add.rectangle(180, 320, 360, 640, toNumber(palette.night), 1);
        const paper = this.add.rectangle(l.x, l.y, l.width, l.height, toNumber(palette.bone));
        paper.setStrokeStyle(3, toNumber(palette.brass));
        const inner = this.add.rectangle(l.x, l.y, l.width - 12, l.height - 12, earth, 0);
        inner.setStrokeStyle(1, earth);
        const seal = this.add.circle(l.x, l.sealY, 10, toNumber(palette.blood));
        seal.setStrokeStyle(2, toNumber(palette.earth));
        const eagle = royalText(this, l.x, l.sealY, 'V', { size: 12, color: ink.gold });
        const title = royalText(this, l.x, l.headerY + 9, letter.title, { size: 20, maxWidth: 270, color: palette.earth });
        const body = royalParagraph(this, l.x, l.bodyY - 9, letter.body, { size: 19, maxWidth: 268, color: palette.earth });
        const hint = royalText(this, l.x, l.hintY, 'Tap to continue', { size: 14, color: palette.earth });
        const parts = [ shade, paper, inner, seal, eagle, title, body, hint ];
        if (letter.response)
        {
            parts.push(royalParagraph(this, l.x, l.responseY - 24, letter.response, { size: 17, maxWidth: 268, color: palette.blood }));
        }
        const tap = this.add.zone(180, 320, 360, 640).setInteractive();
        parts.push(tap);
        const card = this.add.container(0, 0, parts).setDepth(24);
        this.letterCard=card;

        let closed = false;
        let timer;
        const dismiss = () =>
        {
            if (closed) return;
            closed = true;
            timer?.remove();
            card.destroy();
            this.letterCard=null;
            this.startPicking();
        };
        tap.once(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, dismiss);
        timer = this.time.delayedCall(letters.autoMs, dismiss);
    }

    // A dark sheet over the hill, the TAKE A RING ribbon with the words under its eagle,
    // and the first offer. Vlad's hands are drawn now but hidden while he chooses (the
    // big framed rings fill the screen); they come back to catch the ring he takes.
    startPicking ()
    {
        this.add.rectangle(0, 0, 360, 512, toNumber(palette.night), sunset.sheetAlpha).setOrigin(0, 0).setDepth(20);
        royalText(this, 180, 48, 'THE ROYAL TREASURY', { size: 15, color: ink.gold }).setDepth(21);
        royalText(this, 180, 82, 'Choose a ring', { size: 28 }).setDepth(21);
        royalText(this, 180, 112, 'One power for the rest of your reign', { size: 14, bold: false, color: ink.muted }).setDepth(21);
        const honours = this.run.newTrophies ?? [];
        if (honours.length) royalText(this, 180, 133, `HONOUR EARNED · ${honours[0]}`, { size: 12, maxWidth: 320, color: ink.gold }).setDepth(21);
        drawHands(this, 21);
        refreshCourtHand(this);
        this.showOffer();
    }

    // Shows or hides Vlad's hands and the rings on them.
    showHands (on)
    {
        if (this.courtHand) this.courtHand.root.visible = on;
        [ this.leftHand, this.rightHand, this.handRings ].forEach((part) => part?.setVisible(on && !this.courtHand));
    }

    // Three rings to choose from (or the next day, if no picks or rings are left).
    showOffer ()
    {
        const offer = this.picksLeft > 0 ? ringOffer(this.run) : [];

        if (offer.length === 0)
        {
            this.time.delayedCall(sunset.leaveMs, () => this.nextDay());
            return;
        }

        this.showHands(false);
        this.offer?.destroy();
        this.offer = this.add.container(0, 0).setDepth(22);

        offer.forEach((ring, index) =>
        {
            const y = 204 + index * 145;
            const card = royalPanel(this, 180, y, 320, 126, { fill: ink.dark, border: ink.gold });
            const frame = this.add.image(83, y, sunset.frame).setScale(0.58);
            const picture = this.add.image(83, y + 4, ring.picture + sunset.bigSuffix).setScale(0.78);
            const name = royalText(this, 222, y - 28, ring.id.charAt(0).toUpperCase() + ring.id.slice(1) + ' ring', { size: 20, maxWidth: 174, color: ink.gold });
            const words = royalParagraph(this, 222, y - 6, ring.power, { size: 17, maxWidth: 176 });
            const row = this.add.zone(180, y, 320, 126).setInteractive({ useHandCursor: true });
            row.on('pointerdown', () => card.setAlpha(0.8));
            row.on('pointerout', () => card.setAlpha(1));
            row.once(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.pick(ring, picture));
            this.offer.add([card, frame, picture, name, words, row]);
        });

    }

    // He takes `ring`: the offer goes, his hands come back, and the ring (now its normal
    // size) flies down to his hand and slides onto a finger.
    pick (ring, picture)
    {
        if (this.picking) return;
        this.picking = true;

        this.run.rings.push(ring.id);
        awardTrophies(this.run, this.run.day);
        fire(this, 'ringPicked', { ring: ring.id });

        const target = LAYOUT.hands.left;
        this.offer.remove(picture);
        picture.setDepth(23).setTexture(ring.picture).setScale(1);
        this.offer.destroy();
        this.showHands(true);

        this.tweens.add({
            targets: picture,
            x: target.x + 80,
            y: target.y + 30,
            duration: sunset.flyMs,
            ease: 'Quad.easeIn',
            onComplete: () =>
            {
                picture.destroy();
                drawRings(this);
                refreshCourtHand(this);
                this.picksLeft -= 1;
                this.picking = false;
                this.time.delayedCall(sunset.nextOfferMs, () => this.showOffer());
            }
        });
    }

    update (time, delta) { updateCourtHand(this, Math.min(delta, 50)/1000); }

    nextDay ()
    {
        if (this.leaving) return;
        this.leaving = true;
        this.run.day += 1;
        startScene(this,'Day', { run: this.run });
    }
}

