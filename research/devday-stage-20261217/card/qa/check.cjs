'use strict';
// This audit checks one frozen manuscript. It is not a renderer or a rule for future decks.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const {resolve,join} = require('node:path');
const {pathToFileURL,fileURLToPath} = require('node:url');
const {chromium} = require('../../../../tools/design-qa/node_modules/playwright-core');
const md = require('markdown-it')();
const out = resolve(process.argv[2] || 'output/wiki-order/preview/postcard');
const linkPage = process.argv[3];
const src = file => resolve(__dirname, '..', file);
const read = file => fs.readFileSync(file,'utf8');
const load = file => JSON.parse(read(src(file)));
const hash = data => createHash('sha256').update(data).digest('hex');
const digest = file => hash(fs.readFileSync(file));
const deck = join(out, 'deck.html');
const show = load('show.json'), cues = load('cues.json'), receipt = read(src('receipt.md'));
const parts = read(src('slides.md')).trim().split('\n---\n').map(t=>t.trim());
const blocks = parts.map(part=>md.parse(part,{}).filter(t=>['inline','fence'].includes(t.type))
  .map(t=>t.children?.map(i=>i.type==='hardbreak'?'\n':i.content).join('') ?? t.content));
const report = {inputs:{}, errors:[], runs:[]};
const sum = xs=>xs.reduce((a,b)=>a+b,0);

