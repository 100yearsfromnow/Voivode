// What happens after a seal is pressed (or the sun sets): Grip and the hill change,
// the truth is shown, and then the next prisoner comes in, the siege starts, or the
// nobles revolt.
import { recordSpare } from '../../consequences/consequences.js';
import { bloodlustAfterVerdict, bannerAt, rememberBanner } from '../../court/bloodlust.js';
import { gripForVerdict, gripWords } from '../../court/grip.js';
import { fineFor } from '../../gold/gold.js';
import { countsAsInnocent } from '../../court/makePrisoner.js';
import { makeStake } from '../../court/newRun.js';
import { addButton } from '../../ui/button.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText, addPixelParagraph } from '../../ui/pixelFont.js';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import { refreshBloodlust, showStreakBanner } from './bloodlust.js';
import { dripOnNewStake } from './courtBlood.js';
import { closeCard } from './evidenceCards.js';
import { drawHill, drawGold } from './hillStrip.js';
import { DEPTH } from './layout.js';
import { nextPrisoner } from './prisonerPanel.js';
import { drawQuestionButton } from './question.js';
import { closeRulebook } from './rulebook.js';
import { drawJailPot } from './seals.js';

// Applies the verdict to grip, then reveals the truth.
//   verdict: 'spare', 'fine', 'impale', 'jail' or 'sunset' (sent away when the sun set)
export function giveVerdict (scene, verdict)
{
    scene.state = 'waiting';
    closeCard(scene);
    closeRulebook(scene);
    drawQuestionButton(scene); // dark while no prisoner is at the desk

    const prisoner = scene.prisoner;

    // Remember the verdict, in order: combos at the siege look at this list.
    // A sworn man (dragon token) counts as innocent, here and below.
    const innocent = countsAsInnocent(prisoner);
    scene.verdicts.push({ verdict: verdict, type: prisoner.type, guilty: !innocent });

    // Grip (src/court/grip.js): every 2 spared in a row (a fine counts as a spare), or an
    // innocent impaled, costs Grip.
    const grip = gripForVerdict(scene.spareRun, verdict, innocent);
    scene.spareRun = grip.spareRun;
    scene.changeGrip(grip.change);
    const gripNote = grip.reason ? gripWords(grip.reason, grip.change) : null;

    let note = null; // an extra line on the GUILTY / INNOCENT panel (see showTruth)

    if (verdict === 'spare')
    {
        recordSpare(scene.run, prisoner, scene.day, false);
    }
    else if (verdict === 'fine')
    {
        // They pay their fine in gold and walk free. They go in the ledger like a spared
        // prisoner (a guilty one can come back to betray), but are marked as fined.
        const paid = fineFor(prisoner);
        scene.run.gold += paid;
        drawGold(scene);
        recordSpare(scene.run, prisoner, scene.day, false, true);
        note = `Fined. +${paid} GOLD.`;
    }
    else if (verdict === 'sunset')
    {
        // Sent away at sunset: it counts as sparing them, so they go in the ledger too
        // (unless timeoutsJoinLedger is false in consequences.json).
        recordSpare(scene.run, prisoner, scene.day, true);
    }
    else if (verdict === 'jail')
    {
        // No stake, no grip change, and not in the ledger: a jailed prisoner never
        // comes back. One more cell is used; with all full, the JAIL seal locks.
        scene.cellsUsed += 1;
        drawJailPot(scene);
    }
    else if (verdict === 'impale')
    {
        // The prisoner becomes a stake on the hill.
        scene.run.stakes.push(makeStake(prisoner, scene.day));
        scene.run.stats.impaled += 1;
        scene.impaledToday += 1;
        drawHill(scene);
        dripOnNewStake(scene);

        if (innocent)
        {
            scene.run.stats.innocentsImpaled += 1;
        }
    }

    // BLOODLUST (src/court/bloodlust.js): an impaling adds 1 to the streak, a spare, a fine or a
    // jail resets it, sunset leaves it. Reaching 3, 5, 8 or 12 slams a banner on the screen
    // first, and gives a bonus at tonight's siege.
    scene.run.bloodlust = bloodlustAfterVerdict(scene.run.bloodlust, verdict);
    refreshBloodlust(scene);

    const banner = verdict === 'impale' ? bannerAt(scene.run.bloodlust) : null;

    if (banner)
    {
        rememberBanner(scene.run, banner);
        showStreakBanner(scene, banner, () => showTruth(scene, prisoner, verdict, gripNote, note));
    }
    else
    {
        showTruth(scene, prisoner, verdict, gripNote, note);
    }
}

