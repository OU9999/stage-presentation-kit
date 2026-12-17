'use strict';
// This audit checks one frozen manuscript. It is not a renderer or a rule for future decks.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const {resolve,join} = require('node:path');
const {pathToFileURL,fileURLToPath} = require('node:url');
const {chromium} = require('../../../../tools/design-qa/node_modules/playwright-core');
const md = require('markdown-it')();
const out = resolve(process.argv[2] || 'output/wiki-order/preview/transfer');
const linkPage = process.argv[3];
const src = file => resolve(__dirname, '..', file);
const read = file => fs.readFileSync(file,'utf8');
const load = file => JSON.parse(read(src(file)));
const hash = data => createHash('sha256').update(data).digest('hex');
const digest = file => hash(fs.readFileSync(file));
const deck = join(out, 'deck.html');
const show = load('show.json'), cues = load('cues.json'), walk = read(src('walk.md'));
const parts = read(src('slides.md')).trim().split('\n---\n').map(t=>t.trim());
const blocks = parts.map(part=>md.parse(part,{}).filter(t=>['inline','fence'].includes(t.type))
  .map(t=>t.children?.map(i=>i.type==='hardbreak'?'\n':i.content).join('') ?? t.content));
const report = {inputs:{}, errors:[], runs:[]};
const sum = xs=>xs.reduce((a,b)=>a+b,0);

function verifyInputs() {
  for (const name of ['freeze','transfer']) {
    const lines=read(src('../'+(name==='freeze'?'freeze.sha256':'transfer.txt'))).trim().split('\n');
    if (name==='transfer') lines.shift();
    for (const line of lines) {
      const [h,file] = line.split('  ');
      assert.equal(digest(file),h,file);
    }
    report.inputs[name]=lines.length;
  }
  assert.equal(parts.length,20);
  assert.equal(digest(deck),show.deck);
  assert.equal(digest(src('../release/Saebom.html')),show.deck);
  assert.equal(digest(join(out,'custom.md')),show.source);
  for (const n of [11,13]) assert.equal(digest(join(out,'custom-'+n+'.excalidraw')), digest(src('custom-'+n+'.excalidraw')));
  assert.equal(digest(src('film.mp4')),show.film.sha256);
  assert.equal(show.film.seconds,sum(cues.map(c=>c[2])));
  assert.deepEqual(show.stops.map(s=>[s.n,s.i,s.seconds,s.line]),cues);
  assert.deepEqual([show.source,show.plan,show.timing],['slides.md','talk.json','cues.json'].map(f=>digest(src(f))));
  Object.assign(report.inputs,{deck:show.deck,manuscript:show.source,walk:hash(walk),show:digest(src('show.json')),
    freezeList:digest(src('../freeze.sha256')),transferList:digest(src('../transfer.txt'))});
  assert.ok(walk.includes('가상 사례 · 마지막 주 참가자 한 명'));
  assert.ok(walk.includes(blocks[17][1].replaceAll('\n',' ')));
  assert.ok(walk.includes('핀 옆에 가게 이름이 보이지 않았어요. 맞은편 가게를 먼저 눌렀어요.'));
  assert.ok(walk.includes('두 번째에 두부 가게를 찾았어요.'));
  assert.equal(blocks[13][0],'산책을 마치기까지');
}

