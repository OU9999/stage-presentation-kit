'use strict';
// Reconcile the archived live pass with the exact static renders and rehearsal film.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const sha = f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const load = file=>JSON.parse(fs.readFileSync(file,'utf8'));
const [deck,manifest,film] = process.argv.slice(2);
assert(deck && manifest && film && process.argv.length===5,
  'node practice-check.cjs <deck.html> <정지 검수 manifest.json> <리허설 report.json>');
const archive = name=>path.join(__dirname,'practice-'+name+'.json');
const before = load(archive('before'));
const after = load(archive('final'));
const controls = load(archive('controls'));
const old = require('../devday-2026-rehearsal-20261217/report.json');
const current = load(film);
const still = load(manifest);
assert.equal(still.presentation,sha(deck));
assert.equal(current.deck,still.presentation);
assert.equal(controls.html,current.deck);
assert.equal(controls.script,sha(path.join(__dirname,'practice-controls.cjs')));
assert.equal(still.observations.length,16);
assert.equal(controls.observations.length,12);
assert.deepEqual(controls.mismatches,[]);
for(const name of ['detour','touch','escape','note']) {
  for(const phase of ['healthy','broken','restored']) {
    const control=controls.observations.find(o=>o.name===name+'-'+phase);
    assert.deepEqual(control.faults,phase==='broken'?[name]:[]);
    assert.equal(control.html!==current.deck,phase==='broken');
  }
}
for(const [report,reference,tag] of [[before,old,'before'],[after,current,'final']]) {
  const {inputs,raf}=report.realTime;
  assert.equal(raf.sha256,sha(archive(tag+'-raf')));
  assert.equal(raf.count,load(archive(tag+'-raf')).length);
  assert.equal(report.browser,reference.browser);
  assert.equal(reference.timeline.length,20);
  assert.equal(inputs.length,20);
  assert.equal(report.source.length,16);
  assert.equal(report.print.pages,16);
  assert.equal(report.returns.length,48);
  assert.equal(report.reduced.length,16);
  assert.deepEqual(report.errors,[]);
  assert.deepEqual(report.network,[]);
  assert(Object.values(report.inputs).includes(reference.deck));
  for(const [file,hash] of Object.entries(report.inputs)) {
    if (hash!==reference.deck) assert.equal(sha(file),hash,file+' 변경됨');
  }
  for(const [i,c] of reference.timeline.entries()) {
    for(const phase of ['first','mid','rest']) assert.deepEqual(inputs[i][phase].state,[c.n,c.step]);
    assert.equal(inputs[i].image,c.image,tag+' '+c.n+'-'+c.step);
    if(tag==='final' && c.n!==reference.timeline[i+1]?.n) {
      const evidence=still.observations.find(o=>o.index===c.n-1);
      assert.equal(evidence.sha256,c.image);
      assert.equal(evidence.sha256,sha(path.join(path.dirname(manifest),evidence.filename)));
      assert.equal(report.reduced[c.n-1].image,c.image);
    }
  }
}
for(const issue of ['opening Escape','rapid same-task 1','rapid same-task 2','tap 250']) {
  assert(before.issues.some(i=>i.name===issue));
}
assert.deepEqual(after.issues,[]);
assert.equal(after.checks.length,135);
console.log('단일 HTML, 기존·최종 전편 각 20개 정지 지점, 최종 정지 화면 16개, 네 가지 실기 대조군 일치');
