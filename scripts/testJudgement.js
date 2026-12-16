// Regression checks for the first court judgement feature.
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try
{
    const { classifySwipe } = await vite.ssrLoadModule('/src/game/gestures.js');
    const { characterHeight, characterLook } = await vite.ssrLoadModule('/src/game/characterLooks.js');
    const { newRun } = await vite.ssrLoadModule('/src/game/run.js');
    const { newDay, updateDay, swipeUp, swipeAside, shouldDie } = await vite.ssrLoadModule('/src/game/day.js');
    const { legacyFor } = await vite.ssrLoadModule('/src/game/legacy.js');
    const { letterFor } = await vite.ssrLoadModule('/src/game/letters.js');
    const { makePrisoner } = await vite.ssrLoadModule('/src/game/prisoner.js');
    function encounter (kind)
    {
        const run = newRun();
        run.day = 2;
        const day = newDay(run);
        day.army = 0.5;
        const prisoner = makePrisoner(kind, 180, 1, run);
        prisoner.state = 'kneeling';
        prisoner.x = 180;
        day.prisoners.push(prisoner);
        return { day, run, prisoner };
    }

    // A deliberate act of mercy helps defend the country, but doesn't fill the chalice.
    {
        const { day, run, prisoner } = encounter('civilian');
        const blood = run.chalice;
        assert.equal(shouldDie(prisoner), false);
        assert.equal(swipeAside(day, 180, 1)[0].type, 'dismiss');
        assert.equal(prisoner.state, 'leaving');
        assert.ok(day.army < 0.5);
        assert.equal(run.spared, 1);
        assert.equal(day.judgement.spared, 1);
        assert.equal(run.impaled, 0);
        assert.equal(run.chalice, blood);
    }

    // Executing a protected subject sacrifices army position rather than rewarding it.
    {
        const { day, run } = encounter('civilian');
        assert.ok(swipeUp(day, 180).some((event) => event.type === 'wrongImpale'));
        assert.ok(day.army > 0.5);
        assert.equal(run.spared, 0);
        assert.equal(day.judgement.wrong, 1);
        assert.equal(run.wrongfulVerdicts, 1);
    }

    // Frenzy retains simple swipe controls and automatically lets protected subjects go.
    {
        const { day, run, prisoner } = encounter('civilian');
        day.frenzyLeft = 2;
        swipeUp(day, 180);
        assert.equal(prisoner.state, 'leaving');
        assert.equal(run.impaled, 0);
    }

    // The first encounter of day two teaches mercy.
    {
        const run = newRun();
        run.day = 2;
        const day = newDay(run);
        const events = updateDay(day, 1.1);
        assert.equal(events.find((event) => event.type === 'arrive').prisoner.kind, 'civilian');
    }
    // Cinematic pacing: no early verdict, no arrival while a body is leaving.
    {
        const run = newRun();
        run.day = 7;
        const day = newDay(run);
        const first = updateDay(day, 1.1).find(e => e.type === 'arrive').prisoner;
        assert.equal(first.state, 'arriving');
        assert.ok(!swipeUp(day, first.x).some(e => e.type === 'impale'));
        day.plan = { ...day.plan, atOnce: 1 };
        updateDay(day, 1.3);
        assert.equal(first.state, 'kneeling');
        // Armoured prisoners need two swipes; this tests pacing, not armour.
        while (first.state === 'kneeling' && first.hitsLeft > 1) swipeUp(day, first.x);
        swipeUp(day, first.x);
        assert.equal(first.state, 'impaled');
        assert.ok(first.wait >= 3);
        for (let i = 0; i < 30; i++)
        {
            assert.ok(!updateDay(day, 0.05).some(e => e.type === 'arrive'));
        }
        assert.equal(first.state, 'impaled');
        for (let i = 0; i < 150 && day.count < 2; i++) updateDay(day, 0.05);
        assert.ok(day.count >= 2);
        assert.equal(first.state, 'gone');
        day.plan = { ...day.plan, atOnce: 3 };
        for (let i = 0; i < 100; i++)
        {
            updateDay(day, 0.05);
            assert.ok(day.prisoners.length <= 2);
            assert.ok(day.prisoners.filter(p => p.state === 'arriving').length <= 1);
        }
    }
    // Repeated encounters should avoid repeating a character when alternatives exist.
    {
        const run = newRun();
        let previous = null;
        for (let i = 0; i < 60; i++)
        {
            const p = makePrisoner('civilian', 180, 1, run);
            assert.notEqual(p.typeId, previous);
            previous = p.typeId;
        }
    }
    // The restored peasant model has no attack clip: never cast her as an assassin.
    {
        const run = newRun();
        for (let i = 0; i < 60; i++)
        {
            assert.notEqual(makePrisoner('assassin', 180, 1, run).typeId, 'peasant_woman');
        }
    }
    // Letters advance the narrative without forcing a new screen after every later day.
    {
        const run = newRun();
        assert.equal(letterFor(run).title, "THE PEOPLE'S PLEA");
        run.day = 2;
        run.lastCourtDay = { spared: 2, wrong: 0, drinks: 1 };
        assert.match(letterFor(run).response, /mercy/i);
        run.lastCourtDay.wrong = 1;
        assert.match(letterFor(run).response, /mercy and fear/i);
        run.lastCourtDay.spared = 0;
        assert.match(letterFor(run).response, /cruelty/i);
        run.lastCourtDay.wrong = 0;
        assert.match(letterFor(run).response, /darkness/i);
        run.day = 7;
        assert.equal(letterFor(run), null);
        run.day = 9;
        assert.ok(letterFor(run));
    }
    // Legacies use the entire reign; the last day's events cannot reset it.
    {
        const run = newRun();
        assert.equal(legacyFor(run).id, 'unfinished');
        run.spared = 3;
        assert.equal(legacyFor(run).id, 'protector');
        run.wrongfulVerdicts = 1;
        assert.equal(legacyFor(run).id, 'protector');
        run.wrongfulVerdicts = 3;
        assert.equal(legacyFor(run).id, 'tyrant');
        run.lastCourtDay = { spared: 12, wrong: 0, drinks: 0 };
        assert.equal(legacyFor(run).id, 'tyrant');
        run.stage = 5;
        assert.equal(legacyFor(run).id, 'dracula');
    }
    // Clear gestures respond immediately, diagonal gestures wait, taps and down strokes do not judge.
    {
        assert.equal(classifySwipe(0, -12), 'up');
        assert.equal(classifySwipe(12, 0), 'right');
        assert.equal(classifySwipe(-12, 0), 'left');
        assert.equal(classifySwipe(12, -12), null);
        assert.equal(classifySwipe(20, -20), 'up');
        assert.equal(classifySwipe(-21, -20), 'left');
        assert.equal(classifySwipe(3, -4), null);
        assert.equal(classifySwipe(0, 30), null);
        assert.equal(classifySwipe(20, 20), null);
    }
    // Every civilian appears before the casting bag repeats, and visual profiles differ.
    {
        const run = newRun();
        for (let cycle = 0; cycle < 8; cycle++)
        {
            const seen = new Set();
            for (let i = 0; i < 3; i++) seen.add(makePrisoner('civilian', 180, 1, run).typeId);
            assert.equal(seen.size, 3);
        }
        assert.ok(characterHeight('pretenders_man') > characterHeight('beggar'));
        assert.ok(characterLook('saxon_merchant').build > characterLook('thief').build);
        assert.notEqual(characterLook('priest').idle, characterLook('thief').idle);
    }
    // Scripted chapters branch on verdicts without changing swipe controls.
    {
        const { caseFor, testimonyFor, rememberCase } = await vite.ssrLoadModule('/src/game/campaign.js');
        const run = newRun();
        assert.equal(caseFor(run, 0).id, 'grain_thief');
        assert.equal(caseFor(run, 2).kind, 'runner');
        const mara = makePrisoner('civilian', 180, 1, run, caseFor(run, 3));
        assert.equal(mara.name, "Mara · miller's daughter");
        rememberCase(run, mara, 'spared');
        run.day = 2;
        assert.equal(caseFor(run, 0).id, 'mara_return');
        assert.equal(caseFor(run, 1).id, 'border_spy');
        run.caseOutcomes.mara = 'condemned';
        assert.equal(caseFor(run, 0).id, 'mara_neighbor');
        assert.equal(new Set(Array.from({length: 10}, () => testimonyFor(run, 'civilian'))).size, 10);
        assert.equal(caseFor({...run, day: 8}, 0), null);
    }
    // Chapter decisions produce a measurable defence advantage/disadvantage, once per dawn.
    {
        const { campaignAid, chronicleEnding } = await vite.ssrLoadModule('/src/game/campaign.js');
        const run = newRun();
        run.day = 2;
        const neutral = newDay(run).army;
        run.caseOutcomes = { mara: 'spared' };
        assert.ok(newDay(run).army < neutral);
        assert.equal(newDay(run).army, newDay(run).army);
        assert.match(campaignAid(run).message, /supplies/);
        run.caseOutcomes.mara = 'condemned';
        assert.ok(newDay(run).army > neutral);
        run.day = 5;
        run.spared = 3;
        assert.equal(chronicleEnding(run).title, 'THE PEOPLE STAND');
        run.stage = 5;
        assert.equal(letterFor(run).title, 'THE DRAGON RISES');
    }
    console.log('Court judgement regression checks passed.');
}
finally
{
    await vite.close();
}
