'use strict';
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {digest}=require('../../tools/design-qa/source.cjs');
const faces=require('../../examples/devday-markdown/2026/faces.cjs');
const root=path.resolve(__dirname,'../..');
process.chdir(root);
const target='output/wiki-order/preview/devday-stage';
const shared='examples/devday-markdown/fonts/';
const source=require('./source/sessions.json');
const file=name=>path.join(__dirname,name);
const copy=(from,name,sha)=>{
  if(sha)assert.equal(digest(from),sha,from);
  fs.copyFileSync(from,path.join(target,name));
};
fs.mkdirSync(target,{recursive:true});
const main=require('./report.json'), base=require('../devday-2026-rehearsal-20261217/report.json');
const market=require('./new/show.json');
const card=require('./card/show.json');
const time=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
copy(file('release/LLM-Wiki.html'),'LLM-Wiki.html',main.deck);
copy(file('release/Saebom.html'),'Saebom.html',market.deck);
copy(file('rehearsal.mp4'),'stage.mp4',main.video.sha256);
copy(file('../devday-2026-rehearsal-20261217/rehearsal.mp4'),'base.mp4',base.video.sha256);
copy(file('new/film.mp4'),'market.mp4',market.film.sha256);
copy(file('new/walk.md'),'walk.md');
copy(file('new/slides.md'),'market.md',market.source);
copy(file('release/Postcard.html'),'Postcard.html',card.deck);
copy(file('card/film.mp4'),'postcard.mp4',card.film.sha256);
copy(file('card/receipt.md'),'receipt.md');
copy(file('card/slides.md'),'postcard.md',card.source);
for (const [key,dir,id] of [
  ['wiki','output/wiki-interaction/stage','wiki-06'],
  ['market','output/wiki-order/preview/transfer/qa','new-06'],
  ['postcard','output/wiki-order/preview/postcard/qa','card-02']
]){
  const folder='checks/'+key;
  const checked=JSON.parse(fs.readFileSync(file('review/'+id+'/manifest.json'),'utf8'));
  const {frames}=JSON.parse(fs.readFileSync(dir+'/manifest.json','utf8'));
  assert(/^frames-[a-f0-9]+$/.test(frames));
  fs.mkdirSync(path.join(target,folder),{recursive:true});
  copy(dir+'/report.json',folder+'/report.json',checked.report);
  copy(dir+'/index.html',folder+'/index.html');
  copy(dir+'/manifest.json',folder+'/manifest.json');
  fs.cpSync(dir+'/'+frames,path.join(target,folder,frames),{recursive:true});
}
for (const name of ['arc','expression','claw'])copy(file('source/'+name+'.mp4'),name+'.mp4');
for (const name of ['PretendardVariable.woff2','OFL.txt'])copy(shared+name,name);
const clip=(id,s)=>{
  const key=id+'-'+s+'.jpg';
  const input=id==='Fls_onRviPM'?file('notes/Fls_onRviPM-1550.png'):file('../devday-characters-20261216/frames/'+key);
  const image=path.basename(input);
  copy(input,image);
  return {image,url:'https://www.youtube.com/watch?v='+id+'&t='+s+'s',stamp:time(s)};
};
const agents=s=>clip('b7l_Dhe1h8M',s);
const frame=(id,s)=>{
  const image=id+'_'+s+'.jpg';
  copy(file('source/frames/'+image),image);
  return {image,url:source[id].url+'#t='+Math.floor(s/60)+'m'+s%60+'s',stamp:time(s)};
};
const roles=[
  ['표지','Agents API',agents(13)],
  ['첫 질문','Agents API',agents(34)],
  ['메모','Agentic Architecture',frame(8,936)],
  ['한 문장','Agentic Architecture',frame(8,684)],
  ['비교표','ChatGPT at Work',frame(9,718)],
  ['세 주제','ChatGPT at Work',frame(9,455)],
  ['두 역할','Agentic Architecture',frame(8,1020)],
  ['세 관계','Agents API',agents(640)],
  ['질문','Agents API',agents(1166)],
  ['조건 변경','ChatGPT at Work',frame(9,718)],
  ['두 메모','Codex',clip('XkKdbPhIvbY',160)],
  ['시간 배분','Opening Keynote',clip('Fls_onRviPM',1550)],
  ['답과 근거','Codex Security',frame(10,582)],
  ['작업 순서','Codex Security',frame(10,275)],
  ['요청문','Agentic Architecture',frame(8,1044)],
  ['마지막 질문','Agents API',agents(1166)]
];
const data=main.timeline.map(({n,start,line,step},i)=>{
  assert.equal(base.timeline[i].start,start);
  const [label,session,ref]=roles[n-1];
  return {n,start,line,step,label,session,...ref};
});
const cells=faces.intro.slice(0,6).map(([,tone,eyes])=>faces.face(tone,eyes)).join('');
const html=fs.readFileSync(file('preview.html'),'utf8').replace('<!--faces-->',cells)
  .replace('/*cues*/[]',JSON.stringify(data).replaceAll('<','\\u003c'));
fs.writeFileSync(path.join(target,'index.html'),html);
console.log(target+'/index.html');
