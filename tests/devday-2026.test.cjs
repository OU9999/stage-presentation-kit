'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {make}=require('../examples/devday-markdown/2026/build.cjs');
const {face,crowd,intro}=require('../examples/devday-markdown/2026/faces.cjs');
const {renderDrawing}=require('../examples/devday-markdown/devday.cjs');
const base=path.resolve(__dirname,'../examples/devday-markdown');
function workspace(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'devday26-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
}
const read=f=>fs.readFileSync(f,'utf8');
function render(t,md,options){
  const temp=workspace(t), source=path.join(temp,'untitled.md');
  fs.writeFileSync(source,md);
  make(temp,source,options);
  return read(path.join(temp,'index.html'));
}
test('2026 · roles come from Markdown and explicit relationships, independent of filenames and positions',t=>{
  const md='# 오늘도 **함께**\n\n---\n\n# 새로운 기준\n\n- 하나\n- 둘\n\n---\n\n# 다시\n\n1. 돌아보기\n2. 확인하기';
  const opts={accent:'purple',frame:'highlighted',topics:['green','orange']};
  const a=render(t,md,opts),b=render(t,'# 먼저\n\n---\n\n'+md,opts);
  const select=s=>s.match(/<div class="scene (?:topics|summary|statement)">.*?(?=<div class="reading">)/gs).slice(-3);
  assert.equal(select(a).length,3);
  assert.deepEqual(select(a),select(b));
  assert.equal((b.match(/class="crowd"/g)||[]).length,1);
  assert.equal((b.match(/--item:var\(--green\)/g)||[]).length,2);
  assert.equal((b.match(/--item:var\(--orange\)/g)||[]).length,2);
  assert.match(b,/--accent:var\(--purple\)/);
  assert.doesNotMatch(b,/class="opening"/);
});
test('2026 · expressions, topic colors and the six opening cuts are independent',()=>{
  assert.deepEqual(intro.map(x=>x[0]),[0,1000,1350,1700,2000,2350,2800]);
  assert.equal(new Set(intro.map(x=>x[1])).size,6);
  assert.match(face('green','stars'),/data-face="green" data-eyes="stars"/);
  assert.match(face('white','plus'),/data-face="white" data-eyes="plus"/);
  assert.throws(()=>face('black','smile'));
  assert.throws(()=>face('orange','other'));
  assert.throws(()=>crowd([]));
});
test('2026 · unknown or injected colors fail at the builder entry point',t=>{
  for(const options of [{accent:'violet'},{series:'blue;display:none'},{steps:'compact'},
    {prompts:['blue','x']},{process:[0]},{topics:['blue','cyan']},{opener:true}])
    assert.throws(()=>render(t,'# 새 자료',options));
});
test('2026 · keep the plain title, escaped entities and the specified four lines',t=>{
  const result=render(t,'# Flight & Space\n\n**A-B**\\\nTest *image*\\\n*Next*',{accent:'green'});
  assert.match(result,/<div class="bill split">/);
  assert.match(result,/<div class="reading"><h1>Flight &amp; Space<\/h1>/);
  assert.match(result,/class="hyphen caps"/);
  assert.doesNotMatch(result,/&(am|l|g)<span/);
  const spaced=render(t,'# Picture\n\n*Life*\\\nin the\\\n*City*',{accent:'blue'});
  assert.match(spaced,/<div><span><span class="dotted">i<\/span><span class="small-letter">n<\/span> <span class="ascender">t<\/span>/);
});
for(const [name,count] of Object.entries({'xconverter':7,'night-library':20,'morning-bakery':12,rehearsal:10,'film-festival':7})){
  test('2026 · repeatable, self-contained '+name,t=>{
    const folder=path.join(base,name),md=path.join(folder,'slides.md'),options=JSON.parse(read(path.join(folder,'devday.json')));
    const a=workspace(t),b=workspace(t);
    for(const dir of [a,b])make(dir,md,options);
    assert.deepEqual(fs.readdirSync(a),fs.readdirSync(b));
    for(const file of fs.readdirSync(a)){
      assert.deepEqual(fs.readFileSync(path.join(a,file)),fs.readFileSync(path.join(b,file)));
      if(file.endsWith('.excalidraw'))assert.equal(renderDrawing(fs.readFileSync(path.join(a,file))).toString(),read(path.join(a,file.replace('.excalidraw','.svg'))));
    }
    const html=read(path.join(a,name==='xconverter'?'Xconverter.html':'deck.html'));
    assert.equal((html.match(/<article /g)||[]).length,count);
    assert.doesNotMatch(html,/fetch\(|<script src|href="[\w.-]+\.(md|excalidraw)"|url\("\.\//);
    assert.match(html,/data:font\/woff2;base64/);
    assert.equal(read(path.join(a,'custom.md')),read(md));
    if(options.process){
      const scene=fs.readdirSync(a).filter(f=>f.endsWith('.excalidraw')).map(f=>JSON.parse(read(path.join(a,f))))
        .find(doc=>doc.elements.some(e=>e.id==='node-0'&&e.boundElements[0]?.id==='connection-0')&&doc.elements.some(e=>e.id==='connection-0'&&e.endArrowhead==='arrow'));
      assert.ok(scene);
      assert.deepEqual(scene.elements.filter(e=>e.id.startsWith('number-')).map(e=>+e.text),options.process.filter(Number.isInteger));
      const get=id=>scene.elements.find(e=>e.id===id);
      for(const [i,item] of options.process.entries()){
        const node=get('node-'+i), dot=get('dot-'+i);
        const connector=options.process.some(Number.isInteger)&&!Number.isInteger(item);
        assert.equal(dot.width,connector?40:92);
        for(const key of ['x','y','width','height'])assert.equal(node[key],dot[key]);
      }
      for(const edge of scene.elements.filter(e=>e.type==='arrow')){
        const a=get(edge.startBinding.elementId),b=get(edge.endBinding.elementId);
        assert.deepEqual([edge.x,edge.y],[a.x+a.width,a.y+a.height/2]);
        assert.deepEqual(edge.points,[[0,0],[b.x-edge.x,0]]);
        assert.equal(edge.y,b.y+b.height/2);
        assert.equal(edge.width,b.x-edge.x);
      }
    }
    if(name==='xconverter'){
      const original=read(path.resolve(base,'../../research/xconverter-20261216/original.md'));
      const prompts=[...original.matchAll(/^> (.+)$/gm)].map(m=>m[1]);
      for(const prompt of prompts)assert.ok(html.replace(/<[^>]+>/g,'').includes(prompt));
      assert.equal((html.match(/class="copy-prompt"/g)||[]).length,4);
    }
  });
}
test('2026 · the alternate face remains editable at a bound node',t=>{
  const folder=workspace(t);
  make(folder,path.join(base,'xconverter/slides.md'),require('../research/devday-2026-visual-20261216/specimens/face.json'));
  const scene=JSON.parse(read(path.join(folder,'branches-5.excalidraw')));
  assert.equal(scene.elements.filter(e=>e.id.startsWith('eye-')).length,2);
  assert.equal(scene.elements.find(e=>e.id==='work-0').boundElements.length,2);
  assert.match(read(path.join(folder,'index.html')),/data-face="orange" data-eyes="look"/);
});
