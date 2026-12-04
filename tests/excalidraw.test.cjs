'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { renderExcalidraw } = require('../lib/excalidraw.cjs');

const stage = metadata => ({ customData: { stage: metadata } });
const element = (id, type, attrs = {}) => ({
  id, type, x: 0, y: 0, width: 80, height: 35, angle: 0, roughness: 0, opacity: 100,
  fillStyle: 'solid', strokeStyle: 'solid', strokeWidth: 2, strokeColor: 'transparent', backgroundColor: 'transparent',
  roundness: null, isDeleted: false, groupIds: [], boundElements: [], frameId: null, link: null, ...attrs
});
const scene = (...elements) => ({
  type: 'excalidraw', version: 2, source: 'https://excalidraw.com', appState: { viewBackgroundColor: '#080808' }, files: {}, elements
});
const canvas = () => element('canvas', 'rectangle', {
  width: 600, height: 300, backgroundColor: '#080808', ...stage({ canvas: true, title: '관계 & 흐름', description: 'A < B' })
});
const label = (id, attrs) => element(id, 'text', {
  fontFamily: 2, fontSize: 24, lineHeight: 1.15, textAlign: 'left', verticalAlign: 'top',
  text: '한글', strokeColor: '#f6f6f4', ...attrs
});

function render(value) {
  return renderExcalidraw(Buffer.from(JSON.stringify(value)), 'fixtures/native.excalidraw');
}

test('uses native scene primitives, ordering, grouped observation and actual relation points', () => {
  const start = element('n1', 'rectangle', {
    x: 20, y: 130, groupIds: ['start'], boundElements: [{ id: 'a1', type: 'arrow' }],
    ...stage({ nodeId: 'source', observeId: 'source-card' })
  });
  const finish = element('n2', 'rectangle', {
    x: 240, y: 70, backgroundColor: '#1b1b1b', boundElements: [{ id: 'a1', type: 'arrow' }],
    ...stage({ nodeId: 'target' })
  });
  const arrow = element('a1', 'arrow', {
    x: 100, y: 147.5, width: 140, height: 60, points: [[0, 0], [120, -60], [140, -60]], strokeColor: '#24A8FF',
    startArrowhead: null, endArrowhead: null,
    startBinding: { elementId: 'n1', fixedPoint: [1, 0.5], mode: 'inside' },
    endBinding: { elementId: 'n2', fixedPoint: [0, 0.5], mode: 'inside' }, groupIds: ['lines'],
    ...stage({ edgeId: 'related', from: 'source', to: 'target', fromPort: 'east', toPort: 'west', observeId: 'relations' })
  });
  const secondLine = element('a2', 'line', {
    x: 140, y: 70, width: 0, height: 20, points: [[0, 0], [0, 20]], strokeColor: '#353535', groupIds: ['lines']
  });
  const glyph = label('t1', { x: 40, y: 140, groupIds: ['start'], text: '근거 < 문서 & 요약' });
  const point = element('e1', 'ellipse', { x: 96, y: 143.5, width: 8, height: 8, backgroundColor: '#24a8ff' });
  const input = scene(canvas(), arrow, secondLine, start, glyph, finish, point);
  const svg = render(input);
  assert.deepEqual(svg, renderExcalidraw(Buffer.from(JSON.stringify(input, null, 2)), 'fixtures/native.excalidraw'));
  assert.match(String(svg), /width="600" height="300" viewBox="0 0 600 300"[^>]+data-stage-source="excalidraw"/);
  assert.match(String(svg), /<title id="title">관계 &amp; 흐름<\/title>\n<desc id="desc">A &lt; B<\/desc>/);
  assert.match(String(svg), /<g data-observe-id="relations">\n<path data-edge-id="related" data-from="source" data-to="target" data-from-port="east" data-to-port="west" d="M100 147.5L220 87.5L240 87.5"/);
  assert.match(String(svg), /<g data-node-id="source" data-observe-id="source-card">\n<rect x="20" y="130"[^>]+>\n<text x="40" y="160.28046875"[^>]+>근거 &lt; 문서 &amp; 요약<\/text>\n<\/g>/);
  assert.match(String(svg), /<ellipse cx="100" cy="147.5" rx="4" ry="4" fill="var\(--stage-link\)"/);
  const edited = structuredClone(input);
  const nativeText = edited.elements.find(item => item.id === 't1');
  nativeText.x += 5;
  nativeText.text = '수정한 제목';
  const editedSvg = String(render(edited));
  assert.match(editedSvg, /<text x="45"[^>]+>수정한 제목<\/text>/);
  assert.doesNotMatch(editedSvg, /근거 &lt; 문서/);
});

