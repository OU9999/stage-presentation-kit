'use strict';
// Play the Korean LLM Wiki cues at wall-clock speed in an offline Chromium tab.
// Operational checks only. No synthetic time, animation controls or visual approval.
const { chromium } = require('../../tools/design-qa/node_modules/playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { setTimeout: delay } = require('node:timers/promises');
const md = new (require('markdown-it'))();
const wiki = 'examples/devday-markdown/llm-wiki';
const baseline = 'research/devday-2026-rehearsal-20261217';
const cues = require('../devday-2026-rehearsal-20261217/cues.json');
const pin = require('../devday-2026-rehearsal-20261217/report.json');
const pack = 'talks/llm-wiki/assets/expanded-study.txt';
const notes = 'talks/llm-wiki/materials/keynote-notes.md';
const observer = path.join(__dirname, 'practice-observe.js');
const source = wiki+'/slides.md';
const read = file => fs.readFileSync(file,'utf8');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const digest = file => hash(fs.readFileSync(file));
const clean = text => text.replace(/\s+/g,'');
const viewport = {width:1280,height:720};
const duration = cues.reduce((sum,c)=>sum+c[2],0)*1000;
const [html,out] = process.argv.slice(2);
const report = {started:new Date().toISOString(),viewport,deviceScaleFactor:1,offline:true,
  checks:[],network:[],errors:[],issues:[],visualApproval:false};
const target = (n,step=1) => n+'-'+step;
const label = (n,i) => {
  const count = cues.filter(c=>c[0]===n).length;
  return count>1 ? i+' / '+count+' 단계' : '';
};
const save = (name,content) => fs.writeFileSync(path.join(out,name),content,{flag:'wx'});
function check(name, fn) {
  try {fn(); report.checks.push(name);}
  catch(e) {report.issues.push({name,message:e.message});}
}
const manuscript = read(source).trim().split(/\n---\n/).map(s=>s.trim());
const slots = manuscript.map(s=>md.parse(s,{}).flatMap(t=>t.type==='inline'
  ? t.children.filter(c=>c.type==='text').map(c=>c.content)
  : t.type==='fence' ? [t.content] : []).filter(Boolean));

async function audit(page) {
  assert.equal(manuscript.length,16);
  assert.equal(duration,108000);
  assert.equal(digest(source),pin.source);
  assert.equal(digest(baseline+'/cues.json'),pin.cues);
  const plan = await page.locator('#presentation-plan').textContent();
  assert.deepEqual(JSON.parse(plan),JSON.parse(read(wiki+'/talk.json')));
  const slides = await page.locator('article').evaluateAll(elements=>elements.map(article=>({
    n:Number(article.dataset.number),kind:article.dataset.kind,
    raw:article.querySelector('.source pre').textContent,
    reading:article.querySelector('.reading').textContent,
    downloads:[...article.querySelectorAll('a[download]')].map(a=>[a.download,a.href])
  })));
  assert.equal(slides.length,16);
  report.source = [];
  for (const [i,s] of slides.entries()) {
    assert.equal(s.n,i+1);
    assert.equal(s.raw,manuscript[i]);
    assert.equal(clean(s.reading), clean(slots[i].join('')),s.n+'장 읽기 화면 원문');
    const files = {};
    for(const [name,href] of s.downloads) {
      assert.match(href,/^data:[^,]*;base64,/);
      const raw = Buffer.from(href.split(',')[1],'base64');
      files[name] = hash(raw);
      if(name.endsWith('.excalidraw')) {
        const drawing = JSON.parse(raw);
        assert.equal(drawing.type,'excalidraw');
        assert(drawing.elements.length);
      }
    }
    assert.equal(files['custom.md'],pin.source);
    if ([8,14].includes(s.n)) assert(files['custom-'+s.n+'.excalidraw']);
    report.source.push({n:s.n,kind:s.kind,raw:hash(s.raw),reading:hash(s.reading),files});
  }
  const text = read(pack);
  const relations = read(notes).match(/### 세 무방향 관계[\s\S]+?(?=\n### )/)[0];
  for (const [index,pair] of ['자료 요약 ↔ 개념·비교','자료 요약 ↔ 현재 계획','개념·비교 ↔ 현재 계획'].entries()) {
    assert(relations.includes((index+1)+'. '+pair));
    assert(slots[7].includes(pair));
  }
  const raw = slots[12].at(-1).trim();
  const cite = raw.match(/\[모임 조건\]\((.+)\)$/)[1];
  const relative = path.posix.join('wiki/questions',cite);
  assert.equal(relative,'raw/study-retro.md');
  assert(text.includes('========== '+relative+' —'));
  assert(text.includes('도구 설치보다 목차와 연결을 따라 다음 질문의 근거를 찾는 경험을 먼저 하고 싶다.'));
  assert(text.includes('목적 2분 → 선택 메모 읽기 4분 → 연결과 근거 확인 5분 → 후속 질문과 남은 확인 4분.'));
  assert(clean(text).includes(clean(slots[2].slice(1,-1).join(''))));
  report.citation = {example:raw,relative};
}

function validate(s, n, i, settled) {
  assert.deepEqual(s.state,[n,i]);
  assert.deepEqual(s.stage,[0,0,1280,720]);
  const txt = clean(s.text);
  if (settled) {
    assert.equal(s.effects.length,0);
    if ([5,8,14].includes(n)) assert(txt.includes(clean(slots[n-1][0])));
    if ([5,14].includes(n)) assert(txt.includes(clean(slots[n-1][1])));
    if (![5,6,8,12,13,14].includes(n)) assert.equal(txt,clean(slots[n-1].join('')));
  }
  if (n===5) {
    assert.deepEqual(s.table.map(row=>row[0]),slots[4].slice(2));
    if (settled) assert.deepEqual(s.table.map(row=>!!row[2]),s.table.map((_,j)=>i===2 || j%3!==2));
  }
  if (n===6 && settled) assert.equal(txt,clean(slots[5][0]+'1고르기2연결하기3확인하기'));
  if (n===8) {
    const labels=['개념의 근거','읽을 메모','선택 기준'];
    const pairs=[['source','concepts'],['source','plan'],['concepts','plan']];
    assert.deepEqual(s.nodes.map(([id,,name,caption])=>[id,name[0],caption[0]]),[
      ['source','자료 요약','목적과 맥락'],['concepts','개념·비교','RAG와 LLM Wiki'],['plan','현재 계획','다음 스터디 진행안']]);
    assert.equal(s.edges.length,3);
    for(const [j,name] of labels.entries()) {
      const e = s.edges.find(e=>e.name===name);
      assert.deepEqual([e.from,e.to],pairs[j]);
      assert.equal(e.label,e.line);
      assert.deepEqual([e.pieces,e.dash,e.markers],[1,'none',['none','none']]);
      assert(Math.max(...e.gaps)<1);
      if(settled || j>=i) assert.equal(e.line>0,j<i,name);
    }
  }
  if (n===12) {
    assert(txt.includes(clean('가상 스터디 · 시간 배분 예시')) && txt.includes('15분활동안'));
    assert.deepEqual(s.bars.map(b=>[b.name,b.value]),[['목적 정하기','2분'],['메모 읽기','4분'],['근거 찾기','5분'],['질문 남기기','4분']]);
    const y = ([,[,y,,h]])=>y+h/2;
    const step = (y(s.ticks[0])-y(s.ticks.at(-1)))/parseInt(s.ticks.at(-1)[0]);
    for (const [v,box] of s.ticks) assert(Math.abs(y(s.ticks[0])-y([v,box])-parseInt(v)*step)<1);
    for (const b of s.bars) {
      assert.equal(b.clip,'none');
      assert(b.visible);
      assert(Math.abs(b.bar[1]+b.bar[3]-y(s.ticks[0]))<1);
      assert(Math.abs(b.bar[3] - parseInt(b.value)*step)<1);
    }
  }
  if (n===13) {
    assert.equal(s.code[0],slots[12].at(-1).trim());
    assert.equal(txt,i===1 ? clean('근거를 찾는 5분 왜 설치부터 하지 않을까?') : clean(slots[12].join('')));
  }
  if (n===14) {
    assert.deepEqual(s.edges.map(e=>[e.from,e.to]),[['node-0','node-1'],['node-1','node-2']]);
    assert.deepEqual(s.nodes.map(a=>a.slice(2).map(t=>t[0])),[
      ['1','고르기','이유 적기'],['2','연결하기','근거 붙이기'],['3','확인하기','원문과 대조']]);
    assert(s.edges.every(e=>Math.max(...e.gaps)<1 && (!settled || e.line>0)));
    if(settled) assert(s.nodes.every(a=>a.slice(2).every(t=>t[1]>0)));
  }
}

async function play(p) {
  const now = () => p.evaluate(()=>performance.now());
  await p.evaluate(()=>practice.begin());
  const start = await now();
  let at = start;
  // Make the first slide fill the stage. All subsequent inputs are real key events.
  for(const [j,[n,i,seconds]] of cues.entries()) {
    await delay(Math.max(0,at-await now()));
    await p.keyboard.press(j===0?'f':'ArrowRight');
    at += seconds*1000;
    await delay(Math.max(0,at-400-await now()));
    await p.evaluate(()=>practice.settle());
    await p.screenshot({path:path.join(out,target(n,i)+'.png')});
  }
  await delay(Math.max(0,at-await now()));
  const {ticks,inputs,stop} = await p.evaluate(()=>practice.finish());
  const intervals = ticks.slice(1).map((t,i)=>Number((t-ticks[i]).toFixed(2)));
  const sorted = [...intervals].sort((a,b)=>a-b);
  const median = sorted[Math.floor(sorted.length/2)];
  const gaps = intervals.flatMap((dt,i)=>dt>1.5*median ? [[ticks[i],Number(dt.toFixed(2)),Math.round(dt/median)-1]] : []);
  const latency = inputs.map(e=>e.toFrameMs).sort((a,b)=>a-b);
  report.realTime = {start,stop,elapsedMs:Number((stop-start).toFixed(2)),expectedMs:duration,inputs,
    latencyMs:{median:latency[Math.floor(latency.length/2)],max:latency.at(-1)},
    raf:{count:ticks.length,medianMs:median,p95Ms:sorted[Math.floor(sorted.length*.95)],maxMs:sorted.at(-1),
      gaps,estimatedMissed:gaps.reduce((n,g)=>n+g[2],0)}};
  const trace = JSON.stringify(ticks)+'\n';
  save('raf.json',trace);
  report.realTime.raf.sha256=hash(trace);
  assert(ticks.length>2 && median>0);
  assert.equal(inputs.length,cues.length);
  for(const [j,[n,i]] of cues.entries()) {
    const e = inputs[j];
    e.image=digest(path.join(out,target(n,i)+'.png'));
    assert(Number.isFinite(e.toFrameMs) && e.toFrameMs>=0);
    assert(e.first.time<=e.mid.time && e.mid.time<e.rest.time);
    for(const key of ['first','mid','rest'])
      check(target(n,i)+' '+key,()=>validate(e[key],n,i,key==='rest'));
  }
  console.log('실시간',stop-start,'ms',ticks.length,'frames',report.issues);
}

async function main() {
  assert(html && out && process.argv.length===4,'node practice.cjs <deck.html> <새 출력 폴더>');
  fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.mkdirSync(out);
  report.inputs = Object.fromEntries([html,source,wiki+'/devday.json',wiki+'/talk.json',
    wiki+'/custom-8.excalidraw',wiki+'/custom-14.excalidraw',pack,notes,'DESIGN.md',baseline+'/cues.json',
    baseline+'/report.json',__filename,observer].map(f=>[path.relative('.',f),digest(f)]));
  const browser = await chromium.launch();
  report.browser = browser.version();
  try {
    const p = await browser.newPage({offline:true,serviceWorkers:'block',viewport,deviceScaleFactor:1,hasTouch:true});
    p.setDefaultTimeout(6500);
    p.on('pageerror',e=>report.errors.push(e.message));
    p.on('request',r=>{if (!/^(file:|data:|blob:)/.test(r.url())) report.network.push(r.url());});
    await p.addInitScript({path:observer});
    await p.goto(pathToFileURL(html).href+'#custom/1/stage');
    await p.evaluate(async()=>{await document.fonts.ready;});
    await audit(p);
    await play(p);
    await practice(p);
    assert.deepEqual(report.errors,[]);
    assert.deepEqual(report.network,[]);
    for(const [file,sha] of Object.entries(report.inputs)) assert.equal(digest(file),sha,file+' 변경됨');
  } catch(error) {
    report.issues.push({name:'run',message:error.stack});
  } finally {
    await browser.close();
    report.finished = new Date().toISOString();
    save('report.json',JSON.stringify(report,null,2)+'\n');
  }
  if(report.issues.length) {
    console.error(report.issues);
    process.exitCode=1;
  }
  console.log('제작 실기',report.checks.length,'통과',report.issues.length,'실패',out);
}
main().catch(error=>{console.error(error);process.exitCode=1;});

async function practice(p) {
  const key = k => p.keyboard.press(k);
  const act = async (n,i) => {
    const expected = label(n,i);
    await p.waitForFunction(([n,l])=>document.body.dataset.view==='stage' &&
      practice.state()[0]===n && document.querySelector('.cue-count').textContent===l,[n,expected]);
    await p.waitForFunction(()=>!document.getAnimations().length && !document.querySelector('.scene[style*="will-change"]'));
  };
  const focus = async () => {
    if (!(await p.locator('body.focus-view').count())) await key('f');
  };
  const open = async n => {
    await p.goto('about:blank');
    await p.goto(pathToFileURL(html).href+'#custom/'+n+'/stage');
    await p.evaluate(async()=>{await document.fonts.ready;});
    await focus();
    await act(n,1);
  };
  report.returns=[];
  const same = async (id,n,i,operate) => {
    const begin = performance.now();
    await operate();
    await act(n,i);
    const settledMs=Math.round(performance.now()-begin);
    const k = target(n,i), expected = digest(path.join(out,k+'.png'));
    const shot=await p.screenshot();
    const image=hash(shot);
    report.returns.push({id,k,settledMs,image});
    if(image!==expected) save(id+'.png',shot);
    check(id,()=>assert.equal(image,expected,id+' 복귀 후 '+k+' 화면 불일치'));
  };
  const done = async () => {};
  assert(await p.locator('.next').isDisabled());
  // Every reverse step must restore the exact same scene, down to the pending marks.
  for(const [n,i] of cues.slice(0,-1).reverse()) await same('reverse-'+target(n,i),n,i,()=>key('ArrowLeft'));
  assert(await p.locator('.prev').isDisabled());
  await open(8);
  await same('second',8,2,()=>key('ArrowRight'));
  await same('pause',8,2,()=>delay(2400));
  await key('a');
  assert.equal(await p.locator('.cue-count').textContent(),'');
  assert.equal(await p.locator('[data-pending],[data-current]').count(),0);
  report.fullMap = hash(await p.screenshot());
  check('all at once',()=>assert.equal(report.fullMap,digest(path.join(out,'8-3.png'))));
  await same('guided',8,2,()=>key('a'));
  for (const mode of ['read','source','board']) {
    await key('f');
    await p.locator('[data-mode='+mode+']').click();
    await p.waitForFunction(m=>document.body.dataset.view===m,mode);
    assert.equal(await p.locator('[data-pending],[data-current],[data-question]').count(),0);
    if (mode==='board') assert.equal(await p.locator('article:visible').count(),16);
    if (mode==='source') assert.equal(await p.locator('.source pre:visible').innerText(),manuscript[7]);
    if (mode==='read') assert.equal(clean(await p.locator('.reading:visible').innerText()),clean(slots[7].join('')));
    await same('mode-'+mode,8,2,async()=>{
      await p.locator('[data-mode=stage]').click();
      await p.waitForFunction(()=>document.body.dataset.view==='stage');
      await focus();
    });
  }
  await same('reload',8,2,async()=>{
    await p.reload();
    await p.evaluate(async()=>{await document.fonts.ready;});
    await focus();
  });
  await same('jump-to-last',8,3,()=>key('3'));
  await same('restart',8,1,()=>key('r'));
  await same('select',8,2,()=>key('2'));
  await same('skip-slide',9,1,()=>key('Shift+ArrowRight'));
  await same('skip-back',8,2,()=>key('Shift+ArrowLeft'));
  await same('mouse-reverse',8,1,async()=>{
    await p.keyboard.down('Shift');
    await p.mouse.click(630,330);
    await p.keyboard.up('Shift');
  });
  await same('mouse',8,2,()=>p.mouse.click(630,330));
  report.opening=[];
  for(const cancel of ['ArrowRight','r','Escape']) {
    await key('i');
    await delay(350);
    assert(await p.locator('.opening').isVisible());
    await key(cancel);
    await p.waitForFunction(()=>document.querySelector('.opening').hidden);
    const filled=!!(await p.locator('body.focus-view').count());
    report.opening.push({cancel,filled});
    check('opening '+cancel,()=>assert(filled,'오프닝 종료 시 화면 채우기가 함께 풀림'));
    await same('opening-cancel-'+cancel,8,2,focus);
  }
  await key('ArrowRight');
  await delay(110);
  await same('restart-mid-graph',8,1,()=>key('r'));
  await key('Escape');
  assert(!await p.locator('body.focus-view').count());
  await same('fill',8,1,()=>p.locator('.focus-mode').click());

  await open(13);
  for (const i of [1,2]) {
    if(i===2) await key('Space');
    await same('note-'+i,13,i,done);
    await same('to-chart-'+i,12,1,()=>key('Shift+ArrowLeft'));
    await same('from-chart-'+i,13,i,()=>key('ArrowRight'));
    await key('Shift+ArrowLeft');
    await delay(90);
    await same('shift-back-mid-chart-'+i,13,i,()=>key('Shift+ArrowRight'));
  }
  await same('reset-note',13,1,()=>key('r'));
  await p.emulateMedia({media:'print'});
  await p.waitForFunction(()=>!document.querySelector('[data-pending],[data-current],[data-question]'));
  const sheets = await p.locator('article .scene:visible').allInnerTexts();
  assert.equal(sheets.length,16);
  assert(sheets[12].includes('모임 조건') && sheets[7].includes('선택 기준'));
  const pdf = await p.pdf({printBackground:true,preferCSSPageSize:true});
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length;
  report.print = {pages,sha256:hash(pdf)};
  save('print.pdf',pdf);
  check('print',()=>assert.equal(pages,16));
  await same('print-return',13,1,()=>p.emulateMedia({media:'screen'}));

  await p.emulateMedia({reducedMotion:'reduce'});
  await open(1);
  report.reduced=[];
  for(let n=1;n<=16;n++) {
    if(n>1) await key('ArrowRight');
    await p.waitForFunction(n=>practice.state()[0]===n,n);
    assert.equal(await p.evaluate(()=>document.getAnimations().length),0);
    assert.equal(await p.locator('[data-pending],[data-current],[data-question]').count(),0);
    const last = cues.filter(c=>c[0]===n).length;
    const image = hash(await p.screenshot());
    report.reduced.push({n,image});
    check('reduced '+n,()=>assert.equal(image,digest(path.join(out,target(n,last)+'.png'))));
  }
  await p.emulateMedia({reducedMotion:'no-preference'});
  await quick(p,open,key);
}

// Multiple trusted key presses can arrive before a pending hashchange.
// Keep a deterministic same-task control as well as the real key presses.
async function quick(p,open,key) {
  report.bursts=[];
  for (const mode of ['same-task','native']) {
    for (const step of [1,2]) {
      const outcomes=[];
      for (let j=0;j<(mode==='native'?6:1);j++) {
        await open(13);
        if(step===2) await key('2');
        if (mode==='same-task') {
          await p.evaluate(()=>{
            for(const direction of ['ArrowLeft','ArrowRight']) document.body.dispatchEvent(new KeyboardEvent('keydown',
              {key:direction,bubbles:true,cancelable:true,shiftKey:direction==='ArrowLeft'}));
          });
        } else {
          await key('Shift+ArrowLeft');
          await key('ArrowRight');
        }
        await delay(110);
        outcomes.push(await p.evaluate(()=>practice.state()));
      }
      report.bursts.push({mode,step,outcomes});
      check('rapid '+mode+' '+step,()=>assert.deepEqual(outcomes,outcomes.map(()=>[13,step])));
    }
  }
  await p.setViewportSize({width:844,height:390});
  report.touch=[];
  for(const ms of [600,250]) {
    await open(8);
    await p.evaluate(()=>{
      window.taps=[];
      addEventListener('click',e=>{if(e.isTrusted) taps.push([e.timeStamp,e.detail,e.pointerType]);},true);
    });
    const states=[];
    for(let j=0;j<4;j++) {
      await p.touchscreen.tap(440,180);
      await delay(ms);
      states.push(await p.evaluate(()=>practice.state()));
    }
    report.touch.push({ms,states,events:await p.evaluate(()=>taps)});
    check('tap '+ms,()=>assert.deepEqual(states,[[8,2],[8,3],[9,1],[10,1]]));
  }
}
