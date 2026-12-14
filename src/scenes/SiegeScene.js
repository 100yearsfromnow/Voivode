// The siege: at the end of each day an army attacks, and the hill of stakes holds it off.
// Greybox version: plain boxes and pixel text, no art yet.
//
// What happens, in order:
//   1. each standing stake scores its Chips, one at a time, with a count-up
//   2. each combo the day's verdicts triggered shows as a banner and changes Chips or Mult
//   3. the Mult slams on with a screen shake: score = Chips x Mult
//   4. the score fills a bar against the army's Resolve
//   5. win: the army flees and the next day starts. Lose: the run ends with a summary card.
//
// Screen layout (270 x 480), top to bottom:
//   title, army and Resolve
//   list of stakes as they score
//   CHIPS box  x  MULT box
//   combo banner (appears over the middle)
//   score, and the bar against Resolve
//   result and button
//
// The sums are done in src/siege/scoreSiege.js; this file only shows them.
// Tunable numbers (rot, bonus, animation speed) are in src/data/siege.json.
import Phaser from 'phaser';
import { addPixelText, addPixelParagraph } from '../ui/pixelFont.js';
import { addButton } from '../ui/button.js';
import { scoreSiege, rotStakes } from '../siege/scoreSiege.js';
import palette from '../data/palette.json';
import comboData from '../data/combos.json';
import armyData from '../data/armies.json';
import siegeRules from '../data/siege.json';
import courtRules from '../data/court.json';

// Turns '#8C1C1C' into 0x8C1C1C, the number form Phaser shapes want.
const toNumber = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;

// Where things sit on the screen. Kept together so the layout is easy to change.
const LAYOUT = {
    titleY: 18,
    armyY: 40,
    resolveY: 52,
    listTop: 72,       // the first stake row
    listHeight: 150,   // room for the stake rows, before the CHIPS and MULT boxes
    chipsBox: { x: 72, y: 250 },
    multBox: { x: 198, y: 250 },
    bannerY: 306,
    scoreY: 336,
    barY: 372,
    barWidth: 230,
    resultY: 404,
    buttonY: 456
};

// Draw order: bigger numbers are drawn on top.
const DEPTH = { banner: 40, ending: 60 };

export class SiegeScene extends Phaser.Scene
{
    constructor ()
    {
        super('Siege');
    }

    // The court passes in { run, verdicts }: the whole reign so far, and today's verdicts in order.
    init (data)
    {
        this.run = data.run;
        this.verdicts = data.verdicts;
        this.army = armyData.armies[this.run.day - 1];

        // The number images that change during the count-ups, so the old one can be swapped out.
        this.numbers = {};
    }

    create ()
    {
        this.cameras.main.setBackgroundColor(palette.night);

        addPixelText(this, 135, LAYOUT.titleY, 'SIEGE', palette.red, 3);
        addPixelText(this, 135, LAYOUT.armyY, `DAY ${this.run.day}: ${this.army.name}`, palette.bone, 1);
        addPixelText(this, 135, LAYOUT.resolveY, `RESOLVE ${this.army.resolve}`, palette.fire, 1);

        this.createScoreBoxes();
        this.createBar();

        // Work out the whole siege first, then play it back step by step.
        this.plan = scoreSiege(this.run.stakes, this.verdicts, comboData.combos, siegeRules);
        this.playSiege();
    }

    // ---------------------------------------------------------------- Small helpers

    // Waits `ms` milliseconds. Use with `await` to play steps one after another.
    wait (ms)
    {
        return new Promise((resolve) => this.time.delayedCall(ms, resolve));
    }

    // Counts a number from `from` to `to` over `duration` ms, calling `onValue` with whole numbers.
    countUp (from, to, duration, onValue)
    {
        return new Promise((resolve) =>
        {
            this.tweens.addCounter({
                from: from,
                to: to,
                duration: duration,
                onUpdate: (tween) => onValue(Math.floor(tween.getValue())),
                onComplete: () =>
                {
                    onValue(to);
                    resolve();
                }
            });
        });
    }

    // Shows a number (or short text) at a spot, replacing whatever was shown there before.
    //   name: which spot, e.g. 'chips' or 'score'
    showNumber (name, x, y, value, color, size)
    {
        if (this.numbers[name])
        {
            this.numbers[name].destroy();
        }

        this.numbers[name] = addPixelText(this, x, y, String(value), color, size);
        return this.numbers[name];
    }

