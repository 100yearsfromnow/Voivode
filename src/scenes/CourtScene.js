// The court: Vlad judges prisoners one at a time, until the sun sets.
// Greybox version: plain boxes and pixel text, no art yet.
//
// A day lasts 90 seconds (dayLengthSeconds in src/data/court.json). The sun crosses the bar at
// the top; prisoners keep coming until it sets. Judging fast means more stakes on the hill,
// judging slowly means fewer mistakes. At sunset the prisoner at the desk is sent away
// (it counts as sparing them) and the siege starts.
//
// Screen layout (270 x 480), top to bottom:
//   the hill: one small mark per standing stake
//   loyalty pips and day counter
//   tonight's army and its Resolve (the score needed to beat it)
//   sun bar (the sun moves left to right; at the right end it sets)
//   prisoner box: type, plea, and their answer if Vlad asked a QUESTION
//   evidence cards (tap to enlarge): up to 2, or up to 3 from day 4
//   RULEBOOK (the decrees in force)                  JAIL pot (grey seal, 2 cells a day)
//   QUESTION (costs daylight, once per prisoner)
//   red pot (spare)          warrant                 black pot (impale)
//   5 ring slots: the relics Vlad wears (tap one to read it)
//
// At dawn, before the first prisoner, NEWS cards say which spared prisoners came back
// and what they did (src/consequences/consequences.js, numbers in src/data/consequences.json).
//
// Triple-tap the top-left corner to open the debug menu (src/debug/debugMenu.js).
//
// All numbers that tune the game (day length, question cost, jail cells, chances, loyalty)
// are in src/data/court.json.
// All prisoner text is in src/data/prisoners.json, the armies in src/data/armies.json,
// the decrees (the rules of evidence) in src/data/decrees.json.
import Phaser from 'phaser';
import { addPixelText, addPixelParagraph } from '../ui/pixelFont.js';
import { addButton } from '../ui/button.js';
import { makePrisoner, countsAsInnocent } from '../court/makePrisoner.js';
import { activeDecrees, newDecreeOn, decreeDay } from '../court/decrees.js';
import decreeData from '../data/decrees.json';
import { newRun, makeStake } from '../court/newRun.js';
import palette from '../data/palette.json';
import prisonerData from '../data/prisoners.json';
import rules from '../data/court.json';
import armyData from '../data/armies.json';
import effects from '../data/effects.json';
import { spray, drip, splat, pick, hillDrip } from '../effects/blood.js';
import { makeStage, makeFigure, walkIn, playSpare, playImpale, playJail } from '../effects/verdictAnimations.js';
import { ditherTexture } from '../effects/redDither.js';
import { ownedRelics, ownedEffects, sumOfEffects, ringsAreFull } from '../relics/relics.js';
import { addRelicBox } from '../ui/relicBox.js';
import { showFirstHint, hideHint } from '../ui/hints.js';
import relicData from '../data/relics.json';
import { debugOptions, watchDebugCorner, drawDebugMenu } from '../debug/debugMenu.js';
import { recordSpare, readDawnNews, returnNow, resolveLabel, hiddenCardsToday, useRumour } from '../consequences/consequences.js';

// Turns '#8C1C1C' into 0x8C1C1C, the number form Phaser shapes want.
const toNumber = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;

// Where things sit on the screen. Kept together so the layout is easy to change.
const LAYOUT = {
    hillY: 6,
    pipsY: 20,
    armyY: 32,
    sunBar: { y: 43, left: 10, width: 250 },
    prisonerBox: { x: 135, y: 132, width: 250, height: 160 },
    cardsY: 262,
    cardHeight: 88,
    cardHeightForThree: 96, // three cards are narrower, so they get a little taller
    rulebook: { x: 38, y: 326, width: 56, height: 22 },
    question: { x: 38, y: 354, width: 56, height: 24 },
    warrant: { x: 135, y: 392, width: 110, height: 74 },
    redPot: { x: 38, y: 404 },
    blackPot: { x: 232, y: 404 },
    jailPot: { x: 232, y: 334 },
    rings: { y: 463, radius: 12, gap: 32 }
};

