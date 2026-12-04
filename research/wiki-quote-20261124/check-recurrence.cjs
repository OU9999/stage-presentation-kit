'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { evaluate, SOURCE, CONTRACT, COVERAGE } = require('../../scripts/llm-wiki-keynote-qa.cjs');
const { collectInputs, sha256 } = require('../../scripts/design-review.cjs');

const root = path.resolve(__dirname, '../..');
const read = file => fs.readFileSync(path.resolve(root, file), 'utf8');
const json = file => JSON.parse(read(file));
const [manifestPath, metricsPath] = process.argv.slice(2);
if (!manifestPath || !metricsPath) throw new Error('발표 manifest.json과 해당 svg-metrics.json의 저장소 상대 경로가 필요합니다.');
const metrics = json(metricsPath);
assert.equal(path.resolve(root, manifestPath), path.resolve(root, metrics.captureManifest.path));
const contract = json(CONTRACT);
const image = contract.slides.find(slide => slide.id === 'meeting-article').images[0];
const currentInputs = collectInputs({ repoRoot: root, source: SOURCE }).inputs;
for (const name of ['AGENTS.md', 'DESIGN.md', CONTRACT, COVERAGE]) currentInputs[name] = sha256(read(name));
const inputs = {
  source: read(SOURCE), contract, coverage: json(COVERAGE), readFile: read,
  readAsset: name => fs.readFileSync(path.join(root, name)), currentInputs,
  actualPreserved: Object.fromEntries(Object.keys(contract.preservation.files).map(name => [name, sha256(fs.readFileSync(path.join(root, name)))])),
  manifest: json(manifestPath), manifestPath: metrics.captureManifest.path, manifestSha256: sha256(read(manifestPath)),
  svgMetrics: metrics, mode: 'current'
};
const baseline = evaluate(inputs);
assert.equal(baseline.status, 'pass', '현재 입력·실제 브라우저 관측이 먼저 통과해야 합니다.');
const results = [];
function reject(label, overrides, id, status) {
  const result = evaluate({ ...inputs, ...overrides });
  assert.equal(result.checks.find(check => check.id === id && check.status === status)?.status, status, label);
  results.push({ label, id, status });
}
for (const [label, geometry] of [
  ['허용된 회색 패널', '<rect x="0" y="0" width="900" height="650" fill="var(--stage-panel)"/>'],
  ['허용된 주황 밑줄', '<path d="M24 450H450" fill="none" stroke="var(--stage-action)" stroke-width="3"/>']
]) {
  reject(label, { mode: 'source', readFile(name) {
    return name === image.path ? read(name).replace('</svg>', geometry + '</svg>') : read(name);
  } }, 'text-only-source-meeting-article', 'contract-invalid');
}
for (const part of ['quote', 'media', 'image']) {
  const manifest = structuredClone(inputs.manifest);
  manifest.observations.find(row => Number(row.index) === 2).quoteSurfaces[part].background = 'rgb(27, 27, 27)';
  reject('브라우저 관측에 다시 나타난 면 · ' + part, { manifest }, 'text-only-surfaces', 'regression');
}
console.log(JSON.stringify({ current: baseline.summary, rejected: results }, null, 2));