    // Writes a Mult nicely: 3 stays "3", 1.5 stays "1.5", 4.5000001 becomes "4.5".
    formatMult (mult)
    {
        return String(Math.round(mult * 100) / 100);
    }

    // ---------------------------------------------------------------- Chips, Mult and the bar

    // Two boxes side by side: CHIPS (blue) x MULT (red), like a sum waiting to happen.
    createScoreBoxes ()
    {
        const chips = LAYOUT.chipsBox;
        const mult = LAYOUT.multBox;

        const chipsFrame = this.add.rectangle(chips.x, chips.y, 104, 44, toNumber(palette.sky));
        chipsFrame.setStrokeStyle(1, toNumber(palette.brass));
        addPixelText(this, chips.x, chips.y - 13, 'CHIPS', palette.bone, 1);

        const multFrame = this.add.rectangle(mult.x, mult.y, 104, 44, toNumber(palette.blood));
        multFrame.setStrokeStyle(1, toNumber(palette.brass));
        addPixelText(this, mult.x, mult.y - 13, 'MULT', palette.bone, 1);

        addPixelText(this, 135, chips.y, 'X', palette.gold, 2);

        this.showChips(0);
        this.showMult(siegeRules.startMult);
    }

    showChips (value)
    {
        this.showNumber('chips', LAYOUT.chipsBox.x, LAYOUT.chipsBox.y + 5, value, palette.gold, 2);
    }

    showMult (value, size = 2)
    {
        return this.showNumber('mult', LAYOUT.multBox.x, LAYOUT.multBox.y + 5, this.formatMult(value), palette.gold, size);
    }

    // The bar that fills as the score climbs. Full means the army's Resolve is beaten.
    createBar ()
    {
        const left = 135 - LAYOUT.barWidth / 2;

        addPixelText(this, 135, LAYOUT.scoreY - 19, 'SCORE', palette.brass, 1);
        this.showScore(0);

        // The dark groove behind the bar.
        const groove = this.add.rectangle(135, LAYOUT.barY, LAYOUT.barWidth, 10, toNumber(palette.earth));
        groove.setStrokeStyle(1, toNumber(palette.brass));

        // The bar itself. Its origin is its left edge, so it grows to the right.
        this.bar = this.add.rectangle(left, LAYOUT.barY, 0, 10, toNumber(palette.red));
        this.bar.setOrigin(0, 0.5);

        addPixelText(this, left, LAYOUT.barY + 13, '0', palette.bone, 1).setOrigin(0, 0.5);
        addPixelText(this, left + LAYOUT.barWidth, LAYOUT.barY + 13, String(this.army.resolve), palette.bone, 1).setOrigin(1, 0.5);
    }

    showScore (value)
    {
        this.showNumber('score', 135, LAYOUT.scoreY, value, palette.gold, 3);
    }

    // Fills the bar to match `score`. It turns gold once the Resolve is beaten.
    drawBar (score)
    {
        const fraction = Math.min(1, score / this.army.resolve);

        // Whole pixels only, to keep the pixel-art look.
        this.bar.setSize(Math.round(LAYOUT.barWidth * fraction), 10);
        this.bar.setFillStyle(toNumber(fraction >= 1 ? palette.gold : palette.red));
    }

    // ---------------------------------------------------------------- Playing the siege

    // Plays every step of the siege, one after another, then shows the result.
    async playSiege ()
    {
        const timing = siegeRules.timing;

        await this.wait(timing.pause);
        await this.scoreStakes();
        await this.wait(timing.pause);

        for (const step of this.plan.comboSteps)
        {
            await this.showCombo(step);
        }

        await this.slamMult();
        await this.countUpScore();
        await this.wait(timing.pause);

        this.finishSiege();
    }

    // Step 1: each stake appears in the list and adds its Chips.
    async scoreStakes ()
    {
        addPixelText(this, 20, LAYOUT.listTop - 12, 'STAKE', palette.brass, 1).setOrigin(0, 0.5);
        addPixelText(this, 250, LAYOUT.listTop - 12, 'CHIPS', palette.brass, 1).setOrigin(1, 0.5);

        if (this.plan.stakeSteps.length === 0)
        {
            addPixelText(this, 135, LAYOUT.listTop + 20, 'The hill is bare.', palette.bone, 1);
            return;
        }

        let chipsSoFar = 0;

        for (const [ index, step ] of this.plan.stakeSteps.entries())
        {
            this.addStakeRow(index, step);

            await this.countUp(chipsSoFar, step.chipsAfter, siegeRules.timing.stake, (value) => this.showChips(value));
            chipsSoFar = step.chipsAfter;
        }
    }

