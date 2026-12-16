'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {sha256,checkReviewPair} = require('../../scripts/design-review.cjs');
const {make} = require('../../examples/devday-markdown/xconverter/build.cjs');
const manifest = require('./frames/manifest.json');
const {offline,measurements,pdf,axes,colors} = require('./measurements.json');
const repoRoot = path.resolve(__dirname,'../..');
const out = fs.mkdtempSync(path.join(os.tmpdir(),'xconverter-review-'));
try {
  make(out);
  const hash = filename=>sha256(fs.readFileSync(filename));
  for(const [name,digest] of Object.entries(manifest.built)) {
    assert.equal(hash(path.join(out,name)),digest,name);
  }
  for (const name of ['Xconverter.html','drawings/branches-3.excalidraw','drawings/branches-5.excalidraw']) {
    assert.equal(hash(path.join(__dirname,name)),manifest.built[path.basename(name)],name);
  }
  assert.equal(hash(path.join(repoRoot,pdf.path)),pdf.sha256);
  assert.equal(measurements.length,35);
  assert.deepEqual(axes[1],axes[3],'2장과 4장의 제목과 기호 중심');
  assert.deepEqual(axes[2],axes[4],'3장과 5장의 원본 좌표');
  assert.deepEqual(axes[5].at(-1),axes[6].at(-1),'복사 버튼 좌표');
  const expected=['','action orange','action orange','purple green','action orange purple green','action','purple'];
  assert.equal(colors.length,14);
  for (const width of [1280,1920]) for(const [i,inks] of expected.entries()){
    const {bins}=colors.find(row=>row.filename==='stage-'+width+'-'+(i+1)+'.png');
    assert.equal(Object.keys(bins).filter(name=>bins[name]>0).join(' '),inks);
  }
  for (const row of measurements) assert.deepEqual(row.errors,[]);
  assert.deepEqual(offline.identical,Array(7).fill(true));
  assert.equal(offline.copy.length,4);
  assert.ok(offline.copy.every(c=>c.exact));
  const reviewed = checkReviewPair({
    repoRoot,source:'examples/devday-markdown/xconverter/slides.md',
    record:require('./art-direction.json'),second:require('./composition.json')
  });
  assert.equal(reviewed.scopeCount,7);
  assert.equal(reviewed.approved,true);
  console.log('Xconverter 7장과 편집용 도식, 오프라인 HTML 및 현재 판정 기록을 확인했습니다.');
} finally {
  fs.rmSync(out,{recursive:true,force:true});
}