test('fits ordinary editor-native shapes, open arrows, and bound Nunito text without custom metadata', () => {
  const decision = element('decision', 'diamond', {
    x: -60, y: 0, width: 100, height: 70, backgroundColor: '#1b1b1b', strokeColor: '#353535',
    boundElements: [{ id: 'decision-label', type: 'text' }]
  });
  const arrow = element('next', 'arrow', {
    x: 40, y: 35, width: 100, height: 0, points: [[0, 0], [100, 0]], endArrowhead: 'arrow',
    strokeColor: '#24a8ff', fillStyle: 'hachure'
  });
  const note = label('decision-label', {
    x: -38, y: 1, width: 60, height: 60, roughness: 1, fillStyle: 'hachure', fontFamily: 6, fontSize: 16,
    lineHeight: 1.25, containerId: 'decision', verticalAlign: 'middle', textAlign: 'center', text: '다음\n\n단계'
  });
  const svg = String(render(scene(decision, note, arrow)));
  assert.match(svg, /width="250" height="120" viewBox="-85 -25 250 120"/);
  assert.match(svg, /<title id="title">native<\/title>/);
  assert.match(svg, /<rect x="-85" y="-25" width="250" height="120" fill="var\(--stage-canvas\)"\/>/);
  assert.match(svg, /<polygon points="-10 0 40 35 -10 70 -60 35"/);
  assert.match(svg, /x="-8" y="16.264" font-family="Nunito,[^"]+" font-size="16" text-anchor="middle"[^>]+>다음<\/text>/);
  assert.match(svg, /x="-8" y="56.263\d*"[^>]+>단계<\/text>/);
  assert.match(svg, /<path d="M40 35L140 35M[\d.]+ [\d.]+L140 35L[\d.]+ [\d.]+"/);
});

test('validates palette and unsupported source features before emitting SVG', () => {
  const rectangle = attrs => element('box', 'rectangle', { x: 40, y: 50, backgroundColor: '#1b1b1b', ...attrs });
  const rejected = [
    [scene(canvas(), rectangle({ backgroundColor: '#ff0000' })), /backgroundColor.*고정 팔레트/],
    [scene(canvas(), rectangle({ width: 560, height: 240, backgroundColor: '#f6f6f4' })), /밝은 채우기/],
    [scene(canvas(), rectangle({ opacity: 70 })), /opacity 100/],
    [scene(canvas(), rectangle({ roundness: { type: 4 } })), /모서리 둥글기/],
    [scene(canvas(), rectangle({ svg: '<svg />' })), /네이티브 속성.*svg/],
    [scene(canvas(), rectangle({ customData: { stage: { rawSvg: '<rect />' } } })), /Stage 메타데이터.*rawSvg/],
    [scene(canvas(), element('image', 'image')), /네이티브 요소.*image/],
    [scene(canvas(), label('emoji', { text: '🟦' })), /색상 이모지/],
    [scene(canvas(), label('text', { text: '\ud800' })), /유효한 문자열/],
    [scene(canvas(), rectangle({ backgroundColor: 'transparent' })), /전경 요소/],
    [scene(rectangle(), canvas()), /명시 캔버스/],
    [{ ...scene(rectangle()), files: { 'asset': { dataURL: 'data:image/svg+xml,svg' } } }, /첨부 파일 없는/],
    [{ ...scene(rectangle()), appState: { viewBackgroundColor: '#ffffff' } }, /viewBackgroundColor.*고정 팔레트/]
  ];
  for (const [input, reason] of rejected) assert.throws(() => render(input), reason);
  assert.throws(() => renderExcalidraw(Buffer.from([0xc0, 0xaf]), 'fixtures/invalid.excalidraw'), /invalid\.excalidraw.*UTF-8 JSON/);
});

test('rejects misleading or stale editing relationships and unsupported arrow shapes', () => {
  const shape = element('decision', 'rectangle', { backgroundColor: '#1b1b1b', boundElements: [{ id: 'missing', type: 'arrow' }] });
  assert.throws(() => render(scene(canvas(), shape)), /boundElements/);
  const relation = attrs => element('a1', 'arrow', {
    x: 80, y: 50, width: 60, height: 0, points: [[0, 0], [60, 0]], strokeColor: '#24a8ff', endArrowhead: null, ...attrs
  });
  assert.throws(() => render(scene(canvas(), relation({ endArrowhead: 'triangle' }))), /기본 열린 화살촉/);
  assert.throws(() => render(scene(canvas(), relation({ endArrowhead: undefined }))), /기본 열린 화살촉/);
  assert.throws(() => render(scene(canvas(), relation({ width: 100 }))), /points가 이루는 실제 경계/);
  assert.throws(() => render(scene(canvas(), relation(stage({ edgeId: 'broken', from: 'left', to: 'right', fromPort: 'north', toPort: 'south' })))), /양 끝 노드/);
});
