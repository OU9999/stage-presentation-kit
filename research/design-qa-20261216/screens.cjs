'use strict';
// The experiment is the sole place that knows which titles and counts to test.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { root, digest } = require('../../tools/design-qa/source.cjs');
const { fingerprint } = require('../../tools/design-qa/integrity.cjs');
const out = path.join(root, 'output/design-qa');
const examples = 'examples/devday-markdown/';
const specimens = 'research/devday-2026-visual-20261216/specimens/';
const cases = {
  'night-library': 20,
  'morning-bakery': 12,
  rehearsal: 10,
  xconverter: 7,
  'film-festival': 7,
  garden: 7,
  rain: 7,
  lake: 7,
  bay: 7,
};
function locked() {
  const lines = fs.readFileSync(path.join(__dirname, 'rules.sha256'), 'utf8').trim().split('\n');
  for (const line of lines) {
    const [hash, filename] = line.split('  ');
    assert.equal(digest(path.join(root, filename)), hash, filename + ' changed since freeze');
  }
}
function capture(name, source, count, conceal = false) {
  const dir = path.join(out, 'screens', name);
  const args = [
    'scripts/design-qa.cjs',
    '--style',
    'devday-2026',
    '--source',
    source,
    '--out',
    dir,
    '--strict',
  ];
  const launch = (extra) =>
    spawnSync(process.execPath, [...args, ...extra], { cwd: root, encoding: 'utf8', timeout: 240000 });
  const result = launch([]);
  if (conceal && [0, 1].includes(result.status)) {
    console.log('First observation saved in ' + dir);
    return;
  }
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const replay = launch(['--check']);
  assert.equal(replay.status, 0, replay.stdout + replay.stderr);
  const report = JSON.parse(fs.readFileSync(path.join(dir, 'report.json')));
  assert.equal(report.shots.length, count * 4);
  assert.equal(report.scenes.length, count);
  assert.equal(report.visualApproval, false);
  assert.equal(report.offline, true);
  assert.deepEqual(report.findings, []);
  console.log(name, count, report.shots.length, report.states.length, 'OK');
  return summarize(name, report);
}
function summarize(name, r) {
  const digestFiles = (list) => fingerprint(list.map((x) => [x.image.name, x.image.sha256]));
  return {
    name,
    revision: r.revision,
    browser: r.browser,
    source: r.inputs.source,
    slides: r.scenes.length,
    screens: r.shots.length,
    states: r.states.length,
    findings: r.findings.length,
    counts: r.counts,
    images: digestFiles([...r.shots, ...r.states]),
    report: fingerprint(r),
  };
}
const task = process.argv[2] || 'all';
if (!['all', 'reference', 'first', 'holdout'].includes(task)) throw Error('reference, first, holdout or all');
if (task !== 'reference') locked();
if (task === 'all' || task === 'reference') {
  const summary = Object.entries(cases).map(([name, n]) =>
    capture(
      name,
      (fs.existsSync(path.join(root, examples, name, 'slides.md')) ? examples : specimens) +
        name +
        '/slides.md',
      n,
    ),
  );
  assert.equal(
    summary.reduce((sum, r) => sum + r.screens, 0),
    336,
  );
  fs.writeFileSync(path.join(out, 'reference.json'), JSON.stringify(summary, null, 2) + '\n');
}
if (task !== 'reference') {
  const source = path.join(__dirname, 'holdout/slides.md');
  if (task !== 'holdout') capture('holdout', source, 20, true);
  if (task !== 'first') {
    const r = JSON.parse(fs.readFileSync(path.join(out, 'screens/holdout/report.json')));
    assert.equal(r.shots.length, 80);
    assert.deepEqual(r.findings, []);
    const a = summarize('holdout', r),
      b = capture('repeat', source, 20);
    assert.deepEqual(a.counts, b.counts);
    assert.equal(a.revision, b.revision);
    assert.equal(a.browser, b.browser);
    assert.equal(a.states, b.states);
    const repeat = JSON.parse(fs.readFileSync(path.join(out, 'screens/repeat/report.json')));
    // Compare every measured value, separately accounting for PNG encoders.
    function metrics(report) {
      return fingerprint({
        ...report,
        shots: report.shots.map(({ image, binding, ...m }) => m),
        states: report.states.map(({ image, binding, ...m }) => m),
      });
    }
    assert.equal(metrics(r), metrics(repeat), 'repeated geometry or diagnostics drifted');
    fs.writeFileSync(
      path.join(out, 'holdout.json'),
      JSON.stringify({ a, b, metrics: metrics(r), identicalPNGs: a.images === b.images }, null, 2) + '\n',
    );
    console.log('Two offline runs · identical measurements. Same PNG bytes:', a.images === b.images);
  }
}
