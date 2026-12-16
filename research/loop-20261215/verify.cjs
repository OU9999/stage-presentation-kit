'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { strict: assert } = require('node:assert');
const { checkReviewPair, sha256 } = require('../../scripts/design-review.cjs');
const { make } = require('../../examples/devday-markdown/loop/build.cjs');
const manifest = require('./frames/manifest.json');
const repoRoot = path.resolve(__dirname, '../..');
const out = fs.mkdtempSync(path.join(os.tmpdir(),'loop-verification-'));
try {
  make(out);
  for (const [name, digest] of Object.entries(manifest.built)) {
    assert.equal(sha256(fs.readFileSync(path.join(out,name))),digest,name);
  }
  const result = checkReviewPair({
    repoRoot, source: 'examples/devday-markdown/loop/slides.md',
    record: require('./art-direction.json'), second: require('./composition.json')
  });
  assert.equal(result.scopeCount,8);
  assert.equal(result.approved,true);
  console.log('Verified the recorded eight-slide scope, the player and all four WAV files.');
} finally {
  fs.rmSync(out,{recursive:true,force:true});
}
