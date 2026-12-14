// What happens after a seal is pressed (or the sun sets): Grip and the hill change,
// the truth is stamped in the hall where the prisoner knelt, and then the next prisoner comes in, the siege
// starts (sunset, or the queue is empty), or the nobles revolt.
import { recordSpare } from '../../consequences/consequences.js';
import { bloodlustAfterVerdict, bannerAt, rememberBanner } from '../../court/bloodlust.js';
import { gripForVerdict, gripWords } from '../../court/grip.js';
import { fineFor } from '../../gold/gold.js';
import { countsAsInnocent } from '../../court/makePrisoner.js';
import { makeStake } from '../../court/newRun.js';
import { useStake } from '../../court/stakes.js';
import { addButton } from '../../ui/button.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import { showNumbers } from '../../settings.js';
import rules from '../../data/court.json';
import palette from '../../data/palette.json';
import { refreshBloodlust, showStreakBanner } from './bloodlust.js';
import { dripOnNewStake } from './courtBlood.js';
import { closeCard } from './evidenceCards.js';
import { drawGold } from './deskThings.js';
import { drawHill } from './hillStrip.js';
import { LAYOUT, DEPTH } from './layout.js';
import { nextPrisoner, drawSpeechPanel, hideSpeech } from './prisonerPanel.js';
import { queueIsEmpty } from './queue.js';
import { drawQuestionButton } from './question.js';
import { closeRulebook } from './rulebook.js';
import { drawJailPot } from './seals.js';
import { drawStakePile } from './stakePile.js';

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
    const gripNote = grip.reason ? gripWords(grip.reason, grip.change, !showNumbers()) : null;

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
        const words = showNumbers() ? rules.fineWords.numbers : rules.fineWords.plain;
        note = words.split('{n}').join(String(paid));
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
        // The prisoner becomes a stake on the hill (an innocent one scores only half Chips).
        // It uses up one of today's stakes; with none left, the IMPALE seal locks.
        useStake(scene.run);
        drawStakePile(scene);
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

// After the verdict animation: GUILTY or INNOCENT is stamped in big letters in the hall,
// where the prisoner knelt (he has gone by now), and the speech scroll says what happened.
// After verdictSeconds (court.json) the court moves on.
// The scroll's lines, top to bottom (only those that apply):
//   a note: 'The sun sets. Sent away.', 'Jailed. Gone for good.', or `extraNote`
//           (e.g. "Fined. He pays up." after a fine; "Fined. +5 GOLD." with SHOW NUMBERS ON)
//   YOUR LOYAL MAN, if they carried a dragon token
//   `gripNote` in red, when the verdict cost Grip (e.g. "You look weak. A candle dies.")
//   their SECRET, if they had one
export function showTruth (scene, prisoner, verdict, gripNote = null, extraNote = null)
{
    const notes = { sunset: 'The sun sets. Sent away.', jail: 'Jailed. Gone for good.' };
    const note = extraNote ?? notes[verdict];

    stampTruth(scene, prisoner);

    // Dark words on the parchment scroll; Grip lost in red.
    const lines = [];

    if (note)
    {
        lines.push({ text: note, color: palette.night, size: 2 });
    }
    if (prisoner.sworn)
    {
        lines.push({ text: 'YOUR LOYAL MAN', color: palette.wood, size: 2 });
    }
    if (gripNote)
    {
        lines.push({ text: gripNote, color: palette.red, size: 2 });
    }
    if (prisoner.secret)
    {
        lines.push({ text: `SECRET: ${prisoner.secret}`, color: palette.earth, size: 2 });
    }

    // Only show the scroll if there is something to say.
    if (lines.length > 0)
    {
        drawSpeechPanel(scene, lines); // it stays up until the next prisoner
    }
    else
    {
        hideSpeech(scene);
    }

    // After a short pause, carry on. The stamp goes with the prisoner's things.
    scene.time.delayedCall(rules.verdictSeconds * 1000, () => afterVerdict(scene));
}

// GUILTY (red) or INNOCENT (bone) stamped big in the hall, where the prisoner knelt, in a
// frame like a rubber stamp on a dark backing, so it reads over the art. It lands at size 5
// and settles to size 4: whole-number sizes only, so it stays sharp.
function stampTruth (scene, prisoner)
{
    const spot = LAYOUT.truthStamp;
    const word = prisoner.guilty ? 'GUILTY' : 'INNOCENT';
    const color = prisoner.guilty ? palette.red : palette.bone;
    const size = 4;
    const wordWidth = (word.length * 6 - 1) * size; // each letter is 6 font pixels wide

    const text = addPixelText(scene, spot.x, spot.y, word, color, size);
    const backing = scene.add.rectangle(spot.x, spot.y, wordWidth + 20, 7 * size + 18, toNumber(palette.night), 0.85);
    const frame = scene.add.rectangle(spot.x, spot.y, wordWidth + 14, 7 * size + 12);
    frame.setStrokeStyle(3, toNumber(color));

    // On the words layer, over the hall; it goes with the prisoner's things.
    const stamp = scene.add.container(0, 0, [ backing, frame, text ]).setDepth(DEPTH.words);
    scene.truthStamp = stamp;

    // The slam: the word shows one size bigger for a moment, then settles and its frame appears.
    text.setScale(size + 1);
    frame.setVisible(false);
    scene.time.delayedCall(90, () =>
    {
        text.setScale(size);
        frame.setVisible(true);
    });
}

// Either the boyars revolt (grip at 0), or the siege starts (the sun has set, or the
// queue by the door is empty), or the next prisoner comes in.
export function afterVerdict (scene)
{
    // The GUILTY / INNOCENT stamp goes before anything else happens.
    if (scene.truthStamp)
    {
        scene.truthStamp.destroy();
        scene.truthStamp = null;
    }

    if (scene.grip <= 0)
    {
        showRevolt(scene);
    }
    else if (scene.sunHasSet || queueIsEmpty(scene))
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