function measure() {
  const a=document.querySelector('article:not([hidden])'), s=a.querySelector('.scene');
  const all=(sel,root=s)=>Array.from(root.querySelectorAll(sel));
  const visible=e=>e.checkVisibility({visibilityProperty:true,opacityProperty:true});
  const shown=sel=>all(sel).filter(visible);
  const text=e=>e.textContent;
  const values=sel=>shown(sel).map(text);
  const rows=sel=>shown(sel).map(e=>Array.from(e.children).filter(visible).map(text));
  const n=+a.dataset.number, i=parseInt(document.querySelector('.cue-count').textContent)||1;
  const state={n,i,kind:a.dataset.kind,head:values('h1'),paragraphs:values('p'),rows:rows('tr')};
  if(n===1) state.cover=values('.bill > div');
  if(n===5) state.metric=values('.measure,.figure');
  if(n===6||n===15) {
    state.axis=values('.axis-name');
    state.ticks=values('.ticks span');
    state.bars=rows('.bar');
    state.heights=shown('.bar').map(e=>e.getBoundingClientRect().height/e.parentElement.getBoundingClientRect().height);
  }
  if(n===7) {
    state.shares=rows('.piece');
    state.widths=shown('.piece').map(e=>e.getBoundingClientRect().width/e.parentElement.getBoundingClientRect().width);
  }
  if(n===14) {
    state.axis=values('.axis-name,.bound');
    state.samples=rows('.sample');
    state.points=Array.from(s.querySelector('polyline').points,p=>[p.x,p.y]);
  }
  if(n===10||n===17) state.pair=rows('section');
  if(n===11||n===13) {
    const nodes=shown('g[data-node-id]');
    state.nodes=nodes.map(e=>all('text',e).filter(visible).map(text));
    state.edges=shown('path[data-edge-id]').map(e=>{
      const {from,to,edgeId}=e.dataset;
      const circles=[from,to].map(id=>nodes.find(g=>g.dataset.nodeId===id).querySelector('ellipse'));
      const [start,end]=circles.map(c=>[c.cx.baseVal.value,c.cy.baseVal.value,c.rx.baseVal.value]);
      const [x,y,r]=start,[u,v,t]=end;
      const [p,q]=[e.getPointAtLength(0),e.getPointAtLength(n===11?e.getTotalLength():u-t-x-r)];
      const gaps=[Math.hypot(p.x-x,p.y-y),Math.hypot(q.x-u,q.y-v)].map((d,j)=>Math.abs(d-(n===11?0:[r,t][j])));
      const label=e.nextElementSibling;
      return {edgeId,from,to,gaps,label:n===11&&visible(label)?text(label):null,
        subpaths:e.getAttribute('d').split('M').length-1,markers:[getComputedStyle(e).markerStart,getComputedStyle(e).markerEnd]};
    });
    state.alt=s.querySelector('desc').textContent;
  }
  if(n===16) {
    state.note=values('code > span').join('');
    state.activeLinks=all('a',a).filter(e=>!e.download).length;
  }
  return state;
}

