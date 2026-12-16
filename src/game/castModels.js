// Player meshes are never eligible for NPC casting, including their LOD variants.
const baseName=name=>typeof name==='string'?name.replace(/^lod\//i,'').toLowerCase():'';
export function isPlayerOnlyModel(cast,name){
    const base=baseName(name);
    return [...(cast.models.heroes??[]),...(cast.models.playerOnly??[])].some(n=>baseName(n)===base);
}
export function npcCharacterNames(cast){
    return cast.models.characters.filter(name=>!isPlayerOnlyModel(cast,name));
}
export function selectPrisonerModel(cast,typeId,isLoaded){
    const type=cast.types[typeId];
    const allowed=npcCharacterNames(cast);
    const usable=name=>allowed.includes(name);
    const preferred=type?.female?cast.models.fallback.female:cast.models.fallback.male;
    const choices=[type?.model,type?.fallbackModel,preferred,...allowed].filter(usable);
    // Never use a hero simply because it loaded first, or no NPC is ready.
    return choices.find(isLoaded)??choices[0]??null;
}
