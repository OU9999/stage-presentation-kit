'use strict';
// Each threshold is tied to the two reviewed treatments of the same manuscript.
// We only claim detection of these faults, not an aesthetic score.
const {chromium}=require('../../tools/design-qa/node_modules/playwright-core');
const {make}=require('../../examples/devday-markdown/2026/presenter/stage/build.cjs');
const {digest}=require('../../tools/design-qa/source.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const [deck,out]=process.argv.slice(2);
const tests=[
  ['pause', 'poster', "stage:2140", "stage:3170"],
  ['flush', 'latin', "share > .94", "share > 1.1"],
  ['compare', 'matrix', "for (const cell of column) fade(cell);", "column.slice(1).forEach(cell=>fade(cell));"],
  ['border','matrix', "if (head) animate(head,", "if (false) animate(head,"],
  ['return','statement',"if (score && slide.querySelector('.crowd')", "if (false && slide.querySelector('.crowd')"],
  ['scale','question',null,'.quote blockquote.question{font-size:5.55cqw!important}'],
  ['opacity','graph', null, '.graph g:not([data-current]){opacity:.33!important}'],
  ['last','graph', '2900 : 3550', '2900 : 900'],
  ['pin','graph', 'group.nodes.includes(label)', 'false'],
  ['align','duo', null, '.duo section{transform:translateX(-12cqw)}'],
  ['bar','magnitude', null, '.axes .bar.focus{background:var(--panel)!important}'],
  ['answer','code', null, '.code.note pre{font-size:1.92cqw!important}'],
  ['prompt','quote', null, '.quote .instruction{font-size:1.86cqw!important}']
];
function inject(html, [,role,from,to]) {
  if (from===null) return html.replace('</head>',()=>'<style>'+to+'</style></head>');
  assert.equal(html.split(from).length,2,role+' injection');
  return html.replace(from,()=>to);
}
async function inspect(p,file,role) {
  const url=pathToFileURL(file).href;
  const n={poster:1,latin:1,statement:16,question:9,matrix:5,graph:8,duo:11,magnitude:12,code:13,quote:15}[role];
  await p.goto(url+'#custom/'+n+'/stage');
  await p.evaluate(async()=>{await document.fonts.ready;});
  if (!await p.locator('body.focus-view').count()) await p.keyboard.press('f');
  const press=k=>p.keyboard.press(k);
  const advance=()=>p.evaluate(()=>document.querySelector('.next').click());
  const sample=ms=>p.evaluate(ms=>{
    for(const a of document.getAnimations()){a.pause();a.currentTime=ms;}
  },ms);
  const measure=fn=>p.locator('article:not([hidden]) .scene').evaluate(fn);
  if(role==='poster') {
    await press('r');
    return measure(s=>({end:Math.max(...s.getAnimations({subtree:true}).map(a=>a.effect.getComputedTiming().endTime))}));
  }
  if(role==='latin') return measure(s=>[...s.querySelectorAll('.bill>div')].map(row=>{
    const r=document.createRange();r.selectNodeContents(row);
    return Math.round(innerWidth-r.getBoundingClientRect().right);
  }));
  if(role==='matrix') {
    await advance(); await sample(0);
    const border=await measure(s=>getComputedStyle(s.querySelector('th:nth-child(3)')).borderBottomColor);
    await sample(35);
    const alpha=await measure(s=>[...s.querySelectorAll('tr>:nth-child(3)')].map(cell=>+getComputedStyle(cell).opacity));
    return {alpha,border};

  }
  if(role==='statement'){
    await press('r');
    return measure(s=>s.getAnimations({subtree:true}).length);
  }
  if(role==='question') return measure(s=>parseFloat(getComputedStyle(s.querySelector('blockquote')).fontSize));
  if(role==='graph') {
    await advance(); await sample(355);
    const opacity=await measure(s=>Math.min(...[...s.querySelectorAll('g[data-node-id]')].map(g=>+getComputedStyle(g).opacity)));
    await advance();await sample(2200);
    const weight=await measure(s=>parseFloat(getComputedStyle([...s.querySelectorAll('path[data-edge-id]')].find(
      e=>e.nextElementSibling.textContent==='선택 기준')).strokeWidth));
    await p.evaluate(()=>document.getAnimations().forEach(a=>a.finish()));
    await p.locator('article:not([hidden]) .graph text').filter({hasText:'읽을 메모'}).tap();
    const pin=()=>p.evaluate(()=>[document.querySelector('article:not([hidden])').dataset.number,
      document.querySelector('.cue-count').textContent,...[...document.querySelectorAll('g[data-inspect]')].map(g=>g.dataset.nodeId)]);
    const focus=await pin();
    if (focus[0]==='8'){await press(']');}
    const forward=await pin();
    if (forward.length>2) await press('Escape');
    return {opacity,weight,focus,forward,return:await pin()};
  }
  if(role==='duo') return measure(s=>{
    const nodes=[...s.querySelectorAll('section h2, section p')];
    const boxes=nodes.map(n=>{const r=document.createRange();r.selectNodeContents(n);return r.getBoundingClientRect()});
    return (Math.min(...boxes.map(b=>b.left))+Math.max(...boxes.map(b=>b.right))-innerWidth)/2;
  });
  if(role==='magnitude') {
    await p.evaluate(()=>document.getAnimations().forEach(a=>a.finish()));
    return measure(s=>[...s.querySelectorAll('.bar')].map(b=>getComputedStyle(b).backgroundColor));
  }
  if(role==='code') {
    await advance();
    return measure(s=>['pre','h1','.reference'].map(x=>parseFloat(getComputedStyle(s.querySelector(x)).fontSize)));
  }
  return measure(s=>parseFloat(getComputedStyle(s.querySelector('p.instruction')).fontSize));
}
const faults={
  poster:v=>({pause:!(v.end>0 && v.end<=2400)}),
  latin:v=>({flush:Math.max(...v)-Math.min(...v)>14}),
  matrix:v=>({compare:Math.max(...v.alpha)-Math.min(...v.alpha)>.01,border:!v.border.endsWith(', 0)')}),
  question:v=>({scale:v<82}),
  statement:v=>({return:v!==0}),
  graph:v=>({opacity:v.opacity<.75,last:v.weight<3,
    pin:v.focus.join()!=='8,3 / 3 단계,source,plan'||v.forward.join()!=='8,3 / 3 단계,concepts,plan'||v.return.join()!=='8,3 / 3 단계'}),
  duo:v=>({align:Math.abs(v)>30}),
  magnitude:v=>({bar:v[2]===v[0]}),
  code:v=>({answer:v[0]<v[1]*.94 || v[0]<=v[2]}),
  quote:v=>({prompt:v<32})
};
(async()=>{
  fs.mkdirSync(out);
  const dir=path.join(out,'latin');
  const proof=require('./source/cases.json').find(s=>s.id==='2_12');
  const md=path.join(out,'type.md');
  fs.writeFileSync(md,'# '+proof.lines[0]+'\n\n'+proof.lines.slice(1).join('\\\n')+'\n');
  make(dir,md,{accent:proof.accent});
  const b=await chromium.launch(), rows=[],errors=[];
  try {
    const p=await b.newPage({offline:true,hasTouch:true,viewport:{width:1280,height:720},deviceScaleFactor:1});
    p.setDefaultTimeout(3800);
    p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});
    p.on('pageerror',e=>errors.push(e.message));
    for (const t of tests) {
      const [id,role]=t;
      const file=role==='latin'?path.join(dir,'deck.html'):deck;
      const html=fs.readFileSync(file,'utf8');
      for (const phase of ['normal','fault','repair']) {
        const dest=path.join(out,id+'-'+phase+'.html');
        fs.writeFileSync(dest,phase==='fault'?inject(html,t):html);
        assert.equal(digest(dest)===digest(file),phase!=='fault');
        const data=await inspect(p,dest,role);
        const found=Object.entries(faults[role](data)).filter(([,bad])=>bad).map(([name])=>name);
        rows.push({id,phase,hash:digest(dest),data,found});
        fs.unlinkSync(dest);
        console.log(id,phase,JSON.stringify(found),JSON.stringify(data).slice(0,128));
      }
    }
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({html:digest(deck),script:digest(__filename),
      browser:b.version(),errors,rows},null,2)+'\n');
    assert.deepEqual(errors,[]);
    for (const row of rows) assert.deepEqual(row.found,row.phase==='fault'?[row.id]:[],row.id+' '+row.phase);
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
