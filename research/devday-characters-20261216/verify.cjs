'use strict';

// Check the archived observations offline. No slide or video service is needed.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const local = file => path.join(__dirname, file);
function rows(file, header) {
  const [first, ...data] = fs.readFileSync(local(file), 'utf8').trimEnd().split(/\r?\n/);
  assert.equal(first, header);
  return data.map(line => {
    const fields = line.split(',');
    assert.equal(fields.length, header.split(',').length, line);
    return fields;
  });
}

const ids = { Keynote:'Fls_onRviPM', 'Agents API':'b7l_Dhe1h8M', Codex:'XkKdbPhIvbY', 'GPT-Live':'jDxKzlGLCas' };
const frames = rows('frames.csv', 'session,target_s,file,source,sha256');
const files = fs.readdirSync(local('frames')).filter(f => f.endsWith('.jpg'));
assert.deepEqual(frames.map(r => r[2]).sort(), files.map(f => 'frames/' + f).sort());
for (const [session, target, file, source, hash] of frames) {
  const id = ids[session];
  assert.ok(id && Number(target) >= 0, session);
  assert.equal(file, 'frames/' + id + '-' + Number(target) + '.jpg');
  assert.equal(source, 'https://www.youtube.com/watch?v=' + id + '&t=' + Math.floor(target) + 's');
  assert.equal(createHash('sha256').update(fs.readFileSync(local(file))).digest('hex'), hash, file);
}
assert.deepEqual(Object.keys(ids).map(name => frames.filter(r => r[0] === name).length), [10, 18, 11, 12]);

const samples = rows('intro.csv', 'target_s,agents_s,agents_tone,agents_pixels,codex_s,codex_tone,codex_pixels');
assert.equal(samples.length, 80);
const differences = [];
const runs = [];
for (const [i, row] of samples.entries()) {
  const [time, a, left, n, c, right, m] = row;
  for (const t of [time, a, c]) assert.equal(t, String(i / 20));
  for (const count of [n, m]) assert.ok(Number.isInteger(+count) && +count > 0 && +count <= 196, time);
  if (left !== right) differences.push(+time);
  if (+time < 0.8 || +time > 3.7) continue;
  if (runs.at(-1)?.[0] !== left) runs.push([left, 0]);
  runs.at(-1)[1]++;
}
assert.deepEqual(differences, [0.35, 0.4]);
assert.deepEqual(runs, [['blue',20], ['dark',7], ['purple',7], ['green',6], ['white',7], ['orange',12]]);
console.log('Verified 51 frames and source links. Matching center colors: 78/80 overall, 59/59 in the face sequence.');
