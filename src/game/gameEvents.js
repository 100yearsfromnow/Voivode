// Named game events, so sound (src/sound/sound.js, which events play what: src/data/sound.json)
// or anything else can hook in without touching the game code. Every moment fires one on the game's event emitter:
//
//     game.events.on('voivode:impale', (data) => playSound('stake'));
//     game.events.on('voivode', (data) => console.log(data.type));   // every event
//
// The names (data.type):
//   arrive        a prisoner is dragged in              kneel      he kneels
//   shove         the guards shove him to his knees
//   bolt          a runner runs                         escape     a runner got away
//   draw          an assassin pulls his dagger          lunge      an assassin lunges (sting)
//   glint         a disguised briber's dagger glints    reveal     you tried to take his gold
//   impale        a stake (data.multi, data.streak)     clang      an armoured soldier's first hit
//   wrongImpale   you impaled your own messenger (cracked glass)
//   dismiss       your messenger sent away              bribe      you took the gold (a coin lands)
//   release       you sent away someone who should die  leave      someone walked off by himself
//   forgiven      the silver skull forgave an escape    miss       a swipe hit nobody
//   multi         DOUBLE / TRIPLE (data.count)          streak     BLOODBATH... (data.words)
//   perfect       a PERFECT KILL: an assassin impaled in the last split-second before his blade lands
//   chaliceFull   the chalice can be drunk              drink      Vlad drinks
//   frenzy        a DRACULA FRENZY starts               frenzyEnd  it ends
//   stage         one stage further (data.stage)        wither     the chalice ran dry
//   unwither      blood again                           lastSeconds the last 10 seconds (heartbeat)
//   heartbeat     one beat                              sunset     the day is won
//   ringPicked    a ring chosen (data.ring)             dawn       a new day starts (data.day)
//   lightning     lightning strikes in the window       thunder    its thunder, a moment later
//   swipe         a swipe up                            swipeAside a swipe to the side
//   bloodLands    the first splatter of an impaling lands
//   click         a button or the title was tapped
//   gameOver      Vlad falls (data.cause: 'assassin' or 'army')
//   daggerStrike, deathSplash (blood over his eyes), vladFalls, vladHitsFloor (the assassin's
//   kill, src/scenes/day/deathFall.js), hornsSound, gateCracks, gateBreaks, blade, headOnStake, draculaEyes,
//   playAgain: the ending
//   bossArrives   a boss is dragged in (data.boss)     bossHit    a swipe landed, he still stands
//   bossSlain     the boss is on the stake (data.boss)
//   rise          DRACULA NEVER DIES: he should have fallen, and rose (data.cause)
//   rankUp        a Rank of the Dragon won on the end screen (data.rank)

// Fires event `type` with `data`.
export function fire (scene, type, data = {})
{
    const event = { type, ...data };

    scene.game.events.emit('voivode', event);
    scene.game.events.emit(`voivode:${type}`, event);
}
