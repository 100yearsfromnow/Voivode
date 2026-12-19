// Checks the PERFECT KILL (feel.json "perfect"): impaling an assassin once his lunge is at
// least 'from' is perfect (a 'perfect' event after the 'impale'), it knocks the army back
// further, pours more into the chalice, keeps the streak going and slows time; earlier, or
// anyone not lunging, is an ordinary impaling; the shadows' impalings (DRACULA NEVER DIES)
// never count; and sound.json plays the combo low with the chop.
//   node scripts/testPerfectKill.js
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try
{
    const load = (path) => vite.ssrLoadModule(path);
    const { newRun } = await load('/src/game/run.js');
    const { newDay, updateDay, swipeUp } = await load('/src/game/day.js');
    const { makePrisoner, isPerfectKill, setState } = await load('/src/game/prisoner.js');
    const { default: feel } = await load('/src/data/feel.json');
    const { default: sound } = await load('/src/data/sound.json');
    const { default: juice } = await load('/src/data/juice.json');
    const P = feel.perfect;

    // A day with one prisoner of `kind` in the middle of the court, in `state` (lunge `lunge`).
    function court (kind, state, lunge = 0, stage = 1)
    {
        const run = newRun();
        run.day = 2;
        run.stage = stage;
        run.chalice = 0.2;
        const day = newDay(run);
        day.army = 0.6;
        day.streak = 3;
        const prisoner = makePrisoner(kind, 180, 1, run);
        setState(prisoner, state);
        prisoner.x = 180;
        prisoner.lunge = lunge;
        day.prisoners.push(prisoner);
        return { run, day, prisoner };
    }
    const types = (events) => events.map((e) => e.type);

    // The numbers are there and make sense.
    assert.ok(P.from > 0 && P.from < 1, 'perfect.from is a share of the lunge');
    assert.ok(P.knock > 0 && P.pour > 0 && P.blood >= 3 && P.slow < 1 && P.slowMs >= 600);
    assert.equal(P.words, 'PERFECT!');

    // An ordinary impaling of a lunging assassin, just before the window, to compare with.
    const early = court('assassin', 'lunging', P.from - 0.01);
    assert.equal(isPerfectKill(early.prisoner), false);
    const earlyEvents = swipeUp(early.day, 180);
    assert.deepEqual(types(earlyEvents).filter((t) => t === 'impale' || t === 'perfect'), [ 'impale' ]);
    assert.equal(earlyEvents.find((e) => e.type === 'impale').perfect, false);
    assert.equal(early.run.perfects, 0);

    // In the window: PERFECT.
    const perfect = court('assassin', 'lunging', P.from + 0.05);
    assert.equal(isPerfectKill(perfect.prisoner), true);
    const events = swipeUp(perfect.day, 180);
    const order = types(events);
    assert.ok(order.includes('impale') && order.includes('perfect'), `impale and perfect: ${order}`);
    assert.ok(order.indexOf('perfect') > order.indexOf('impale'), 'perfect comes after the impale');
    assert.ok([ 'streak', 'multi' ].every((t) => !order.includes(t) || order.indexOf(t) < order.indexOf('perfect')), 'PERFECT! is the last banner');
    assert.equal(events.find((e) => e.type === 'impale').perfect, true, 'the impale knows (triple blood, flashes)');
    assert.equal(events.find((e) => e.type === 'perfect').words, P.words);
    assert.equal(perfect.prisoner.state, 'impaled');
    assert.equal(perfect.run.perfects, 1);

    // The reward: further back, more blood, the streak goes on, slow motion.
    const knockedEarly = 0.6 - early.day.army, knockedPerfect = 0.6 - perfect.day.army;
    assert.ok(Math.abs(knockedPerfect - knockedEarly - P.knock) < 1e-9, `extra knock-back ${knockedPerfect - knockedEarly} vs ${P.knock}`);
    const pourEarly = early.run.chalice - 0.2, pourPerfect = perfect.run.chalice - 0.2;
    assert.ok(Math.abs(pourPerfect - pourEarly - P.pour) < 1e-9, `extra pour ${pourPerfect - pourEarly} vs ${P.pour}`);
    assert.equal(perfect.day.streak, 4, 'the streak goes on');
    // Slow motion: not yet while the stake rises (it stays instant), then from the moment
    // the point bursts out of his mouth, for slowMs of real time.
    assert.equal(perfect.day.slowLeft, 0, 'the burst is not slowed');
    updateDay(perfect.day, juice.impale.riseSeconds / 2);
    assert.equal(perfect.day.slowLeft, 0, 'still rising');
    updateDay(perfect.day, juice.impale.riseSeconds / 2 + 0.001);
    assert.ok(perfect.day.slowLeft > P.slowMs / 1000 - 0.01 && perfect.day.slowSpeed <= P.slow, 'slow motion once the point is out');
    updateDay(perfect.day, P.slowMs / 1000 / 2);
    assert.ok(perfect.day.slowLeft > 0, 'still slow halfway');
    updateDay(perfect.day, P.slowMs / 1000 / 2 + 0.01);
    assert.equal(perfect.day.slowLeft, 0, 'over after slowMs');

    // Never perfect: kneeling, drawing his dagger, another kind.
    for (const [ kind, state, lunge ] of [ [ 'assassin', 'drawing', 0 ], [ 'kneeler', 'kneeling', 0.95 ], [ 'assassin', 'kneeling', 0.95 ] ])
    {
        const c = court(kind, state, lunge);
        assert.equal(isPerfectKill(c.prisoner), false, `${kind} ${state}`);
        assert.ok(!types(swipeUp(c.day, 180)).includes('perfect'), `${kind} ${state} is not perfect`);
        assert.equal(c.run.perfects, 0);
    }

    // At the very end of the lunge, still in time: perfect.
    const last = court('assassin', 'lunging', 0.999);
    assert.ok(types(swipeUp(last.day, 180)).includes('perfect'));

    // DRACULA NEVER DIES: his blade lands, the shadows impale him; that is not a perfect kill.
    const risen = court('assassin', 'lunging', 0.999, 5);
    const riseEvents = [];
    for (let i = 0; i < 10 && !riseEvents.some((e) => e.type === 'rise'); i++) riseEvents.push(...updateDay(risen.day, 1 / 30));
    assert.ok(riseEvents.some((e) => e.type === 'rise'), 'he rose');
    assert.ok(riseEvents.some((e) => e.type === 'impale'), 'the shadows impaled the assassin');
    assert.ok(!riseEvents.some((e) => e.type === 'perfect'), 'the shadows make no perfect kill');
    assert.equal(risen.run.perfects, 0);

    // Sound: 'perfect' plays the chop and a new effect that is the combo, lower.
    const plays = (sound.on.perfect ?? []).map((entry) => entry.play ?? entry);
    assert.ok(plays.includes('chop'), 'the chop');
    const low = plays.map((name) => [ name, sound.effects[name] ]).find(([ , e ]) => e?.file === 'combo');
    assert.ok(low, 'an effect that reuses the combo');
    assert.ok(Math.max(...low[1].pitch) < Math.min(...sound.effects.combo.pitch), 'played lower than the combo');

    console.log(`Perfect kill: from ${P.from} of the lunge, +${P.knock} knock-back, +${P.pour} chalice, ${P.slowMs} ms at ${P.slow} speed, x${P.blood} blood; shadows don't count; sound '${low[0]}' + chop.`);
}
finally { await vite.close(); }