function verify(s, run) {
  const {n,i}=s, b=blocks[n-1];
  const eq=(x,y)=>assert.deepEqual(x,y,'slide '+n+' step '+i+' '+JSON.stringify(x)+' ≠ '+JSON.stringify(y));
  if(n===1) eq(s.cover,b.join('\n').split('\n'));
  else eq(s.head,[b[0]]);
  if([3,4,8,12,18,19].includes(n)) eq(s.paragraphs,b.slice(1).map(p=>p.replaceAll('\n','')));
  if([5,6,7,9,13,14,15,17].includes(n)) eq(s.paragraphs[0],b[1]);
  if(n===5) {eq(s.metric,['40건','녹음']);run.count=40;}
  if([6,15].includes(n)) {
    const unit=n===6?'건':'초';
    eq(s.axis,[b[3]+' ('+unit+')']);
    const numbers=s.bars.map(([label,value],j)=>{
      eq([label,value],b.slice(4+j*2,6+j*2));
      assert.ok(value.endsWith(unit));
      assert.ok(Math.abs(s.heights[j]*parseInt(s.ticks.at(-1))-parseInt(value))<.01);
      return parseInt(value);
    });
    if(n===6) {eq(sum(numbers),run.count);run.locations=numbers;}
    else {
      eq(numbers,Array.from(walk.matchAll(/(\d+)초/g),m=>+m[1]));
      eq(sum(numbers),48);run.seconds=numbers;
    }
  }
  if(n===7) {
    eq(s.shares,[['75%','설명 있음'],['25%','설명 없음']]);
    eq(s.widths,[.75,.25]);
    run.explanations=s.widths.map(w=>w*run.count);eq(sum(run.explanations),40);
  }
  if(n===9) eq(s.rows,[0,1,2,3].map(j=>b.slice(2+j*3,3+j*3+i)));
  if(n===10||n===17) {
    const offset=n===10?1:2;
    eq(s.pair,[offset,offset+2].map(j=>[b[j],b[j+1].replaceAll('\n','')]));
  }
  if(n===11||n===13) {
    const graph=n===11, data=load('custom-'+n+'.excalidraw').elements;
    const nodes=graph?['source','concepts','plan']:['node-0','node-1','node-2'];
    eq(s.nodes,nodes.map((_,j)=>graph?b.slice(3+j*2,5+j*2):[String(j+1),...b.slice(4+j*2,6+j*2)]));
    eq(s.edges.length,graph?i:2);
    const connections=s.edges.map(edge=>{
      const {from,to,label,edgeId,gaps}=edge;
      const original=data.find(e=>e.id===edgeId);
      eq([original.startBinding.elementId,original.endBinding.elementId],[from,to]);
      eq([original.startArrowhead,original.endArrowhead],[null,graph?null:'arrow']);
      eq(edge.subpaths,graph?1:2);eq(edge.markers,['none','none']);
      assert.ok(gaps.every(d=>d<.01));
      const [a,c]=[from,to].map(id=>s.nodes[nodes.indexOf(id)][graph?0:1]);
      return graph?a+' ↔ '+c+' · '+label:a+' → '+c;
    });
    if(graph) {
      const expected=[11,13,15].map(j=>b[j]+' · '+b[j+1]);
      eq(s.alt,expected.join('. '));eq(connections.sort(),expected.slice(0,i).sort());
      run.relations??=[];
      run.relations.push(...connections.filter(pair=>!run.relations.includes(pair)));
    } else {eq(connections,['듣기 → 찾기','찾기 → 읽기']);run.process=s.nodes;}
  }
  if(n===14) {
    eq(s.axis,['소요 시간 (초)','90','0']);
    eq(s.samples,[0,1,2,3].map(j=>b.slice(4+j*2,6+j*2)));
    run.medians=s.samples.map(row=>parseInt(row[1]));
    for (const [j,[x,y]] of s.points.entries()) {
      assert.ok(Math.abs(x/1000-j/3)<.0001 && Math.abs((1-y/240)*90-run.medians[j])<.0001);
    }
    eq(s.points.length,4);
  }
  if(n===16) {
    eq(s.activeLinks,0);
    eq(s.note,i===1?b[2].split('\n')[0]:b[2]);
    eq(s.paragraphs,i===1?[]:[b[1]]);
  }
}

