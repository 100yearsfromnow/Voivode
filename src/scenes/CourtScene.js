// The court: Vlad judges prisoners one at a time, until the queue is empty or the sun sets.
//
// Each day 8 prisoners wait in the queue (prisonersPerDay in src/data/court.json), and a day
// lasts 75 seconds (dayLengthSeconds). The sand in the hourglass on the desk runs and never
// stops: it keeps moving while prisoners walk in, during verdict animations and while cards
// are open. The day ends when the queue is empty or the sun sets, whichever comes first.
// Judging fast means judging everyone; judging slowly means fewer mistakes. At sunset the
// prisoner at the desk is sent away and the siege starts.
//
// This file only connects the pieces. Each job has its own file in src/scenes/court/:
//   layout.js         where everything sits on the screen, and draw order
//   courtArt.js       the hall, the hill and stakes in its window, the desk, Vlad's hands
//   hillStrip.js      the thin top bar: the day, tonight's army; today's queue under it
//   gripCandles.js    the hall's candles: one lit candle per Grip point
//   dayClock.js       the hourglass (the day clock, with its candle) and sunset
//   prisonerPanel.js  the prisoner, the speech scroll, the name plate, the next prisoner
//   queue.js          how many prisoners are still waiting today
//   evidenceCards.js  the evidence objects on the desk, and the close-up card
//   deskThings.js     the chalice of blood (BLOODLUST) and the gold coins
//   seals.js          the wax pots (SPARE, FINE, JAIL, IMPALE), dragging a seal onto the prisoner
//   courtBlood.js     blood on the desk and the court getting redder
//   rulebook.js       the open RULEBOOK of decrees
//   question.js       the ASK button and the prisoner's answer
//   rings.js          Vlad's rings (the relics): tap a hand to see them
//   stakePile.js      the bundle of today's stakes, and locking IMPALE when they run out
//   tips.js           the small notes shown when you tap something on the desk
//   verdicts.js       what a verdict does, the GUILTY/INNOCENT stamp, and the revolt
//   bloodlust.js      the BLOODLUST streak: the chalice, crows, red light, edge pulse, banners
//   dawnCards.js      the cards shown at dawn (new decree, news, tonight's army)
//
// Every piece is a set of plain functions that take this scene as `scene`. What they draw
// and remember is kept on the scene (for example scene.prisoner, scene.timeLeft), so the
// pieces and the debug menu can all see it.
//
// At dawn, before the first prisoner, NEWS cards say which spared prisoners came back
// and what they did (src/consequences/consequences.js, numbers in src/data/consequences.json).
//
// Triple-tap the top-left corner to open the debug menu (src/debug/debugMenu.js).
// The layout to match is art/reference/layout_target.png.
//
// All numbers that tune the game (day length, question cost, jail cells, chances, grip)
// are in src/data/court.json.
// All prisoner text is in src/data/prisoners.json, the armies in src/data/armies.json,
// the decrees (the rules of evidence) in src/data/decrees.json.
import Phaser from 'phaser';
import { readDawnNews, returnNow } from '../consequences/consequences.js';
import { changeGripBy } from '../court/grip.js';
import { newRun } from '../court/newRun.js';
import { fillStakes, stakesPerDay } from '../court/stakes.js';
import { debugOptions, watchDebugCorner, drawDebugMenu } from '../debug/debugMenu.js';
import { ringsAreFull } from '../relics/relics.js';
import { removeLookTextures } from '../effects/prisonerLooks.js';
import { addPixelText } from '../ui/pixelFont.js';
import palette from '../data/palette.json';
import { refreshBloodlust } from './court/bloodlust.js';
import { createBloodLayers } from './court/courtBlood.js';
import { drawCourtArt, drawRingsOnHand } from './court/courtArt.js';
import { announceNewDecree, armyCard, showDawnCards } from './court/dawnCards.js';
import { dayLengthToday, createSunBar, drawSun, sunset } from './court/dayClock.js';
import { drawTellBorders } from './court/evidenceCards.js';
import { createChalice, drawGold } from './court/deskThings.js';
import { createGripCandles, drawGripCandles } from './court/gripCandles.js';
import { drawHill, drawArmy, createGripPips, drawGripPips } from './court/hillStrip.js';
import { LAYOUT, DEPTH } from './court/layout.js';
import { createPrisonerTap } from './court/prisonerPanel.js';
import { createQuestionButton, drawQuestionButton } from './court/question.js';
import { drawRings } from './court/rings.js';
import { createRulebookButton } from './court/rulebook.js';
import { createPot, createJailPot, createFinePot } from './court/seals.js';
import { drawStakePile } from './court/stakePile.js';
import { afterVerdict, showRevolt } from './court/verdicts.js';

