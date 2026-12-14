// The siege: at the end of each day an army attacks, and the hill of stakes holds it off.
//
// Show, don't tell: the army stands on the hill as a crowd of soldiers (more soldiers for
// a stronger army). What happens, in order:
//   1. each standing stake glows in turn, and some soldiers turn and run, in proportion
//      to what it scores
//   2. each combo the day's verdicts triggered lands as a named banner and scares off a
//      big group at once (relics, news and bloodlust bonuses too)
//   3. the last blow lands with blood and a shake, bigger for a bigger Mult; on the last
//      day the screen floods crimson
//   4. win: the last soldier has fled. Gold is paid (interest, and the Tax Collector's
//      tax) and Vlad goes to THE FEAST (FeastScene). Lose: soldiers are still standing,
//      and they charge the gate. The run ends with a summary card.
// The soldiers always tell the truth: they all flee exactly when the score beats the
// army's STRENGTH (soldiersFled in src/ui/showCounts.js), so winning and losing are
// decided by the same sum as before. With SHOW NUMBERS ON, the sums show as well.
//
// This file runs the siege step by step. The parts it draws have their own files in
// src/scenes/siege/:
//   layout.js       where everything sits on the screen, and draw order
//   army.js         the soldiers on the hill, running away, and the charge at the gate
//   hillStakes.js   Vlad's stakes on the near slope (and their glow), the castle wall
//   comboBanner.js  the banner shown when a combo or relic fires
//   scoreBoard.js   the sums in words (SHOW NUMBERS ON only)
//   ending.js       the end of a run and the summary card
//   slamEffects.js  the blood splash and shake of the last blow, and the last day's crimson flood
//
// The sums are done in src/siege/scoreSiege.js; this file only shows them.
// Tunable numbers (rot, bonus, animation speed) are in src/data/siege.json.
import Phaser from 'phaser';
import { resolveLabel, tonightsResolve, siegeStepsToday } from '../consequences/consequences.js';
import { bloodlustSteps } from '../court/bloodlust.js';
import { changeGripBy } from '../court/grip.js';
import { goldAfterSiege } from '../gold/gold.js';
import { ownedRelics } from '../relics/relics.js';
import { showNumbers } from '../settings.js';
import { scoreSiege, rotStakes } from '../siege/scoreSiege.js';
import { gripAfterSiege } from '../siege/siegeGrip.js';
import { addArt } from '../ui/art.js';
import { addButton } from '../ui/button.js';
import { toNumber } from '../ui/colors.js';
import { showHint } from '../ui/hints.js';
import { addPixelText } from '../ui/pixelFont.js';
import { addIconRow } from '../ui/pixelIcons.js';
import { soldiersFor, soldiersFled } from '../ui/showCounts.js';
import { spray } from '../effects/blood.js';
import { addSiegeCrows, crowsForStreak } from '../effects/crows.js';
import armyData from '../data/armies.json';
import comboData from '../data/combos.json';
import effects from '../data/effects.json';
import palette from '../data/palette.json';
import siegeRules from '../data/siege.json';
import { addArmy, scareOff, standing, chargeGate } from './siege/army.js';
import { showCombo } from './siege/comboBanner.js';
import { showEnding } from './siege/ending.js';
import { drawSiegeStakes, glowStake, drawWall } from './siege/hillStakes.js';
import { LAYOUT, DEPTH, SHADE } from './siege/layout.js';
import { showSums } from './siege/scoreBoard.js';
import { multSplash, isFloodDay, floodCrimson } from './siege/slamEffects.js';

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

        // The score needed tonight. Today's news (spared prisoners coming back) can raise
        // or lower the army's usual Resolve; see src/consequences/consequences.js.
        this.resolve = tonightsResolve(this.run, this.army);

        this.sums = null; // the sums in words, with SHOW NUMBERS ON (scoreBoard.js)
    }

    create ()
    {
        this.cameras.main.setBackgroundColor(palette.night);

        // The hill at dusk fills the screen, a little darkened so the words stand out.
        addArt(this, 'siege_hill', 0, 0, DEPTH.hill);
        this.add.rectangle(180, 320, 360, 640, toNumber(palette.night), SHADE).setDepth(DEPTH.shade);

        addPixelText(this, 180, LAYOUT.titleY, 'SIEGE', palette.red, 4);
        addPixelText(this, 180, LAYOUT.armyY, this.army.name, palette.bone, 2);

        if (showNumbers())
        {
            addPixelText(this, 180, LAYOUT.resolveY, resolveLabel(this.run, this.army), palette.fire, 1);
        }

        // Work out the whole siege first, then play it back step by step.
        // Relics Vlad owns can add Chips or Mult, or change how rotting stakes score.
        // Today's news can add Chips or Mult too (a Saxon's tribute, a thief stealing for you),
        // and so can each bloodlust banner reached today (BLOODBATH and the rest).
        // The Blood Chalice relic reads the Bloodlust streak itself (impalings in a row).
        const bonusSteps = siegeStepsToday(this.run).concat(bloodlustSteps(this.run));
        this.plan = scoreSiege(this.run.stakes, this.verdicts, comboData.combos, siegeRules, ownedRelics(this.run), bonusSteps, this.run.bloodlust ?? 0);

        // The army on the hill, Vlad's stakes on the near slope, and the castle wall.
        this.soldierCount = soldiersFor(this.resolve);
        this.soldiers = addArmy(this, this.soldierCount, 180, LAYOUT.armyBottom, DEPTH.army, this.army.soldiers);
        this.stakes = drawSiegeStakes(this, this.plan.stakeSteps);
        drawWall(this);
        drawSiegeCrows(this);

        // Day 1 only: a short hint saying what the siege is about.
        showHint(this, 'siege');

        this.playSiege();
    }

    // ---------------------------------------------------------------- Small helpers

    // Waits `ms` milliseconds. Use with `await` to play steps one after another.
    wait (ms)
    {
        return new Promise((resolve) => this.time.delayedCall(ms, resolve));
    }

    // The score so far has reached `score`: scare off as many more soldiers as that is worth.
    //   shout: true for a combo's big group, so one of them shouts as they run
    scareTo (score, shout = false)
    {
        const fled = soldiersFled(score, this.resolve, this.soldierCount);
        const more = fled - (this.soldierCount - standing(this.soldiers));

        if (more > 0)
        {
            scareOff(this, this.soldiers, more, shout);
        }
    }

    // ---------------------------------------------------------------- Playing the siege

    // Plays every step of the siege, one after another, then shows the result.
    async playSiege ()
    {
        const timing = siegeRules.timing;

        await this.wait(timing.pause);
        await this.scoreStakes();
        await this.wait(timing.pause);

        // Each combo scares off a big group at once: the score after it is Chips x Mult so far.
        for (const step of this.plan.comboSteps)
        {
            await showCombo(this, step, () => this.scareTo(Math.floor(step.chipsAfter * step.multAfter), true));
        }

        await this.lastBlow();
        await this.wait(timing.pause * 3); // let the last runners get away

        this.finishSiege();
    }

    // Step 1: each stake glows in turn and scares off soldiers for what it scores. Before
    // any combo the Mult is still siege.json's startMult.
    async scoreStakes ()
    {
        if (this.plan.stakeSteps.length === 0)
        {
            addPixelText(this, 180, LAYOUT.stakes.bottom - 10, 'The hill is bare.', palette.bone, 1);
            return;
        }

        for (const [ index, step ] of this.plan.stakeSteps.entries())
        {
            glowStake(this, this.stakes[index], siegeRules.timing.stake);
            showSums(this, step.chipsAfter, siegeRules.startMult);
            this.scareTo(Math.floor(step.chipsAfter * siegeRules.startMult));

            await this.wait(siegeRules.timing.stake);
        }
    }

    // Step 3: the last blow. Blood splashes over the army and the screen shakes: the bigger
    // the Mult, the bigger both. On the last day, crimson then floods the screen. The final
    // score scares off whoever it is worth (everyone, if the army is beaten).
    async lastBlow ()
    {
        multSplash(this, this.plan.mult, 180, LAYOUT.armyBottom - 40);
        showSums(this, this.plan.chips, this.plan.mult);
        this.scareTo(this.plan.score);
        await this.wait(250);

        if (isFloodDay(this.run.day))
        {
            await floodCrimson(this);
        }
    }

    // ---------------------------------------------------------------- The result

    // Step 4: win or lose.
    async finishSiege ()
    {
        const won = this.plan.score >= this.resolve;

        if (!won)
        {
            await this.stormTheGate();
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
            showEnding(this, 'THE SULTAN RETREATS', 'REIGN WON', palette.gold, this.run.day);
        }
        else
        {
            this.showVictory(crushing, gripChange, earned);
        }
    }

    // Lost: the soldiers still standing charge down the hill and smash into the gate.
    async stormTheGate ()
    {
        const w = LAYOUT.wall;

        this.soldiers.forEach((soldier) => soldier.setDepth(DEPTH.charge));
        await chargeGate(this, this.soldiers, w.gateX, w.top + 20);

        this.cameras.main.shake(400, 0.03);
        spray(this, w.gateX, w.top + 20, { count: 40, distance: [ 20, 80 ], ms: [ 300, 600 ], pixelSize: [ 2, 4 ] }, { depth: DEPTH.charge + 1 });
        await this.wait(900);
    }

    // The army has fled: say so, show any Grip won or lost and the gold earned, then on
    // to THE FEAST. With SHOW NUMBERS OFF the Grip is in words and the gold is coins.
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
            const plain = gripChange > 0 ? 'A CANDLE LIGHTS AGAIN' : 'YOUR CANDLES BURN LOW';
            lines.push(showNumbers() ? `${sign}${gripChange} GRIP` : plain);
        }
        if (lines.length > 0)
        {
            addPixelText(this, 180, LAYOUT.resultY + 18, lines.join('  '), palette.bone, 1);
        }

        this.showGoldEarned(earned);

        // A short pause to enjoy the win, then the button to THE FEAST.
        this.time.delayedCall(siegeRules.timing.pause * 2, () => this.addFeastButton());
    }

    // The gold paid after the win: "+2 INTEREST  +7 TAX  GOLD 19" with SHOW NUMBERS ON,
    // or a row of coins (one per gold piece earned) with it OFF.
    showGoldEarned (earned)
    {
        const y = LAYOUT.resultY + 31;
        const total = earned.interest + earned.tax;

        if (showNumbers())
        {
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
            addPixelText(this, 180, y, goldParts.join('  '), palette.gold, 1);
        }
        else if (total > 0)
        {
            addIconRow(this, 'coin', Math.min(total, 20), 180, y + 4, 16, 2);
        }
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

// Crows over the siege (crows.png, big): a few circling above the hill (more with a bigger
// BLOODLUST streak) and some perched on the tops of Vlad's stakes. Numbers in
// src/data/effects.json "siegeCrows".
function drawSiegeCrows (scene)
{
    const c = effects.siegeCrows;
    const layer = scene.add.container(0, 0).setDepth(DEPTH.army + 0.5);
    const flying = Math.min(c.mostFlying, c.flying + crowsForStreak(scene.run.bloodlust ?? 0));
    const tops = Phaser.Utils.Array.Shuffle(scene.stakes.slice()).slice(0, c.perched)
        .map((stake) => ({ x: stake.x, y: stake.y - LAYOUT.stakes.height * LAYOUT.stakes.scale + c.perchDrop }));

    addSiegeCrows(scene, layer, c.area, flying, tops);
}
