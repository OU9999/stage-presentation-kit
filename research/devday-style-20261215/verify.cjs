'use strict';

// Verify that this review still refers to the same build and evidence.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { build } = require('../../examples/devday-markdown/build.cjs');
const review = require('./review.json');
const root = path.resolve(__dirname, '../..');
const digest = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'devday-verify-'));
try {
  for (const [name, hash] of Object.entries(review.inputs)) {
    assert.equal(digest(path.join(root,name)), hash, name);
  }
  for (const [name, hash] of Object.entries(review.evidence)) {
    assert.equal(digest(path.join(__dirname,name)), hash, name);
  }
  for (const [style, files] of Object.entries(review.outputs)) {
    const out = path.join(dir,style);
    build(out, undefined, style);
    for (const [name, hash] of Object.entries(files)) {
      assert.equal(digest(path.join(out,name)), hash, style+'/'+name);
    }
  }
  for (const [id] of require('./scenes.json')) {
    assert.equal(review.evidence['frames/'+id+'.png'],review.measurements.states[id+'-stage-1280'].sha256);
  }
  assert.equal(Object.keys(review.measurements.states).length,124);
  console.log('Reproduced both builds. The 24 stage images match the recorded observations.');
} finally {
  fs.rmSync(dir,{recursive:true,force:true});
}