export class CourtScene extends Phaser.Scene
{
    constructor ()
    {
        super('Court');
    }

    // init runs every time the scene starts. `data` is what the last scene passed in:
    // the siege screen passes { run } to carry the reign into the next day.
    // With no run (a new game, or RESTART), a fresh one is made.
    init (data = {})
    {
        this.run = data.run ?? newRun();
        this.day = this.run.day;
        this.grip = this.run.grip;

        this.prisonerNumber = 0;  // which prisoner of the day (1, 2, 3... up to prisonersPerDay)
        this.looksToday = null;   // the looks and names already seen today (src/court/prisonerLook.js)
        this.lookTextures = null; // the current prisoner's recoloured pictures (src/effects/prisonerLooks.js)
        this.verdicts = [];       // today's verdicts in order, for the combos at the siege
        this.spareRun = 0;        // prisoners spared in a row today: every 2 cost Grip (src/court/grip.js)
        this.impaledToday = 0;    // prisoners impaled today: the court's red light grows with it
        this.crows = null;        // the crows over the hill (src/effects/crows.js); more with a bigger streak
        this.edgePulse = null;    // the red pulse round the screen edges, at a high streak
        this.crowLayer = null;    // what the crows fly in (left over from yesterday's court otherwise)

        // The BLOODLUST streak (run.bloodlust) carries over from yesterday, but the banners
        // reached (and their siege bonuses) start afresh each day.
        this.run.bloodlustBanners = [];
        this.prisoner = null;     // the prisoner being judged right now

        // Phaser keeps a scene's own fields when it starts again the next day, but the things
        // they pointed at are gone. Forget them, so each piece draws its things afresh.
        [ 'topBar', 'stakePile', 'impaleLabel', 'jailLabel', 'tip',
            'prisonerText', 'speechTimer', 'truthStamp', 'armyText', 'dayText', 'queueCount',
            'debugGuilt', 'bigCard', 'rulebook', 'dawnCard', 'prisonerParts', 'stage', 'candles',
            'goldPile', 'coinTap', 'potLabels', 'heldSeal', 'handRings', 'potSeals' ]
            .forEach((name) => { this[name] = null; });
        this.pressing = false;    // true while the hand presses the seal down (courtArt.js)
        this.handsTappable = false; // the new day's hands are not tappable yet (see rings.js)
        this.debugMenu = null;    // the debug menu, while it is open (it stops the sun)

        // The day clock. The Sand of Wallachia relic makes the day longer.
        this.dayLength = dayLengthToday(this); // seconds from dawn to sunset
        this.timeLeft = this.dayLength;         // seconds of daylight left
        this.sunHasSet = false;                 // true once the sun has set: off to the siege
        this.dayStarted = false;                // true once the first prisoner comes in: the sun starts moving

        this.asked = false;       // true once Vlad has asked this prisoner a QUESTION
        this.cellsUsed = 0;       // jail cells filled today (see jailCellsPerDay in court.json)

        // Dawn: the day's stakes (court.json stakesPerDay, plus the Forest Axe). Each
        // impaling uses one; with none left the IMPALE seal locks (src/court/stakes.js).
        fillStakes(this.run);

        // What the player can do right now:
        //   'judging' = a prisoner is at the desk: seals can be stamped
        //   'waiting' = a prisoner walking in, a verdict playing out, a card or the revolt screen
        // The sun moves in both (see update).
        this.state = 'waiting';

        announceNewDecree(this);
    }

