// The siege: at the end of each day an army attacks, and the hill of stakes holds it off.
// Greybox version: plain boxes and pixel text, no art yet.
//
// What happens, in order:
//   1. each standing stake scores its Chips, one at a time, with a count-up
//   2. each combo the day's verdicts triggered shows as a banner and changes Chips or Mult
//   3. the Mult slams on with a screen shake: score = Chips x Mult
//   4. the score fills a bar against the army's Resolve
//   5. win: the army flees, 3 relics are offered, and the next day starts.
//      Lose: the run ends with a summary card.
//
// This file runs the siege step by step. The parts it draws have their own files in
// src/scenes/siege/:
//   layout.js       where everything sits on the screen, and draw order
//   scoreBoard.js   the CHIPS and MULT boxes, the SCORE and the bar
//   comboBanner.js  the banner shown when a combo or relic fires
//   relicOffer.js   choosing a relic after a won siege
//   ending.js       the end of a run and the summary card
//
// The sums are done in src/siege/scoreSiege.js; this file only shows them.
// Tunable numbers (rot, bonus, animation speed) are in src/data/siege.json.
import Phaser from 'phaser';
import { resolveLabel, tonightsResolve, siegeStepsToday } from '../consequences/consequences.js';
import { ownedRelics, sumOfEffects } from '../relics/relics.js';
import { scoreSiege, rotStakes } from '../siege/scoreSiege.js';
import { addArt } from '../ui/art.js';
import { addButton } from '../ui/button.js';
import { toNumber } from '../ui/colors.js';
import { showHint } from '../ui/hints.js';
import { addPixelText } from '../ui/pixelFont.js';
import armyData from '../data/armies.json';
import comboData from '../data/combos.json';
import courtRules from '../data/court.json';
import palette from '../data/palette.json';
import siegeRules from '../data/siege.json';
import { showCombo } from './siege/comboBanner.js';
import { showEnding } from './siege/ending.js';
import { LAYOUT, DEPTH, SHADE } from './siege/layout.js';
import { offerRelics } from './siege/relicOffer.js';
import { createScoreBoxes, showChips, showMult, createBar, showScore, drawBar } from './siege/scoreBoard.js';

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
        this.stakeRows = []; // the rows in the stake list, top to bottom (see addStakeRow)
        this.army = armyData.armies[this.run.day - 1];

        // The score needed tonight. Today's news (spared prisoners coming back) can raise
        // or lower the army's usual Resolve; see src/consequences/consequences.js.
        this.resolve = tonightsResolve(this.run, this.army);

        // The number images that change during the count-ups, so the old one can be swapped out.
        this.numbers = {};
    }

    create ()
    {
        this.cameras.main.setBackgroundColor(palette.night);

        // The hill at dusk fills the screen. A see-through dark sheet over it keeps the
        // words and numbers easy to read, while the hill still shows behind them.
        addArt(this, 'siege_hill', 0, 0, DEPTH.hill);
        this.add.rectangle(180, 320, 360, 640, toNumber(palette.night), SHADE).setDepth(DEPTH.shade);

        addPixelText(this, 180, LAYOUT.titleY, 'SIEGE', palette.red, 4);
        addPixelText(this, 180, LAYOUT.armyY, `DAY ${this.run.day}: ${this.army.name}`, palette.bone, 1);
        addPixelText(this, 180, LAYOUT.resolveY, resolveLabel(this.run, this.army), palette.fire, 1);

        createScoreBoxes(this);
        createBar(this);

        // Day 1 only: a short hint saying what the siege is about.
        showHint(this, 'siege');

        // Work out the whole siege first, then play it back step by step.
        // Relics Vlad owns can add Chips or Mult, or change how rotting stakes score.
        // Today's news can add Chips or Mult too (a Saxon's tribute, a thief stealing for you).
        this.plan = scoreSiege(this.run.stakes, this.verdicts, comboData.combos, siegeRules, ownedRelics(this.run), siegeStepsToday(this.run));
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
            await showCombo(this, step);
        }

        await this.slamMult();
        await this.countUpScore();
        await this.wait(timing.pause);

        this.finishSiege();
    }

    // Step 1: each stake appears in the list and adds its Chips.
    async scoreStakes ()
    {
        addPixelText(this, 27, LAYOUT.listTop - 16, 'STAKE', palette.brass, 1).setOrigin(0, 0.5);
        addPixelText(this, 333, LAYOUT.listTop - 16, 'CHIPS', palette.brass, 1).setOrigin(1, 0.5);

        if (this.plan.stakeSteps.length === 0)
        {
            addPixelText(this, 180, LAYOUT.listTop + 27, 'The hill is bare.', palette.bone, 1);
            return;
        }

        let chipsSoFar = 0;

        for (const [ index, step ] of this.plan.stakeSteps.entries())
        {
            this.addStakeRow(index, step);

            await this.countUp(chipsSoFar, step.chipsAfter, siegeRules.timing.stake, (value) => showChips(this, value));
            chipsSoFar = step.chipsAfter;
        }
    }

    // One row of the list: "Boyar  DAY 2  50%  12".
    // A rotting stake (second siege) is shown in brown, a fresh one in bone.
    addStakeRow (index, step)
    {
        // Rows are 13 pixels apart, or closer if there are many stakes, so they all fit.
        const count = this.plan.stakeSteps.length;
        const rowHeight = Math.max(11, Math.min(17, Math.floor(LAYOUT.listHeight / count)));
        const maxRows = Math.floor(LAYOUT.listHeight / rowHeight);

        // With more stakes than rows (a long day can put up many), the list scrolls:
        // the top row goes and every other row moves up one place to make room.
        if (this.stakeRows.length >= maxRows)
        {
            this.stakeRows.shift().destroy();
            this.stakeRows.forEach((row) => row.setY(row.y - rowHeight));
        }

        const y = LAYOUT.listTop + this.stakeRows.length * rowHeight;
        const fresh = step.stake.sieges === 0;
        const color = fresh ? palette.bone : palette.wood;
        const share = Math.round((this.plan.rot[step.stake.sieges] ?? 0) * 100);

        // The row's parts are placed at y = 0 inside a Container, so the whole row can be moved.
        const row = this.add.container(0, y, [
            addPixelText(this, 27, 0, step.stake.name, color, 1).setOrigin(0, 0.5),
            addPixelText(this, 200, 0, `DAY ${step.stake.day}`, color, 1),
            addPixelText(this, 267, 0, `${share}%`, color, 1),
            addPixelText(this, 333, 0, `+${step.value}`, palette.gold, 1).setOrigin(1, 0.5)
        ]);

        this.stakeRows.push(row);
    }

    // Step 3: the Mult number lands hard, in whole-number sizes (4, 3, then 2), and the screen shakes.
    async slamMult ()
    {
        const sizes = [ 7, 5, 4, 3 ];
        const stepTime = Math.floor(siegeRules.timing.slam / sizes.length);

        for (const size of sizes)
        {
            showMult(this, this.plan.mult, size);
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
            showScore(this, value);
            drawBar(this, value);
        });
    }

    // ---------------------------------------------------------------- The result

    // Step 5: win or lose.
    finishSiege ()
    {
        const won = this.plan.score >= this.resolve;

        if (!won)
        {
            showEnding(this, 'THE ARMY BREAKS THROUGH', null, palette.red, this.run.day - 1);
            return;
        }

        // Loyalty from combos, plus the bonus for a crushing win.
        let loyaltyChange = this.plan.loyaltyFromCombos;
        const crushing = this.plan.score >= this.resolve * siegeRules.bonusAt;

        if (crushing)
        {
            loyaltyChange += siegeRules.bonusLoyalty;
        }

        // The Wallachian Banner relic: loyalty after every siege won.
        loyaltyChange += sumOfEffects(this.run, 'loyaltyAfterWin', 'loyalty');

        this.run.loyalty = Phaser.Math.Clamp(this.run.loyalty + loyaltyChange, 0, courtRules.loyalty.max);

        // The hill rots: every stake has stood one more siege, and the oldest fall.
        this.run.stakes = rotStakes(this.run.stakes, siegeRules.rot);

        const isLastArmy = this.run.day >= armyData.armies.length;

        if (this.run.loyalty <= 0)
        {
            // The combos cost too much loyalty: the city is safe, but the boyars rise.
            showEnding(this, 'THE NOBLES REVOLT', null, palette.red, this.run.day);
        }
        else if (isLastArmy)
        {
            showEnding(this, 'THE SULTAN RETREATS', 'REIGN WON', palette.gold, this.run.day);
        }
        else
        {
            this.showVictory(crushing, loyaltyChange);
        }
    }

    // The army flees: say so, show any loyalty change, and offer the next day.
    showVictory (crushing, loyaltyChange)
    {
        addPixelText(this, 180, LAYOUT.resultY, 'THE ARMY FLEES', palette.gold, 3);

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
            addPixelText(this, 180, LAYOUT.resultY + 24, lines.join('  '), palette.bone, 1);
        }

        // A short pause to enjoy the win, then the relic offer. The NEXT DAY button
        // only appears once the offer is dealt with.
        this.time.delayedCall(siegeRules.timing.pause * 2, () => offerRelics(this, () => this.addNextDayButton()));
    }

    // Next day: same run, one day later.
    addNextDayButton ()
    {
        addButton(this, 180, LAYOUT.buttonY, 'NEXT DAY', () =>
        {
            this.run.day += 1;
            this.scene.start('Court', { run: this.run });
        });
    }
}
