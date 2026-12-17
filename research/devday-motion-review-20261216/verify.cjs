'use strict';
// Run from the repository root. This repeats the static capture before exercising the presenter.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createHash } = require('node:crypto');
const { chromium } = require('../../tools/design-qa/node_modules/playwright-core');
const legacy = require('../../examples/devday-markdown/2026/presenter/build.cjs');
const { validate } = legacy;
const stage = process.argv.includes('--stage');
const { build, make } = stage ? require('../../examples/devday-markdown/2026/presenter/stage/build.cjs') : legacy;
const { run } = require('../../tools/design-qa/cli.cjs');
const root = 'examples/devday-markdown/';
const source = root + 'llm-wiki/slides.md', plan = root + 'llm-wiki/talk.json';
const out = stage ? 'output/wiki-order/preview/wiki-stage' : 'output/wiki-order/preview/llm-wiki-motion', qa = out + '/qa';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const check = {source,style:'devday-2026',out:stage ? 'output/wiki-interaction/stage' : 'output/wiki-interaction/base'};
const builds = {5:2,8:3,13:2};

async function inspect(p, base, report) {
  const url = pathToFileURL(out + '/deck.html').href;
  const key = k => p.keyboard.press(k);
  const wait = (n,mode='stage') => p.waitForFunction(([n,m]) =>
    document.body.dataset.view === m && +document.querySelector('article:not([hidden])').dataset.number === n, [n,mode]);
  const open = async (n,mode='stage') => {
    await p.goto(url + '#custom/' + n + '/' + mode);
    await wait(n,mode);
    await p.evaluate(async () => {await document.fonts.ready;});
  };
  const settle = async () => {
    await p.evaluate(async () => {
      await Promise.allSettled(document.getAnimations().map(a => a.finished));
      await new Promise(requestAnimationFrame);
    });
    await p.waitForFunction(() => !document.querySelector('.scene[style*="will-change"]'));
  };
  const cue = async (n,i) => {
    await wait(n);
    const count = await p.locator('.cue-count').textContent();
    assert.equal(count, i ? i + ' / ' + builds[n] + ' 단계' : '', n + '장');
  };
  const capture = async name => {
    const sha = hash(await p.screenshot({path:qa + '/' + name + '.png'}));
    report.images[name] = sha;
    return sha;
  };
  const focus = async () => {
    if (!await p.evaluate(() => document.body.classList.contains('focus-view'))) await key('f');
  };
  for (const [width,height,mode] of base.profile.screens) {
    await p.setViewportSize({width,height});
    await open(1,mode);
    const stage = mode === 'stage';
    if (stage) await focus();
    const track = [];
    for (let n = 1; n <= 16; n++) {
      const total = stage && builds[n] || 1;
      for (let i = 1; i <= total; i++) {
        if (n !== 1 || i !== 1) await key('ArrowRight');
        await wait(n,mode);
        if (stage) await cue(n, total > 1 ? i : 0);
        await settle();
        const name = width + '-' + n + '-' + i;
        const sha = stage && [5,8,10,12,13,14].includes(n) ? await capture(name) :
          hash(await p.screenshot({fullPage:!stage}));
        track.push({n,i,sha});
        if (i === total) {
          const ref = base.shots.find(s => s.n === n && s.mode === mode && s.width === width);
          assert.equal(sha, ref.image.sha256, '완성 화면 ' + name);
          report.identical++;
        } else assert.notEqual(sha, base.shots.find(s => s.n === n && s.width === width).image.sha256);
      }
    }
    if (stage) {
      assert.equal(track.length, 20);
      for (const {n,i,sha} of track.slice(0,-1).reverse()) {
        await key('ArrowLeft');
        await wait(n);
        await settle();
        assert.equal(hash(await p.screenshot()), sha, '되돌리기 ' + [width,n,i]);
        report.reverse++;
      }
    }
    console.log(width, mode, track.length);
  }

  await p.setViewportSize({width:1280,height:720});
  await open(8);
  await focus();
  const same = async (n,i) => {
    await cue(n,i);
    await settle();
    assert.equal(hash(await p.screenshot()), report.images['1280-' + n + '-' + i], n+'장 '+i+'단계 복귀');
    report.restore++;
  };
  await key('ArrowRight');
  await same(8,2);
  await key('a');
  await cue(8,0);
  await settle();
  await key('a');
  await same(8,2);
  for (const mode of ['read','source','board']) {
    await key('f');
    await p.locator('[data-mode='+mode+']').click();
    await p.waitForFunction(m => document.body.dataset.view === m, mode);
    assert.equal(await p.locator('[data-pending],[data-current]').count(),0);
    await p.locator('[data-mode=stage]').click();
    await wait(8);
    await focus();
    await same(8,2);
  }
  await p.reload();
  await wait(8);
  await focus();
  await same(8,2);
  await key('1');
  await same(8,1);
  await key('3');
  await same(8,3);
  await key('r');
  await same(8,1);
  await open(13);
  for (const i of [1,2]) {
    if (i === 2) await p.mouse.click(610,335);
    await same(13,i);
    await key('Shift+ArrowLeft');
    await wait(12);
    await key('ArrowRight');
    await same(13,i);
  }
  await key('ArrowLeft');
  await same(13,1);
  await key('ArrowLeft');
  await wait(12);
  await key('ArrowRight');
  await same(13,1);
  await p.emulateMedia({media:'print'});
  await p.waitForFunction(() => !document.querySelector('[data-pending],[data-question]'));
  await p.emulateMedia({media:'screen'});
  await p.waitForFunction(() => !!document.querySelector('[data-question]'));
  await same(13,1);

  // Measure on a shared clock, including delays. A final-looking intermediate
  // result isn't sufficient if a line, label or value is missing in flight.
  for (const [n,i,ms] of [[8,2,110],[8,3,250],[10,1,185],[12,1,0],[12,1,155],[14,1,0],[14,1,220]]) {
    await open(n);
    const data = await p.evaluate(({i,ms}) => {
      document.querySelector('.cue-replay').click();
      for (let j = 1; j < i; j++) document.querySelector('.next').click();
      const effects = document.getAnimations();
      for (const a of effects) {a.pause(); a.currentTime = ms;}
      const slide = document.querySelector('article:not([hidden]) .scene');
      const list = s => Array.from(slide.querySelectorAll(s));
      const visible = e => e.checkVisibility({visibilityProperty:true,opacityProperty:true});
      return {
        effects:effects.length,
        active:list('g[data-current]').map(g => g.dataset.nodeId),
        links:list('path[data-edge-id]').filter(visible).map(line => {
          const label = line.nextElementSibling;
          return [line.dataset.edgeId,getComputedStyle(line).strokeDasharray,getComputedStyle(line).opacity,
            label?.textContent,getComputedStyle(label || line).opacity];
        }),
        bars:list('.bar').map(bar => [bar.getBoundingClientRect().height, getComputedStyle(bar).clipPath,
          visible(bar.querySelector('.value')),bar.querySelector('.value').textContent]),
        nodes:list('[data-node-id] text[data-observe-id^=main-]').filter(visible).length,
        details:list('[data-node-id] text[data-observe-id^=detail-]').filter(visible).length,
        sections:list('section').filter(visible).length
      };
    }, {i,ms});
    assert(data.effects > 0);
    if (n === 8) {
      assert.equal(data.links.length,i);
      for (const [,dash,opacity,,label] of data.links) {
        assert.equal(dash,'none');
        assert.equal(opacity,label);
      }
      if (i === 2) {
        assert.deepEqual(data.active,['source','plan']);
        assert.deepEqual(data.links.map(link=>link[3]),['개념의 근거','읽을 메모']);
      }
    }
    if (n === 10) assert.equal(data.sections,2);
    if (n === 12) {
      assert.deepEqual(data.bars.map(b=>b[3]),['2분','4분','5분','4분']);
      for (const [height,clip,visible,value] of data.bars) {
        assert(visible && clip === 'none');
        assert(Math.abs(height - data.bars[0][0]*parseInt(value)/2)<1);
      }
    }
    if (n === 14) assert.deepEqual([data.nodes,data.details,data.links.length],ms ? [3,3,2] : [3,0,0]);
    await capture('mid-'+n+'-'+i+'-'+ms);
    await p.evaluate(() => document.getAnimations().forEach(a => a.finish()));
  }
  await p.emulateMedia({reducedMotion:'reduce'});
  await open(1);
  for (let n = 1; n <= 16; n++) {
    if (n > 1) await key('ArrowRight');
    await wait(n);
    await settle();
    assert.equal(await p.locator('[data-pending],[data-question],[data-current]').count(),0);
    assert.equal(hash(await p.screenshot()),base.shots.find(s=>s.width===1280 && s.n===n).image.sha256);
    report.reduced++;
  }
}
async function main() {
  assert.throws(()=>validate({advance:['graph'],explain:['graph']}));
  assert.throws(()=>validate({explain:['process']}));
  const base = await run({...check,check:process.argv.includes('--reuse')},make);
  assert.equal(base.findings.length,0);
  assert.equal(base.shots.length,64);
  build(path.resolve(out),path.resolve(source),plan);
  fs.mkdirSync(qa,{recursive:true});
  const files = ['DESIGN.md',source,plan,out+'/index.html',out+'/deck.html',
    ...['build.cjs','presenter.js','presenter.css'].map(n=>root+'2026/presenter/'+n)];
  if (stage) for (const name of ['build.cjs','direction.js','layout.css'])
    files.push(root+'2026/presenter/stage/'+name);
  const browser = await chromium.launch();
  const report = {browser:browser.version(),baseline:base.revision,
    files:Object.fromEntries(files.map(f=>[f,hash(fs.readFileSync(f))])),images:{},identical:0,reverse:0,restore:0,reduced:0};
  const errors = [];
  try {
    const p = await browser.newPage({offline:true,serviceWorkers:'block'});
    p.setDefaultTimeout(5500);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if (/^https?:/.test(r.url())) errors.push(r.url());});
    await inspect(p,base,report);
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
  fs.writeFileSync(qa+'/report.json', JSON.stringify(report,null,2)+'\n');
  console.log(report.identical,report.reverse,report.restore,report.reduced);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
