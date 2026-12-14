// The debug menu, for testing only. Triple-tap the top-left corner of the court to open it.
//
// It can:
//   - jump to any day (the hill, relics and loyalty carry over)
//   - give or take away any relic
//   - show whether the current prisoner is guilty
//   - set Loyalty
//   - turn the impaling cutaway off
//   - make the sun set now (skip to the end of the day)
//   - make any spared prisoner come back now, as a betrayal or a repayment (EVENTS page)
//
// Switch it off for players by setting "enabled" to false in src/data/debug.json.
import Phaser from 'phaser';
import { addPixelText } from '../ui/pixelFont.js';
import { addButton } from '../ui/button.js';
import palette from '../data/palette.json';
import debugConfig from '../data/debug.json';
import relicData from '../data/relics.json';
import armyData from '../data/armies.json';
import courtRules from '../data/court.json';
import prisonerData from '../data/prisoners.json';
import { eventTypes, ledgerSummary } from '../consequences/consequences.js';

// Turns '#8C1C1C' into 0x8C1C1C, the number form Phaser shapes want.
const toNumber = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;

// Drawn above everything else in the court, the cutaway included.
const MENU_DEPTH = 100;

// The debug switches. They live here (not in the scene) so they last from one day to the next.
// They are not saved: reloading the page turns them all off again.
export const debugOptions = {
    showGuilt: false,   // show GUILTY / INNOCENT on every prisoner
    cutawayOff: false,  // skip the impaling cutaway
    jumpDay: 1,         // the day picked in the menu, used by GO
    page: 'main'        // which page of the menu is showing: 'main' or 'events'
};

// Listens for taps in the top-left corner. Three quick taps call `onOpen`.
export function watchDebugCorner (scene, onOpen)
{
    if (!debugConfig.enabled)
    {
        return;
    }

    let taps = 0;
    let lastTapTime = 0;

    scene.input.on(Phaser.Input.Events.POINTER_UP, (pointer) =>
    {
        const inCorner = pointer.x < debugConfig.cornerSize && pointer.y < debugConfig.cornerSize;

        if (!inCorner)
        {
            taps = 0;
            return;
        }

        // A tap that comes too long after the last one starts counting again from 1.
        const now = scene.time.now;
        taps = now - lastTapTime <= debugConfig.tapWindowMs ? taps + 1 : 1;
        lastTapTime = now;

        if (taps >= debugConfig.tapsToOpen)
        {
            taps = 0;
            onOpen();
        }
    });
}