    create ()
    {
        this.cameras.main.setBackgroundColor(palette.night);

        // When the day ends, the last prisoner's recoloured pictures are thrown away.
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => removeLookTextures(this, this.lookTextures ?? []));

        // The hall, the hill in its window, the desk and Vlad's hands, behind everything else.
        drawCourtArt(this);

        // The candles in the hall: one lit for each Grip point.
        createGripCandles(this);

        // The thin bar at the top: DAY and tonight's ARMY (and the GRIP pips with SHOW NUMBERS ON).
        drawHill(this);
        createGripPips(this);
        drawArmy(this);

        // On the desk top: the chalice and coins, the RULEBOOK, the hourglass (the day clock).
        createChalice(this);
        drawGold(this);
        createRulebookButton(this);
        createSunBar(this);

        // The wax pots, in one row on the near desk: SPARE, FINE, JAIL, IMPALE.
        createPot(this, 'spare', 'pot_red', palette.red, 'SPARE');
        createFinePot(this);
        createJailPot(this);
        this.impaleSeal = createPot(this, 'impale', 'pot_black', palette.iron, null);
        drawStakePile(this); // the bundle of stakes left today; with none, IMPALE is locked

        drawRings(this);     // tap a hand to see Vlad's rings (the relics)
        createPrisonerTap(this);
        createQuestionButton(this);

        createBloodLayers(this);

        // Yesterday's streak carries over: the counter, crows and red light start where it left off.
        refreshBloodlust(this);

        watchDebugCorner(this, () => this.openDebugMenu());

