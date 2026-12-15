import looks from '../data/characterLooks.json';
import juice from '../data/juice.json';

const neutral = { height: 1, build: 1, idle: 1 };

export function characterLook (typeId)
{
    return looks.profiles[typeId] ?? neutral;
}

export function characterHeight (typeId)
{
    return Math.round(juice.prisoner.height * characterLook(typeId).height * 100) / 100;
}
