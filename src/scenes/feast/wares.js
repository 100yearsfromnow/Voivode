// The relics for sale at THE FEAST: their boxes and prices, buying one, REROLL, and
// choosing which ring to give up when all 5 are full.
// The shop's rules (prices, rerolls, paying) are in src/feast/feast.js; this file only
// draws them and passes on the taps.
import { buy, buyStake, canAfford, canBuyStake, canReroll, priceOf, reroll, rerollCost, stakePrice, stakesForSale } from '../../feast/feast.js';
import { ownedRelics, ringsAreFull } from '../../relics/relics.js';
import { addButton } from '../../ui/button.js';
import { toNumber } from '../../ui/colors.js';
import { addPixelText } from '../../ui/pixelFont.js';
import { addRelicBox, RELIC_BOX_HEIGHT } from '../../ui/relicBox.js';
import palette from '../../data/palette.json';
import relicData from '../../data/relics.json';
import { LAYOUT, DEPTH } from './layout.js';

// Draws everything that changes when gold is spent: the gold, the relics for sale, the
// REROLL button and the rings. Everything drawn goes in scene.shopParts, so it can all be
// thrown away and drawn again after each tap.
export function drawShop (scene)
{
    if (scene.shopParts)
    {
        scene.shopParts.destroy();
    }

    scene.shopParts = scene.add.container(0, 0);
    const parts = scene.shopParts;

    parts.add(addPixelText(scene, 180, LAYOUT.goldY, `GOLD ${scene.run.gold}`, palette.gold, 3));

    if (scene.feast.wares.length === 0)
    {
        parts.add(addPixelText(scene, 180, LAYOUT.waresTop + 60, 'The table is bare.', palette.bone, 1));
    }

    scene.feast.wares.forEach((relic, index) =>
    {
        parts.add(addWare(scene, relic, LAYOUT.waresTop + index * LAYOUT.waresGap));
    });

    // REROLL: new relics on the table, for a price that goes up each time.
    const cost = rerollCost(scene.feast);
    const rerollButton = addButton(scene, LAYOUT.rerollX, LAYOUT.buttonsY, `REROLL ${cost}`, () => tapReroll(scene), 2);
    if (!canReroll(scene.run, scene.feast))
    {
        rerollButton.setAlpha(0.5);
    }
    parts.add(rerollButton);

    // STAKE: an extra stake for the court, used once the day's own stakes run out.
    const stakeButton = addButton(scene, LAYOUT.stakeX, LAYOUT.buttonsY, `STAKE ${stakePrice()}`, () => tapStake(scene), 2);
    if (!canBuyStake(scene.run, scene.feast))
    {
        stakeButton.setAlpha(0.5);
    }
    parts.add(stakeButton);
    parts.add(addPixelText(scene, 180, LAYOUT.stakesY, `EXTRA STAKES ${scene.run.boughtStakes}   ${stakesForSale(scene.feast)} MORE FOR SALE`, palette.bone, 1));

    // The rings Vlad wears, by their short names: "RINGS 3/5  CUP DRG HD".
    const shortNames = ownedRelics(scene.run).map((relic) => relic.short).join(' ');
    const rings = `RINGS ${scene.run.relics.length}/${relicData.slots}  ${shortNames}`;
    parts.add(addPixelText(scene, 180, LAYOUT.ringsY, rings, palette.bone, 1));
}

// One relic for sale: its box (tap to buy) and a price tag on its top-right corner.
// A relic Vlad can't afford is dimmed, with its price in red.
function addWare (scene, relic, y)
{
    const affordable = canAfford(scene.run, relic);
    const box = addRelicBox(scene, 180, y, LAYOUT.boxWidth, relic, () => tapWare(scene, relic));

    // The price tag sits on the box's top edge, so it never covers the name.
    const tagX = 180 + LAYOUT.boxWidth / 2 - 32;
    const tagY = y - RELIC_BOX_HEIGHT / 2;
    const tag = scene.add.rectangle(tagX, tagY, 54, 13, toNumber(palette.night));
    tag.setStrokeStyle(1, toNumber(affordable ? palette.gold : palette.red));
    const price = addPixelText(scene, tagX, tagY, `${priceOf(relic)} GOLD`, affordable ? palette.gold : palette.red, 1);

    const ware = scene.add.container(0, 0, [ box, tag, price ]);

    if (!affordable)
    {
        box.setAlpha(0.5);
    }

    return ware;
}

// A short line under the relics, e.g. "NOT ENOUGH GOLD". It fades after a moment.
export function showMessage (scene, text, color = palette.fire)
{
    if (scene.message)
    {
        scene.message.destroy();
    }

    scene.message = addPixelText(scene, 180, LAYOUT.messageY, text, color, 1);
    const shown = scene.message;
    scene.time.delayedCall(1500, () => shown.destroy());
}

// The player tapped a relic for sale: buy it, or say why not.
function tapWare (scene, relic)
{
    if (!canAfford(scene.run, relic))
    {
        showMessage(scene, 'NOT ENOUGH GOLD');
        return;
    }

    if (ringsAreFull(scene.run))
    {
        chooseRingToReplace(scene, relic);
        return;
    }

    buy(scene.run, scene.feast, relic);
    drawShop(scene);
    showMessage(scene, `YOU WEAR THE ${relic.name.toUpperCase()}`, palette.gold);
}

// The player tapped REROLL: pay and lay out new relics, or say why not.
function tapReroll (scene)
{
    if (!reroll(scene.run, scene.feast))
    {
        showMessage(scene, 'NOT ENOUGH GOLD');
        return;
    }

    drawShop(scene);
}

// The player tapped STAKE: buy an extra stake, or say why not.
function tapStake (scene)
{
    if (stakesForSale(scene.feast) <= 0)
    {
        showMessage(scene, 'NO MORE STAKES AT THIS FEAST');
        return;
    }

    if (!buyStake(scene.run, scene.feast))
    {
        showMessage(scene, 'NOT ENOUGH GOLD');
        return;
    }

    drawShop(scene);
    showMessage(scene, 'AN EXTRA STAKE FOR TOMORROW', palette.gold);
}

// All rings are full: show the 5 owned relics. Tapping one swaps it for the new relic
// (and pays for it). BACK goes back to the table without buying anything.
function chooseRingToReplace (scene, relic)
{
    const parts = [];

    // A dark sheet over everything. It also catches taps, so nothing behind it can be touched.
    const shade = scene.add.rectangle(180, 320, 360, 640, toNumber(palette.night));
    shade.setInteractive();
    parts.push(shade);

    parts.push(addPixelText(scene, 180, 107, 'REPLACE A RING', palette.gold, 3));
    parts.push(addPixelText(scene, 180, 131, `FOR: ${relic.name}`, palette.bone, 1));

    const close = () => panel.destroy();

    ownedRelics(scene.run).forEach((owned, index) =>
    {
        const y = 181 + index * (RELIC_BOX_HEIGHT + 8);

        parts.push(addRelicBox(scene, 180, y, 320, owned, () =>
        {
            buy(scene.run, scene.feast, relic, index);
            close();
            drawShop(scene);
            showMessage(scene, `YOU WEAR THE ${relic.name.toUpperCase()}`, palette.gold);
        }));
    });

    parts.push(addButton(scene, 180, 549, 'BACK', close, 1));

    const panel = scene.add.container(0, 0, parts);
    panel.setDepth(DEPTH.panel);
}

