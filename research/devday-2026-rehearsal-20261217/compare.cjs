'use strict';
// Deliver only the viewer directory. Source labels and hashes stay with the coordinator.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash,randomInt} = require('node:crypto');
const root = path.resolve(__dirname,'../../output/devday-2026-rehearsal');
const digest = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const inputs = require('./cues.json');
const valid = s => typeof s === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(s);
function read(name) {
  assert(valid(name),'관측 폴더 이름을 확인하세요.');
  const dir = path.join(root,name);
  const manifest = path.join(dir,'report.json');
  const record = JSON.parse(fs.readFileSync(manifest));
  const video = path.join(dir,'rehearsal.mp4');
  assert.equal(digest(video),record.video.sha256,'영상이 관측 이후 달라졌습니다.');
  assert.equal(record.cues,digest(path.join(__dirname,'cues.json')));
  assert.equal(record.script,digest(path.join(__dirname,'rehearse.cjs')));
  assert.equal(record.timeline.length,inputs.length);
  let at = 0;
  for (const [i,{n,step,start,seconds,line,image}] of record.timeline.entries()) {
    assert.deepEqual([n,step,seconds,line],inputs[i]);
    assert.equal(start,at);
    at += seconds;
    assert.equal(digest(path.join(dir,n+'-'+step+'.png')),image);
  }
  assert.equal(at,record.video.seconds);
  assert.equal(at*record.fps,record.video.frames);
  return {record,video,manifest:digest(manifest)};
}

function pair(first,second,id) {
  assert(valid(id),'비교 세트 이름을 지정하세요.');
  const a = read(first), b = read(second);
  for (const field of ['reference','source','browser','width','height','fps'])
    assert.equal(a.record[field],b.record[field],field+'가 다릅니다.');
  const changes = a.record.timeline.filter((x,i) => {
    const y = b.record.timeline[i];
    return x.image !== y.image || x.animation !== y.animation || x.endMs !== y.endMs;
  }).map(x => [x.n,x.step]);
  const same = a.record.video.sha256 === b.record.video.sha256;
  if (a.record.deck === b.record.deck || same || !changes.length) {
    assert(!changes.length && same,'동일 입력의 재현성 또는 인코딩을 확인하세요. 검토용 자료는 만들지 않습니다.');
    console.log('20개 상태와 전체 영상 일치. 변화가 없어 선호도 비교에서 제외합니다.');
    return;
  }
  const target = path.join(root,'pairs',id);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  fs.mkdirSync(target);
  const viewer = path.join(target,'viewer');
  fs.mkdirSync(viewer);
  const order = randomInt(2) ? [a,b] : [b,a];
  const key = {};
  for (const [index,set] of order.entries()) {
    const label = ['A','B'][index];
    fs.copyFileSync(set.video,path.join(viewer,label+'.mp4'));
    key[label] = {name:set === a ? first : second,manifest:set.manifest,video:set.record.video.sha256};
  }
  fs.copyFileSync(path.join(__dirname,'review.md'),path.join(viewer,'review.md'));
  fs.writeFileSync(path.join(target,'key.json'),JSON.stringify({key,changes},null,2)+'\n');
  console.log(viewer);
}
module.exports = {pair};
if (require.main === module) pair(...process.argv.slice(2));
