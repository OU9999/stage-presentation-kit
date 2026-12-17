'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname,'../../..');
const digest = f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const read = f=>JSON.parse(fs.readFileSync(f,'utf8'));
const sessions = read(path.join(__dirname,'sessions.json'));
const ff = f=>JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=width,height,r_frame_rate,nb_frames','-of','json',f])).streams[0];
for(const [base,frames] of [['claw',204],['arc',95],['expression',255]]){
  const file=path.join(__dirname,base);
  const {width,height,r_frame_rate,nb_frames}=ff(file+'.mp4');
  assert.deepEqual([width,height,r_frame_rate,Number(nb_frames)],[1920,1080,'60000/1001',frames]);
  assert.equal(fs.readFileSync(file+'.csv','utf8').trim().split('\n').length,frames*(base==='claw'?4:1)+1);
}
for(const dir of ['posters','frames','fresh','letters']){
  for(const f of fs.readdirSync(path.join(__dirname,dir)).filter(f=>/\.(jpg|png)$/.test(f))){
    const [id,t]=path.parse(f).name.split('_');
    assert(sessions[id]?.url.startsWith('https://player.vimeo.com/video/') && Number(t)>0);
    const {width,height}=ff(path.join(__dirname,dir,f));
    assert.deepEqual([width,height],f==='14_11.png'?[1280,720]:[1920,1080]);
  }
}
console.log('Source dimensions and clips passed.');
// Archived judgements are scored from the original keys. The current product
// has changed since round one. Compare products separately, never by rewriting
// an earlier key or a reviewer's saved decisions.
for(const [round,frames,pairs] of [['diagnosis',420,5],['second',420,6],['contrast',600,8]]){
  for(const person of ['art','composition']){
    const stem=path.join(__dirname,round,person+'-');
    const key=read(stem+'key.json');
    assert.equal(key.pairs.length,pairs);
    assert.equal(key.film.length,frames/60);
    assert.equal(new Set(key.film.map(c=>c.id)).size,key.film.length);
    assert.equal(key.film.filter(c=>c.origin==='fault').length,1);
    assert.equal(key.media['film.mp4'],digest(stem+'film.mp4'));
    assert.equal(Object.keys(key.media).length,1+pairs*2);
    for(const [file,sha] of Object.entries(key.hashes)){
      if(file.startsWith('research/'))assert.equal(digest(path.join(root,file)),sha,file);
    }
    for(const [ext,n] of [['film.mp4',frames],['pairs.mp4',120*pairs]]){
      const v=ff(stem+ext);
      assert.deepEqual([v.width,v.height,v.r_frame_rate,Number(v.nb_frames)],[1280,720,'30/1',n]);
    }
    const score=execFileSync(process.execPath,[path.join(__dirname,'score.cjs'),stem+'key.json',stem+'votes.json']);
    assert.equal(score.toString(),fs.readFileSync(stem+'score.json','utf8'));
    assert.equal(JSON.parse(score).valid,true);
  }
  console.log(round+' archived media and scores passed.');
}
const roles=read(path.join(__dirname,'roles','observations.json'));
const contrast=read(path.join(__dirname,'contrast','art-key.json'));
assert.equal(roles.cases.length,7);
for(const c of roles.cases){
  assert.equal(contrast.records.find(r=>r.id===c.id).render,c.poster.screen);
  assert.equal(digest(path.join(__dirname,'letters',c.id+'.png')),c.source);
  for(const role of ['poster','mixed','paragraph']){
    assert.equal(c[role].content,c.label);
    assert.equal(c[role].inReading,0);
    assert.equal(c[role].allMarkers>0,role==='poster');
    assert.equal(c[role].ink.sha256,digest(path.join(__dirname,'roles',c.id+'-'+role+'.png')));
  }
}
console.log('Typography contexts passed.');
for(const version of ['roles-four','roles-final']){
  const report=read(path.join(__dirname,version,'observations.json'));
  for(const c of report.cases){
    for(const role of ['poster','mixed','paragraph']){
      assert.equal(c[role].ink.sha256,digest(path.join(__dirname,version,c.id+'-'+role+'.png')));
    }
  }
  if(version==='roles-final'){
    for(const [file,sha] of Object.entries(report.inputs))assert.equal(digest(path.join(root,file)),sha,file);
  }
}
const measured=execFileSync(process.execPath,[path.join(__dirname,'alignment.cjs')]);
assert.equal(measured.toString(),fs.readFileSync(path.join(__dirname,'alignment','measurements.json'),'utf8'));
console.log('Archived and current crossbar measurements passed.');
for(const name of process.argv.slice(2)){
  const folder=path.resolve(name);
  const key=read(path.join(folder,'key.json'));
  for(const [f,sha] of Object.entries(key.hashes)) assert.equal(digest(path.join(root,f)),sha,f);
  for (const [f,sha] of Object.entries(key.media)) assert.equal(digest(path.join(folder,'viewer',f)),sha,f);
  const contrast = key.records.some(r=>r.role==='body');
  const film=ff(path.join(folder,'viewer/film.mp4'));
  assert.deepEqual([film.width,film.height,film.r_frame_rate,Number(film.nb_frames)],[1280,720,'30/1',contrast?600:420]);
  const kinds = key.film.map(c=>c.origin);
  assert((contrast?[3,4]:[2]).includes(kinds.filter(x=>x==='render').length));
  assert.equal(kinds.filter(x=>x==='fault').length,1);
  assert.equal(new Set(key.film.map(c=>c.id)).size,contrast?10:7);
  for(const pair of ['source,source','render,source','source,render']) assert(kinds.join(',').includes(pair));
  assert.equal(key.pairs.length,contrast?8:key.control?6:5);
  for(const row of key.records){
    if(!row.render)continue;
    assert.equal(digest(path.join(folder,row.id,'poster.png')),row.render);
    assert.equal(digest(path.join(folder,row.id,'deck.html')),row.deck);
    assert.equal(digest(path.join(folder,row.id+'.md')),row.md);
  }
  console.log(name+' film and pair checks passed.');
}
