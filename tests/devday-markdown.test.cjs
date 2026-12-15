'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { parseDocument } = require('../lib/index.cjs');
const { renderExcalidraw } = require('../lib/excalidraw.cjs');
const { build, compile, layout, diagram } = require('../examples/devday-markdown/build.cjs');

const source = id => fs.readFileSync(path.join(__dirname, '../examples/devday-markdown', id, 'slides.md'), 'utf8');
const specs = md => parseDocument(md).slides.map(layout);
const study = source('study');
const launch = source('launch');
const limits = source('limits');
const time = study.split('\n---\n').at(-1).trim();
const relation = study.split('\n---\n')[1].trim();

test('preserve document order and reuse layouts on a different topic', () => {
  for (const md of [study, launch]) {
    assert.deepEqual(specs(md).map(s => s.kind), ['cover', 'graph', 'comparison', 'chart']);
  }
  assert.deepEqual(specs(limits).map(s => s.kind), ['chart', 'document', 'document', 'chart']);
});

test('durations are data, selection follows emphasis even on the shortest or a tied bar', () => {
  const [base, short, tied, none] = [specs(study)[3], specs(launch)[3], specs(limits)[0], specs(limits)[3]];
  assert.deepEqual([base.total, short.total, tied.total, none.total], [15, 10, 15, 15]);
  assert.deepEqual([base, short, tied, none].map(s => s.bars.findIndex(b => b.focus)), [2, 0, 3, -1]);
  for (const chart of [base, tied, none]) {
    assert.deepEqual(chart.bars.map(b => b.amount / chart.max), [.4, .8, 1, .8]);
  }
  const altered = time.replaceAll('분', '초').replace('**5초**', '7초').replace('목적 정하기', '**첫 질문**');
  const [changed] = specs(altered);
  assert.deepEqual([changed.unit, changed.total, changed.max, changed.bars[0].focus], ['초', 17, 7, true]);
  assert.match(compile(altered, 'altered'), /합계 17초/);
});

test('all chart styles share the data, focus, bar lengths and proportional clock arcs', () => {
  const render = md => {
    const doc = compile(md, 'sample');
    const lengths = [...doc.matchAll(/--length:([\d.]+)%/g)].map(m => Number(m[1]));
    const arcs = [...doc.matchAll(/stroke-dasharray="([\d.]+) 100"/g)].map(m => Number(m[1]));
    const focus = [...doc.matchAll(/<li class="bar([^"]*)"/g)].map(m => m[1].includes('focus'));
    return { lengths, arcs, focus };
  };
  const first = render(time);
  assert.deepEqual(first.lengths, [40, 80, 100, 80]);
  assert.deepEqual(first.arcs, [12.8, 25.6, 32, 25.6]);
  assert.deepEqual(first.focus, [false, false, true, false]);
  const swapped = render(limits.split('\n---\n')[0]);
  assert.deepEqual(swapped, { ...first, focus: [false, false, false, true] });
  const neutral = render(limits.split('\n---\n').at(-1));
  assert.deepEqual(neutral, { ...first, focus: [false, false, false, false] });
  const short = render(launch.split('\n---\n').at(-1));
  assert.deepEqual(short.lengths, [16.66667, 100, 50]);
  assert.deepEqual(short.arcs, [9.7, 58.2, 29.1]);
  assert.deepEqual(short.focus, [true, false, false]);
});

test('ambiguous or impractical budgets keep all rows, with no inferred total', () => {
  for (const md of [
    time.replace('2분', '120초'), time.replace('2분', '0분'), time.replace('2분', '2.5분'),
    time.replace('2분', '**2분**'), time.replace('배정 시간', '평균 시간'),
    time.replace('2분', '1분').replace('5분', '20분'), time + '\n| 회고 | 2분 |',
    time.replace('목적 정하기', '목적을 정하기 위한 첫 번째 질문을 만들기')
  ]) {
    assert.equal(specs(md)[0].kind, 'document');
    const result = compile(md, 'budget');
    assert.match(result, /<table>/);
    assert.doesNotMatch(result, /class="(total|sum|plot)"/);
  }
});

test('pair labels follow unordered endpoints when a different node moves into focus', () => {
  const spec = specs(launch)[1];
  assert.deepEqual(spec.nodes.map(n => n.name), ['인터뷰', '검색 기록', '시연 대본']);
  assert.deepEqual(spec.edges, ['불편한 지점', '예시 검색어', '시연 주제']);
  const { bytes, svg } = diagram('시연', spec);
  const elements = JSON.parse(bytes).elements;
  const paths = elements.filter(e => e.type === 'arrow');
  assert.equal(paths.length, 3);
  assert.ok(paths.every(e => !e.startArrowhead && !e.endArrowhead && e.startBinding && e.endBinding));
  assert.deepEqual(renderExcalidraw(bytes), svg);
  assert.doesNotMatch(svg.toString(), /자료 요약|현재 계획|개념·비교|LLM Wiki/);
  const reversed = relation.replace('자료 요약 ↔ 현재 계획', '현재 계획 ↔ 자료 요약');
  assert.deepEqual(specs(reversed)[0].edges, specs(relation)[0].edges);
});

test('missing, duplicate, directional or unknown edges cannot complete a triangle', () => {
  for (const md of [
    relation.split('\n').slice(0, -1).join('\n'),
    relation.replace('개념·비교 ↔ 현재 계획', '현재 계획 ↔ 자료 요약'),
    relation.replace('↔', '→'), relation.replace('자료 요약 ↔', '모르는 대상 ↔'),
    relation.replace('자료 요약 ↔ 개념·비교', '자료 요약 ↔ 자료 요약'),
    relation.replace('**현재 계획**', '**자료 요약**')
  ]) {
    assert.equal(specs(md)[0].kind, 'document');
    const result = compile(md, 'incomplete');
    assert.doesNotMatch(result, /<svg/);
    assert.match(result, /<th>연결<\/th>/);
  }
});

test('untrusted markup remains literal text, and drawing validation rejects non-palette paint', () => {
  const result = compile('# 안내\n\n<span style="color:red">예시</span>', 'plain');
  assert.doesNotMatch(result, /<span style|<script/);
  assert.match(result, /&lt;span/);
  const { bytes } = diagram('관계', specs(relation)[0]);
  const data = JSON.parse(bytes);
  data.elements.find(e => e.id === 'plan-disc').backgroundColor = '#ffffff';
  assert.throws(() => renderExcalidraw(Buffer.from(JSON.stringify(data))), /색|팔레트/);
});

test('two separate builds have identical HTML, source copies and editable drawings', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devday-md-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dirs = ['first', 'second'].map(name => path.join(root, name));
  dirs.forEach(dir => build(dir));
  const files = ['index.html', 'study.md', 'launch.md', 'limits.md',
    'study-2.svg', 'launch-2.svg', 'study-2.excalidraw', 'launch-2.excalidraw'];
  for (const dir of dirs) assert.deepEqual(fs.readdirSync(dir).sort(), [...files].sort());
  for (const file of files) {
    const [first, second] = dirs.map(dir => fs.readFileSync(path.join(dir, file)));
    assert.deepEqual(first, second, file);
    if (file.endsWith('.md')) assert.equal(first.toString(), source(path.basename(file, '.md')));
  }
  const doc = fs.readFileSync(path.join(dirs[0], 'index.html'), 'utf8');
  assert.equal(doc.match(/<article /g).length, 12);
  assert.ok(['study', 'launch'].every(id => doc.includes(`aria-labelledby="${id}-2-title ${id}-2-desc"`)));
});
