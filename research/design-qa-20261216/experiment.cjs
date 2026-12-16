'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { run } = require('../../tools/design-qa/cli.cjs');
const { code, fingerprint } = require('../../tools/design-qa/integrity.cjs');
const { root } = require('../../tools/design-qa/source.cjs');
const { parseDocument } = require('../../lib/index.cjs');
const { make, classify } = require('../../examples/devday-markdown/2026/build.cjs');
const { layout } = require('../../examples/devday-markdown/build.cjs');
const { base, fresh } = require('./cases.cjs');
const dir = path.join(root, 'output/design-qa');
const library = path.join(root, 'examples/devday-markdown/night-library');
const garden = path.join(root, 'research/devday-2026-visual-20261216/specimens/garden');

function sourceFor(role, holdout) {
  const folder = holdout ? path.join(__dirname, 'holdout') : role === 'poster' ? garden : library;
  const text = fs.readFileSync(path.join(folder, 'slides.md'), 'utf8');
  const policy = JSON.parse(fs.readFileSync(path.join(folder, 'devday.json'), 'utf8'));
  const lines = text.split('\n');
  const { slides } = parseDocument(text, { id: 'custom', sourcePath: 'slides.md' });
  const target = slides.find(
    (s) =>
      (classify(s) || (layout(s).kind === 'cover' && policy.lead === 'body' ? 'action' : layout(s).kind)) ===
      role,
  );
  assert.ok(target, '원고에 필요한 역할 누락 ' + role);
  const { line, endLine } = target.origin;
  return {
    md: lines
      .slice(line - 1, endLine)
      .join('\n')
      .trim(),
    policy: { ...policy, opening: false },
  };
}
function corrupt(edit, second) {
  return (out, source, plan) => {
    make(out, source, plan);
    for (const file of ['index.html', 'deck.html']) {
      const name = path.join(out, file),
        original = fs.readFileSync(name, 'utf8');
      const html =
        edit === 'swap-value'
          ? original.replace(
              /(<span class="value">)(\d+)([^<]+)/,
              (_, prefix, num, unit) => prefix + (+num + 5) + unit,
            )
          : original.replace(
              '</head>',
              () => '<style>' + (second ? 'article[data-number="2"] ' : '') + edit + '</style></head>',
            );
      assert.notEqual(html, original, edit);
      fs.writeFileSync(name, html);
    }
  };
}
async function trial(row, holdout, out) {
  const [id, role, edit, step = 'base', second = false] = row,
    n = second ? 2 : 1;
  const { md, policy } = sourceFor(role, holdout);
  const work = path.join(out, id);
  fs.mkdirSync(work, { recursive: true });
  const source = path.join(work, '다른 이름.md'),
    plan = path.join(work, 'settings.json');
  fs.writeFileSync(source, (second ? md + '\n\n---\n\n' : '') + md + '\n');
  fs.writeFileSync(plan, JSON.stringify(policy));
  const opts = { source, plan, style: 'devday-2026' };
  const results = [];
  for (const name of ['normal', 'fault', 'repaired']) {
    const report = await run(
      { ...opts, out: path.join(work, name) },
      name === 'fault' ? corrupt(edit, second) : undefined,
    );
    const shot = report.shots.find((s) => s.n === n && s.width === 1280);
    assert.equal(shot.role, role);
    const image =
      step === 'base' ? shot.image : report.states.find((s) => s.n === n && s.step === step).image;
    results.push({
      name,
      exit: code(report, true),
      findings: report.findings,
      image: image.sha256,
      revision: report.revision,
    });
  }
  const [normal, fault, repaired] = results;
  const hit = fault.findings.some(
    (f) =>
      f.id === id &&
      f.n === n &&
      f.role === role &&
      f.step === step &&
      f.width === 1280 &&
      f.mode === 'stage' &&
      f.severity === 'error',
  );
  const changed = normal.image !== fault.image;
  const restored = normal.image === repaired.image && normal.revision === repaired.revision;
  const pass = !normal.exit && fault.exit === 1 && !repaired.exit && hit && changed && restored;
  console.log(
    id,
    pass ? 'OK' : 'FAIL',
    results.map((v) => v.exit).join('→'),
    [...new Set(fault.findings.map((f) => f.id))].join(','),
    changed,
    restored,
  );
  const record = { id, role, step, n, hit, changed, restored, pass, results };
  fs.writeFileSync(path.join(work, 'trial.json'), JSON.stringify(record, null, 2) + '\n');
  return record;
}
async function main() {
  const group = process.argv[2];
  assert.ok(['base', 'fresh'].includes(group));
  const rows = group === 'base' ? base : fresh;
  const filter = process.argv.slice(3);
  const out = path.join(dir, 'experiments', group);
  fs.mkdirSync(out, { recursive: true });
  const queue = rows.filter((row) => !filter.length || filter.includes(row[0]));
  assert.ok(queue.length);
  const results = [];
  fs.writeFileSync(path.join(out, 'expectations.json'), JSON.stringify(rows, null, 2) + '\n');
  const worker = async () => {
    while (queue.length) {
      const row = queue.shift();
      try {
        results.push(await trial(row, group === 'fresh', out));
      } catch (e) {
        console.error('ERROR', row[0], e.stack);
        results.push({ id: row[0], pass: false, error: e.message });
      }
    }
  };
  await Promise.all([worker(), worker()]);
  results.sort((a, b) => a.id.localeCompare(b.id));
  const summary = {
    expectations: fingerprint(rows),
    total: results.length,
    hits: results.filter((t) => t.hit).length,
    cleanControls: results.filter((t) => t.results && t.results[0].exit === 0 && t.results[2].exit === 0)
      .length,
    passed: results.filter((t) => t.pass).length,
    results,
  };
  if (!filter.length)
    fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
  if (summary.passed !== summary.total) process.exitCode = 1;
}
if (require.main === module)
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { trial };