    // One row of the list: "Boyar  DAY 2  50%  12".
    // A rotting stake (second siege) is shown in brown, a fresh one in bone.
    addStakeRow (index, step)
    {
        // Rows are 13 pixels apart, or closer if there are many stakes, so they all fit.
        const count = this.plan.stakeSteps.length;
        const rowHeight = Math.max(8, Math.min(13, Math.floor(LAYOUT.listHeight / count)));
        const y = LAYOUT.listTop + index * rowHeight;
        const fresh = step.stake.sieges === 0;
        const color = fresh ? palette.bone : palette.wood;
        const share = Math.round((siegeRules.rot[step.stake.sieges] ?? 0) * 100);

        addPixelText(this, 20, y, step.stake.name, color, 1).setOrigin(0, 0.5);
        addPixelText(this, 150, y, `DAY ${step.stake.day}`, color, 1);
        addPixelText(this, 200, y, `${share}%`, color, 1);
        addPixelText(this, 250, y, `+${step.value}`, palette.gold, 1).setOrigin(1, 0.5);
    }

    // Step 2: one combo as a banner across the middle, then its effect on Chips and Mult.
    async showCombo (step)
    {
        const combo = step.combo;

        const box = this.add.rectangle(135, LAYOUT.bannerY, 254, 56, toNumber(palette.gold));
        box.setStrokeStyle(2, toNumber(palette.blood));

        const name = addPixelText(this, 135, LAYOUT.bannerY - 13, combo.name, palette.night, 2);
        const effect = addPixelText(this, 135, LAYOUT.bannerY + 6, this.describeEffect(combo.effect), palette.blood, 1);
        const note = addPixelText(this, 135, LAYOUT.bannerY + 18, combo.description, palette.earth, 1);

        const banner = this.add.container(0, 0, [ box, name, effect, note ]);
        banner.setDepth(DEPTH.banner);

        this.showChips(step.chipsAfter);
        this.showMult(step.multAfter);
        this.rememberBestCombo(combo, step.gain);

        await this.wait(siegeRules.timing.comboBanner);
        banner.destroy();
    }

    // Turns a combo's effect into words, e.g. "+40 CHIPS  X2 MULT  -1 LOYALTY".
    describeEffect (effect)
    {
        const parts = [];

        if (effect.chips)
        {
            parts.push(`+${effect.chips} CHIPS`);
        }
        if (effect.addMult)
        {
            parts.push(`+${effect.addMult} MULT`);
        }
        if (effect.timesMult)
        {
            parts.push(`X${effect.timesMult} MULT`);
        }
        if (effect.loyalty)
        {
            const sign = effect.loyalty > 0 ? '+' : '';
            parts.push(`${sign}${effect.loyalty} LOYALTY`);
        }

        return parts.join('  ');
    }

    // Keeps the combo that added the most score in one go, for the summary card.
    rememberBestCombo (combo, gain)
    {
        const best = this.run.stats.bestCombo;

        if (!best || gain > best.gain)
        {
            this.run.stats.bestCombo = { name: combo.name, gain: gain };
        }
    }

    // Step 3: the Mult number lands hard, in whole-number sizes (4, 3, then 2), and the screen shakes.
    async slamMult ()
    {
        const sizes = [ 5, 4, 3, 2 ];
        const stepTime = Math.floor(siegeRules.timing.slam / sizes.length);

        for (const size of sizes)
        {
            this.showMult(this.plan.mult, size);
            await this.wait(stepTime);
        }

        this.cameras.main.shake(250, 0.02);
        await this.wait(250);
    }

    // Step 4: the score counts up and the bar fills with it.
    async countUpScore ()
    {
        await this.countUp(0, this.plan.score, siegeRules.timing.scoreCountUp, (value) =>
        {
            this.showScore(value);
            this.drawBar(value);
        });
    }

    // ---------------------------------------------------------------- The result