// Draws the menu over the court. `court` is the CourtScene.
// Every button changes something and then draws the whole menu again, so it always shows
// the latest values. Returns the Container holding the menu.
export function drawDebugMenu (court)
{
    const scene = court;
    const parts = [];

    // A dark sheet over everything. It also catches taps, so nothing behind it can be touched.
    const shade = scene.add.rectangle(135, 240, 270, 480, toNumber(palette.night));
    shade.setInteractive();
    parts.push(shade);

    // The redraw after each change: close this menu and open a fresh one.
    const redraw = () => court.openDebugMenu();

    if (debugOptions.page === 'events')
    {
        addEventsPage(court, parts, redraw);
        return finishMenu(scene, parts);
    }

    parts.push(addPixelText(scene, 135, 24, 'DEBUG MENU', palette.red, 2));

    // Day: - and + pick a day, GO starts it.
    const lastDay = armyData.armies.length;
    parts.push(addPixelText(scene, 40, 56, 'DAY', palette.bone, 1));
    parts.push(addButton(scene, 80, 56, '-', () =>
    {
        debugOptions.jumpDay = Math.max(1, debugOptions.jumpDay - 1);
        redraw();
    }, 1));
    parts.push(addPixelText(scene, 110, 56, String(debugOptions.jumpDay), palette.gold, 2));
    parts.push(addButton(scene, 140, 56, '+', () =>
    {
        debugOptions.jumpDay = Math.min(lastDay, debugOptions.jumpDay + 1);
        redraw();
    }, 1));
    parts.push(addButton(scene, 200, 56, 'GO', () => court.jumpToDay(debugOptions.jumpDay), 1));

    // Loyalty: - and + change it straight away.
    parts.push(addPixelText(scene, 40, 84, 'LOYALTY', palette.bone, 1));
    parts.push(addButton(scene, 80, 84, '-', () =>
    {
        court.changeLoyalty(-1);
        redraw();
    }, 1));
    parts.push(addPixelText(scene, 110, 84, String(court.loyalty), palette.gold, 2));
    parts.push(addButton(scene, 140, 84, '+', () =>
    {
        court.changeLoyalty(1);
        redraw();
    }, 1));
    parts.push(addPixelText(scene, 200, 84, `MAX ${courtRules.loyalty.max}`, palette.brass, 1));

    // The current prisoner's truth, and a switch to show it on every prisoner.
    const truth = court.prisoner ? (court.prisoner.guilty ? 'GUILTY' : 'INNOCENT') : '-';
    const truthColor = court.prisoner && court.prisoner.guilty ? palette.red : palette.bone;
    parts.push(addPixelText(scene, 135, 112, `THIS PRISONER: ${truth}`, truthColor, 1));

    parts.push(addButton(scene, 135, 134, `SHOW GUILT: ${debugOptions.showGuilt ? 'ON' : 'OFF'}`, () =>
    {
        debugOptions.showGuilt = !debugOptions.showGuilt;
        court.drawDebugGuilt();
        redraw();
    }, 1));

    parts.push(addButton(scene, 75, 160, `CUTAWAY: ${debugOptions.cutawayOff ? 'OFF' : 'ON'}`, () =>
    {
        debugOptions.cutawayOff = !debugOptions.cutawayOff;
        redraw();
    }, 1));

    parts.push(addButton(scene, 200, 160, 'EVENTS', () =>
    {
        debugOptions.page = 'events';
        redraw();
    }, 1));

    // Relics: tap one to give it, tap an owned one (gold) to take it away.
    parts.push(addPixelText(scene, 135, 182, 'RELICS: TAP TO GIVE OR TAKE', palette.brass, 1));

    relicData.relics.forEach((relic, index) =>
    {
        const owned = court.run.relics.includes(relic.id);
        parts.push(addRelicRow(scene, 206 + index * 24, relic, owned, () =>
        {
            court.toggleRelic(relic.id);
            redraw();
        }));
    });

    parts.push(addPixelText(scene, 135, 352, `RINGS ${court.run.relics.length}/${relicData.slots}`, palette.bone, 1));

    if (court.run.relics.length >= relicData.slots)
    {
        parts.push(addPixelText(scene, 135, 366, 'Rings full: take one away first', palette.fire, 1));
    }

    // The sun sets as soon as the menu closes: the prisoner at the desk is sent away
    // and the siege starts.
    parts.push(addButton(scene, 135, 396, 'SKIP TO SUNSET', () => court.skipToSunset(), 1));

    parts.push(addButton(scene, 135, 440, 'CLOSE', () => court.closeDebugMenu()));

    return finishMenu(scene, parts);
}

// Puts all the parts in one Container, drawn above the court. Returns it.
function finishMenu (scene, parts)
{
    const menu = scene.add.container(0, 0, parts);
    menu.setDepth(MENU_DEPTH);
    return menu;
}

// The EVENTS page: one row per prisoner type. BETRAY makes a guilty one you spared come
// back now; REPAY makes an innocent one come back now. The NEWS card shows at once and
// its effect is applied, so each event can be tested without waiting 1-2 days.
function addEventsPage (court, parts, redraw)
{
    const scene = court;

    parts.push(addPixelText(scene, 135, 24, 'EVENTS', palette.red, 2));
    parts.push(addPixelText(scene, 135, 44, 'A SPARED PRISONER RETURNS NOW', palette.brass, 1));

    eventTypes().forEach((type, index) =>
    {
        const y = 70 + index * 26;
        const prisonerType = prisonerData.types.find((entry) => entry.id === type);
        const name = prisonerType ? prisonerType.name : type;

        parts.push(addPixelText(scene, 12, y, name, palette.bone, 1).setOrigin(0, 0.5));
        parts.push(addButton(scene, 170, y, 'BETRAY', () => court.debugReturn(type, true), 1));
        parts.push(addButton(scene, 234, y, 'REPAY', () => court.debugReturn(type, false), 1));
    });

    parts.push(addPixelText(scene, 135, 290, ledgerSummary(court.run), palette.gold, 1));

    parts.push(addButton(scene, 135, 440, 'BACK', () =>
    {
        debugOptions.page = 'main';
        redraw();
    }));
}

// One tappable relic row in the menu: gold with OWNED if Vlad wears it, plain if not.
function addRelicRow (scene, y, relic, owned, onTap)
{
    const box = scene.add.rectangle(135, y, 240, 20, toNumber(owned ? palette.blood : palette.earth));
    box.setStrokeStyle(1, toNumber(owned ? palette.gold : palette.brass));
    box.setInteractive();
    box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onTap);

    const name = addPixelText(scene, 22, y, relic.name, owned ? palette.gold : palette.bone, 1).setOrigin(0, 0.5);
    const row = scene.add.container(0, 0, [ box, name ]);

    if (owned)
    {
        row.add(addPixelText(scene, 248, y, 'OWNED', palette.gold, 1).setOrigin(1, 0.5));
    }

    return row;
}