// Shows GUILTY or INNOCENT (and the secret, if any) for a moment, then moves on.
// At sunset and after jailing, a line above says what happened to the prisoner.
// `gripNote` is a red line below, when the verdict cost Grip (e.g. "-1 GRIP. You look weak.").
// `extraNote` replaces the line above, e.g. "Fined. +5 GOLD." after a fine.
export function showTruth (scene, prisoner, verdict, gripNote = null, extraNote = null)
{
    const notes = { sunset: 'The sun sets. Sent away.', jail: 'Jailed. Gone for good.' };
    const note = extraNote ?? notes[verdict];

    const parts = [];

    // Work out how tall the panel must be: taller if there is a secret to show.
    let secretText = null;
    if (prisoner.secret)
    {
        secretText = addPixelParagraph(scene, 180, 0, prisoner.secret, palette.gold, 1, 280);
    }

    const height = 93 + (note ? 19 : 0) + (prisoner.sworn ? 19 : 0) + (gripNote ? 19 : 0) + (secretText ? secretText.height + 29 : 0);
    const top = 320 - height / 2;

    const panel = scene.add.rectangle(180, 320, 320, height, toNumber(palette.night));
    panel.setStrokeStyle(3, toNumber(palette.brass));
    parts.push(panel);

    let y = top + 16;

    if (note)
    {
        parts.push(addPixelText(scene, 180, y, note, palette.bone, 1));
        y += 19;
    }

    const word = prisoner.guilty ? 'GUILTY' : 'INNOCENT';
    const color = prisoner.guilty ? palette.red : palette.bone;
    parts.push(addPixelText(scene, 180, y + 29, word, color, 5));
    y += 72;

    // The dragon token: whatever else they carried, this was your sworn man.
    if (prisoner.sworn)
    {
        parts.push(addPixelText(scene, 180, y - 5, 'YOUR LOYAL MAN', palette.gold, 1));
        y += 19;
    }

    if (gripNote)
    {
        parts.push(addPixelText(scene, 180, y - 5, gripNote, palette.red, 1));
        y += 19;
    }

    if (secretText)
    {
        parts.push(addPixelText(scene, 180, y, 'SECRET', palette.brass, 1));
        secretText.setY(y + 16);
        parts.push(secretText);
    }

    const truth = scene.add.container(0, 0, parts);
    truth.setDepth(DEPTH.verdict);

    // After a short pause, remove the panel and carry on.
    scene.time.delayedCall(rules.verdictSeconds * 1000, () =>
    {
        truth.destroy();
        afterVerdict(scene);
    });
}

// Either the boyars revolt (grip at 0), or the siege starts (the sun has set),
// or the next prisoner comes in.
export function afterVerdict (scene)
{
    if (scene.grip <= 0)
    {
        showRevolt(scene);
    }
    else if (scene.sunHasSet)
    {
        goToSiege(scene);
    }
    else
    {
        nextPrisoner(scene);
    }
}

// Leaves the court for the siege, saving today's grip into the run first.
export function goToSiege (scene)
{
    scene.run.grip = scene.grip;
    scene.scene.start('Siege', { run: scene.run, verdicts: scene.verdicts });
}

// Game over: a dark screen, THE NOBLES REVOLT, and a button to start again.
export function showRevolt (scene)
{
    const shade = scene.add.rectangle(180, 320, 360, 640, toNumber(palette.night));
    shade.setInteractive(); // blocks taps on anything behind it

    const title = addPixelText(scene, 180, 267, 'THE NOBLES REVOLT', palette.red, 3);

    // Start a fresh reign: the story cards, then day 1 with starting grip.
    const button = addButton(scene, 180, 347, 'RESTART', () => scene.scene.start('Story'));

    const revolt = scene.add.container(0, 0, [ shade, title, button ]);
    revolt.setDepth(DEPTH.verdict);
}
