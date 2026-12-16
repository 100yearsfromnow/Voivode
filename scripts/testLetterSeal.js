import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const {layout:l}=JSON.parse(readFileSync(new URL('../src/data/letters.json',import.meta.url)));
assert.ok(l.sealY-10>=l.y-l.height/2+5,'wax seal must be within the paper');
assert.ok(l.sealY+10<l.headerY+9-10,'seal must not overlap the title');
console.log('The royal wax seal sits fully inside the dispatch.');
