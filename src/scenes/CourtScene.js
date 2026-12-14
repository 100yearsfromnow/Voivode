// The court: Vlad judges prisoners one at a time.
// Greybox version: plain boxes and pixel text, no art yet.
//
// Screen layout (270 x 480), top to bottom:
//   the hill: one small mark per standing stake
//   loyalty pips and day counter
//   tonight's army and its Resolve (the score needed to beat it)
//   hourglass bar (time left for this prisoner)
//   prisoner box: type and plea
//   evidence cards (tap to enlarge)
//   red pot (spare)   warrant   black pot (impale)
//
// All numbers that tune the game (timer, chances, loyalty) are in src/data/court.json.
// All prisoner text is in src/data/prisoners.json, the armies in src/data/armies.json.
import Phaser from 'phaser';
import { addPixelText, addPixelParagraph } from '../ui/pixelFont.js';
import { addButton } from '../ui/button.js';
import { makePrisoner } from '../court/makePrisoner.js';
import { newRun, makeStake } from '../court/newRun.js';
import palette from '../data/palette.json';
import prisonerData from '../data/prisoners.json';
import rules from '../data/court.json';
import armyData from '../data/armies.json';

// Turns '#8C1C1C' into 0x8C1C1C, the number form Phaser shapes want.
const toNumber = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;

// Where things sit on the screen. Kept together so the layout is easy to change.
const LAYOUT = {
    hillY: 6,
    pipsY: 20,
    armyY: 32,
    hourglassY: 42,
    prisonerBox: { x: 135, y: 140, width: 250, height: 180 },
    cardsY: 284,
    cardHeight: 88,
    warrant: { x: 135, y: 392, width: 110, height: 74 },
    redPot: { x: 38, y: 404 },
    blackPot: { x: 232, y: 404 }
};

