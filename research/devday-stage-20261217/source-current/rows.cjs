'use strict';
// Compare the two complete poster specimens to a hypothetical rigid y shift.
// All positions are in the original 1920 × 1080 frame, without resampling.
const {PNG}=require('../../../tools/design-qa/node_modules/pngjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {digest}=require('../../../tools/design-qa/source.cjs');
const source=path.join(__dirname,'../source');
const spans=rel=>{
  const file=path.join(source,rel),{data,width,height}=PNG.sync.read(fs.readFileSync(file));
  assert.equal(width,1920);assert.equal(height,1080);
  const lines=[];
  for(let y=0;y<height;y++){
    for(let x=0;x<width;x++){
      const offset=4*(y*width+x);
      if(Math.max(data[offset],data[offset+1],data[offset+2])<128)continue;
      if(!lines.length||y>lines.at(-1)[1]+1)lines.push([y,y]);
      else lines.at(-1)[1]=y;
      break;
    }
  }
  return {rel,hash:digest(file),lines};
};
const rows=[];
for(const [name,original,idx] of [['6_11','fresh',1],['8_13','posters',0]]){
  const before=spans(original+'/'+name+'.png'),after=spans('alignment/'+name+'.png');
  const cross=Object.values(require('../source/alignment/measurements.json')).flat().find(a=>a.sample===name);
  assert.equal(before.lines.length,after.lines.length);
  const delta=cross.source.top.map((v,i)=>v-cross.rendered.top[i]);
  const edge=after.lines[idx][1]-before.lines[idx][1];
  rows.push({name,before,after,lineNumber:idx+1,shiftToMatchCrossbar:delta,bottomDifference:edge,
    bottomDifferenceIfShifted:delta.map(d=>edge+d)});
}
console.log(JSON.stringify(rows,null,2));