    // Step 5: win or lose.
    finishSiege ()
    {
        const won = this.plan.score >= this.army.resolve;

        if (!won)
        {
            this.showEnding('THE ARMY BREAKS THROUGH', null, palette.red, this.run.day - 1);
            return;
        }

        // Loyalty from combos, plus the bonus for a crushing win.
        let loyaltyChange = this.plan.loyaltyFromCombos;
        const crushing = this.plan.score >= this.army.resolve * siegeRules.bonusAt;

        if (crushing)
        {
            loyaltyChange += siegeRules.bonusLoyalty;
        }

        this.run.loyalty = Phaser.Math.Clamp(this.run.loyalty + loyaltyChange, 0, courtRules.loyalty.max);

        // The hill rots: every stake has stood one more siege, and the oldest fall.
        this.run.stakes = rotStakes(this.run.stakes, siegeRules.rot);

        const isLastArmy = this.run.day >= armyData.armies.length;

        if (this.run.loyalty <= 0)
        {
            // The combos cost too much loyalty: the city is safe, but the boyars rise.
            this.showEnding('THE BOYARS REVOLT', null, palette.red, this.run.day);
        }
        else if (isLastArmy)
        {
            this.showEnding('THE SULTAN RETREATS', 'REIGN WON', palette.gold, this.run.day);
        }
        else
        {
            this.showVictory(crushing, loyaltyChange);
        }
    }

    // The army flees: say so, show any loyalty change, and offer the next day.
    showVictory (crushing, loyaltyChange)
    {
        addPixelText(this, 135, LAYOUT.resultY, 'THE ARMY FLEES', palette.gold, 2);

        const lines = [];

        if (crushing)
        {
            lines.push('CRUSHING VICTORY');
        }
        if (loyaltyChange !== 0)
        {
            const sign = loyaltyChange > 0 ? '+' : '';
            lines.push(`${sign}${loyaltyChange} LOYALTY`);
        }
        if (lines.length > 0)
        {
            addPixelText(this, 135, LAYOUT.resultY + 18, lines.join('  '), palette.bone, 1);
        }

        // Next day: same run, one day later.
        addButton(this, 135, LAYOUT.buttonY, 'NEXT DAY', () =>
        {
            this.run.day += 1;
            this.scene.start('Court', { run: this.run });
        });
    }

    // The end of a run: a big title, then a summary card and a RESTART button.
    //   title:    the big words, e.g. THE ARMY BREAKS THROUGH
    //   subtitle: smaller second line, or null
    //   daysSurvived: shown on the card
    async showEnding (title, subtitle, color, daysSurvived)
    {
        const parts = [];

        // A dark sheet over everything. It also catches taps, so nothing behind it can be touched.
        const shade = this.add.rectangle(135, 240, 270, 480, toNumber(palette.night));
        shade.setInteractive();
        parts.push(shade);

        parts.push(addPixelParagraph(this, 135, 70, title, color, 2, 250));

        if (subtitle)
        {
            parts.push(addPixelText(this, 135, 130, subtitle, palette.gold, 3));
        }

        const ending = this.add.container(0, 0, parts);
        ending.setDepth(DEPTH.ending);

        await this.wait(1200);

        ending.add(this.makeSummaryCard(daysSurvived));

        // A fresh run: passing {} means the court starts a new reign from day 1.
        ending.add(addButton(this, 135, LAYOUT.buttonY, 'RESTART', () => this.scene.start('Court', {})));
    }

    // The summary card: how the reign went, one line per number.
    makeSummaryCard (daysSurvived)
    {
        const stats = this.run.stats;
        const top = 180;
        const parts = [];

        const card = this.add.rectangle(135, top + 80, 230, 170, toNumber(palette.bone));
        card.setStrokeStyle(2, toNumber(palette.brass));
        parts.push(card);

        parts.push(addPixelText(this, 135, top + 14, 'YOUR REIGN', palette.blood, 2));

        const rows = [
            [ 'DAYS SURVIVED', daysSurvived ],
            [ 'PRISONERS IMPALED', stats.impaled ],
            [ 'INNOCENTS IMPALED', stats.innocentsImpaled ]
        ];

        rows.forEach(([ label, value ], index) =>
        {
            const y = top + 42 + index * 18;
            parts.push(addPixelText(this, 32, y, label, palette.earth, 1).setOrigin(0, 0.5));
            parts.push(addPixelText(this, 238, y, String(value), palette.blood, 2).setOrigin(1, 0.5));
        });

        const best = stats.bestCombo ? stats.bestCombo.name : 'None';
        parts.push(addPixelText(this, 135, top + 106, 'BEST COMBO', palette.earth, 1));
        // A long combo name wraps onto two lines so it stays on the card.
        parts.push(addPixelParagraph(this, 135, top + 118, best, palette.blood, 2, 210));

        return parts;
    }
}
