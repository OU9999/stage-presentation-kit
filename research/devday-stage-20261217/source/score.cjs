'use strict';
// Transcribe the initial judgements before opening the key. Frame and pair numbers are 1-based.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const [keyFile,votesFile] = process.argv.slice(2);
assert(keyFile && votesFile,'node score.cjs key.json judgements.json');
const load = f=>JSON.parse(fs.readFileSync(f,'utf8'));
const {film,pairs,control:controlId='10_12',records} = load(keyFile);
const role = id => records.find(row=>row.id===id)?.role || 'poster';
const {reviewer, cuts, damage, stills, exclusions=[]} = load(votesFile);
const validInt=(n,lo,hi)=>Number.isInteger(n) && lo<=n && n<=hi;
assert(reviewer && cuts.every(c=>validInt(c,2,film.length)) && damage.every(c=>validInt(c,1,film.length)));
assert(new Set(cuts).size===cuts.length && new Set(damage).size===damage.length);
assert.equal(stills.length,pairs.length);
assert(exclusions.every(e=>validInt(e.cut,2,film.length) && e.reason));
const boundaries = film.slice(1).map(({id,origin},i)=>{
  const n=i+2, from=film[i].origin;
  const exclude=from==='fault' || origin==='fault' ? 'control' : exclusions.find(e=>e.cut===n)?.reason;
  return {cut:n,start:2*(n-1),id,from,to:origin,change:from!==origin,marked:cuts.includes(n),exclude};
});
const observations=pairs.map(({id,answer},i)=>{
  const {choice,abstain=false,exclude,reason,fault=false}=stills[i];
  assert(['L','R',null].includes(choice) && reason && typeof abstain==='boolean');
  return {pair:i+1,id,role:role(id),control:id===controlId,answer,choice,abstain,exclude,correct:answer===choice,reason,fault};
});
const control=observations.find(s=>s.control);
const videoControl=damage.includes(film.findIndex(c=>c.origin==='fault')+1);
const stillControl=control.correct && control.fault && !control.abstain && !control.exclude;
const valid=videoControl && stillControl;
const count=(items,fields)=>Object.fromEntries(Object.entries(fields).map(([k,p])=>[k,items.filter(p).length]));
const video=count(boundaries.filter(c=>!c.exclude),{
  actual:b=>b.change,detected:b=>b.change&&b.marked,
  unchanged:b=>!b.change,falseCalls:b=>!b.change&&b.marked
});
const countStills=group=>count(group,{
  presented:()=>true,excluded:s=>!!s.exclude,answered:s=>!s.exclude && s.choice !== null,
  correct:s=>!s.exclude && s.correct,abstained:s=>s.abstain,
  noChoice:s=>s.choice===null,confidentCorrect:s=>!s.exclude && !s.abstain && s.correct
});
const byRole={};
for (const key of ['poster','title','body','ui','terminal']) {
  const data=observations.filter(o=>!o.control && o.role===key);
  if(data.length)byRole[key]=countStills(data);
}
const videoRole=records.some(r=>r.role==='body')?'contrast':records.some(r=>r.role==='title')?'title':'poster';
console.log(JSON.stringify({reviewer,valid,videoControl,stillControl,damage,videoRole,video,byRole,boundaries,observations},null,2));
if(!valid) process.exitCode=1;
