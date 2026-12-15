'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { parseDocument } = require('../lib/index.cjs');
const { renderExcalidraw } = require('../lib/excalidraw.cjs');
const { renderDrawing, palette } = require('../examples/devday-markdown/devday.cjs');
const { build, compile, layout, diagram } = require('../examples/devday-markdown/build.cjs');

const source = id => fs.readFileSync(path.join(__dirname, '../examples/devday-markdown', id, 'slides.md'), 'utf8');
const specs = md => parseDocument(md).slides.map(layout);
const study = source('study');
const launch = source('launch');
const limits = source('limits');
const visuals = source('visuals');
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

test('the visual gallery is an ordinary manuscript with twelve different examples', () => {
  const kinds = ['metric', 'magnitude', 'trend', 'share', 'paired', 'matrix', 'timeline',
    'process', 'graph', 'quote', 'code', 'photo'];
  assert.deepEqual(specs(visuals).map(s => s.kind), kinds);
  const doc = compile(visuals, 'gallery', () => {});
  assert.match(doc, /제목은 잊어도<br><strong>누구와 이야기했는지/);
  assert.doesNotMatch(doc, /class="total"|class="sum"/);
  assert.match(doc, /data-column="2"/);
  assert.match(doc, /class="point after low"/);
  assert.match(doc, /class="piece selected" style="width:46%"/);
  assert.match(doc, /class="bar focus" style="--length:100%"/);
});

test('unreliable labels, totals, axes, directions and units preserve the table', () => {
  const parts = visuals.split('\n---\n');
  const invalid = [
    '# 빈 표\n\n수집 전\n\n| 항목 | 건수 |\n| --- | --- |',
    parts[0].replace('84%', '8.4%'),
    parts[0].replace('84%', '101%'), parts[1].replace('24건','24명'),
    parts[2].replace('| 3주 |','| 4주 |'), parts[2].replace('| 6주 |','| 8주 |'),
    parts[2].replace('39초','-39초'), parts[2].replace('39초','39.2초'),
    parts[3].replace('22%', '21%'), parts[3].replace('날짜', '**날짜**'),
    parts[4].replace('16초', '48초'), parts[4].replace('41초','41명'),
    parts[5].replace('제목 검색','**제목 검색**'),
    parts[6].replace('6월', '9월'), parts[7].replace('원문 대조', '너무 긴 설명을 그대로 포함')
  ];
  for (const sample of invalid) {
    assert.equal(specs(sample)[0].kind, 'document', sample);
    assert.match(compile(sample, 'check'), /<table>/);
  }
});

test('alternate data uses a zero baseline and preserves increases, decreases and selection', () => {
  const parts = visuals.split('\n---\n');
  const trend = parts[2].replace('42초','0초').replace('39초','78초');
  const result = compile(trend, 'changed');
  assert.match(result, /points="0,240 [^"]*400,0 /);
  const growth = compile(parts[4].replace('48초','8초'), 'growth');
  assert.match(growth, /class="point before low"/);
  assert.match(growth, /class="point after high"/);
  const columns = compile(parts[1].replace('8건','0건'), 'columns');
  assert.match(columns, /bar zero" style="--length:0%"/);
  assert.doesNotMatch(columns, /class="total"|class="sum"/);
});

for (const [style, render] of [['personal', renderExcalidraw], ['devday', renderDrawing]]) {
  test(style + ' exports are editable and their line endpoints stay bound', () => {
    const files = new Map();
    compile(visuals, 'gallery', (key,bytes) => files.set(key,bytes), style);
    for (const [index,count,head] of [[7,3,null],[8,2,'arrow'],[9,3,null]]) {
      const bytes = files.get('gallery-' + index + '.excalidraw');
      assert.deepEqual(render(bytes), files.get('gallery-' + index + '.svg'));
      const { elements } = JSON.parse(bytes);
      const edges = elements.filter(e => e.type === 'arrow');
      assert.equal(edges.length, count);
      for (const edge of edges) {
        assert.equal(edge.endArrowhead, head);
        assert.ok(edge.startBinding && edge.endBinding);
        if (index === 9) continue;
        const a = elements.find(e => e.id === edge.startBinding.elementId);
        const b = elements.find(e => e.id === edge.endBinding.elementId);
        assert.equal(a.x + a.width, edge.x);
        assert.equal(b.x, edge.x + edge.points.at(-1)[0]);
        assert.equal(a.y + a.height / 2, edge.y);
        assert.equal(b.y + b.height / 2, edge.y);
      }
    }
  });
}