        this.startDay();
    }

    // Dawn: first the NEWS cards (spared prisoners coming back), then the first prisoner.
    // News can change grip, the hill and tonight's Resolve, so those are drawn again.
    startDay ()
    {
        const cards = readDawnNews(this.run).concat(this.run.dawnCards);
        this.run.dawnCards = [];

        // Last card: who attacks tonight. It comes after the news, which can change their strength.
        cards.push(armyCard(this));

        this.grip = this.run.grip;
        drawGripPips(this);
        drawGold(this);
        drawHill(this);
        drawArmy(this);

        // Once the cards are put away, the candles show any Grip the news cost or won.
        showDawnCards(this, cards, () =>
        {
            drawGripCandles(this);
            afterVerdict(this);
        });
    }

    // Runs every frame. `delta` is how many milliseconds passed since the last frame.
    update (time, delta)
    {
        // The sand starts running when the first prisoner comes in (the dawn cards come before
        // that) and then never stops: not while a prisoner walks in, not during a verdict animation, not
        // while a card or the rulebook is open. Only the debug menu stops it.
        if (!this.dayStarted || this.debugMenu)
        {
            return;
        }

        if (this.timeLeft > 0)
        {
            this.timeLeft = Math.max(0, this.timeLeft - delta / 1000);
            drawSun(this);

            // The QUESTION button goes grey once there isn't enough daylight left to ask.
            drawQuestionButton(this);
        }

        // Sunset. A prisoner at the desk is sent away at once. If a verdict is still playing
        // out (or a prisoner is walking in), the court waits for it to finish (see dayClock.js).
        if (this.timeLeft <= 0)
        {
            sunset(this);
        }
    }

    // ---------------------------------------------------------------- Grip

    // Adds `amount` to Grip (it can be negative), keeping it between 0 and the max
    // (and above the Dread Banner's floor while enough stakes stand: src/court/grip.js).
    changeGrip (amount)
    {
        this.grip = changeGripBy(this.run, this.grip, amount);
        drawGripPips(this);
        drawGripCandles(this); // a candle goes out (or lights again)
    }

    // ---------------------------------------------------------------- Gold

    // Adds `amount` gold (a fine, or the debug menu) and redraws the gold at the top.
    changeGold (amount)
    {
        this.run.gold += amount;
        drawGold(this);
    }

    // ---------------------------------------------------------------- Debug menu
    // The menu itself is drawn in src/debug/debugMenu.js. These methods are the court's
    // side of it: the menu calls them, so they stay on the scene.

    // Opens the menu, or draws it again with the latest values if it is already open.
    openDebugMenu ()
    {
        if (this.debugMenu)
        {
            this.debugMenu.destroy();
        }

        this.debugMenu = drawDebugMenu(this);
    }

    closeDebugMenu ()
    {
        debugOptions.page = 'main'; // open on the main page next time

        if (this.debugMenu)
        {
            this.debugMenu.destroy();
            this.debugMenu = null;
        }
    }

    // Starts the court again on another day. The hill, relics and grip carry over;
    // today's verdicts so far are dropped.
    jumpToDay (day)
    {
        this.run.day = day;
        this.run.grip = this.grip;
        this.scene.start('Court', { run: this.run });
    }

    // Gives Vlad a relic he doesn't have, or takes away one he does. With all rings full,
    // a new relic is not given (take one away first).
    toggleRelic (id)
    {
        const index = this.run.relics.indexOf(id);
        const stakesBefore = stakesPerDay(this.run); // the Forest Axe changes this

        if (index >= 0)
        {
            this.run.relics.splice(index, 1);
        }
        else if (!ringsAreFull(this.run))
        {
            this.run.relics.push(id);
        }

        // Show the change: the rings, the Golden Cup's frame on today's evidence, and the
        // army's STRENGTH (the Sultan's Nightmare lowers it).
        drawRings(this);
        drawRingsOnHand(this);
        drawTellBorders(this);
        drawArmy(this);

        // The Forest Axe changes how many stakes Vlad has today. Those already used stay used.
        this.run.stakesToday = Math.max(0, this.run.stakesToday + stakesPerDay(this.run) - stakesBefore);
        drawStakePile(this);

        // The Sand of Wallachia changes how long today is. The time already gone stays gone.
        const timeGone = this.dayLength - this.timeLeft;
        this.dayLength = dayLengthToday(this);
        this.timeLeft = Math.max(0, this.dayLength - timeGone);
        drawSun(this);
    }

    // Debug: the sun sets now (it happens when the debug menu closes, as the sun stands
    // still while the menu is open).
    skipToSunset ()
    {
        this.timeLeft = 0;
        this.closeDebugMenu();
    }

    // A spared prisoner of `type` comes back right now, as a betrayal (guilty) or a repayment.
    // The NEWS card shows at once, over the court; the day carries on after it.
    debugReturn (type, guilty)
    {
        this.closeDebugMenu();

        const card = returnNow(this.run, type, guilty);
        const wasJudging = this.state === 'judging';

        // The news may have changed grip, the hill or tonight's Resolve.
        this.grip = this.run.grip;
        drawGripPips(this);
        drawHill(this);
        this.hillDrips.removeAll(true); // the drips belonged to the old stake positions
        drawArmy(this);

        showDawnCards(this, [ card ], () =>
        {
            drawGripCandles(this);

            if (this.grip <= 0)
            {
                showRevolt(this);
            }
            else if (wasJudging)
            {
                this.state = 'judging';
            }
        });
    }

    // With SHOW GUILT on, a small GUILTY or INNOCENT label sits just under the top bar, at the right.
    drawDebugGuilt ()
    {
        if (this.debugGuilt)
        {
            this.debugGuilt.destroy();
            this.debugGuilt = null;
        }

        if (!debugOptions.showGuilt || !this.prisoner)
        {
            return;
        }

        const spot = LAYOUT.debugGuilt;
        let word = this.prisoner.guilty ? 'GUILTY' : 'INNOCENT';
        const color = this.prisoner.guilty ? palette.red : palette.bone;

        if (this.prisoner.sworn)
        {
            word += ' LOYAL';
        }

        this.debugGuilt = addPixelText(this, spot.x, spot.y, word, color, 1);
        this.debugGuilt.setOrigin(1, 0.5).setDepth(DEPTH.words);
    }
}
