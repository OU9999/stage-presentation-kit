'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {make} = require('../examples/devday-markdown/xconverter/build.cjs');
const {colorRoles,order} = require('../examples/devday-markdown/color-roles.cjs');
const {palette} = require('../examples/devday-markdown/devday.cjs');
const {branches,colors} = require('../examples/devday-markdown/xconverter/branches.cjs');
const {parseDocument} = require('../lib/index.cjs');
const {renderDrawing} = require('../examples/devday-markdown/devday.cjs');

const original = fs.readFileSync(path.join(__dirname,'../research/xconverter-20261216/original.md'),'utf8');
function compile(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'xconverter-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  make(dir);
  return name=>fs.readFileSync(path.join(dir,name));
}

test('two exact prompts and all seven stages survive a standalone, offline build',t=>{
  const read = compile(t);
  const quotes = [...original.matchAll(/^> (.*)$/gm)].map(m=>m[1]);
  assert.equal(quotes.length,2);
  for (const name of ['Xconverter.html','index.html']) {
    const html = read(name).toString();
    assert.equal(html.match(/<article /g).length,7);
    const text = [...html.matchAll(/<blockquote data-tone="[^"]+"><p>(.*?)<\/p><\/blockquote>/g)].map(m=>m[1].replace(/<[^>]+>/g,''));
    assert.deepEqual(text,quotes.flatMap(q=>[q,q]));
    assert.equal(html.match(/class="copy-prompt"/g).length,4);
    assert.ok(html.includes('아직 GitHub에 올리지 않은 수정이 있으면 알려 주세요.'));
    assert.ok(html.includes('PR을 올린 뒤 추가 수정은 <strong>같은 브랜치</strong>에서 해 주세요.'));
  }
  const page = read('Xconverter.html').toString();
  const woff = page.match(/data:font\/woff2;base64,([^"]+)/)[1];
  assert.ok(read('PretendardVariable.woff2').equals(Buffer.from(woff,'base64')));
  assert.ok(page.includes(read('OFL.txt').toString()));
  const files = [...page.matchAll(/href="data:application\/octet-stream;base64,([^"]+)" download="([^"]+)"/g)];
  assert.equal(files.length,9);
  for(const [,data,file] of files) assert.ok(read(file).equals(Buffer.from(data,'base64')));
});

test('the old copies have no return and each new PR returns to the next starting point',t=>{
  const read = compile(t);
  for (const n of [3,5]) {
    const bytes = read('branches-'+n+'.excalidraw');
    assert.ok(renderDrawing(bytes).equals(read('branches-'+n+'.svg')));
    const {elements} = JSON.parse(bytes);
    const edges = elements.filter(e=>e.type==='arrow');
    assert.equal(edges.length,n===3?5:9);
    const find = id=>elements.find(e=>e.id===id);
    for(const edge of edges) {
      const {from,to}=edge.customData.stage;
      assert.equal(edge.startBinding.elementId,from);
      assert.equal(edge.endBinding.elementId,to);
      for(const id of [from,to]) assert.ok(find(id).boundElements.some(b=>b.id===edge.id));
    }
    const directed = edges.filter(e=>e.endArrowhead).map(e=>e.id);
    const nodes = n===3?['main','copy-0','copy-1','copy-2','copy-3']:
      ['main','work-0','merged-0','work-1','merged-1','work-2','merged-2'];
    assert.deepEqual(directed,nodes.slice(1).map((id,i)=>nodes[i]+'-to-'+id));
    assert.deepEqual(nodes.map(id=>find('name-'+id).text),n===3?
      ['develop','1.9.51','2.0.4','2.0.5','2.0.6 (예시)']:
      ['develop','feature/A','병합','feature/B','병합','feature/C','병합']);
  }
});

test('disconnected copies and non-develop targets cannot silently render the same figure',()=>{
  const source = fs.readFileSync(path.join(__dirname,'../examples/devday-markdown/xconverter/slides.md'),'utf8');
  const broken = source.replace('| 1.9.51 | 2.0.4 |','| develop | 2.0.4 |').replace('develop에 병합','main에 병합');
  const {slides} = parseDocument(broken,{id:'custom',sourcePath:'slides.md'});
  for (const i of [2,4]) assert.throws(()=>branches(slides[i]),/병합 대상/);
});

test('a role has one color for every label and the declared order is fixed',()=>{
  const r=colorRoles([{role:'fruit',labels:['사과','apple']},{role:'animal',labels:['cat']}]);
  assert.equal(r.paint(r.resolve(' APPLE ')),palette.action);
  assert.equal(r.resolve('사과'),'fruit');
  assert.equal(r.paint(r.resolve('cat')),palette.orange);
  assert.deepEqual(order,['action','orange','purple','green']);
  assert.throws(()=>colorRoles([{role:'x',labels:['A','a']}]),/중복/);
  assert.throws(()=>colorRoles([{role:'a',labels:['x']},{role:'a',labels:['y']}]),/이름/);
  assert.throws(()=>colorRoles([{role:'x"]{}',labels:['y']}]),/이름/);
  assert.throws(()=>colorRoles(Array(5).fill({})),/1–4/);
  assert.throws(()=>r.resolve('missing'),/선언/);
  assert.throws(()=>r.paint('missing'),/알 수 없는/);
});

test('presentation and reading bind colors to the term even after reorder, casing and edits',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'color-fixture-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const source=path.join(dir,'variant.md');
  const raw=fs.readFileSync(path.join(__dirname,'../examples/devday-markdown/xconverter/slides.md'),'utf8');
  const swapped=raw.replace(/(## develop\n\n[^\n]+)\n\n(## 작업 브랜치\n\n[^\n]+)/,'$2\n\n$1')
    .replace('pr 스킬로','PR 스킬로').replace('## PR\n','## PR (요청)\n');
  fs.writeFileSync(source,swapped);
  make(dir,source);
  const page=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  assert.ok(page.indexOf('<h2>작업 브랜치')<page.indexOf('<h2>develop'));
  for(const [,role,heading] of page.matchAll(/<section data-tone="(\w+)">[^]*?<h2>(.*?)<\/h2>/g)){
    assert.equal(role,colors.resolve(heading));
  }
  assert.equal((page.match(/<section data-tone=/g)||[]).length,8);
  assert.equal((page.match(/<blockquote data-tone="request"><p>PR 스킬로/g)||[]).length,2);
  assert.ok(page.includes('class="scene terms steps"'));
  fs.writeFileSync(source,raw.replace('## develop','## mystery'));
  assert.throws(()=>make(dir,source),/선언/);
});

test('editable drawings preserve term identities, branch anchors and direction across views',t=>{
  const read=compile(t);
  for(const n of [3,5]){
    const {elements}=JSON.parse(read('branches-'+n+'.excalidraw'));
    const by=id=>elements.find(e=>e.id===id);
    assert.equal(by('dot-main').backgroundColor,colors.paint('original'));
    assert.equal(by('dot-'+(n===3?'copy':'work')+'-0').backgroundColor,colors.paint('copy'));
    if(n===5){
      assert.equal(by('request-0').strokeColor,colors.paint('request'));
      assert.equal(by('dot-merged-0').backgroundColor,colors.paint('merged'));
    }
    for(const e of elements.filter(e=>e.type==='arrow')){
      for(const [binding,[dx,dy]] of [[e.startBinding,e.points[0]],[e.endBinding,e.points.at(-1)]]){
        const node=by(binding.elementId), [x,y]=binding.fixedPoint;
        assert.ok(Math.abs(e.x+dx-node.x-x*node.width)<.001);
        assert.ok(Math.abs(e.y+dy-node.y-y*node.height)<.001);
      }
    }
  }
});