test('DevDay presentation colors never alter personal drawing policy or accept undeclared paints', () => {
  const { bytes, svg } = diagram('관계', specs(relation)[0], 'devday');
  assert.throws(() => renderExcalidraw(bytes), /색|팔레트/);
  assert.ok(svg.includes(palette.purple));
  assert.ok(!JSON.parse(bytes).elements.some(e => e.type === 'line'));
  const alternate = JSON.parse(bytes);
  const disc = alternate.elements.find(e => e.id === 'source-disc');
  disc.backgroundColor = '#ababab';
  assert.throws(() => renderDrawing(JSON.stringify(alternate)), /팔레트/);
  disc.backgroundColor = palette.action;
  disc.width = 400;
  assert.throws(() => renderDrawing(JSON.stringify(alternate)), /작은 원/);
  assert.throws(() => compile(study,'study',null,'unknown'), /스타일/);
});

test('DevDay ties color to the selected cell and duration, not to the example text', () => {
  const md = visuals.split('\n---\n')[6];
  for (const [markup, selected, other] of [[md,'detail-2','main-2'],
    [md.replace('5월 | **사내 시험**','**5월** | 사내 시험'),'main-2','detail-2']]) {
    const files = new Map();
    compile(markup,'timeline',(k,v) => files.set(k,v));
    const { elements } = JSON.parse(files.get('timeline-1.excalidraw'));
    assert.equal(elements.find(e => e.id === selected).strokeColor, palette.action);
    assert.equal(elements.find(e => e.id === other).strokeColor, palette.ink);
    assert.ok(elements.filter(e => e.type === 'arrow').every(e => e.strokeColor === palette.muted));
  }
  assert.match(compile(launch.split('\n---\n').at(-1),'time'), /bar focus short/);
  assert.doesNotMatch(compile(time,'time'), /bar focus short/);
  const neutral = diagram('관계', specs(relation.replace('**현재 계획**','현재 계획'))[0],'devday');
  const nodes = JSON.parse(neutral.bytes).elements.filter(e => e.type === 'ellipse');
  assert.deepEqual(nodes.map(n => n.width),[30,30,30]);
});

test('personal builds keep the original palette, ornament, drawings and font stack', t => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'devday-personal-'));
  t.after(() => fs.rmSync(out, {recursive:true,force:true}));
  build(out, undefined, 'personal');
  const doc = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  assert.match(doc, /data-style="personal"/);
  assert.doesNotMatch(doc, /PretendardVariable/);
  assert.ok(!fs.existsSync(path.join(out, 'PretendardVariable.woff2')));
  const original = fs.readFileSync(path.join(out, 'study-2.excalidraw'));
  assert.deepEqual(renderExcalidraw(original), fs.readFileSync(path.join(out,'study-2.svg')));
  assert.ok(JSON.parse(original).elements.some(e => e.type === 'line'));
});

test('a separate manuscript can be built and non-library images are refused', t => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'devday-user-'));
  t.after(() => fs.rmSync(out, { recursive:true, force:true }));
  const input = path.join(out, 'original.md');
  fs.writeFileSync(input, visuals.split('\n---\n')[1].replace('어디서 찾았을까?', '직접 만든 자료'));
  build(out, input);
  const html = fs.readFileSync(path.join(out,'index.html'), 'utf8');
  assert.match(html, /data-deck="custom" data-number="1" data-kind="magnitude"/);
  assert.match(html, /직접 만든 자료/);
  assert.equal(html.match(/<article /g).length, 1);
  for (const bad of ['../assets/write.jpg','./photos/other.svg','https://example.org/write.jpg']) {
    assert.throws(() => compile(visuals.split('\n---\n').at(-1).replace('./photos/write.jpg', bad), 'photo'));
  }
});

test('two separate builds have identical HTML, source copies and editable drawings', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devday-md-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dirs = ['first', 'second'].map(name => path.join(root, name));
  dirs.forEach(dir => build(dir));
  const files = ['index.html', 'PretendardVariable.woff2', 'OFL.txt', 'study.md', 'launch.md', 'limits.md', 'visuals.md', 'photos/write.jpg',
    ...['study-2','launch-2','visuals-7','visuals-8','visuals-9'].flatMap(name => [name+'.svg',name+'.excalidraw'])];
  for (const dir of dirs) {
    const built = fs.readdirSync(dir, {recursive:true}).filter(name => fs.statSync(path.join(dir,name)).isFile());
    assert.deepEqual(built.sort(), [...files].sort());
  }
  for (const file of files) {
    const [first, second] = dirs.map(dir => fs.readFileSync(path.join(dir, file)));
    assert.deepEqual(first, second, file);
    if (file.endsWith('.md')) assert.equal(first.toString(), source(path.basename(file, '.md')));
  }
  const doc = fs.readFileSync(path.join(dirs[0], 'index.html'), 'utf8');
  assert.equal(doc.match(/<article /g).length, 24);
  assert.ok(['study', 'launch'].every(id => doc.includes(`aria-labelledby="${id}-2-title ${id}-2-desc"`)));
});
