'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { chromium } = require('../../tools/design-qa/node_modules/playwright-core');
const { run } = require('../../tools/design-qa/cli.cjs');
const { build, validate } = require('../../examples/devday-markdown/2026/presenter/build.cjs');

process.chdir(path.join(__dirname, '../..'));
const root = 'examples/devday-markdown';
const source = root + '/llm-wiki/slides.md';
const out = 'output/wiki-order/preview/llm-wiki-live';
const evidence = out + '/qa';
const hash = b => createHash('sha256').update(b).digest('hex');
const digest = name => hash(fs.readFileSync(name));
const steps = { 5:2, 8:3, 10:2, 12:3, 14:3 };
function inspect() {
  const slide = document.querySelector('article:not([hidden])');
  const items = s => Array.from(slide.querySelectorAll('.scene ' + s));
  const visible = s => items(s).filter(x => x.checkVisibility({visibilityProperty:true,opacityProperty:true})).length;
  return {
    cue: document.querySelector('.cue-count').textContent,
    scheduled: document.getAnimations().length,
    incomplete: document.querySelectorAll('[data-pending],[data-unaccented]').length,
    cells: visible('tr > :nth-child(3)'), sections: visible('section'),
    nodes: visible('[data-node-id]'), edges: visible('path[data-edge-id]'),
    names: visible('text[data-observe-id^="link-name-"]'),
    categories: visible('.bar .label'), values: visible('.bar .value'),
    accented: visible('.bar.focus:not([data-unaccented])'),
    geometry: items(':is(h1,th,td,section,.ticks,.label,.value,[data-edge-id],[data-node-id],text)').map(el => {
      const r = el.getBoundingClientRect();
      return [r.x, r.y, r.width, r.height];
    })
  };
}
async function verify(p, base, result) {
  const file = pathToFileURL(out + '/deck.html').href;
  const press = key => p.keyboard.press(key);
  const wait = n => p.waitForFunction(n => +document.querySelector('article:not([hidden])').dataset.number === n, n);
  async function open(n, mode = 'stage') {
    await p.goto(file + '#custom/' + n + '/' + mode);
    if (mode !== 'board') await wait(n);
    await p.waitForFunction(m => document.body.dataset.view === m, mode);
    await p.evaluate(async () => { await document.fonts.ready; });
  }
  async function settle() {
    await p.evaluate(async () => {
      await Promise.allSettled(document.getAnimations().map(a => a.finished));
      await new Promise(requestAnimationFrame);
    });
    await p.waitForFunction(() => !document.querySelector('.scene[style*="will-change"]'));
  }
  for (const [width, height, mode] of base.profile.screens) {
    await p.setViewportSize({ width, height });
    await open(1, mode);
    const stage = mode === 'stage';
    if (stage && !await p.evaluate(() => document.body.classList.contains('focus-view'))) await press('f');
    const observed = [];
    for (let n = 1; n <= 16; n++) {
      if (n > 1) await press('ArrowRight');
      await wait(n);
      const total = stage && steps[n] || 1;
      let geometry, digest;
      for (let i = 1; i <= total; i++) {
        if (i > 1) await press('ArrowRight');
        await settle();
        const state = await p.evaluate(inspect);
        assert.equal(state.scheduled, 0);
        if (i === total) assert.equal(state.incomplete, 0);
        const name = [width,n,i].join('-') + '.png';
        const buffer = await p.screenshot({fullPage: !stage});
        digest = hash(buffer);
        if (total > 1) {
          assert.equal(state.cue, i + ' / ' + total + ' 단계');
          geometry ??= state.geometry;
          assert.deepEqual(state.geometry, geometry, '위치 이동 ' + name);
          if (n === 5) assert.equal(state.cells, i === 1 ? 0 : 4);
          if (n === 8) assert.deepEqual([state.nodes,state.edges,state.names], [3,i,i]);
          if (n === 10) assert.equal(state.sections, i);
          if (n === 12) assert.deepEqual([state.categories,state.values,state.accented], [4,i === 1 ? 0 : 4,+(i === 3)]);
          if (n === 14) assert.deepEqual([state.nodes,state.edges], [i,i-1]);
          if (i > 1) assert.notEqual(digest, observed.at(-1).sha256);
          fs.writeFileSync(evidence + '/' + name, buffer);
          result.cues.push({width,n,i,name,sha256:digest});
        }
        if (stage) observed.push({n,i,sha256:digest});
      }
      const ref = base.shots.find(s => s.width === width && s.mode === mode && s.n === n);
      assert.equal(digest, ref.image.sha256, '완성 화면 불일치 ' + ref.image.name);
      result.matches.push({width,mode,n,sha256:digest});
    }
    if (stage) {
      assert.equal(observed.length, 24);
      for (const item of observed.slice(0,-1).reverse()) {
        await press('ArrowLeft');
        await wait(item.n);
        await settle();
        assert.equal(hash(await p.screenshot()), item.sha256, '역순 ' + item.n + '/' + item.i);
        result.reverse++;
      }
    }
    console.log(width, mode, '완성 화면 16개 일치', stage ? '단계 24개, 역순 23회' : '');
  }

  await p.setViewportSize({ width:1280, height:720 });
  await open(1);
  await press('f');
  // Seek inside the real animation. A missing effect or an instant cut must fail.
  for (const [n, i, ms] of [[1,1,170],[2,1,730],[5,2,120],[6,1,210],[8,2,115],
    [10,2,95],[12,2,190],[12,3,110],[14,2,160],[16,1,730]]) {
    await open(n);
    const count = await p.evaluate(({i,ms}) => {
      document.querySelector('.cue-replay').click();
      for (let j = 1; j < i; j++) document.querySelector('.next').click();
      const effects = document.getAnimations();
      for (const a of effects) { a.pause(); a.currentTime = ms; }
      return effects.length;
    }, {i,ms});
    assert(count > 0, '효과 누락 ' + n);
    if (n === 12 && i === 2) {
      const heights = await p.evaluate(() => Array.from(document.querySelectorAll('article:not([hidden]) .bar'), bar => {
        const inset = parseFloat(getComputedStyle(bar).clipPath.slice(6));
        return bar.getBoundingClientRect().height * (1 - inset / 100);
      }));
      assert.equal(heights.length, 4);
      assert(heights[0] > 0 && heights[0] < 108);
      for (const [j, value] of [2,4,5,4].entries()) assert(Math.abs(heights[j] - heights[0] * value / 2) < 1);
    }
    const name = 'mid-' + n + '-' + i + '.png';
    const middle = hash(await p.screenshot({path:evidence + '/' + name}));
    const stable = step => result.cues.find(c => c.width === 1280 && c.n === n && c.i === step)?.sha256 ||
      base.shots.find(s => s.width === 1280 && s.n === n).image.sha256;
    assert.notEqual(middle, stable(i));
    if (i > 1) assert.notEqual(middle, stable(i-1));
    await p.evaluate(() => document.getAnimations().forEach(a => a.finish()));
    await settle();
    assert.equal(hash(await p.screenshot()), stable(i), name);
    result.motion.push({n,i,ms,name,sha256:middle});
  }
  await press('f');
  await open(8);
  for (const [width,height] of [[390,844],[667,375],[820,510]]) {
    await p.setViewportSize({width,height});
    assert(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight &&
      document.documentElement.scrollWidth <= innerWidth && document.querySelector('.next').getBoundingClientRect().bottom <= innerHeight));
  }
  await p.setViewportSize({width:1280,height:720});
  const cue = async i => assert.equal((await p.evaluate(inspect)).cue, i ? i + ' / 3 단계' : '');
  await open(12);
  await p.locator('.next').click();
  await cue(2);
  await p.locator('.prev').click();
  await cue(1);
  await p.locator('article:not([hidden]) .stage').click();
  await cue(2);
  await p.locator('article:not([hidden]) .stage').click({modifiers:['Shift']});
  await cue(1);
  await press('Space');
  await cue(2);
  await press('Shift+Space');
  await cue(1);
  await press('PageDown');
  await press('PageDown');
  await cue(3);
  await press('r');
  await cue(1);
  await press('i');
  assert(await p.locator('.opening').isVisible());
  await press('ArrowRight');
  assert(await p.locator('.opening').isHidden());
  await cue(1);
  await press('a');
  await cue(0);
  assert.equal((await p.evaluate(inspect)).incomplete, 0);
  await press('ArrowRight');
  await wait(13);
  await press('ArrowLeft');
  await wait(12);
  await cue(0);
  await press('a');
  await cue(1);
  for (const mode of ['read','source','board']) {
    await open(12, mode);
    assert.equal((await p.evaluate(inspect)).incomplete, 0);
    assert(await p.locator('.cue-nav').isHidden());
    await open(12);
    await cue(1);
  }
  await p.emulateMedia({media:'print'});
  await p.waitForFunction(() => document.querySelector('.cue-nav').hidden);
  assert.equal((await p.evaluate(inspect)).incomplete, 0);
  await p.emulateMedia({media:'screen', reducedMotion:'reduce'});
  await open(1);
  await press('f');
  for (let n = 1; n <= 16; n++) {
    if (n > 1) await press('ArrowRight');
    await wait(n);
    const state = await p.evaluate(inspect);
    assert.equal(state.incomplete + state.scheduled, 0);
    assert.equal(hash(await p.screenshot()), base.shots.find(s => s.width === 1280 && s.n === n).image.sha256);
    result.reduced++;
  }
}

