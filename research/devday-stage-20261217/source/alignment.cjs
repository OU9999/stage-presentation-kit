'use strict';
// Sample the same two sides of each crossbar on archived, non-resized frames.
// Windows describe already released samples only.
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const {PNG}=require('../../../tools/design-qa/node_modules/pngjs');
const [previous,four,final]=['roles','roles-four','roles-final'];
function bar(file,x,y,limit) {
  const bytes=fs.readFileSync(path.join(__dirname,file));
  const {width,height,data}=PNG.sync.read(bytes);
  const top=x.map(col=>{
    for(let row=y;row<=limit;row++) {
      const i=(row*width+col)*4;
      if(Math.max(data[i],data[i+1],data[i+2])>=128)return row;
    }
    throw Error('Missing ink in '+file);
  });
  return {file,sha256:createHash('sha256').update(bytes).digest('hex'),width,height,x,y,limit,top};
}
const contexts=[previous,four,final].map(version=>require('./'+version+'/observations.json'));
for(const [i,c] of contexts[0].cases.entries())for(const v of contexts){
  const record=v.cases[i];
  assert.equal(c.id,record.id);
  for(const role of ['poster','mixed','paragraph']){
    assert.equal(record[role].content,c.label);
    assert.equal(record[role].allMarkers>0,role==='poster');
    assert.equal(record[role].inReading,0);
    if(role!=='poster')assert.equal(c[role].screen,record[role].screen);
  }
}
const fi=['8_853','8_1090','9_674'].map((sample,i)=>{
  const offset=i===1?688:0;
  const data=[previous,four,final].map(dir=>bar(dir+'/'+sample+'-poster.png',[offset+54,offset+80],36,83));
  const step=data.map(r=>Math.abs(r.top[0]-r.top[1]));
  assert.deepEqual(step,[4,2,0]);
  return {sample,step,data};
});
const ft=[
  ['6_11','fresh',[776,806],369,408],
  ['8_13','posters',[1574,1610],127,163]
].map(([sample,dir,x,y,limit])=>{
  const source=bar(dir+'/'+sample+'.png',x,y,limit);
  const rendered=bar('alignment/'+sample+'.png',x,y,limit);
  assert.equal(rendered.width,1920);
  assert.equal(rendered.height,1080);
  if(sample==='6_11')assert.equal(rendered.sha256,contexts[2].cover.screen);
  return {sample,source,rendered};
});
console.log(JSON.stringify({fi,ft},null,2));
