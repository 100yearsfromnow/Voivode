// The army's march on the castle: day.army goes from 0 (far over the hill) to 1 (at the
// gate: Vlad falls). Numbers in src/data/army.json.
import army from '../data/army.json';
import dracula from '../data/dracula.json';
import days from '../data/days.json';
import { ringAmount } from './run.js';
import { boon } from './legend.js';

// How far it creeps each second by itself (days.json 'creep', growing each day), faster
// while Vlad withers, slower once he is DRACULA (the army is afraid).
export function creepPerSecond (day)
{
    let creep = day.plan.creep + days.creepGrowth * (day.run.day - day.plan.from);

    creep *= boon(day.run, 'creep');    // the Rank of the Dragon 'Dread of the Forest'
    if (day.withered) creep *= army.witherSpeed;
    if (day.run.stage >= 5) creep = creep * dracula.stages.armyCreepTimes + (day.plan.escalation ?? 0);

    return creep;
}

export function armyCreeps (day, dt)
{
    day.army += creepPerSecond(day) * dt;
}

// An impaling knocks it back (a noble twice as far, further with the gold dragon ring
// and the Rank of the Dragon 'Iron Stakes').
export function knockArmyBack (day, noble)
{
    const knock = army.knock * (noble ? army.nobleKnock : 1) * ringAmount(day.run, 'knock', 1) * boon(day.run, 'knock');
    day.army = Math.max(0, day.army - knock);
}

// An escape ('escape') or an impaled messenger ('lurch') brings it closer.
export function bringArmyCloser (day, why)
{
    day.army += army[why];
}

// The soldiers in the army on day `number` (army.json "soldiers").
export function soldiersFor (number)
{
    return army.soldiers.filter((entry) => entry.from <= number).pop();
}
