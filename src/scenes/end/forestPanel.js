// The end screen's lifetime forest (rules in src/game/legend.js, numbers in legend.json):
// the Forest of the Impaled counts up from what it held when this reign began to what it
// holds now, a bar fills towards the next Rank of the Dragon, and every rank passed on
// the way stops the count for a moment with a big banner and its boon. This is the
// "one more reign" moment: you always see how close the next boon is.
import { royalText, royalParagraph, royalPanel, ink } from '../../ui/royalUI.js';
import { toNumber } from '../../ui/colors.js';
import { fire } from '../../game/gameEvents.js';
import { nextRank, ranksPassed } from '../../game/legend.js';
import legendData from '../../data/legend.json';
import palette from '../../data/palette.json';

const L = legendData.endScreen;

// 1234 -> "1,234"
const count = (value) => Math.round(value).toLocaleString('en-US');

// Draws the panel at `depth` and starts the count. `run` is the reign that just ended,
// `legend` the lifetime forest after it was planted.
export function drawForestPanel (scene, run, legend, depth)
{
    const y = L.panelY;
    const top = y - L.panelHeight / 2;
    royalPanel(scene, 180, y, 320, L.panelHeight).setDepth(depth);
    royalText(scene, 180, top + 18, 'THE FOREST OF THE IMPALED', { size: 15, color: ink.gold }).setDepth(depth + 1);

    const from = Math.min(run.legendStart ?? 0, legend.forest);
    const to = legend.forest;
    const number = royalText(scene, 180, top + 48, count(from), { size: 30, color: ink.ivory }).setDepth(depth + 1);
    const gained = `+${count(run.forest)} condemned  ·  +${count((run.captives ?? 0) + (run.bossStakes ?? 0))} captives`;
    royalText(scene, 180, top + 74, gained, { size: 12, bold: false, color: ink.muted }).setDepth(depth + 1);

    // The bar towards the next rank: a dark trough and a blood-red fill.
    const barY = top + 94;
    const left = 180 - L.barWidth / 2;
    scene.add.rectangle(180, barY, L.barWidth + 4, L.barHeight + 4, toNumber(palette.night)).setDepth(depth + 1);
    const fill = scene.add.rectangle(left, barY, 1, L.barHeight, toNumber(palette.blood)).setOrigin(0, 0.5).setDepth(depth + 2);
    const nextName = royalText(scene, 180, top + 116, '', { size: 13, color: ink.gold }).setDepth(depth + 1);
    const nextPower = royalText(scene, 180, top + 134, '', { size: 12, bold: false, color: ink.muted }).setDepth(depth + 1);

    // Shows the forest at `value`: the number, the bar, and which rank is next.
    const show = (value) =>
    {
        number.setText(count(value));
        const next = nextRank(value);
        if (!next)
        {
            fill.width = L.barWidth;
            nextName.setText('THE FOREST IS COMPLETE');
            nextPower.setText('The Sultan turned back');
            return;
        }
        const ranks = legendData.ranks;
        const last = ranks[ranks.indexOf(next) - 1]?.at ?? 0;
        fill.width = Math.max(1, Math.round(L.barWidth * (value - last) / (next.at - last)));
        nextName.setText(`NEXT  ·  ${next.name}  ·  ${count(next.at)}`);
        nextPower.setText(next.power);
    };
    show(from);

    // Count up in steps, stopping at each rank passed for its banner.
    const stops = [ ...ranksPassed(from, to).map((rank) => ({ at: rank.at, rank })), { at: to, rank: null } ];
    let at = from;
    const countTo = (index) =>
    {
        if (index >= stops.length || !scene.sys.isActive()) return;
        const stop = stops[index];
        const share = (stop.at - at) / Math.max(1, to - from);
        const state = { value: at };
        scene.tweens.add({
            targets: state, value: stop.at, duration: Math.max(250, L.countMs * share), delay: index === 0 ? 400 : 0,
            onUpdate: () => show(state.value),
            onComplete: () =>
            {
                at = stop.at;
                show(stop.at);
                if (stop.rank) rankBanner(scene, stop.rank, depth + 10, () => countTo(index + 1));
                else countTo(index + 1);
            }
        });
    };
    countTo(0);
}

// A big banner for a Rank of the Dragon just won: its name and its boon. `then` runs once
// it has gone. The last rank shows the true ending instead.
function rankBanner (scene, rank, depth, then)
{
    fire(scene, 'rankUp', { rank: rank.name });
    scene.cameras.main.flash(180, 120, 20, 20);
    const ending = rank.boon === 'ending';
    const band = scene.add.rectangle(180, 320, 360, ending ? 190 : 150, toNumber(palette.night), 0.94);
    const edgeTop = scene.add.rectangle(180, band.y - band.height / 2, 360, 3, toNumber(palette.blood));
    const edgeBottom = scene.add.rectangle(180, band.y + band.height / 2, 360, 3, toNumber(palette.blood));
    const heading = royalText(scene, 180, 272, ending ? 'THE FOREST IS COMPLETE' : 'RANK OF THE DRAGON', { size: 14, color: ink.muted });
    const name = royalText(scene, 180, 306, rank.name, { size: 26, maxWidth: 330, color: ink.gold });
    const power = ending
        ? royalParagraph(scene, 180, 330, legendData.endingText, { size: 16, maxWidth: 300 }).setOrigin(0.5, 0)
        : royalText(scene, 180, 344, rank.power, { size: 17, bold: false, color: ink.ivory });
    const parts = [ band, edgeTop, edgeBottom, heading, name, power ];
    parts.forEach((part) => part.setDepth(depth));

    name.setScale(1.6);
    scene.tweens.add({ targets: name, scale: 1, duration: 260, ease: 'Back.easeOut' });

    const hold = ending ? L.rankHoldMs * 2 : L.rankHoldMs;
    scene.time.delayedCall(hold, () =>
    {
        scene.tweens.add({
            targets: parts, alpha: 0, duration: 260,
            onComplete: () => { parts.forEach((part) => part.destroy()); then(); }
        });
    });
}