async function runCheck(browser, width, height, mode) {
  const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,offline:true,serviceWorkers:'block'});
  p.setDefaultTimeout(5500);
  p.on('pageerror',e=>report.errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url())) report.errors.push(r.url());});
  const run={width,height,mode,checked:0};
  const stable=async n=>{
    await p.waitForFunction(([x,m])=>document.body.dataset.view===m &&
      +document.querySelector('article:not([hidden])').dataset.number===x,[n,mode]);
    await p.evaluate(async()=>{
      await document.fonts.ready;
      await Promise.allSettled(document.getAnimations().map(a=>a.finished));
      await new Promise(requestAnimationFrame);
    });
    await p.waitForFunction(()=>!document.querySelector('.scene[style*="will-change"]'));
  };
  const key=k=>p.keyboard.press(k);
  await p.goto(pathToFileURL(deck).href+'#custom/1/'+mode);
  assert.deepEqual(await p.locator('#presentation-plan').evaluate(e=>JSON.parse(e.textContent)),load('talk.json'));
  if(mode==='stage') {
    await key('f');
    run.returned=[];
    for (const [j,[n,i]] of cues.entries()) {
      if(j) await key('ArrowRight');
      await stable(n);
      const s=await p.evaluate(measure);
      assert.deepEqual([s.n,s.i,s.kind],[n,i,show.stops[j].kind]);
      verify(s,run);
      const shot=hash(await p.screenshot());
      if(width===1280) assert.equal(shot,show.stops[j].image,'show '+n+'-'+i);
      if((n===11||n===16)&&i===1) {
        const tree=await p.locator('article:not([hidden]) .scene').ariaSnapshot();
        if(n===11) run.firstGraphAccessibleNameIncludesAll=tree.includes(s.alt);
        else {
          assert.match(tree,/왜 핀을 두 번 눌렀을까/);
          assert.doesNotMatch(tree,/맞은편|가게 이름|두부 가게|산책 기록|walk\.md/);
        }
      }
      if(n===16) {
        await key('Shift+ArrowLeft');await stable(15);
        verify(await p.evaluate(measure),run);
        await key('ArrowRight');await stable(16);
        assert.deepEqual(await p.evaluate(measure),s);
        assert.equal(hash(await p.screenshot()),shot);
        run.returned.push(i);
      }
      run.checked++;
    }
  } else {
    for (const [j,part] of parts.entries()) {
      if(j) await key('ArrowRight');
      await stable(j+1);
      const a=p.locator('article:not([hidden])');
      if(mode==='read') {
        const actual=await a.locator('.reading :is(h1,h2,p,td,th,code)').evaluateAll(items=>items.map(el=>{
          if(!el.checkVisibility({visibilityProperty:true,opacityProperty:true})) return null;
          const clone=el.cloneNode(true);
          clone.querySelectorAll('br').forEach(br=>br.replaceWith('\n'));
          return clone.textContent;
        }));
        assert.deepEqual(actual,blocks[j],'read '+width+' slide '+(j+1));
      } else {
        assert.equal(await a.locator('.source pre').textContent(),part);
        const href=await a.locator('.source a[download="custom.md"]').getAttribute('href');
        assert.equal(hash(Buffer.from(href.split(',')[1],'base64')),show.source);
      }
      run.checked++;
    }
  }
  report.runs.push(run);
  await p.close();
}

async function main() {
  verifyInputs();
  const browser=await chromium.launch({args:['--disable-threaded-animation']});
  report.browser=browser.version();
  try {
    await Promise.all([[1280,720,'stage'],[1920,1080,'stage'],[390,844,'read'],[1440,1000,'read'],[1440,1000,'source']]
      .map(args=>runCheck(browser,...args)));
    report.runs.sort((a,b)=>a.width-b.width||a.mode.localeCompare(b.mode));
    if(linkPage) {
      const p=await browser.newPage({offline:true,serviceWorkers:'block'});
      p.on('request',r=>{if(/^https?:/.test(r.url())) report.errors.push(r.url());});
      p.setDefaultTimeout(5000);
      await p.goto(pathToFileURL(linkPage).href);
      const a=p.locator('a[href="walk.md"]');
      assert.ok(await a.isVisible());
      const label=await a.textContent();
      assert.equal(label,'산책 기록');
      assert.equal(digest(fileURLToPath(await p.locator('a[href="Saebom.html"][download]').evaluate(el=>el.href))),show.deck);
      assert.equal(digest(fileURLToPath(await a.evaluate(el=>el.href))),hash(walk));
      await a.click();
      await p.waitForURL('**/walk.md');
      assert.equal((await p.locator('body').innerText()).trim(),walk.trim());
      report.sourceLink={label,destination:'walk.md',sha256:hash(walk)};
    }
    assert.deepEqual(report.errors,[]);
    assert.equal(digest(deck),show.deck);
    console.log(JSON.stringify(report,null,2));
  } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
