'use strict';
// Build the presentation URLs and a separate comparison page. The decks
// never load a conference frame, review file or recorded answer.
const fs=require('node:fs');
const path=require('node:path');
const {make}=require('../../examples/devday-markdown/2026/build.cjs');
const {face}=require('../../examples/devday-markdown/2026/faces.cjs');
const out=path.resolve(process.argv[2]||'output/wiki-order/preview/lab26');
const copy=(from,to)=>fs.copyFileSync(path.resolve(__dirname,from),path.join(out,to));
fs.mkdirSync(path.join(out,'compare'),{recursive:true});
const decks=['xconverter','night-library','morning-bakery','rehearsal','film-festival'];
for(const name of decks){
  const folder=path.resolve(__dirname,'../../examples/devday-markdown',name);
  make(path.join(out,name),path.join(folder,'slides.md'),require(path.join(folder,'devday.json')));
  copy(name+'/sequence.mp4','compare/'+name+'.mp4');
}
const refs='../devday-characters-20261216/frames/';
for(const time of [13,52,475,690,640,1166])copy(refs+'b7l_Dhe1h8M-'+time+'.jpg','compare/a'+time+'.jpg');
for(const n of [1,2,3,4,5,6,7]){
  copy('before/stage-1280-'+n+'.png','compare/old-'+n+'.png');
  copy('xconverter/frames/stage-1280-'+n+'.png','compare/new-'+n+'.png');
}
for(const name of ['garden','rain','lake','bay']){
  const folder=path.join(__dirname,'specimens',name);
  make(path.join(out,name),path.join(folder,'slides.md'),require(path.join(folder,'devday.json')));
}
const mix='blind/mix11';
const key=JSON.parse(fs.readFileSync(path.join(__dirname,mix+'-key.json'),'utf8'));
const positions=id=>Object.keys(key).filter(k=>k.startsWith(id)&&key[k].startsWith('output/')).map(k=>k.slice(1)).join('·');
copy(mix+'/reel.mp4','compare/blind.mp4');
for(const id of ['S01','S02','S03','S04','S05'])
  copy('blind/round-1/'+id+'.jpg','compare/'+id+'.jpg');
const page=fs.readFileSync(path.join(__dirname,'preview.html'),'utf8')
  .replace('<!--first-->',positions('U')).replace('<!--second-->',positions('V'))
  .replace('<!--eyes-->',face('blue','squeeze')+face('green','plus')+face('orange','look'));
fs.writeFileSync(path.join(out,'index.html'),page);
