// Import the 19 Tripo exports. Run from the repo root:
// node scripts/importTripo.js --inventory
// node scripts/importTripo.js
// Requires glTF Transform CLI 4.5.1 (npx fetches the pinned version).
// Raw files are retained unless --delete-raw is supplied; only after all checks pass.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, mkdtempSync, rmSync, copyFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const models = [
 ['01a27dd1-2422','char_l','Char_L.glb',['kneel_beg','impaled_spasm','flee','slash']],
 ['01a27dd1-2626','char_m','Char_M.glb',['kneel_beg','impaled_spasm','flee','slash']],
 ['01a27dd1-39a1','janissary','Janissary.glb',['walk','impaled_spasm','slash']],
 ['01a27dd1-285e','wolf','Wolf.glb',['walk']],
 ['01a27dd1-2aa0','horse','Horse.glb',['walk']],
 ['01a27a6e-8ee0','crow','Crow.glb'],
 ['01a27a19-c593','bat','Bat.glb'],
 ['01a27ae4-031b','stake_bloody','Stake_bloody.glb'],
 ['01a27ae9-bd60','stake_clean','Stake_clean.glb'],
 ['01a27ae9-c091','skull_pile','Skull_pile.glb'],
 ['01a27ae9-c501','skull_stake','Skull_stake.glb'],
 ['01a27ae3-ff59','desk','Desk.glb'],
 ['01a279ec-4416','chalice','Chalice.glb'],
 ['01a27ae9-c2eb','hourglass','Hourglass.glb'],
 ['01a27a6b-7be0','chains','Chains.glb'],
 ['01a27a6b-7fda','sconce','Sconce.glb'],
 ['01a27a6b-8555','tent','Tent.glb'],
 ['01a27a6b-8810','ladder','Ladder.glb'],
 ['01a27ae4-056e','logo','Logo_3D.glb']
];
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const folder=join(root,'public/models');
const castPath=join(root,'src/data/cast.json');
const inputs=[root,join(root,'incoming')].filter(existsSync).flatMap(dir=>readdirSync(dir,{withFileTypes:true}).filter(e=>e.isFile()&&/\.glb$/i.test(e.name)).map(e=>({name:e.name,path:join(dir,e.name)})));
const cast=JSON.parse(readFileSync(castPath,'utf8'));
if(process.argv.includes('--lod-only')){
 const {generateLods}=await import('./generateCharacterLods.js');
 await generateLods(folder,[...cast.models.characters,'janissary'],["window","throne","pillar","banner","candelabra","brazier","cage","sconce","chains"]);
 process.exit(0);
}
const registered=new Set([...cast.models.characters,...cast.models.props,...(cast.models.heroes??[])]);
const partial=process.argv.includes('--allow-partial');
const rawInputs=[];
const skipped=[];
const source=models.flatMap(([id,name,alias,clips])=>{
 const matches=inputs.filter(e=>e.name.toLowerCase().includes(id)||e.name.toLowerCase()===alias.toLowerCase());
 if(matches.length>1)throw new Error(name+': ambiguous raw exports');
 if(matches.length===1)rawInputs.push(matches[0].path);
 if(registered.has(name)&&existsSync(join(folder,name+'.glb'))){
   const j=glb(join(folder,name+'.glb')).json;
   if(clips&&clips.some(c=>!j.animations?.some(a=>a.name===c)))throw new Error(name+': existing output is missing clips');
   return [];
 }
 if(matches.length!==1)throw new Error(name+': expected one raw export, got '+matches.length);
 try{glb(matches[0].path);}
 catch(error){if(partial&&name==='char_m'){console.error(error.message);skipped.push(name);return [];}throw error;}
 return [{name,clips,path:matches[0].path}];
});
function glb(path){
 const b=readFileSync(path);
 if(b.length<20||b.toString('ascii',0,4)!=='glTF'||b.readUInt32LE(4)!==2||b.readUInt32LE(16)!==0x4e4f534a)throw new Error('Invalid GLB header: '+path);
 const declared=b.readUInt32LE(8);
 if(declared!==b.length)throw new Error('Invalid GLB size: '+path+'; header declares '+declared+' bytes, file has '+b.length+' ('+(declared-b.length)+' bytes missing). Re-export, do not pad.');
 const length=b.readUInt32LE(12);
 if(length%4||20+length>b.length)throw new Error('Invalid JSON chunk: '+path);
 return {json:JSON.parse(b.toString('utf8',20,20+length)),rest:b.subarray(20+length)};
}
function rename(input,output,clips){
 const {json,rest}=glb(input);
 if(clips){
  if(json.animations?.length!==clips.length)throw new Error(input+': expected '+clips.length+' clips; found '+(json.animations?.length??0));
  // Rename before optimisation so ordering is the actual original export order.
  json.animations.forEach((a,i)=>{ console.log(a.name+' -> '+clips[i]); a.name=clips[i]; });
 }
 const raw=Buffer.from(JSON.stringify(json));
 const padding=Buffer.alloc((4-raw.length%4)%4,32);
 const header=Buffer.alloc(20);
 header.write('glTF',0,'ascii');header.writeUInt32LE(2,4);header.writeUInt32LE(20+raw.length+padding.length+rest.length,8);
 header.writeUInt32LE(raw.length+padding.length,12);header.writeUInt32LE(0x4e4f534a,16);
 writeFileSync(output,Buffer.concat([header,raw,padding,rest]));
}
function triangles(j){
 let count=0;
 for(const m of j.meshes??[])for(const p of m.primitives??[]){
  const n=j.accessors?.[p.indices??p.attributes.POSITION]?.count??0;
  if((p.mode??4)===4)count+=n/3;
  else if(p.mode===5||p.mode===6)count+=Math.max(0,n-2);
 }
 return Math.floor(count);
}
const baseline='defghijk'.split('').map(c=>triangles(glb(join(folder,'char_'+c+'.glb')).json)).sort((a,b)=>a-b);
const target=Math.round((baseline[3]+baseline[4])/2);
if(!target)throw new Error('Could not measure existing character triangle budget');
console.log('Existing character triangles:',baseline,'median:',target);
for(const item of source){const j=glb(item.path).json;console.log(item.name,statSync(item.path).size,triangles(j),(j.animations??[]).map(a=>a.name));}
if(process.argv.includes('--inventory'))process.exit(0);
for(const {name} of source)if(registered.has(name)||existsSync(join(folder,name+'.glb')))throw new Error('Refusing to overwrite '+name);
const work=mkdtempSync(join(tmpdir(),'voivode-tripo-'));
const outputDir=join(work,'out');mkdirSync(outputDir);
function cli(args){execFileSync(process.platform==='win32'?'npx.cmd':'npx',['--yes','--package','@gltf-transform/cli@4.5.1','gltf-transform',...args],{cwd:root,stdio:'inherit'});}
const summary=[];
try{
 for(const {name,path,clips} of source){
  const raw=join(work,name+'-raw.glb'),out=join(outputDir,name+'.glb');
  rename(path,raw,clips);
  const initial=glb(raw).json, before=triangles(initial), character=name==='char_l'||name==='char_m';
  const animated=Boolean(clips);
  const budget=character?target:animated?Math.min(target,18000):10000;
  const limit=character?1900000:1000000;
  let ratio=Math.min(1,budget/Math.max(1,before)),ok=false;
  for(let attempt=0;attempt<4;attempt++){
   const size=attempt<2&&(character||name==='logo')?1024:512;
   cli(['optimize',raw,out,'--compress','meshopt','--weld','true','--simplify','true','--simplify-ratio',String(ratio),'--simplify-error',String(.01*(attempt+1)),'--texture-compress','webp','--texture-size',String(size),'--flatten','false','--join','false','--instance','false','--palette','false']);
   const j=glb(out).json, bytes=statSync(out).size, after=triangles(j);
   const extensions=j.extensionsUsed??[];
   if(!extensions.includes('EXT_meshopt_compression'))throw new Error(name+': meshopt missing');
   if((j.images??[]).some(i=>i.mimeType!=='image/webp'))throw new Error(name+': non-WebP texture');
   if(clips&&(!j.skins?.length||clips.some(c=>!j.animations?.some(a=>a.name===c&&a.channels?.length))))throw new Error(name+': skin or clips lost');
   if(bytes<limit&&(!character||after<=target*1.35)){summary.push({name,before,after,rawBytes:statSync(path).size,bytes,clips:clips??[]});ok=true;break;}
   ratio=Math.max(.02,ratio*.65);
  }
  if(!ok)throw new Error(name+': could not meet mobile budget');
 }
 // Publish only after all 19 outputs validate. Registration preserves the existing model list.
 for(const {name} of source)copyFileSync(join(outputDir,name+'.glb'),join(folder,name+'.glb'));
 for(const {name} of source){
  (name==='char_l'||name==='char_m'?cast.models.characters:cast.models.props).push(name);
  registered.add(name);
 }
 // Normalise the new Tripo character and creature rigs to the requested world height.
 cast.models.normalize=[...new Set([...(cast.models.normalize??[]),...['char_l','char_m','janissary','horse','wolf'].filter(n=>registered.has(n))])];
 writeFileSync(castPath,JSON.stringify(cast,null,2)+'\n');
 console.table(summary);
 // Tests are deliberately run before raw removal. A failure leaves every input intact.
 const npm=process.platform==='win32'?'npm.cmd':'npm';
 execFileSync(npm,['run','check'],{cwd:root,stdio:'inherit'});
 for(const file of readdirSync(join(root,'scripts')).filter(f=>/^test.*\.js$/.test(f)).sort())execFileSync(process.execPath,[join(root,'scripts',file)],{cwd:root,stdio:'inherit'});
 execFileSync(npm,['run','build'],{cwd:root,stdio:'inherit'});
 const complete=models.every(([,name])=>registered.has(name)&&existsSync(join(folder,name+'.glb')));
 if(complete&&process.argv.includes('--delete-raw'))for(const path of rawInputs)rmSync(path);
 if(!complete)console.warn('PARTIAL import: '+skipped.join(', ')+' not imported. All raw files retained; re-upload the missing export before merging.');
}finally{rmSync(work,{recursive:true,force:true});}
