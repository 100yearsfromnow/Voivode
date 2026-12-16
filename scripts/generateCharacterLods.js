import {readFileSync,mkdirSync,existsSync,renameSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
export function glbInfo(file){
 const b=readFileSync(file);if(b.readUInt32LE(8)!==b.length)throw Error('Truncated '+file);
 const j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
 return {triangles:(j.meshes??[]).flatMap(m=>m.primitives).reduce((n,p)=>n+(j.accessors[p.indices??p.attributes.POSITION].count/3),0),clips:(j.animations??[]).map(a=>a.name),skins:j.skins?.length??0};
}
export async function generateLods(folder,names,staticNames=[]){
 mkdirSync(join(folder,'lod'),{recursive:true});
 for(const name of [...names,...staticNames]){
  const input=join(folder,name+'.glb'),output=join(folder,'lod',name+'.glb'),temp=output+'.tmp.glb',before=glbInfo(input);
  const budget=staticNames.includes(name)?(['cage','chains'].includes(name)?10000:name==='throne'?5000:2500):15000;
  const valid=info=>info.triangles<=budget&&(!before.skins||info.skins)&&before.clips.every(c=>info.clips.includes(c));
  if(existsSync(output)&&valid(glbInfo(output)))continue;
  let ratio=Math.min(1,(budget*.92)/before.triangles),ok=false;
  try{
   for(let attempt=0;attempt<5;attempt++){
    execFileSync('npx',['--yes','--package','@gltf-transform/cli@4.5.1','gltf-transform','optimize',input,temp,'--compress','meshopt','--weld','true','--simplify','true','--simplify-ratio',String(ratio),'--simplify-error',String([.04,.1,.25,.5,1][attempt]),'--texture-compress','webp','--texture-size','512','--flatten','false','--join','false','--instance','false','--palette','false'],{stdio:'inherit'});
    const info=glbInfo(temp);
    if(valid(info)){renameSync(temp,output);console.log(name,before.triangles,'->',info.triangles);ok=true;break;}
    ratio*=.72;
   }
   if(!ok)throw Error('LOD failed budget or clip preservation: '+name);
  }finally{rmSync(temp,{force:true});}
 }
}
