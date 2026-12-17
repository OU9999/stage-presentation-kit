'use strict';
// Keep the original casebook immutable. Only the renderer varies.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseDocument } = require('../../../lib/index.cjs');
const { classify } = require('../../../examples/devday-markdown/2026/build.cjs');
const { layout } = require('../../../examples/devday-markdown/build.cjs');
const groups = require('../../design-qa-20261216/cases.cjs');

function specimen(folder, role, second) {
  const text = fs.readFileSync(path.join(folder,'slides.md'), 'utf8');
  const policy = JSON.parse(fs.readFileSync(path.join(folder,'devday.json')));
  const { slides } = parseDocument(text, { id:'custom', sourcePath:'slides.md' });
  const slide = slides.find(s => {
    const kind = layout(s).kind;
    return (classify(s) || (kind === 'cover' && policy.lead === 'body' ? 'action' : kind)) === role;
  });
  assert(slide, '원고에서 찾을 수 없는 역할 ' + role);
  const { line, endLine } = slide.origin;
  const md = text.split('\n').slice(line - 1, endLine).join('\n').trim();
  const source = (second ? md + '\n\n---\n\n' : '') + md + '\n';
  return { source, plan:JSON.stringify({ ...policy, opening:false }) };
}

function damage(make, edit, second) {
  return (out, source, policy) => {
    make(out, source, policy);
    for (const name of ['index.html', 'deck.html']) {
      const file = path.join(out,name);
      const html = fs.readFileSync(file, 'utf8');
      const changed = edit === 'swap-value'
        ? html.replace(/(<span class="value">)(\d+)([^<]+)/, (_,start,n,unit) => start + (+n + 5) + unit)
        : html.replace('</head>', () => '<style>' + (second ? 'article[data-number="2"] ' : '') +
            edit + '</style></head>');
      assert.notEqual(changed, html, edit);
      fs.writeFileSync(file, changed);
    }
  };
}

async function controls({ out, sources, make, observe, check }) {
  const trials = [];
  for (const [group, cases] of Object.entries(groups)) {
    for (const [id,role,edit,step = 'base',second = false] of cases) {
      const n = second ? 2 : 1;
      const folder = sources[group === 'fresh' ? 'holdout' : role === 'poster' ? 'garden' : 'night-library'];
      const work = path.join(out, 'controls', group, id);
      const source = path.join(work, '다른 이름.md');
      const plan = path.join(work, 'settings.json');
      const sample = specimen(folder, role, second);
      if (!check) {
        fs.mkdirSync(work,{recursive:true});
        fs.writeFileSync(source,sample.source);
        fs.writeFileSync(plan,sample.plan);
      }
      assert.equal(fs.readFileSync(source,'utf8'),sample.source);
      assert.equal(fs.readFileSync(plan,'utf8'),sample.plan);
      const results = [];
      for (const name of ['normal','fault','repaired']) {
        const args = { source, plan, out:path.join(work, name) };
        const { report, result } = await observe(args, name === 'fault' ? damage(make, edit, second) : make);
        const shot = report.shots.find(s => s.n === n && s.mode === 'stage' && s.width === 1280);
        assert.equal(shot.role,role);
        const target = step === 'base' ? shot : report.states.find(s => s.n === n && s.step === step);
        results.push({ name, ...result, target:target.image.sha256 });
      }
      const [normal,fault,repaired] = results;
      const hit = fault.findings.some(f => f.id === id && f.role === role && f.n === n && f.step === step &&
        f.severity === 'error' && f.mode === 'stage' && f.width === 1280);
      const changed = normal.target !== fault.target;
      const restored = normal.target === repaired.target && normal.revision === repaired.revision;
      const pass = hit && changed && restored && !normal.exit && fault.exit === 1 && !repaired.exit;
      console.log(group, id, results.map(r => r.exit).join('→'), pass ? 'OK' : 'FAIL');
      trials.push({group,id,role,n,step,hit,changed,restored,pass,results});
    }
  }
  assert.equal(trials.length,24);
  return trials;
}
module.exports = { controls };
