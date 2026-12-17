import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isPlayerOnlyModel,npcCharacterNames,selectPrisonerModel} from '../src/game/castModels.js';
const cast=JSON.parse(readFileSync(new URL('../src/data/cast.json',import.meta.url)));
const reserved=['vlad_dracula_fullbody','vlad_vampire_upperbody','nobleman','char_m'];
const allowed=npcCharacterNames(cast);
for(const n of reserved){
    assert.ok(isPlayerOnlyModel(cast,n),n);
    assert.ok(isPlayerOnlyModel(cast,'lod/'+n),n);
    assert.ok(!allowed.includes(n),n);
}
assert.equal(cast.types.boyar.model,'char_d');
for(const [id,type] of Object.entries(cast.types)){
    for(const key of ['model','fallbackModel'])if(type[key])assert.ok(allowed.includes(type[key]),id+' '+key);
    assert.equal(selectPrisonerModel(cast,id,()=>true),type.model);
    const scenarios=[new Set(reserved),new Set(),new Set([...reserved,cast.models.fallback.male]),new Set([...reserved,cast.models.fallback.female]),new Set([...reserved,type.model])];
    for(const loaded of scenarios){
        const chosen=selectPrisonerModel(cast,id,n=>loaded.has(n));
        assert.ok(allowed.includes(chosen),id+' chose '+chosen);
        assert.ok(!isPlayerOnlyModel(cast,chosen));
    }
}
for(const name of Object.values(cast.models.fallback))assert.ok(allowed.includes(name));
const invalid=structuredClone(cast);
invalid.types.thief.model='vlad_dracula_fullbody';
invalid.types.thief.fallbackModel='char_m';
invalid.models.fallback.male='nobleman';
assert.ok(allowed.includes(selectPrisonerModel(invalid,'thief',()=>true)));
console.log('Vlad and reserved lookalike models are excluded from all prisoner and fallback selections.');
