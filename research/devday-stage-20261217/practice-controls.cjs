'use strict';
// Restore one previously observed fault at a time in a disposable copy.
// Every variant goes through the same offline probes, with no production code hooks.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {createHash} = require('node:crypto');
const {setTimeout:delay} = require('node:timers/promises');
const {chromium} = require('../../tools/design-qa/node_modules/playwright-core');
const {PNG} = require('../../tools/design-qa/node_modules/pngjs');
const hash = bytes=>createHash('sha256').update(bytes).digest('hex');
const [input,out] = process.argv.slice(2);
const viewport = {width:1280,height:720};
const cases = {
  detour: [
    "history.pushState(null, '', hash);\n    dispatchEvent(new HashChangeEvent('hashchange',{oldURL,newURL:location.href}));",
    "location.hash = hash;"
  ],
  touch: [
    "(event.detail > 1 && event.pointerType !== 'touch' && !event.sourceCapabilities?.firesTouchEvents)",
    "(event.detail > 1)"
  ],
  escape: [
    "key === 'escape' && (opening() || slide?.querySelector('[data-trace]'))",
    "key === 'escape' && slide?.querySelector('[data-trace]')"
  ],
  note: [
    "prompt.append(syntax,rows[0].slice(2));",
    "if (matchMedia('(prefers-reduced-motion: reduce)').matches) prompt.textContent=rows[0];\n        else prompt.append(syntax,rows[0].slice(2));"
  ]
};

async function probe(browser, file, name) {
  const url = pathToFileURL(file).href;
  const p = await browser.newPage({viewport,deviceScaleFactor:1,offline:true,serviceWorkers:'block',hasTouch:true});
  const faults = [],errors = [];
  p.setDefaultTimeout(6000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(!/^(file:|data:|blob:)/.test(r.url())) errors.push(r.url());});
  const key=k=>p.keyboard.press(k);
  const state=()=>p.evaluate(()=>[Number(document.querySelector('article:not([hidden])').dataset.number),
    parseInt(document.querySelector('.cue-count').textContent)||1]);
  const settled=()=>p.waitForFunction(()=>!document.getAnimations().length && !document.querySelector('.scene[style*="will-change"]'));
  const open=async n=>{
    await p.goto('about:blank');
    await p.goto(url+'#custom/'+n+'/stage');
    await p.evaluate(async()=>{await document.fonts.ready;});
    await key('f');
    await settled();
    assert.deepEqual(await state(),[n,1]);
  };
  try {
    await open(13);
    await key('2');
    await settled();
    assert.deepEqual(await state(),[13,2]);
    const note = await p.screenshot();
    // Only this probe dispatches a synthetic pair in a single task. Wall-clock
    // Playwright key presses are exercised separately by practice.cjs.
    await p.evaluate(()=>{
      for (const key of ['ArrowLeft','ArrowRight']) {
        document.body.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key,shiftKey:key==='ArrowLeft'}));
      }
    });
    await delay(150);
    await settled();
    const returned = await state();
    if (returned.join()!=='13,2') faults.push('detour');

    await p.emulateMedia({reducedMotion:'reduce'});
    await open(13);
    const reduced = await p.screenshot();
    const a = PNG.sync.read(note), b=PNG.sync.read(reduced);
    assert.equal(a.width,b.width);
    assert.equal(a.height,b.height);
    let changed = 0;
    for(let i=0;i<a.data.length;i+=4) if(a.data.readUInt32LE(i)!==b.data.readUInt32LE(i)) changed++;
    if (changed) {
      faults.push('note');
      fs.writeFileSync(path.join(out,name+'-note.png'),note);
      fs.writeFileSync(path.join(out,name+'-reduced.png'),reduced);
    }
    await p.emulateMedia({reducedMotion:'no-preference'});

    await p.setViewportSize({width:844,height:390});
    await open(8);
    await p.touchscreen.tap(440,180);
    await delay(250);
    await p.touchscreen.tap(440,180);
    await settled();
    const tapped = await state();
    if (tapped.join()!=='8,3') faults.push('touch');

    await p.setViewportSize(viewport);
    await open(8);
    await key('i');
    await delay(200);
    assert(await p.locator('.opening').isVisible());
    await key('Escape');
    assert(await p.locator('.opening').isHidden());
    const filled=!!(await p.locator('body.focus-view').count());
    if (!filled) faults.push('escape');
    assert.deepEqual(errors,[]);
    return {name,html:hash(fs.readFileSync(file)),returned,tapped,filled,note:hash(note),reduced:hash(reduced),changed,faults};
  } finally { await p.close(); }
}

async function main() {
  assert(input && out && process.argv.length===4,'node practice-controls.cjs <deck.html> <새 출력 폴더>');
  fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.mkdirSync(out);
  const source=fs.readFileSync(input,'utf8');
  const report={input,html:hash(source),script:hash(fs.readFileSync(__filename)),viewport,
    started:new Date().toISOString(),observations:[],mismatches:[]};
  const browser=await chromium.launch();
  report.browser=browser.version();
  try {
    for(const [kind,[before,after]] of Object.entries(cases)) {
      assert.equal(source.split(before).length,2,kind+' 손상 대상의 개수');
      const file=path.join(out,kind+'.html');
      const healthy=source,broken=source.replace(before,()=>after);
      const start=broken.indexOf(after,source.indexOf(before));
      const restored=broken.slice(0,start)+before+broken.slice(start+after.length);
      assert.notEqual(hash(broken),report.html);
      assert.equal(hash(restored),report.html);
      for(const [phase,bytes] of Object.entries({healthy,broken,restored})) {
        fs.writeFileSync(file,bytes);
        const data=await probe(browser,file,kind+'-'+phase);
        const expected=phase==='broken' ? [kind] : [];
        report.observations.push({...data,expected});
        console.log(data.name,data.faults,data.changed);
        if (expected.join()!==data.faults.join()) report.mismatches.push(data.name);
      }
      fs.unlinkSync(file);
    }
  } finally {
    await browser.close();
    report.finished=new Date().toISOString();
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  }
  assert.equal(report.observations.length,12);
  assert.deepEqual(report.mismatches,[]);
}
main().catch(error=>{console.error(error);process.exitCode=1;});