async function main() {
  assert.throws(() => validate({advance:['graph','graph']}));
  assert.throws(() => validate({advance:['poster']}));
  assert.throws(() => validate({delay:1000}));
  const base = await run({source, style:'devday-2026', out:'output/wiki-interaction/base', check:true});
  assert.equal(base.findings.length, 0);
  assert.equal(base.shots.length, 64);
  build(path.resolve(out), path.resolve(source));
  fs.mkdirSync(evidence, {recursive:true});
  const browser = await chromium.launch();
  const inputs = ['DESIGN.md', source, root + '/llm-wiki/motion.json',
    ...['build.cjs','presenter.css','presenter.js'].map(f => root + '/2026/presenter/' + f),
    out + '/index.html', out + '/deck.html'];
  const result = {browser:browser.version(), baseline:base.revision,
    files:Object.fromEntries(inputs.map(f => [f,digest(f)])), cues:[], motion:[], matches:[], reverse:0, reduced:0};
  const failures = [];
  try {
    const p = await browser.newPage({offline:true,serviceWorkers:'block'});
    p.setDefaultTimeout(4000);
    p.on('pageerror', err => failures.push(err.message));
    p.on('request', req => { if (/^https?:/.test(req.url())) failures.push(req.url()); });
    await verify(p, base, result);
    assert.deepEqual(failures, []);
  } finally { await browser.close(); }
  fs.writeFileSync(evidence + '/report.json', JSON.stringify(result,null,2) + '\n');
  const links = result.cues.filter(x => x.width === 1280).map(({n,i,name}) =>
    '<a href="../#custom/' + n + '/stage"><img src="' + name + '" alt="">' + n + '장 · ' + i + '단계</a>').join('');
  fs.writeFileSync(evidence + '/index.html', '<!doctype html><html lang="ko"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>LLM Wiki · 단계별 진행</title>' +
    '<style>body{background:#171717;color:white;font:16px system-ui;margin:5%}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,350px),1fr));gap:30px 18px}a{color:inherit}img{display:block;width:100%;margin-bottom:8px}</style>' +
    '<h1>LLM Wiki · 단계별 진행</h1><p>화면을 누르면 해당 장의 첫 단계로 이동합니다. <a href="report.json">검사 결과</a></p><main>' + links + '</main></html>');
  console.log(result.matches.length, '일치', result.cues.length, '단계 화면', result.reverse, '역순', result.reduced, '동작 줄이기');
}
main().catch(e => {console.error(e); process.exitCode = 1;});
