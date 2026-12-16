'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { make, cue } = require('../examples/devday-markdown/loop/build.cjs');
const { bars, rate, melody, render, clip, wave } = require('../examples/devday-markdown/loop/score.cjs');
const { parseDocument } = require('../lib/index.cjs');

test('the new piece is eight complete bars and both practice tracks share the same rhythm', () => {
  assert.equal(bars.length,8);
  for (const [, phrase] of bars) assert.equal(phrase.reduce((sum,n)=>sum+n[1],0),8);
  assert.deepEqual(melody(3,4).map(n=>n.tick),[0,2,3,4,6,8,10,11,12,14]);
  assert.deepEqual(melody(3,4).map(n=>n.key),[64,67,69,72,69,67,65,64,65,64]);
  const original = render(120);
  const selected = clip(original,3,4,1);
  assert.deepEqual(selected,original.slice(rate*4,rate*8));
  assert.equal(selected.length*3,12*rate);
  assert.equal(original.length*3,48*rate);
  assert.equal(clip(render(60),3,4,1).length,2*selected.length);
  assert.ok(original.every(sample=>Math.abs(sample)<31000));
});

test('the Markdown source, playable files and score are delivered together', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'loop-demo-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  make(dir);
  const html = fs.readFileSync(path.join(dir,'index.html'),'utf8');
  const source = fs.readFileSync(path.join(__dirname,'../examples/devday-markdown/loop/slides.md'),'utf8');
  assert.equal(fs.readFileSync(path.join(dir,'custom.md'),'utf8'),source);
  assert.equal(html.match(/<article /g).length,8);
  assert.equal(html.match(/class="play"/g).length,8);
  for (const [n,seconds] of [[3,16],[4,4],[6,8],[7,12]]) {
    const audio = fs.readFileSync(path.join(dir,'cue-'+n+'.wav'));
    assert.equal(audio.readUInt32LE(24),rate);
    assert.equal(audio.readUInt32LE(40),seconds*rate*2);
    assert.equal(audio.length,44+2*rate*seconds);
    if (n===7) {
      const part = clip(render(120,true),3,4,1);
      assert.notDeepEqual(part,clip(render(120),3,4,1));
      assert.deepEqual(audio,wave(clip(render(120,true),3,4,3)));
      for (let i=0;i<3;i++) {
        const offset = 44+i*part.byteLength;
        assert.deepEqual(audio.subarray(offset,offset+part.byteLength),wave(part).subarray(44));
      }
    }
  }
  const original = source.split('\n---\n')[5];
  for (const wrong of ['4–3마디','2–9마디','1–4마디','3–3마디','3–4초']) {
    assert.throws(()=>cue(parseDocument(original.replace('3–4마디 |',wrong+' |')).slides[0]));
  }
});