function verifyInputs() {
  for (const name of ['freeze','card']) {
    const lines=read(src('../'+(name==='freeze'?'polish.sha256':'card.txt'))).trim().split('\n');
    if (name==='card') lines.shift();
    for (const line of lines) {
      const [h,file] = line.split('  ');
      assert.equal(digest(file),h,file);
    }
    report.inputs[name]=lines.length;
  }
  assert.equal(parts.length,20);
  assert.equal(digest(deck),show.deck);
  assert.equal(digest(src('../release/Postcard.html')),show.deck);
  assert.equal(digest(join(out,'custom.md')),show.source);
  for (const n of [11,12]) assert.equal(digest(join(out,'custom-'+n+'.excalidraw')), digest(src('custom-'+n+'.excalidraw')));
  assert.equal(digest(src('film.mp4')),show.film.sha256);
  assert.equal(show.film.seconds,sum(cues.map(c=>c[2])));
  assert.deepEqual(show.stops.map(s=>[s.n,s.i,s.seconds,s.line]),cues);
  assert.deepEqual([show.source,show.plan,show.timing],['slides.md','talk.json','cues.json'].map(f=>digest(src(f))));
  Object.assign(report.inputs,{deck:show.deck,manuscript:show.source,receipt:hash(receipt),show:digest(src('show.json')),
    freezeList:digest(src('../polish.sha256')),cardList:digest(src('../card.txt'))});
  assert.equal(report.inputs.freeze,146);
  assert.equal(report.inputs.card,6);
  assert.deepEqual(load('devday.json').process,[1,2,3]);
  assert.ok(receipt.includes('가상 배달 대장 · 둘째 주 7월 8일 · 강변에서 쓴 엽서 여섯 장 중 한 장'));
  assert.ok(receipt.includes('보관증의 수령일과 대장을 대조한 다음 나 칸에서 엽서를 꺼냈다.'));
  assert.ok(receipt.includes('보관증에 적힌 32번과 엽서 뒷면의 32번을 맞춰 보고 엽서를 건넸다.'));
  assert.equal(blocks[16][1],blocks[3][1].split('\n').at(-1));
  assert.ok(blocks[15][2].includes('[수령 원문](receipt.md)'));
  assert.equal(blocks[5][1],'가상 운영 일지 · 한 건에 엽서 한 장');
  const materials=record=>record.stops.filter(s=>[6,7,9,14,15].includes(s.n)).map(s=>s.kind);
  const previous=load('../encore/show.json');
  report.before={deck:previous.deck,materials:materials(previous),process:load('../encore/devday.json').process};
  assert.deepEqual(report.before.materials,['document','document','share','document','document']);
  assert.deepEqual(report.before.process,[2,1,3]);
  report.materials=materials(show);
  assert.deepEqual(report.materials,['metric','magnitude','share','trend','magnitude']);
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
  if(n===6) state.metric=values('.measure,.figure');
  if(n===7||n===15) {
    state.axis=values('.axis-name');
    state.ticks=values('.ticks span');
    state.bars=rows('.bar');
    state.heights=shown('.bar').map(e=>e.getBoundingClientRect().height/e.parentElement.getBoundingClientRect().height);
  }
  if(n===9) {
    state.shares=rows('.piece');
    state.widths=shown('.piece').map(e=>e.getBoundingClientRect().width/e.parentElement.getBoundingClientRect().width);
  }
  if(n===14) {
    state.axis=values('.axis-name,.bound');
    state.samples=rows('.sample');
    state.points=Array.from(s.querySelector('polyline').points,p=>[p.x,p.y]);
  }
  if(n===8||n===18) state.pair=rows('section');
  if(n===11||n===12) {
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
  if([3,4,5,10,17,19].includes(n)) eq(s.paragraphs,b.slice(1).map(p=>p.replaceAll('\n','')));
  if([6,7,8,9,12,13,14,15].includes(n)) eq(s.paragraphs[0],b[1]);
  if(n===6) {eq(s.metric,['80건','접수']);run.count=80;}
  if([7,15].includes(n)) {
    eq(s.axis,[b[3]+' (건)']);
    const numbers=s.bars.map(([label,value],j)=>{
      eq([label,value],b.slice(4+j*2,6+j*2));
      assert.ok(value.endsWith('건'));
      assert.ok(Math.abs(s.heights[j]*parseInt(s.ticks.at(-1))-parseInt(value))<.01);
      return parseInt(value);
    });
    if(n===7) {eq(sum(numbers),run.count);run.locations=numbers;}
    else {
      eq(numbers,[6,4,2]);
      eq(sum(numbers),run.weekly[1]);
      run.week2Locations=numbers;
    }
  }
  if(n===9) {
    eq(s.shares,[['60%','집으로 배달'],['40%','직접 수령']]);
    run.delivery=s.widths.map(w=>Math.round(w*run.count));
    eq(run.delivery,[48,32]);
    s.widths.forEach((w,j)=>assert.ok(Math.abs(w-parseInt(s.shares[j][0])/100)<.0001));
    eq(sum(run.delivery),run.count);
  }
  if(n===13) {
    eq(s.rows,[0,1,2,3].map(j=>b.slice(2+j*3,3+j*3+i)));
    if(i===2) {
      eq(s.rows.slice(1),[['접수 번호','31번','32번'],['수령일','7월 8일','7월 8일'],['보관 칸','가','나']]);
      run.register=s.rows;
    }
  }
  if(n===8||n===18) {
    const offset=n===18?1:2;
    eq(s.pair,[offset,offset+2].map(j=>[b[j],b[j+1].replaceAll('\n','')]));
  }
  if(n===11||n===12) {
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
    } else {
      eq(connections,['대조 → 찾기','찾기 → 확인']);
      eq(s.alt,'대조 · 수령일 보기 → 찾기 · 보관 칸 열기 → 확인 · 번호 맞추기');
      run.process=s.nodes;
    }
  }
  if(n===14) {
    eq(s.axis,['수령 (건)','12','0']);
    eq(s.samples,[0,1,2,3].map(j=>b.slice(4+j*2,6+j*2)));
    run.weekly=s.samples.map(row=>parseInt(row[1]));
    for (const [j,[x,y]] of s.points.entries()) {
      assert.ok(Math.abs(x/1000-j/3)<.0001 && Math.abs((1-y/240)*12-run.weekly[j])<.0001);
    }
    eq(s.points.length,4);
    eq(sum(run.weekly),run.delivery[1]);eq(run.weekly,[5,12,7,8]);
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
          assert.match(tree,/어떤 엽서를 건넸을까/);
          assert.doesNotMatch(tree,/나 칸|32번|번호를 맞춰|수령 원문|receipt\.md/);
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
      const a=p.locator('a[href="receipt.md"]');
      assert.ok(await a.isVisible());
      const label=await a.textContent();
      assert.equal(label,'수령 원문');
      assert.equal(digest(fileURLToPath(await p.locator('a[href="Postcard.html"][download]').evaluate(el=>el.href))),show.deck);
      assert.equal(digest(fileURLToPath(await p.locator('a[href="postcard.md"][download]').evaluate(el=>el.href))),show.source);
      assert.equal(digest(fileURLToPath(await p.locator('a[href="postcard.mp4"]').evaluate(el=>el.href))),show.film.sha256);
      assert.equal(digest(fileURLToPath(await a.evaluate(el=>el.href))),hash(receipt));
      await a.click();
      await p.waitForURL('**/receipt.md');
      assert.equal((await p.locator('body').innerText()).trim(),receipt.trim());
      report.sourceLink={label,destination:'receipt.md',sha256:hash(receipt)};
    }
    assert.deepEqual(report.errors,[]);
    assert.equal(digest(deck),show.deck);
    console.log(JSON.stringify(report,null,2));
  } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