// Draw order: bigger numbers are drawn on top.
const DEPTH = { seal: 10, overlay: 50, verdict: 60 };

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

        this.prisonerNumber = 0;  // which prisoner of the day (1 to 5)
        this.verdicts = [];       // today's verdicts in order, for the combos at the siege
        this.prisoner = null;     // the prisoner being judged right now
        this.timeLeft = 0;        // seconds left on the hourglass

        // What the player can do right now:
        //   'judging' = timer running, seals can be stamped
        //   'waiting' = showing a verdict or the revolt screen, so nothing can be stamped
        this.state = 'waiting';
    }

    create ()
    {
        this.cameras.main.setBackgroundColor(palette.night);

        this.drawHill();
        this.createLoyaltyPips();
        this.drawArmy();
        this.createHourglass();
        this.createWarrant();

        this.createPot(LAYOUT.redPot, 'spare', palette.red, 'SPARE');
        this.createPot(LAYOUT.blackPot, 'impale', palette.iron, 'IMPALE');

        addPixelText(this, 135, 470, 'Drag a seal onto the warrant', palette.brass, 1);

        this.nextPrisoner();
    }

    // Runs every frame. `delta` is how many milliseconds passed since the last frame.
    update (time, delta)
    {
        if (this.state !== 'judging')
        {
            return;
        }

        this.timeLeft -= delta / 1000;
        this.drawHourglass();

        if (this.timeLeft <= 0)
        {
            // Out of time: the prisoner goes free and the boyars think you are weak.
            this.giveVerdict('timeRunsOut');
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
            parts.push(this.add.rectangle(34 + index * 5, y, 2, 8, toNumber(color)));
        });

        const count = String(this.run.stakes.length);
        parts.push(addPixelText(this, 262, y, count, palette.bone, 1).setOrigin(1, 0.5));

        this.hill = this.add.container(0, 0, parts);
    }

    // One line saying who attacks tonight and how much score it takes to beat them.
    drawArmy ()
    {
        const army = armyData.armies[this.day - 1];
        const label = `${army.name}  RESOLVE ${army.resolve}`;

        addPixelText(this, 135, LAYOUT.armyY, label, palette.fire, 1);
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

    // Shows "DAY 1  1/5" in the top right.
    drawDayCounter ()
    {
        if (this.dayCounter)
        {
            this.dayCounter.destroy();
        }

        const label = `DAY ${this.day}  ${this.prisonerNumber}/${rules.prisonersPerDay}`;
        this.dayCounter = addPixelText(this, 228, LAYOUT.pipsY, label, palette.bone, 1);
    }

    // ---------------------------------------------------------------- Hourglass

    // A bar that shrinks from full to empty over the prisoner's time.
    createHourglass ()
    {
        // The dark groove behind the bar.
        this.add.rectangle(135, LAYOUT.hourglassY, 250, 6, toNumber(palette.earth));

        // The bar itself. Its origin is its left edge, so it shrinks towards the left.
        this.hourglassBar = this.add.rectangle(10, LAYOUT.hourglassY, 250, 6, toNumber(palette.gold));
        this.hourglassBar.setOrigin(0, 0.5);
    }

    drawHourglass ()
    {
        const fraction = Math.max(0, this.timeLeft / rules.secondsPerPrisoner);

        // Whole pixels only, to keep the pixel-art look.
        this.hourglassBar.setSize(Math.round(250 * fraction), 6);

        // Turn red in the last quarter, as a warning.
        const color = fraction < 0.25 ? palette.red : palette.gold;
        this.hourglassBar.setFillStyle(toNumber(color));
    }

    // ---------------------------------------------------------------- Prisoner and evidence

    // Brings in the next prisoner, or ends the day after the last one.
    nextPrisoner ()
    {
        // Clear away the last prisoner's box, cards and stamp.
        if (this.prisonerParts)
        {
            this.prisonerParts.destroy();
        }

        this.prisonerNumber += 1;

        if (this.prisonerNumber > rules.prisonersPerDay)
        {
            // Save today's loyalty into the run, then off to the siege.
            this.run.loyalty = this.loyalty;
            this.scene.start('Siege', { run: this.run, verdicts: this.verdicts });
            return;
        }

        this.prisoner = makePrisoner(prisonerData, rules);

        // Everything about this prisoner goes in one Container, so it can be removed in one go.
        this.prisonerParts = this.add.container(0, 0);

        this.drawPrisoner(this.prisoner);
        this.drawEvidence(this.prisoner.evidence);
        this.drawDayCounter();

        this.timeLeft = rules.secondsPerPrisoner;
        this.drawHourglass();
        this.state = 'judging';
    }

    // The top half: a box with a stand-in figure, the prisoner's type and their plea.
    drawPrisoner (prisoner)
    {
        const box = LAYOUT.prisonerBox;
        const top = box.y - box.height / 2;

        const frame = this.add.rectangle(box.x, box.y, box.width, box.height, toNumber(palette.earth));
        frame.setStrokeStyle(1, toNumber(palette.wood));

        // A plain grey-brown block where the prisoner's portrait will go later.
        const figure = this.add.rectangle(box.x, top + 58, 56, 84, toNumber(palette.wood));

        const name = addPixelText(this, box.x, top + 118, prisoner.name, palette.gold, 2);

        const plea = addPixelParagraph(this, box.x, top + 138, prisoner.plea, palette.bone, 1, box.width - 20);

        this.prisonerParts.add([ frame, figure, name, plea ]);
    }

    // The evidence cards: one or two boxes side by side. Tap one to read it bigger.
    drawEvidence (evidence)
    {
        const cardWidth = evidence.length === 1 ? 160 : 125;
        const gap = 8;
        const totalWidth = evidence.length * cardWidth + (evidence.length - 1) * gap;
        const left = 135 - totalWidth / 2;

        evidence.forEach((text, index) =>
        {
            const x = left + cardWidth / 2 + index * (cardWidth + gap);
            this.drawCard(x, LAYOUT.cardsY, cardWidth, text);
        });
    }

    // One small evidence card.
    drawCard (x, y, width, text)
    {
        const top = y - LAYOUT.cardHeight / 2;

        const card = this.add.rectangle(x, y, width, LAYOUT.cardHeight, toNumber(palette.bone));
        card.setStrokeStyle(1, toNumber(palette.brass));

        const label = addPixelText(this, x, top + 9, 'EVIDENCE', palette.blood, 1);
        const words = addPixelParagraph(this, x, top + 20, text, palette.earth, 1, width - 10);

        card.setInteractive();
        card.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.openCard(text));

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
    }

    // A wax pot with a seal sitting on top. The seal can be dragged onto the warrant.
    //   verdict: 'spare' or 'impale'
    createPot (spot, verdict, waxColor, label)
    {
        // The pot.
        const pot = this.add.rectangle(spot.x, spot.y + 14, 48, 36, toNumber(palette.wood));
        pot.setStrokeStyle(1, toNumber(palette.brass));
        addPixelText(this, spot.x, spot.y + 44, label, palette.bone, 1);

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
    }

    // True if the point (x, y) is inside the warrant.
    isOverWarrant (x, y)
    {
        return this.warrant.getBounds().contains(x, y);
    }

    // Leaves a wax mark on the warrant, then gives the verdict.
    stamp (verdict, waxColor)
    {
        if (this.state !== 'judging')
        {
            return;
        }

        const w = LAYOUT.warrant;
        const mark = this.add.circle(w.x, w.y + 6, 23, toNumber(waxColor));
        mark.setStrokeStyle(1, toNumber(palette.night));

        const word = verdict === 'spare' ? 'SPARED' : 'IMPALED';
        const text = addPixelText(this, w.x, w.y + 6, word, palette.bone, 1);

        // Part of this prisoner's things, so it is cleared with them.
        this.prisonerParts.add([ mark, text ]);

        this.giveVerdict(verdict);
    }

    // ---------------------------------------------------------------- Verdicts

    // Applies the verdict to loyalty, then reveals the truth.
    //   verdict: 'spare', 'impale' or 'timeRunsOut'
    giveVerdict (verdict)
    {
        this.state = 'waiting';
        this.closeCard();

        const prisoner = this.prisoner;

        // Remember the verdict, in order: combos at the siege look at this list.
        this.verdicts.push({ verdict: verdict, type: prisoner.type, guilty: prisoner.guilty });

        if (verdict === 'spare')
        {
            this.changeLoyalty(rules.loyalty.spare);
        }
        else if (verdict === 'timeRunsOut')
        {
            this.changeLoyalty(rules.loyalty.timeRunsOut);
        }
        else if (verdict === 'impale')
        {
            // The prisoner becomes a stake on the hill.
            this.run.stakes.push(makeStake(prisoner, this.day));
            this.run.stats.impaled += 1;
            this.drawHill();

            if (!prisoner.guilty)
            {
                this.run.stats.innocentsImpaled += 1;
                this.changeLoyalty(rules.loyalty.impaleInnocent);
            }
        }

        this.showTruth(prisoner, verdict === 'timeRunsOut');
    }

    // Shows GUILTY or INNOCENT (and the secret, if any) for a moment, then moves on.
    showTruth (prisoner, timeRanOut)
    {
        const parts = [];

        // Work out how tall the panel must be: taller if there is a secret to show.
        let secretText = null;
        if (prisoner.secret)
        {
            secretText = addPixelParagraph(this, 135, 0, prisoner.secret, palette.gold, 1, 210);
        }

        const height = 70 + (timeRanOut ? 14 : 0) + (secretText ? secretText.height + 22 : 0);
        const top = 240 - height / 2;

        const panel = this.add.rectangle(135, 240, 240, height, toNumber(palette.night));
        panel.setStrokeStyle(2, toNumber(palette.brass));
        parts.push(panel);

        let y = top + 12;

        if (timeRanOut)
        {
            parts.push(addPixelText(this, 135, y, 'Time ran out. Spared.', palette.bone, 1));
            y += 14;
        }

        const word = prisoner.guilty ? 'GUILTY' : 'INNOCENT';
        const color = prisoner.guilty ? palette.red : palette.bone;
        parts.push(addPixelText(this, 135, y + 22, word, color, 4));
        y += 54;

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

    // Either the boyars revolt (loyalty at 0), or the next prisoner comes in.
    afterVerdict ()
    {
        if (this.loyalty <= 0)
        {
            this.showRevolt();
        }
        else
        {
            this.nextPrisoner();
        }
    }

    // Game over: a dark screen, THE BOYARS REVOLT, and a button to start again.
    showRevolt ()
    {
        const shade = this.add.rectangle(135, 240, 270, 480, toNumber(palette.night));
        shade.setInteractive(); // blocks taps on anything behind it

        const title = addPixelText(this, 135, 200, 'THE BOYARS REVOLT', palette.red, 2);

        // Start a fresh run: day 1, starting loyalty. Passing {} clears the old day's data.
        const button = addButton(this, 135, 260, 'RESTART', () => this.scene.start('Court', {}));

        const revolt = this.add.container(0, 0, [ shade, title, button ]);
        revolt.setDepth(DEPTH.verdict);
    }
}