// Draw order: bigger numbers are drawn on top.
//   background: the red speckle behind the court (see createBloodLayers)
//   splats:     blood stains on the desk, under the warrant and pots
//   spray:      blood flying through the air, over everything on the desk
const DEPTH = { background: -2, splats: -1, seal: 10, spray: 20, overlay: 50, verdict: 60 };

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
        this.loyalty = this.run.loyalty;

        this.prisonerNumber = 0;  // which prisoner of the day (1, 2, 3...)
        this.verdicts = [];       // today's verdicts in order, for the combos at the siege
        this.prisoner = null;     // the prisoner being judged right now
        this.debugMenu = null;    // the debug menu, while it is open (it stops the sun)

        // The day clock. The Sand of Wallachia relic makes the day longer.
        this.dayLength = this.dayLengthToday(); // seconds from dawn to sunset
        this.timeLeft = this.dayLength;         // seconds of daylight left
        this.sunHasSet = false;                 // true once the sun has set: off to the siege

        this.asked = false;       // true once Vlad has asked this prisoner a QUESTION
        this.cellsUsed = 0;       // jail cells filled today (see jailCellsPerDay in court.json)

        // What the player can do right now:
        //   'judging' = the sun is moving, seals can be stamped
        //   'waiting' = showing a verdict, a card or the revolt screen: the sun stands still
        this.state = 'waiting';

        this.announceNewDecree();
    }

    // At dawn on day 2 and after, a new decree comes into force: put its card in the
    // queue of dawn cards shown before the first prisoner. `decreeCardDay` remembers which
    // day was already announced, so the card is not queued twice for the same day.
    announceNewDecree ()
    {
        const decree = newDecreeOn(this.day);

        if (!decree || this.run.decreeCardDay === this.day)
        {
            return;
        }

        this.run.decreeCardDay = this.day;
        const card = decreeData.dawnCard;
        this.run.dawnCards.push({ kind: 'decree', title: card.title, text: decree.text, effect: card.note });
    }

    create ()
    {
        this.cameras.main.setBackgroundColor(palette.night);

        this.drawHill();
        this.createLoyaltyPips();
        this.drawArmy();
        this.createSunBar();
        this.createWarrant();

        this.createPot(LAYOUT.redPot, 'spare', palette.red, 'SPARE');
        this.createPot(LAYOUT.blackPot, 'impale', palette.iron, 'IMPALE');
        this.createJailPot();

        this.drawRings();
        this.createRulebookButton();
        this.createQuestionButton();

        this.createBloodLayers();

        watchDebugCorner(this, () => this.openDebugMenu());

        this.startDay();
    }

    // Dawn: first the NEWS cards (spared prisoners coming back), then the first prisoner.
    // News can change loyalty, the hill and tonight's Resolve, so those are drawn again.
    startDay ()
    {
        const cards = readDawnNews(this.run).concat(this.run.dawnCards);
        this.run.dawnCards = [];

        // Last card: who attacks tonight. It comes after the news, which can change their strength.
        cards.push(this.armyCard());

        this.loyalty = this.run.loyalty;
        this.drawLoyaltyPips();
        this.drawHill();
        this.drawArmy();

        this.showDawnCards(cards, () => this.afterVerdict());
    }

    // The dawn card for tonight's army: its name, who they are, and how strong they are.
    armyCard ()
    {
        const army = armyData.armies[this.day - 1];

        return {
            title: armyData.dawnCard.title,
            text: `${army.name}: ${army.about}`,
            effect: resolveLabel(this.run, army),
            good: false
        };
    }

    // Runs every frame. `delta` is how many milliseconds passed since the last frame.
    update (time, delta)
    {
        // The sun only moves while a prisoner is at the desk. It stands still while a verdict
        // plays out, and while the debug menu or a NEWS card is open. Reading an evidence card
        // or the rulebook does NOT stop it: reading costs daylight.
        if (this.state !== 'judging' || this.debugMenu || this.dawnCard)
        {
            return;
        }

        this.timeLeft -= delta / 1000;
        this.drawSun();

        if (this.timeLeft <= 0)
        {
            this.sunset();
        }
    }

    // ---------------------------------------------------------------- Hill and army

    // A thin strip at the very top: one small upright mark per standing stake.
    // Fresh stakes (put up today, full Chips tonight) are pale bone.
    // Rotting stakes (they stood through one siege already, half Chips tonight) are brown.
    drawHill ()
    {
        if (this.hill)
        {
            this.hill.destroy();
        }

        const y = LAYOUT.hillY;
        const parts = [];

        parts.push(this.add.rectangle(135, y, 270, 12, toNumber(palette.earth)));
        parts.push(addPixelText(this, 14, y, 'HILL', palette.brass, 1));

        this.run.stakes.forEach((stake, index) =>
        {
            const color = stake.sieges === 0 ? palette.bone : palette.wood;
            parts.push(this.add.rectangle(this.stakeMarkX(index), y, 2, 8, toNumber(color)));
        });

        const count = String(this.run.stakes.length);
        parts.push(addPixelText(this, 262, y, count, palette.bone, 1).setOrigin(1, 0.5));

        this.hill = this.add.container(0, 0, parts);
    }

    // Where stake mark number `index` sits on the hill strip. The marks are 5 pixels apart,
    // or closer (down to 3) when there are many stakes, so they all fit before the count.
    stakeMarkX (index)
    {
        const room = 220; // pixels between the word HILL and the count at the right
        const gap = Phaser.Math.Clamp(Math.floor(room / Math.max(1, this.run.stakes.length)), 3, 5);

        return 34 + index * gap;
    }

    // One line saying who attacks tonight and how much score it takes to beat them.
    // If today's news changed the Resolve, it shows the new number and the change,
    // e.g. "RESOLVE 96 (80 +20%)".
    drawArmy ()
    {
        if (this.armyText)
        {
            this.armyText.destroy();
        }

        const army = armyData.armies[this.day - 1];
        const label = `${army.name}  ${resolveLabel(this.run, army)}`;

        this.armyText = addPixelText(this, 135, LAYOUT.armyY, label, palette.fire, 1);
    }

    // ---------------------------------------------------------------- Loyalty

    // Ten small squares at the top. Lit (gold) squares are loyalty points.
    createLoyaltyPips ()
    {
        addPixelText(this, 30, LAYOUT.pipsY, 'LOYALTY', palette.bone, 1);

        this.pips = [];

        for (let i = 0; i < rules.loyalty.max; i++)
        {
            const pip = this.add.rectangle(68 + i * 11, LAYOUT.pipsY, 8, 8, toNumber(palette.gold));
            this.pips.push(pip);
        }

        this.drawLoyaltyPips();
    }

    // Colours each pip: gold if lit, dark if not.
    drawLoyaltyPips ()
    {
        this.pips.forEach((pip, index) =>
        {
            const lit = index < this.loyalty;
            pip.setFillStyle(toNumber(lit ? palette.gold : palette.earth));
        });
    }

    // Adds `amount` to loyalty (it can be negative), keeping it between 0 and the max.
    changeLoyalty (amount)
    {
        this.loyalty = Phaser.Math.Clamp(this.loyalty + amount, 0, rules.loyalty.max);
        this.drawLoyaltyPips();
    }

    // Shows "DAY 1  NO.3" in the top right: the day, and which prisoner of the day this is.
    drawDayCounter ()
    {
        if (this.dayCounter)
        {
            this.dayCounter.destroy();
        }

        const label = `DAY ${this.day}  NO.${this.prisonerNumber}`;
        this.dayCounter = addPixelText(this, 228, LAYOUT.pipsY, label, palette.bone, 1);
    }

    // ---------------------------------------------------------------- The sun (day clock)

    // How long today lasts, in seconds: dayLengthSeconds from court.json, plus the
    // Sand of Wallachia relic's extra seconds.
    dayLengthToday ()
    {
        return rules.dayLengthSeconds + sumOfEffects(this.run, 'extraDaySeconds', 'seconds');
    }

    // The bar at the top: a dark groove for the sky, a strip that fills in behind the sun
    // as the day goes by, and the sun itself.
    createSunBar ()
    {
        const bar = LAYOUT.sunBar;

        // The groove: the whole day, from dawn (left) to sunset (right).
        this.add.rectangle(bar.left + bar.width / 2, bar.y, bar.width, 4, toNumber(palette.sky));

        // The part of the day already gone. Its origin is its left edge, so it grows to the right.
        this.sunTrail = this.add.rectangle(bar.left, bar.y, 0, 4, toNumber(palette.brass));
        this.sunTrail.setOrigin(0, 0.5);

        // The sun: a round blob that moves along the groove.
        this.sun = this.add.circle(bar.left, bar.y, 5, toNumber(palette.gold));

        this.drawSun();
    }

    // Moves the sun to match the time of day. It goes from gold to orange to red as it sets.
    drawSun ()
    {
        const bar = LAYOUT.sunBar;
        const dayGone = Phaser.Math.Clamp(1 - this.timeLeft / this.dayLength, 0, 1);

        // Whole pixels only, to keep the pixel-art look.
        const travelled = Math.round(bar.width * dayGone);
        this.sun.setPosition(bar.left + travelled, bar.y);
        this.sunTrail.setSize(travelled, 4);

        let color = palette.gold;
        if (dayGone > 0.9)
        {
            color = palette.red;
        }
        else if (dayGone > 0.75)
        {
            color = palette.fire;
        }

        this.sun.setFillStyle(toNumber(color));
        this.sunTrail.setFillStyle(toNumber(dayGone > 0.75 ? palette.blood : palette.brass));
    }

    // The sun has set: the prisoner at the desk is sent away (it counts as sparing them),
    // and after their truth is shown the siege starts (see afterVerdict).
    sunset ()
    {
        this.timeLeft = 0;
        this.sunHasSet = true;
        this.drawSun();
        this.giveVerdict('sunset');
    }

    // Takes `seconds` of daylight away (used by the QUESTION button). Never below 0:
    // the sun sets on the next frame if it reaches 0.
    spendDaylight (seconds)
    {
        this.timeLeft = Math.max(0, this.timeLeft - seconds);
        this.drawSun();
    }

    // Leaves the court for the siege, saving today's loyalty into the run first.
    goToSiege ()
    {
        this.run.loyalty = this.loyalty;
        this.scene.start('Siege', { run: this.run, verdicts: this.verdicts });
    }

    // ---------------------------------------------------------------- Prisoner and evidence

    // Brings in the next prisoner. Prisoners keep coming until the sun sets.
    nextPrisoner ()
    {
        // Clear away the last prisoner's box, cards and stamp.
        if (this.prisonerParts)
        {
            this.prisonerParts.destroy();
        }

        this.prisonerNumber += 1;

        // A spared Saxon merchant's betrayal can hide evidence cards today.
        this.prisoner = makePrisoner(prisonerData, rules, this.day, hiddenCardsToday(this.run));

        // Everything about this prisoner goes in one Container, so it can be removed in one go.
        this.prisonerParts = this.add.container(0, 0);

        this.drawPrisoner(this.prisoner);

        // A spared Beggar's rumour: the first guilty prisoner of the day glows gold.
        if (useRumour(this.run, this.prisoner))
        {
            this.drawRumourGlow();
        }
        this.drawEvidence(this.prisoner.evidence);
        this.drawDayCounter();
        this.drawDebugGuilt();

        // A new prisoner can be asked a question again.
        this.asked = false;
        this.drawQuestionButton();

        // The prisoner walks in. The clock only starts once they are standing in front of you.
        this.arrive();
    }

    // The new prisoner walks in from the side, then judging begins.
    // They come from the opposite side to the one the last spared prisoner walked off to.
    arrive ()
    {
        if (debugOptions.cutawayOff)
        {
            // Debug menu: animations off. Judging starts at once.
            this.state = 'judging';
            this.showPrisonerHint();
            return;
        }

        this.state = 'waiting';
        walkIn(this, this.stage, this.figure, this.enterFrom ?? 'left', () =>
        {
            this.state = 'judging';
            this.showPrisonerHint();
        });
    }

    // Day 1 only: one hint per prisoner, each shown once, after they have walked in (so it
    // never hides the walk). First how to judge, then the RULEBOOK, then what the last
    // verdict did (stakes scare armies, spared people return), then QUESTION and JAIL.
    showPrisonerHint ()
    {
        const lastVerdict = this.verdicts.length > 0 ? this.verdicts[this.verdicts.length - 1].verdict : null;
        showFirstHint(this, [ 'seal', 'rulebook', lastVerdict, 'question', 'jail' ]);
    }

    // The top half: a box with a stand-in figure, the prisoner's type and their plea.
    // The bottom of the box is left free for their answer to a QUESTION (see showAnswer).
    drawPrisoner (prisoner)
    {
        const box = LAYOUT.prisonerBox;
        const top = box.y - box.height / 2;

        const frame = this.add.rectangle(box.x, box.y, box.width, box.height, toNumber(palette.earth));
        frame.setStrokeStyle(1, toNumber(palette.wood));

        // The stage: the window above the name where the prisoner stands. The verdict
        // animations happen in here, and anything outside it is cut off.
        this.stage = makeStage(this, { x: box.x - box.width / 2 + 1, y: top + 1, width: box.width - 2, height: 77 });

        // A plain greybox figure where the prisoner's portrait will go later.
        // (x, y) is the point between its feet.
        this.figure = makeFigure(this, box.x, top + 76);
        this.stage.add(this.figure);

        const name = addPixelText(this, box.x, top + 86, prisoner.name, palette.gold, 2);

        const plea = addPixelParagraph(this, box.x, top + 102, prisoner.plea, palette.bone, 1, box.width - 20);

        this.prisonerParts.add([ frame, this.stage, name, plea ]);
    }

    // The Beggar's rumour: a gold frame around the prisoner box, 2 pixels thick, and a word
    // at the top. Plain pixels, no blur, so it stays sharp.
    drawRumourGlow ()
    {
        const box = LAYOUT.prisonerBox;

        const glow = this.add.rectangle(box.x, box.y, box.width + 4, box.height + 4);
        glow.setStrokeStyle(2, toNumber(palette.gold));

        const word = addPixelText(this, box.x - box.width / 2 + 6, box.y - box.height / 2 + 8, 'RUMOUR', palette.gold, 1);
        word.setOrigin(0, 0.5);

        this.prisonerParts.add([ glow, word ]);
    }

    // The evidence cards: one, two or three boxes side by side. Tap one to read it bigger.
    drawEvidence (evidence)
    {
        this.evidenceCards = [];
        this.tellFrame = null; // the old one went with the last prisoner's things

        // Card widths for 1, 2 and 3 cards. Three cards are narrow, so they are a bit taller.
        const widths = { 1: 160, 2: 125, 3: 82 };
        const cardWidth = widths[evidence.length] ?? 82;
        const cardHeight = evidence.length >= 3 ? LAYOUT.cardHeightForThree : LAYOUT.cardHeight;
        const gap = evidence.length >= 3 ? 6 : 8;
        const totalWidth = evidence.length * cardWidth + (evidence.length - 1) * gap;
        const left = 135 - totalWidth / 2;

        evidence.forEach((text, index) =>
        {
            const x = left + cardWidth / 2 + index * (cardWidth + gap);
            this.drawCard(x, LAYOUT.cardsY, cardWidth, cardHeight, text);
        });

        this.drawTellBorders();
    }

    // The Golden Cup relic: the evidence card with a tell gets a faint gold border.
    // The border is a thin gold frame just outside the card, where it shows against the dark desk.
    // Called again when relics change (debug menu), so it first removes any old frame.
    drawTellBorders ()
    {
        if (this.tellFrame)
        {
            this.tellFrame.destroy();
            this.tellFrame = null;
        }

        const cup = ownedEffects(this.run, 'tellBorder')[0];
        const card = this.evidenceCards[this.prisoner.tellIndex];

        if (!cup || !card)
        {
            return;
        }

        const thickness = cup.width;
        this.tellFrame = this.add.rectangle(card.x, card.y, card.width + thickness * 2, card.height + thickness * 2, toNumber(palette[cup.color]));

        // Put it at the very back of this prisoner's things, so the card is drawn over it.
        this.prisonerParts.addAt(this.tellFrame, 0);
    }

    // One small evidence card.
    drawCard (x, y, width, height, text)
    {
        const top = y - height / 2;

        const card = this.add.rectangle(x, y, width, height, toNumber(palette.bone));
        card.setStrokeStyle(1, toNumber(palette.brass));

        const label = addPixelText(this, x, top + 9, 'EVIDENCE', palette.blood, 1);
        const words = addPixelParagraph(this, x, top + 20, text, palette.earth, 1, width - 10);

        card.setInteractive();
        card.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.openCard(text));
        this.evidenceCards.push(card);

        this.prisonerParts.add([ card, label, words ]);
    }

    // Shows one evidence card large in the middle of the screen. Tap it again to close it.
    openCard (text)
    {
        if (this.state !== 'judging' || this.bigCard)
        {
            return;
        }

        // A dark sheet over everything. It also catches taps, so nothing behind it can be touched.
        const shade = this.add.rectangle(135, 240, 270, 480, toNumber(palette.night), 0.85);

        const words = addPixelParagraph(this, 135, 0, text, palette.earth, 2, 220);
        const cardHeight = words.height + 56;
        const top = 240 - cardHeight / 2;
        words.setY(top + 36);

        const card = this.add.rectangle(135, 240, 240, cardHeight, toNumber(palette.bone));
        card.setStrokeStyle(2, toNumber(palette.brass));

        const label = addPixelText(this, 135, top + 16, 'EVIDENCE', palette.blood, 2);
        const hint = addPixelText(this, 135, top + cardHeight + 12, 'Tap to close', palette.bone, 1);

        this.bigCard = this.add.container(0, 0, [ shade, card, label, words, hint ]);
        this.bigCard.setDepth(DEPTH.overlay);

        shade.setInteractive();
        shade.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.closeCard());
    }

    closeCard ()
    {
        if (this.bigCard)
        {
            this.bigCard.destroy();
            this.bigCard = null;
        }
    }

    // ---------------------------------------------------------------- Warrant and wax pots

    // The warrant: the paper the seal is pressed onto.
    createWarrant ()
    {
        const w = LAYOUT.warrant;

        this.warrant = this.add.rectangle(w.x, w.y, w.width, w.height, toNumber(palette.bone));
        this.warrant.setStrokeStyle(1, toNumber(palette.brass));

        addPixelText(this, w.x, w.y - w.height / 2 + 10, 'WARRANT', palette.earth, 1);

        // A hint in the middle of the paper. The wax mark covers it once a seal is pressed.
        addPixelText(this, w.x, w.y + 6, 'Drag a seal here', palette.brass, 1);
    }

    // A wax pot with a seal sitting on top. The seal can be dragged onto the warrant.
    //   verdict: 'spare', 'impale' or 'jail'
    //   label: the word under the pot, or null to draw only the seal (the jail pot draws its own)
    // Returns the seal.
    createPot (spot, verdict, waxColor, label)
    {
        // The pot.
        if (label)
        {
            const pot = this.add.rectangle(spot.x, spot.y + 14, 48, 36, toNumber(palette.wood));
            pot.setStrokeStyle(1, toNumber(palette.brass));
            addPixelText(this, spot.x, spot.y + 44, label, palette.bone, 1);
        }

        // The seal: a round blob of wax, sitting in the mouth of the pot.
        const seal = this.add.circle(spot.x, spot.y - 6, 15, toNumber(waxColor));
        seal.setStrokeStyle(2, toNumber(palette.brass));
        seal.setDepth(DEPTH.seal);

        seal.setInteractive({ draggable: true });

        // While dragging, the seal follows the finger.
        seal.on(Phaser.Input.Events.GAMEOBJECT_DRAG, (pointer, dragX, dragY) =>
        {
            seal.setPosition(dragX, dragY);
        });

        // When let go: if it is over the warrant, stamp it. Either way, send the seal home.
        seal.on(Phaser.Input.Events.GAMEOBJECT_DRAG_END, () =>
        {
            if (this.isOverWarrant(seal.x, seal.y))
            {
                this.stamp(verdict, waxColor);
            }

            seal.setPosition(spot.x, spot.y - 6);
        });

        return seal;
    }

    // The JAIL pot: a grey seal (the greyest colour in the palette, with iron bars) in a
    // charcoal pot. Jailing gives no stake and no loyalty change, and the prisoner never comes
    // back. Only jailCellsPerDay prisoners (court.json) can be jailed each day; then the seal is
    // locked until the next day. The court scene starts afresh each day, so the cells empty at dawn.
    createJailPot ()
    {
        const spot = LAYOUT.jailPot;

        // A smaller pot than the other two: it sits higher on the desk, above the black pot.
        const pot = this.add.rectangle(spot.x, spot.y + 14, 44, 22, toNumber(palette.iron));
        pot.setStrokeStyle(1, toNumber(palette.brass));

        this.jailSeal = this.createPot({ x: spot.x, y: spot.y + 6 }, 'jail', palette.dusk, null);
        this.jailSeal.setRadius(13);

        // Three iron bars across the grey wax, so it reads as a cell door. They are drawn
        // on top of the seal and follow it while it is dragged (see drawJailBars).
        this.jailBars = this.add.container(0, 0);
        this.jailBars.setDepth(DEPTH.seal);
        this.jailSeal.on(Phaser.Input.Events.GAMEOBJECT_DRAG, () => this.drawJailBars());
        this.jailSeal.on(Phaser.Input.Events.GAMEOBJECT_DRAG_END, () => this.drawJailBars());

        this.drawJailPot();
    }

    // The bars on the jail seal, wherever the seal is right now.
    drawJailBars ()
    {
        this.jailBars.removeAll(true);

        const x = Math.round(this.jailSeal.x);
        const y = Math.round(this.jailSeal.y);

        [ -6, 0, 6 ].forEach((offset) =>
        {
            this.jailBars.add(this.add.rectangle(x + offset, y, 2, 18, toNumber(palette.iron)));
        });
    }

    // The label under the jail pot ("JAIL 2/2" = 2 of 2 cells free), and the locked look
    // once the cells are full: dark wax, no dragging, "JAIL FULL" in red.
    drawJailPot ()
    {
        const spot = LAYOUT.jailPot;
        const cells = rules.jailCellsPerDay;
        const free = cells - this.cellsUsed;
        const locked = free <= 0;

        if (this.jailLabel)
        {
            this.jailLabel.destroy();
        }

        const label = locked ? 'JAIL FULL' : `JAIL ${free}/${cells}`;
        this.jailLabel = addPixelText(this, spot.x, spot.y + 34, label, locked ? palette.red : palette.bone, 1);

        if (locked)
        {
            this.jailSeal.disableInteractive();
            this.jailSeal.setFillStyle(toNumber(palette.earth));
            this.jailSeal.setStrokeStyle(2, toNumber(palette.wood));
        }

        this.drawJailBars();
    }

    // True if the point (x, y) is inside the warrant.
    isOverWarrant (x, y)
    {
        return this.warrant.getBounds().contains(x, y);
    }

    // Leaves a wax mark on the warrant, then gives the verdict.
    // Then the verdict animation plays on the prisoner (impaling adds blood: see impale below).
    stamp (verdict, waxColor)
    {
        if (this.state !== 'judging')
        {
            return;
        }

        // Stop the clock and close any open card while the stamp plays out.
        // A first-day hint goes too, so it never hides the verdict animation.
        this.state = 'waiting';
        this.closeCard();
        hideHint(this);

        const w = LAYOUT.warrant;
        const mark = this.add.circle(w.x, w.y + 6, 23, toNumber(waxColor));
        mark.setStrokeStyle(1, toNumber(palette.night));

        const words = { spare: 'SPARED', impale: 'IMPALED', jail: 'JAILED' };
        const word = words[verdict];
        const text = addPixelText(this, w.x, w.y + 6, word, palette.bone, 1);

        // Part of this prisoner's things, so it is cleared with them.
        this.prisonerParts.add([ mark, text ]);

        if (verdict === 'impale')
        {
            this.impale();
        }
        else
        {
            this.animateVerdict(verdict, () => this.giveVerdict(verdict));
        }
    }

    // Plays the verdict's animation on the prisoner (see src/effects/verdictAnimations.js),
    // then calls onDone. The clock is already paused: stamp() set the state to 'waiting'.
    animateVerdict (verdict, onDone)
    {
        // Unless a spared prisoner walks off one way, the next one comes in from the left.
        this.enterFrom = 'left';

        if (debugOptions.cutawayOff)
        {
            // Debug menu: animations off.
            onDone();
        }
        else if (verdict === 'impale')
        {
            playImpale(this, this.stage, this.figure, onDone);
        }
        else if (verdict === 'jail')
        {
            playJail(this, this.stage, this.figure, onDone);
        }
        else if (verdict === 'spare')
        {
            // Walk off to a random side; the next prisoner comes in from the other one.
            const side = Phaser.Math.Between(0, 1) === 0 ? 'left' : 'right';
            this.enterFrom = side === 'left' ? 'right' : 'left';
            playSpare(this, this.stage, this.figure, side, onDone);
        }
        else
        {
            onDone();
        }
    }

    // ---------------------------------------------------------------- Blood
    // Timings, counts and colours for all of this are in src/data/effects.json.
    // In REDUCED gore, the helpers in src/effects/blood.js swap blood for dark dust.

    // The two layers that build up through the day. The court scene starts afresh each
    // day, so both are clean again at dawn.
    createBloodLayers ()
    {
        // The red speckle over the background. Invisible until the first impaling.
        this.stain = this.add.tileSprite(135, 240, 270, 480, ditherTexture(this, 0, effects.buildUp.redTint));
        this.stain.setDepth(DEPTH.background);
        this.stainLevel = 0;

        // Blood splats on the desk. They stay all day.
        this.splats = this.add.container(0, 0);
        this.splats.setDepth(DEPTH.splats);

        // Drips under the stake marks on the hill strip. They get their own layer because
        // drawHill() throws the whole strip away and redraws it each time a stake is added.
        this.hillDrips = this.add.container(0, 0);
        this.hillDrips.setDepth(DEPTH.seal);
    }

    // A small red drip runs down from the newest stake mark on the hill strip.
    // The marks are drawn in drawHill(): 2 x 8 pixels, centred at stakeMarkX(index).
    dripOnNewStake ()
    {
        const index = this.run.stakes.length - 1;
        const x = this.stakeMarkX(index);
        const markBottom = LAYOUT.hillY + 4;

        hillDrip(this, x, markBottom - 1, this.hillDrips);
    }

    // The black seal has landed: blood sprays and drips on the desk while the prisoner is
    // impaled in the top half. When that ends, the verdict (and the new stake on the hill).
    impale ()
    {
        const w = LAYOUT.warrant;
        const stampSettings = effects.stamp;

        // Blood sprays out from the seal. Wherever a drop lands on the desk, it leaves a splat.
        spray(this, w.x, w.y + 6, {
            count: stampSettings.sprayCount,
            distance: stampSettings.sprayDistance,
            ms: stampSettings.sprayMs,
            pixelSize: stampSettings.pixelSize
        }, {
            depth: DEPTH.spray,
            onLand: (x, y) => this.addSplat(x, y)
        });

        this.dripDownWarrant();

        // A few more splats around the desk, so the mess grows with each impaling.
        const extra = pick(effects.buildUp.extraSplatsPerImpaling);
        const desk = effects.buildUp.deskArea;

        for (let i = 0; i < extra; i++)
        {
            const x = Phaser.Math.Between(desk.x, desk.x + desk.width);
            const y = Phaser.Math.Between(desk.y, desk.y + desk.height);
            this.addSplat(x, y);
        }

        // The impaling animation. When it ends, the court is a little redder and the
        // truth is shown as usual.
        this.animateVerdict('impale', () =>
        {
            this.reddenCourt();
            this.giveVerdict('impale');
        });
    }

    // 2 or 3 drips run from the bottom of the wax seal down the warrant paper.
    // They belong to this prisoner's warrant, so they are cleared with it.
    dripDownWarrant ()
    {
        const w = LAYOUT.warrant;
        const sealRadius = 23;
        const centreY = w.y + 6;
        const warrantBottom = w.y + w.height / 2 - 2;
        const drips = pick(effects.stamp.drips);

        for (let i = 0; i < drips; i++)
        {
            // Pick a spot along the bottom edge of the round seal...
            const offset = Phaser.Math.Between(-18, 18);
            const x = w.x + offset;
            const y = Math.round(centreY + Math.sqrt(sealRadius * sealRadius - offset * offset)) - 1;

            // ...and run down from there, but never past the bottom of the warrant.
            const length = Math.min(pick(effects.stamp.dripLength), warrantBottom - y);

            if (length > 1)
            {
                drip(this, x, y, length, pick(effects.stamp.dripMs), this.prisonerParts);
            }
        }
    }

    // Leaves a blood splat at (x, y), but only on the desk area.
    addSplat (x, y)
    {
        const desk = effects.buildUp.deskArea;
        const onDesk = x >= desk.x && x <= desk.x + desk.width && y >= desk.y && y <= desk.y + desk.height;

        if (onDesk)
        {
            splat(this, x, y, pick(effects.buildUp.splatPixels), this.splats);
        }
    }

    // Each impaling adds a few more red pixels to the background speckle.
    reddenCourt ()
    {
        const buildUp = effects.buildUp;

        this.stainLevel = Math.min(this.stainLevel + buildUp.redStepPerImpaling, buildUp.redMaxStep);
        this.stain.setTexture(ditherTexture(this, this.stainLevel, buildUp.redTint));
    }

    // ---------------------------------------------------------------- Rulebook
    // The decrees in force (src/data/decrees.json), newest first. The sun keeps
    // moving while the book is open, so reading costs daylight.

    // A small book on the desk, above the red pot.
    createRulebookButton ()
    {
        const b = LAYOUT.rulebook;

        const book = this.add.rectangle(b.x, b.y, b.width, b.height, toNumber(palette.dusk));
        book.setStrokeStyle(1, toNumber(palette.gold));

        // The spine: a darker strip down the left edge, so it reads as a book.
        const spine = this.add.rectangle(b.x - b.width / 2 + 2, b.y, 3, b.height - 2, toNumber(palette.sky));

        const top = addPixelText(this, b.x + 1, b.y - 4, 'RULE', palette.bone, 1);
        const bottom = addPixelText(this, b.x + 1, b.y + 5, 'BOOK', palette.bone, 1);

        book.setInteractive();
        book.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.openRulebook());

        // The words go in last, so they are drawn on top of the book.
        this.rulebookButton = this.add.container(0, 0, [ book, spine, top, bottom ]);
    }

    // Opens the rulebook over the court. Tap anywhere to close it.
    openRulebook ()
    {
        if (this.rulebook || this.bigCard || this.debugMenu || this.dawnCard)
        {
            return;
        }

        const parts = [];

        // A dark sheet over everything. It catches taps, so the seals can't be used while reading.
        const shade = this.add.rectangle(135, 240, 270, 480, toNumber(palette.night), 0.9);
        parts.push(shade);

        // Newest first: the decree that came in today is at the top.
        const decrees = activeDecrees(this.day).slice().reverse();

        // Lay out the entries from the top, then size the page to fit them.
        const entries = [];
        let y = 0;

        decrees.forEach((decree) =>
        {
            const isNew = decreeDay(decree) === this.day && this.day > 1;
            const label = isNew ? `DAY ${decreeDay(decree)}  NEW` : `DAY ${decreeDay(decree)}`;
            const labelText = addPixelText(this, 135, y, label, isNew ? palette.red : palette.wood, 1);
            const words = addPixelParagraph(this, 135, y + 10, decree.text, palette.earth, 1, 216);

            entries.push({ labelText, words, y });
            y += 10 + words.height + 10;
        });

        const pageHeight = y + 40;
        const pageTop = 240 - pageHeight / 2;

        const page = this.add.rectangle(135, 240, 236, pageHeight, toNumber(palette.bone));
        page.setStrokeStyle(2, toNumber(palette.brass));
        parts.push(page);

        parts.push(addPixelText(this, 135, pageTop + 14, 'RULEBOOK', palette.blood, 2));

        // Move each entry down onto the page, below the title.
        entries.forEach((entry) =>
        {
            entry.labelText.setY(pageTop + 34 + entry.y);
            entry.words.setY(pageTop + 44 + entry.y);
            parts.push(entry.labelText, entry.words);
        });

        parts.push(addPixelText(this, 135, pageTop + pageHeight + 10, 'Tap to close', palette.bone, 1));

        this.rulebook = this.add.container(0, 0, parts);
        this.rulebook.setDepth(DEPTH.overlay);

        shade.setInteractive();
        shade.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.closeRulebook());
    }

    closeRulebook ()
    {
        if (this.rulebook)
        {
            this.rulebook.destroy();
            this.rulebook = null;
        }
    }

    // ---------------------------------------------------------------- QUESTION
    // Vlad asks the prisoner one question. It costs questionCostSeconds of daylight
    // (court.json) and can be asked once per prisoner. The answer comes from prisoners.json:
    // a guilty prisoner's answer has a small slip in it, an innocent one's is plain.

    // A small button on the desk, under the rulebook. drawQuestionButton colours it.
    createQuestionButton ()
    {
        const q = LAYOUT.question;

        this.questionBox = this.add.rectangle(q.x, q.y, q.width, q.height, toNumber(palette.blood));
        this.questionBox.setInteractive();
        this.questionBox.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.askQuestion());

        this.questionWords = this.add.container(0, 0);
        this.drawQuestionButton();
    }

    // True if the QUESTION button can be used right now: a prisoner is at the desk, they have
    // not been asked yet, and there is more daylight left than the question costs.
    canAsk ()
    {
        return this.state === 'judging' && !this.asked && this.timeLeft > rules.questionCostSeconds;
    }

    // Draws the button lit (red with gold edge) when it can be used, dark when it can't.
    drawQuestionButton ()
    {
        const q = LAYOUT.question;
        const ready = this.canAsk();

        this.questionBox.setFillStyle(toNumber(ready ? palette.blood : palette.earth));
        this.questionBox.setStrokeStyle(1, toNumber(ready ? palette.gold : palette.wood));

        this.questionWords.removeAll(true);
        const color = ready ? palette.bone : palette.wood;
        this.questionWords.add(addPixelText(this, q.x, q.y - 5, 'QUESTION', color, 1));
        this.questionWords.add(addPixelText(this, q.x, q.y + 5, this.asked ? 'ASKED' : `-${rules.questionCostSeconds} SEC`, color, 1));
    }

    // Asks the prisoner at the desk: costs daylight, then shows their answer.
    askQuestion ()
    {
        if (!this.canAsk() || this.bigCard || this.rulebook)
        {
            return;
        }

        this.asked = true;
        this.spendDaylight(rules.questionCostSeconds);
        this.showAnswer();
        this.drawQuestionButton();
    }

    // The prisoner's answer, in gold at the bottom of the prisoner box. It belongs to this
    // prisoner's things, so it is cleared when the next prisoner comes in.
    showAnswer ()
    {
        const box = LAYOUT.prisonerBox;
        const top = box.y - box.height / 2;
        const words = addPixelParagraph(this, box.x, top + 136, this.prisoner.answer, palette.gold, 1, box.width - 20);
        this.prisonerParts.add(words);
    }

    // ---------------------------------------------------------------- Relic rings

    // 5 ring slots along the bottom. A worn relic shows as a gold ring with its short name;
    // an empty slot is a dark ring. Tap a worn ring to read what it does.
    drawRings ()
    {
        if (this.rings)
        {
            this.rings.destroy();
        }

        const r = LAYOUT.rings;
        const owned = ownedRelics(this.run);
        const firstX = 135 - (relicData.slots - 1) * r.gap / 2;

        this.rings = this.add.container(0, 0);

        for (let i = 0; i < relicData.slots; i++)
        {
            const x = firstX + i * r.gap;
            const relic = owned[i];
            const ring = this.add.circle(x, r.y, r.radius, toNumber(palette.earth));

            if (relic)
            {
                ring.setStrokeStyle(2, toNumber(palette.gold));
                ring.setInteractive();
                ring.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.openRelic(relic));
                this.rings.add([ ring, addPixelText(this, x, r.y, relic.short, palette.gold, 1) ]);
            }
            else
            {
                ring.setStrokeStyle(1, toNumber(palette.wood));
                this.rings.add(ring);
            }
        }
    }

    // Shows one relic's box in the middle of the screen. Tap anywhere to close it.
    // Uses the same spot as the big evidence card, so only one can be open at a time.
    openRelic (relic)
    {
        if (this.bigCard)
        {
            return;
        }

        const shade = this.add.rectangle(135, 240, 270, 480, toNumber(palette.night), 0.85);
        const box = addRelicBox(this, 135, 240, 240, relic);
        const hint = addPixelText(this, 135, 276, 'Tap to close', palette.bone, 1);

        this.bigCard = this.add.container(0, 0, [ shade, box, hint ]);
        this.bigCard.setDepth(DEPTH.overlay);

        shade.setInteractive();
        shade.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.closeCard());
    }

    // ---------------------------------------------------------------- Debug menu
    // The menu itself is drawn in src/debug/debugMenu.js; these are the court's side of it.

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

    // Starts the court again on another day. The hill, relics and loyalty carry over;
    // today's verdicts so far are dropped.
    jumpToDay (day)
    {
        this.run.day = day;
        this.run.loyalty = this.loyalty;
        this.scene.start('Court', { run: this.run });
    }

    // Gives Vlad a relic he doesn't have, or takes away one he does. With all rings full,
    // a new relic is not given (take one away first).
    toggleRelic (id)
    {
        const index = this.run.relics.indexOf(id);

        if (index >= 0)
        {
            this.run.relics.splice(index, 1);
        }
        else if (!ringsAreFull(this.run))
        {
            this.run.relics.push(id);
        }

        // Show the change: the rings, and the Golden Cup's border on today's cards.
        this.drawRings();
        this.drawTellBorders();

        // The Sand of Wallachia changes how long today is. The time already gone stays gone.
        const timeGone = this.dayLength - this.timeLeft;
        this.dayLength = this.dayLengthToday();
        this.timeLeft = Math.max(0, this.dayLength - timeGone);
        this.drawSun();
    }

    // Debug: the sun sets now (it happens when the debug menu closes, as the sun only
    // moves while the menu is shut).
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

        // The news may have changed loyalty, the hill or tonight's Resolve.
        this.loyalty = this.run.loyalty;
        this.drawLoyaltyPips();
        this.drawHill();
        this.hillDrips.removeAll(true); // the drips belonged to the old stake positions
        this.drawArmy();

        this.showDawnCards([ card ], () =>
        {
            if (this.loyalty <= 0)
            {
                this.showRevolt();
            }
            else if (wasJudging)
            {
                this.state = 'judging';
            }
        });
    }

    // With SHOW GUILT on, a small GUILTY or INNOCENT label sits at the top of the prisoner box.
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

        const box = LAYOUT.prisonerBox;
        let word = this.prisoner.guilty ? 'GUILTY' : 'INNOCENT';
        const color = this.prisoner.guilty ? palette.red : palette.bone;

        if (this.prisoner.sworn)
        {
            word += ' LOYAL';
        }

        this.debugGuilt = addPixelText(this, box.x + box.width / 2 - 4, box.y - box.height / 2 + 8, word, color, 1);
        this.debugGuilt.setOrigin(1, 0.5);
    }

    // ---------------------------------------------------------------- Verdicts

    // Applies the verdict to loyalty, then reveals the truth.
    //   verdict: 'spare', 'impale', 'jail' or 'sunset' (sent away when the sun set)
    giveVerdict (verdict)
    {
        this.state = 'waiting';
        this.closeCard();
        this.closeRulebook();
        this.drawQuestionButton(); // dark while no prisoner is at the desk

        const prisoner = this.prisoner;

        // Remember the verdict, in order: combos at the siege look at this list.
        // A sworn man (dragon token) counts as innocent, here and below.
        const innocent = countsAsInnocent(prisoner);
        this.verdicts.push({ verdict: verdict, type: prisoner.type, guilty: !innocent });

        if (verdict === 'spare')
        {
            this.changeLoyalty(rules.loyalty.spare);
            recordSpare(this.run, prisoner, this.day, false);
        }
        else if (verdict === 'sunset')
        {
            // Sent away at sunset: it counts as sparing them, so they go in the ledger too
            // (unless timeoutsJoinLedger is false in consequences.json).
            this.changeLoyalty(rules.loyalty.sunset);
            recordSpare(this.run, prisoner, this.day, true);
        }
        else if (verdict === 'jail')
        {
            // No stake, no loyalty change, and not in the ledger: a jailed prisoner never
            // comes back. One more cell is used; with all full, the JAIL seal locks.
            this.cellsUsed += 1;
            this.drawJailPot();
        }
        else if (verdict === 'impale')
        {
            // The prisoner becomes a stake on the hill.
            this.run.stakes.push(makeStake(prisoner, this.day));
            this.run.stats.impaled += 1;
            this.drawHill();
            this.dripOnNewStake();

            if (innocent)
            {
                this.run.stats.innocentsImpaled += 1;
                this.changeLoyalty(rules.loyalty.impaleInnocent);
            }
        }

        this.showTruth(prisoner, verdict);
    }

    // Shows GUILTY or INNOCENT (and the secret, if any) for a moment, then moves on.
    // At sunset and after jailing, a line above says what happened to the prisoner.
    showTruth (prisoner, verdict)
    {
        const notes = { sunset: 'The sun sets. Sent away.', jail: 'Jailed. Gone for good.' };
        const note = notes[verdict];

        const parts = [];

        // Work out how tall the panel must be: taller if there is a secret to show.
        let secretText = null;
        if (prisoner.secret)
        {
            secretText = addPixelParagraph(this, 135, 0, prisoner.secret, palette.gold, 1, 210);
        }

        const height = 70 + (note ? 14 : 0) + (prisoner.sworn ? 14 : 0) + (secretText ? secretText.height + 22 : 0);
        const top = 240 - height / 2;

        const panel = this.add.rectangle(135, 240, 240, height, toNumber(palette.night));
        panel.setStrokeStyle(2, toNumber(palette.brass));
        parts.push(panel);

        let y = top + 12;

        if (note)
        {
            parts.push(addPixelText(this, 135, y, note, palette.bone, 1));
            y += 14;
        }

        const word = prisoner.guilty ? 'GUILTY' : 'INNOCENT';
        const color = prisoner.guilty ? palette.red : palette.bone;
        parts.push(addPixelText(this, 135, y + 22, word, color, 4));
        y += 54;

        // The dragon token: whatever else they carried, this was your sworn man.
        if (prisoner.sworn)
        {
            parts.push(addPixelText(this, 135, y - 4, 'YOUR LOYAL MAN', palette.gold, 1));
            y += 14;
        }

        if (secretText)
        {
            parts.push(addPixelText(this, 135, y, 'SECRET', palette.brass, 1));
            secretText.setY(y + 12);
            parts.push(secretText);
        }

        const truth = this.add.container(0, 0, parts);
        truth.setDepth(DEPTH.verdict);

        // After a short pause, remove the panel and carry on.
        this.time.delayedCall(rules.verdictSeconds * 1000, () =>
        {
            truth.destroy();
            this.afterVerdict();
        });
    }

    // Either the boyars revolt (loyalty at 0), or the siege starts (the sun has set),
    // or the next prisoner comes in.
    afterVerdict ()
    {
        if (this.loyalty <= 0)
        {
            this.showRevolt();
        }
        else if (this.sunHasSet)
        {
            this.goToSiege();
        }
        else
        {
            this.nextPrisoner();
        }
    }

    // ---------------------------------------------------------------- NEWS cards at dawn

    // Shows the cards one at a time; tapping anywhere goes to the next.
    // `onDone` runs after the last card (straight away if there are none).
    //   cards: [ { title, text, effect, good } ]
    //   effect (optional) is drawn under the text; good = true for good news (blue), false for bad (red)
    showDawnCards (cards, onDone, index = 0)
    {
        if (this.dawnCard)
        {
            this.dawnCard.destroy();
            this.dawnCard = null;
        }

        if (index >= cards.length)
        {
            onDone();
            return;
        }

        this.state = 'waiting';
        this.dawnCard = this.drawDawnCard(cards[index], index + 1, cards.length);

        // Wait a moment before taps count, so a tap meant for the last screen doesn't skip the card.
        this.time.delayedCall(250, () =>
        {
            if (!this.dawnCard)
            {
                return;
            }

            const shade = this.dawnCard.getAt(0);
            shade.setInteractive();
            shade.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.showDawnCards(cards, onDone, index + 1));
        });
    }

    // One NEWS card: a dark sheet, DAWN and the day, then a paper card with the news on it.
    // Returns the Container. Its first part is the dark sheet, which catches the taps.
    drawDawnCard (card, number, total)
    {
        const shade = this.add.rectangle(135, 240, 270, 480, toNumber(palette.night));

        // The news and its effect, measured first so the paper can be made to fit them.
        const mainColor = card.good ? palette.sky : palette.blood;
        const words = addPixelParagraph(this, 135, 0, card.text, palette.earth, 2, 220);
        const effect = card.effect ? addPixelParagraph(this, 135, 0, card.effect, mainColor, 2, 220) : null;
        const effectHeight = effect ? effect.height + 14 : 0;
        const paperHeight = words.height + effectHeight + 64;
        const top = 230 - paperHeight / 2;

        // DAWN and the day sit above the paper, moved up if the paper is tall (a long decree).
        const heading = addPixelText(this, 135, Math.min(90, top - 16), `DAWN  DAY ${this.day}`, palette.gold, 2);

        const paper = this.add.rectangle(135, 230, 240, paperHeight, toNumber(palette.bone));
        paper.setStrokeStyle(2, toNumber(card.good ? palette.gold : palette.red));

        const title = addPixelText(this, 135, top + 18, card.title, mainColor, 2);
        words.setY(top + 40);

        const parts = [ shade, heading, paper, title, words ];

        if (effect)
        {
            effect.setY(top + 40 + words.height + 14);
            parts.push(effect);
        }

        if (total > 1)
        {
            parts.push(addPixelText(this, 135, top + paperHeight + 14, `${number} / ${total}`, palette.brass, 1));
        }

        parts.push(addPixelText(this, 135, 420, 'Tap to continue', palette.bone, 1));

        const container = this.add.container(0, 0, parts);
        container.setDepth(DEPTH.overlay);
        return container;
    }

    // Game over: a dark screen, THE NOBLES REVOLT, and a button to start again.
    showRevolt ()
    {
        const shade = this.add.rectangle(135, 240, 270, 480, toNumber(palette.night));
        shade.setInteractive(); // blocks taps on anything behind it

        const title = addPixelText(this, 135, 200, 'THE NOBLES REVOLT', palette.red, 2);

        // Start a fresh reign: the story cards, then day 1 with starting loyalty.
        const button = addButton(this, 135, 260, 'RESTART', () => this.scene.start('Story'));

        const revolt = this.add.container(0, 0, [ shade, title, button ]);
        revolt.setDepth(DEPTH.verdict);
    }
}
