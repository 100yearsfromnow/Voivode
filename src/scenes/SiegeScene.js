// The siege: at the end of each day an army attacks, and the hill of stakes holds it off.
// Greybox version: plain boxes and pixel text, no art yet.
//
// What happens, in order:
//   1. each standing stake scores its Chips, one at a time, with a count-up
//   2. each combo the day's verdicts triggered shows as a banner and changes Chips or Mult
//   3. the Mult slams on with a screen shake: score = Chips x Mult
//   4. the score fills a bar against the army's Resolve
//   5. win: the army flees, gold is paid (interest, and the Tax Collector's tax), and
//      Vlad goes to THE FEAST (FeastScene) to buy relics. Lose: the run ends with a summary card.
//
// This file runs the siege step by step. The parts it draws have their own files in
// src/scenes/siege/:
//   layout.js       where everything sits on the screen, and draw order
//   scoreBoard.js   the CHIPS and MULT boxes, the SCORE and the bar
//   comboBanner.js  the banner shown when a combo or relic fires
//   ending.js       the end of a run and the summary card
//   slamEffects.js  the blood splash and shake as the Mult lands, and the last day's crimson flood
//   armyFlees.js    the beaten army running away in a panic
//
// The sums are done in src/siege/scoreSiege.js; this file only shows them.
// Tunable numbers (rot, bonus, animation speed) are in src/data/siege.json.
import Phaser from 'phaser';
import { resolveLabel, tonightsResolve, siegeStepsToday } from '../consequences/consequences.js';
import { bloodlustSteps } from '../court/bloodlust.js';
import { changeGripBy } from '../court/grip.js';
import { goldAfterSiege } from '../gold/gold.js';
import { ownedRelics } from '../relics/relics.js';
import { scoreSiege, rotStakes } from '../siege/scoreSiege.js';
import { gripAfterSiege } from '../siege/siegeGrip.js';
import { addArt } from '../ui/art.js';
import { addButton } from '../ui/button.js';
import { toNumber } from '../ui/colors.js';
import { showHint } from '../ui/hints.js';
import { addPixelText } from '../ui/pixelFont.js';
import armyData from '../data/armies.json';
import comboData from '../data/combos.json';
import palette from '../data/palette.json';
import siegeRules from '../data/siege.json';
import { armyFlees } from './siege/armyFlees.js';
import { showCombo } from './siege/comboBanner.js';
import { showEnding } from './siege/ending.js';
import { LAYOUT, DEPTH, SHADE } from './siege/layout.js';
import { multSplash, isFloodDay, floodCrimson } from './siege/slamEffects.js';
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
        // Today's news can add Chips or Mult too (a Saxon's tribute, a thief stealing for you),
        // and so can each bloodlust banner reached today (BLOODBATH and the rest).
        // The Blood Chalice relic reads the Bloodlust streak itself (impalings in a row).
        const bonusSteps = siegeStepsToday(this.run).concat(bloodlustSteps(this.run));
        this.plan = scoreSiege(this.run.stakes, this.verdicts, comboData.combos, siegeRules, ownedRelics(this.run), bonusSteps, this.run.bloodlust ?? 0);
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

    // Step 3: the Mult number lands hard, in whole-number sizes (7, 5, 4, then 3), blood
    // splashes out of the box and the screen shakes: the bigger the Mult, the bigger both.
    // On the last day, crimson then floods the screen.
    async slamMult ()
    {
        const sizes = [ 7, 5, 4, 3 ];
        const stepTime = Math.floor(siegeRules.timing.slam / sizes.length);

        for (const size of sizes)
        {
            showMult(this, this.plan.mult, size);
            await this.wait(stepTime);
        }

        multSplash(this, this.plan.mult);
        await this.wait(250);

        if (isFloodDay(this.run.day))
        {
            await floodCrimson(this);
        }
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
    async finishSiege ()
    {
        const won = this.plan.score >= this.resolve;

        if (!won)
        {
            showEnding(this, 'THE ARMY BREAKS THROUGH', null, palette.red, this.run.day - 1);
            return;
        }

        // Grip from combos, the bonus for crushing the army, and the Wallachian Banner.
        const { change: gripChange, crushing } = gripAfterSiege(this.plan, this.resolve, this.run);
        this.run.grip = changeGripBy(this.run, this.run.grip, gripChange);

        // The hill rots: every stake has stood one more siege, and the oldest fall.
        this.run.stakes = rotStakes(this.run.stakes, siegeRules.rot);

        // Gold: interest on what Vlad holds, and the Tax Collector's tax on the stakes left.
        const earned = goldAfterSiege(this.run);

        const isLastArmy = this.run.day >= armyData.armies.length;

        if (this.run.grip <= 0)
        {
            // The combos cost too much Grip: the city is safe, but the nobles rise.
            showEnding(this, 'THE NOBLES REVOLT', null, palette.red, this.run.day);
        }
        else if (isLastArmy)
        {
            await armyFlees(this);
            showEnding(this, 'THE SULTAN RETREATS', 'REIGN WON', palette.gold, this.run.day);
        }
        else
        {
            this.showVictory(crushing, gripChange, earned);
        }
    }

    // The army flees: say so, show any Grip change and the gold earned, then on to THE FEAST.
    //   earned: { interest, tax } from goldAfterSiege (src/gold/gold.js)
    showVictory (crushing, gripChange, earned)
    {
        addPixelText(this, 180, LAYOUT.resultY, 'THE ARMY FLEES', palette.gold, 3);

        const lines = [];

        if (crushing)
        {
            lines.push('CRUSHING VICTORY');
        }
        if (gripChange !== 0)
        {
            const sign = gripChange > 0 ? '+' : '';
            lines.push(`${sign}${gripChange} GRIP`);
        }
        if (lines.length > 0)
        {
            addPixelText(this, 180, LAYOUT.resultY + 24, lines.join('  '), palette.bone, 1);
        }

        // The gold line, e.g. "+2 GOLD INTEREST  +7 GOLD TAX  GOLD 19".
        const goldParts = [];
        if (earned.interest > 0)
        {
            goldParts.push(`+${earned.interest} INTEREST`);
        }
        if (earned.tax > 0)
        {
            goldParts.push(`+${earned.tax} TAX`);
        }
        goldParts.push(`GOLD ${this.run.gold}`);
        addPixelText(this, 180, LAYOUT.resultY + 40, goldParts.join('  '), palette.gold, 1);

        // The army runs away in a panic, then a short pause to enjoy the win, then the
        // button to THE FEAST.
        armyFlees(this).then(() =>
        {
            this.time.delayedCall(siegeRules.timing.pause, () => this.addFeastButton());
        });
    }

    // To THE FEAST (FeastScene): Vlad buys relics, then the next day starts from there.
    addFeastButton ()
    {
        addButton(this, 180, LAYOUT.buttonY, 'THE FEAST', () =>
        {
            this.scene.start('Feast', { run: this.run });
        });
    }
}
