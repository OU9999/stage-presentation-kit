'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { judge } = require('../tools/design-qa/rules.cjs');
const { code, validate, bind } = require('../tools/design-qa/integrity.cjs');
const { devday } = require('../tools/design-qa/profile.cjs');
const { prepare, digest } = require('../tools/design-qa/source.cjs');
const { collectInputs } = require('../scripts/design-review.cjs');

function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa contract '));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function sample() {
  const deck = {
    scenes: [{ title: 'Test', roles: ['statement'], paragraphs: ['Test'], rows: [], line: 1 }],
    policy: {},
  };
  const ink = [510, 470, 1410, 600];
  const shot = {
    width: 1920,
    height: 1080,
    docWidth: 1920,
    role: 'statement',
    mode: 'stage',
    n: 1,
    area: [0, 0, 1920, 1080],
    groups: [{ tag: 'h1', ink, box: ink, visible: true, px: 135, text: 'Test' }],
    colors: [],
    faces: [],
    emphasis: [],
    body: [],
    image: { height: 1080 },
    runs: [{ visible: true, text: 'Test', chars: [...'Test'].map((ch) => ({ b: ink, ch })) }],
  };
  return { deck, obs: { shots: [shot], states: [] } };
}
test('same observation has isolated style limits, inclusive threshold, strict review and missing data precedence', () => {
  const { deck, obs } = sample();
  const second = { ...devday, id: 'narrow', readableWidth: 900 / 1920 };
  const assess = (p) => judge(deck, p, obs);
  assert.deepEqual(assess(second).findings, []);
  const candidate = assess({ ...second, readableWidth: 899 / 1920 });
  assert.equal(candidate.findings[0].id, 'layout.space');
  assert.equal(code(candidate), 0);
  assert.equal(code(candidate, true), 1);
  assert.equal(assess(devday).findings.length, 0);
  obs.shots[0].role = 'other';
  obs.shots[0].colors = [['#ff00ff', [0, 0, 1, 1]]];
  const both = assess(devday);
  assert.deepEqual(
    both.findings.map((f) => f.severity),
    ['incomplete', 'error'],
  );
  assert.equal(code(both), 2);
});
test('only the inert QA entry is excluded from presentation inputs', (t) => {
  const scope = {
    repoRoot: path.resolve(__dirname, '..'),
    source: 'examples/devday-markdown/night-library/slides.md',
  };
  const { inputs } = collectInputs(scope);
  assert.ok(inputs['scripts/build-site.cjs']);
  assert.ok(!inputs['scripts/design-qa.cjs']);
  assert.doesNotThrow(() => require('../scripts/design-qa.cjs'));
  const launcher = path.join(scope.repoRoot, 'scripts/design-qa.cjs');
  const read = fs.readFileSync;
  t.mock.method(fs, 'readFileSync', (file, encoding) => {
    if (file !== launcher) return read(file, encoding);
    const altered = read(file, 'utf8') + 'module.exports = {};\n';
    return encoding ? altered : Buffer.from(altered);
  });
  assert.equal(collectInputs(scope).inputs['scripts/design-qa.cjs'], digest(launcher));
});
test('source intent follows the supplied manuscript, emphasis and explicit settings, independently of location', (t) => {
  const root = temp(t),
    source = path.join(root, '공백 포함.md'),
    plan = path.join(root, 'other.json');
  fs.writeFileSync(source, '# **처음**\n\n---\n\n# 두 번째\n\n한 번\\\n**더**');
  fs.writeFileSync(plan, JSON.stringify({ accent: 'purple', lead: 'body', frame: 'highlighted' }));
  const d = prepare({ source, plan }, path.join(root, 'build'));
  assert.equal(d.scenes[0].framed, true);
  assert.deepEqual(d.scenes[1].roles, ['action']);
  assert.equal(d.scenes[1].paragraphs[1], '한 번\n더');
  assert.deepEqual(d.scenes[1].emphasis, ['더']);
  assert.equal(d.stamp.plan, digest(plan));
});
test('an empty collection, incomplete viewport or mixed evidence cannot pass', (t) => {
  const root = temp(t),
    source = path.join(root, '1.md');
  fs.writeFileSync(source, '# A');
  const d = prepare({ source }, path.join(root, 'build'));
  const o = { shots: [], states: [], browser: 'test', offline: true, print: {} };
  assert.throws(() => validate(d, devday, o, root), /기본 화면 수/);
  o.shots = devday.screens.map(([width, height, mode]) => ({ n: 1, width, height, mode, dpr: 2 }));
  bind(d, devday, o);
  assert.throws(() => validate(d, devday, o, root), /viewport/);
  o.shots[0].width = 390;
  assert.throws(() => validate(d, devday, o, root), /장면의 연결/);
  fs.writeFileSync(source, '# B');
  bind(d, devday, o);
  assert.throws(() => validate(d, devday, o, root), /현재 입력/);
});
