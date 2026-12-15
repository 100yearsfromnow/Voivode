// What one prisoner looks like: the colour of their clothes, hair and skin, whether
// they are mirrored, a mark (bruise, dirt, bandage) and their name. Only dice rolls here;
// the pictures are recoloured in src/effects/prisonerLooks.js.
// The options are in src/data/variants.json.
import variants from '../data/variants.json';

// Picks one random item from a list.
function pickOne (list)
{
    return list[Math.floor(Math.random() * list.length)];
}

// One random look for a prisoner of type `typeId`.
function rollLook (typeId)
{
    const type = variants.types[typeId];
    const marks = Object.keys(variants.marks);

    return {
        name: pickOne(type.names),
        clothes: pickOne(type.colours),
        // A type can keep to a few hair colours and skin tones (variants.json types.<type>.hair / .skin).
        hair: pickOne(type.hair ?? Object.keys(variants.hair.colours)),
        skin: pickOne(type.skin ?? Object.keys(variants.skin.tones)),
        mirrored: Math.random() < variants.mirrorChance,
        mark: Math.random() < variants.markChance ? pickOne(marks) : null
    };
}

// The parts of a look that you can see, as one string, to tell two looks apart.
function lookKey (typeId, look)
{
    return [ typeId, look.clothes, look.hair, look.skin, look.mirrored, look.mark ].join('|');
}

// Picks a look for a prisoner of type `typeId` that nobody else had today.
//   today: { keys: [], names: [] } for the day so far (this function adds to it)
// A second prisoner of the same type always wears another clothes colour while any are left.
// Tries a few times for a look and a name not yet seen; in the very rare case it can't
// find a new look, it changes the mark to make one.
export function chooseLook (typeId, today)
{
    // Clothes colours this type already wore today. While there are colours left, a second
    // prisoner of the same type wears a new one, so they are easy to tell apart.
    today.clothes = today.clothes ?? [];
    const worn = today.clothes.filter((entry) => entry.startsWith(typeId + '|')).map((entry) => entry.split('|')[1]);
    const coloursLeft = variants.types[typeId].colours.some((colour) => !worn.includes(colour));
    const seenBefore = (look) => today.keys.includes(lookKey(typeId, look)) || today.names.includes(look.name) ||
        (coloursLeft && worn.includes(look.clothes));

    let look = rollLook(typeId);

    for (let tries = 0; tries < 80 && seenBefore(look); tries++)
    {
        look = rollLook(typeId);
    }

    if (today.keys.includes(lookKey(typeId, look)))
    {
        look.mark = look.mark === 'dirt' ? 'bandage' : 'dirt';
    }

    today.keys.push(lookKey(typeId, look));
    today.clothes.push(`${typeId}|${look.clothes}`);
    today.names.push(look.name);

    return look;
}
