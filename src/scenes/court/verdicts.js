// What happens after a seal is pressed (or the sun sets): loyalty and the hill change,
// the truth is shown, and then the next prisoner comes in, the siege starts, or the
// nobles revolt.
import { recordSpare } from '../../consequences/consequences.js';
import { countsAsInnocent } from '../../court/makePrisoner.js';
import { makeStake } from '../../court/newRun.js';
import { addButton } from '../../ui/button.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText, addPixelParagraph } from '../../ui/pixelFont.js';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import { dripOnNewStake } from './courtBlood.js';
import { closeCard } from './evidenceCards.js';
import { drawHill } from './hillStrip.js';
import { DEPTH } from './layout.js';
import { nextPrisoner } from './prisonerPanel.js';
import { drawQuestionButton } from './question.js';
import { closeRulebook } from './rulebook.js';
import { drawJailPot } from './seals.js';

// Applies the verdict to loyalty, then reveals the truth.
//   verdict: 'spare', 'impale', 'jail' or 'sunset' (sent away when the sun set)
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

    if (verdict === 'spare')
    {
        scene.changeLoyalty(rules.loyalty.spare);
        recordSpare(scene.run, prisoner, scene.day, false);
    }
    else if (verdict === 'sunset')
    {
        // Sent away at sunset: it counts as sparing them, so they go in the ledger too
        // (unless timeoutsJoinLedger is false in consequences.json).
        scene.changeLoyalty(rules.loyalty.sunset);
        recordSpare(scene.run, prisoner, scene.day, true);
    }
    else if (verdict === 'jail')
    {
        // No stake, no loyalty change, and not in the ledger: a jailed prisoner never
        // comes back. One more cell is used; with all full, the JAIL seal locks.
        scene.cellsUsed += 1;
        drawJailPot(scene);
    }
    else if (verdict === 'impale')
    {
        // The prisoner becomes a stake on the hill.
        scene.run.stakes.push(makeStake(prisoner, scene.day));
        scene.run.stats.impaled += 1;
        drawHill(scene);
        dripOnNewStake(scene);

        if (innocent)
        {
            scene.run.stats.innocentsImpaled += 1;
            scene.changeLoyalty(rules.loyalty.impaleInnocent);
        }
    }

    showTruth(scene, prisoner, verdict);
}

// Shows GUILTY or INNOCENT (and the secret, if any) for a moment, then moves on.
// At sunset and after jailing, a line above says what happened to the prisoner.
export function showTruth (scene, prisoner, verdict)
{
    const notes = { sunset: 'The sun sets. Sent away.', jail: 'Jailed. Gone for good.' };
    const note = notes[verdict];

    const parts = [];

    // Work out how tall the panel must be: taller if there is a secret to show.
    let secretText = null;
    if (prisoner.secret)
    {
        secretText = addPixelParagraph(scene, 135, 0, prisoner.secret, palette.gold, 1, 210);
    }

    const height = 70 + (note ? 14 : 0) + (prisoner.sworn ? 14 : 0) + (secretText ? secretText.height + 22 : 0);
    const top = 240 - height / 2;

    const panel = scene.add.rectangle(135, 240, 240, height, toNumber(palette.night));
    panel.setStrokeStyle(2, toNumber(palette.brass));
    parts.push(panel);

    let y = top + 12;

    if (note)
    {
        parts.push(addPixelText(scene, 135, y, note, palette.bone, 1));
        y += 14;
    }

    const word = prisoner.guilty ? 'GUILTY' : 'INNOCENT';
    const color = prisoner.guilty ? palette.red : palette.bone;
    parts.push(addPixelText(scene, 135, y + 22, word, color, 4));
    y += 54;

    // The dragon token: whatever else they carried, this was your sworn man.
    if (prisoner.sworn)
    {
        parts.push(addPixelText(scene, 135, y - 4, 'YOUR LOYAL MAN', palette.gold, 1));
        y += 14;
    }

    if (secretText)
    {
        parts.push(addPixelText(scene, 135, y, 'SECRET', palette.brass, 1));
        secretText.setY(y + 12);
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

// Either the boyars revolt (loyalty at 0), or the siege starts (the sun has set),
// or the next prisoner comes in.
export function afterVerdict (scene)
{
    if (scene.loyalty <= 0)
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

// Leaves the court for the siege, saving today's loyalty into the run first.
export function goToSiege (scene)
{
    scene.run.loyalty = scene.loyalty;
    scene.scene.start('Siege', { run: scene.run, verdicts: scene.verdicts });
}

// Game over: a dark screen, THE NOBLES REVOLT, and a button to start again.
export function showRevolt (scene)
{
    const shade = scene.add.rectangle(135, 240, 270, 480, toNumber(palette.night));
    shade.setInteractive(); // blocks taps on anything behind it

    const title = addPixelText(scene, 135, 200, 'THE NOBLES REVOLT', palette.red, 2);

    // Start a fresh reign: the story cards, then day 1 with starting loyalty.
    const button = addButton(scene, 135, 260, 'RESTART', () => scene.scene.start('Story'));

    const revolt = scene.add.container(0, 0, [ shade, title, button ]);
    revolt.setDepth(DEPTH.verdict);
}
