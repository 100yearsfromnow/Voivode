// Achievement rules are pure; earned trophies persist locally across reigns.
export const trophies = [
    { id:'first-dawn', title:'The First Dawn', description:'Survive your first day.', test:(r,d)=>d>=1 },
    { id:'protector', title:'Shield of Wallachia', description:'Spare five civilians with no wrongful verdicts.', test:(r)=>r.spared>=5 && !r.wrongfulVerdicts },
    { id:'chronicle', title:'The Wallachian Chronicle', description:'Survive all five story chapters.', test:(r,d)=>d>=5 },
    { id:'dragon', title:'Order of the Dragon', description:'Reach the final Dracula transformation.', test:(r)=>r.stage>=5 },
    { id:'treasury', title:'Royal Treasury', description:'Collect five royal rings in one reign.', test:(r)=>r.rings?.length>=5 },
    { id:'unbroken', title:'The Unbroken Crown', description:'Survive ten days in a single reign.', test:(r,d)=>d>=10 }
];
const KEY='voivode.trophies.v1';
let memory=new Set();
export function earnedTrophies()
{
    try { const saved=JSON.parse(localStorage.getItem(KEY)??'[]'); if(Array.isArray(saved)) saved.forEach(id=>memory.add(id)); } catch (_) {}
    return trophies.filter(t=>memory.has(t.id));
}
export function awardTrophies(run, completedDays)
{
    earnedTrophies();
    const fresh=trophies.filter(t=>!memory.has(t.id)&&t.test(run,completedDays));
    fresh.forEach(t=>memory.add(t.id));
    try{localStorage.setItem(KEY,JSON.stringify([...memory]));}catch(_){}
    return fresh;
}
