'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { buildProject } = require('../lib/project.cjs');

const app = fs.readFileSync(require.resolve('../app.js'), 'utf8');
function loadFunctions(from, to, context) {
  const first = app.indexOf(from);
  const last = app.indexOf(to, first + from.length);
  assert.ok(first >= 0 && last > first);
  vm.runInNewContext(app.slice(first, last), context);
}

function audience({ detail = false } = {}) {
  const note = { textContent: '' };
  const buttons = ['기록하는 장면', '함께 듣는 장면'].map((description, index) => ({
    dataset: { description, evidenceIndex: String(index) },
    closest: () => ({ querySelector: () => ({ cloneNode: () => ({
      src: 'assets/photo-' + index + '.svg', classList: { add() {} }, style: {}
    }) }) }),
    setAttribute(key, value) { this[key] = value; }
  }));
  const featured = { hidden: true, replaceChildren(...children) { this.children = children; } };
  const excerpt = { textContent: '' };
  const caption = { textContent: '', hidden: true };
  const copy = { hidden: true, querySelector: selector => selector === '.evidence-detail-excerpt' ? excerpt : caption };
  const nodes = { '.evidence-featured-media': featured, '.evidence-featured-copy': copy };
  const article = {
    dataset: detail ? { evidenceLayout: 'detail' } : {},
    querySelector: selector => nodes[selector] || note,
    querySelectorAll: () => buttons
  };
  const context = {
    state: { index: 0, mode: 'present', editing: false, evidence: -1 },
    stage: { children: [article] }, isPresenter: false, syncPresenter() {}, element: () => ({})
  };
  loadFunctions('  function paintFeaturedEvidence(', '  // Artwork', context);
  return { context, article, buttons, note, featured, copy, excerpt, caption };
}

test('selecting, switching and clearing an image only changes its pressed state and authored description', () => {
  const { context, buttons, note } = audience();
  for (const index of [0, 1, -1]) {
    assert.equal(context.chooseEvidence(index), true);
    assert.equal(context.state.evidence, index);
    assert.deepEqual(buttons.map(b => b['aria-pressed']), buttons.map((_, i) => String(i === index)));
    assert.equal(note.textContent, buttons[index]?.dataset.description || '');
  }
  for (const invalid of [null, 0.5, 2, -2]) assert.equal(context.chooseEvidence(invalid), false);
  context.state.mode = 'read';
  assert.equal(context.chooseEvidence(1), false);
  context.state.mode = 'present';
  context.state.editing = true;
  assert.equal(context.chooseEvidence(1), false);
  assert.equal(note.textContent, '');
});

test('personal result details expose only the selected result and keep the live description with its excerpt', () => {
  const { context, article, buttons, note, featured, copy, excerpt, caption } = audience({ detail: true });
  buttons[0].dataset.excerpt = '첫 자료에서 실제로 쓴 문장';
  for (const selected of [0, 1, -1]) {
    assert.equal(context.chooseEvidence(selected), true);
    assert.equal(featured.hidden, selected === -1);
    assert.equal(copy.hidden, selected === -1);
    assert.equal(article.dataset.evidenceActive, selected === -1 ? undefined : String(selected));
    assert.equal(featured.children[0]?.src, selected === -1 ? undefined : 'assets/photo-' + selected + '.svg');
  }
  assert.equal(note.textContent, '');
  assert.equal(context.chooseEvidence(0), true);
  assert.equal(note.textContent, '기록하는 장면 첫 자료에서 실제로 쓴 문장');
  assert.equal(excerpt.textContent, '첫 자료에서 실제로 쓴 문장');
  assert.equal(caption.textContent, '기록하는 장면');
  assert.equal(caption.hidden, false);
  assert.equal(context.chooseEvidence(1), true);
  assert.equal(note.textContent, '함께 듣는 장면');
  assert.equal(excerpt.textContent, '함께 듣는 장면');
  assert.equal(caption.hidden, true);
});

test('personal unframed result builds bind displayed excerpts to visible source SVG text and preserve fallback assets', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'stage-result-detail-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const talk = path.join(directory, 'talks', 'sample');
  fs.mkdirSync(talk, { recursive: true });
  const configPath = path.join(directory, 'stage.config.json');
  fs.writeFileSync(configPath, JSON.stringify({ style: 'personal', sourceDir: 'talks', outputDir: 'out' }));
  const names = ['marked', 'title', 'bare', 'titled-surface'];
  const source = '\x60\x60\x60stage\n' + JSON.stringify({ layout: 'results', variant: 'unframed', title: '세 가지 출력', items:
    names.map(name => ({ src: './' + name + '.svg', alt: name + ' 설명' })) }) + '\n\x60\x60\x60';
  const manuscript = path.join(talk, 'slides.md');
  fs.writeFileSync(manuscript, source);
  const makeSvg = (title = '', markup = '') =>
    '<svg xmlns="http://www.w3.org/2000/svg" data-stage-theme="stage" data-material-kind="document-reconstruction" viewBox="0 0 100 100" fill="var(--stage-ink)">' +
    '<style>:root{--stage-ink:#f6f6f4}</style>' + title + markup + '</svg>';
  const marked = path.join(talk, 'marked.svg');
  const normal = makeSvg('<title>전체 자료 제목</title>',
    '<text x="5" y="24" font-size="10" data-stage-excerpt="true">찾기 &amp; 검토</text>' +
    '<text x="5" y="45" font-size="10" data-stage-excerpt="true">근거 확인</text>');
  fs.writeFileSync(marked, normal);
  fs.writeFileSync(path.join(talk, 'title.svg'), makeSvg('<title>원본 SVG 제목</title>'));
  fs.writeFileSync(path.join(talk, 'bare.svg'), makeSvg());
  fs.writeFileSync(path.join(talk, 'titled-surface.svg'), makeSvg('<title>스터디 위키</title>',
    '<text x="5" y="24" font-size="10"><tspan>스터디</tspan><tspan> 위키</tspan></text>'));
  buildProject({ configPath });
  const contentFile = path.join(directory, 'out', 'sample', 'content.js');
  const content = fs.readFileSync(contentFile, 'utf8');
  const script = { window: {} };
  vm.runInNewContext(content, script);
  const items = Array.from(script.window.PRESENTATION.slides[0].items);
  assert.deepEqual(items.map(item => item.evidenceExcerpt), ['찾기 & 검토 근거 확인', '원본 SVG 제목', undefined, undefined]);
  assert.deepEqual(items.map(item => item.alt), names.map(name => name + ' 설명'));
  assert.equal(fs.readFileSync(manuscript, 'utf8'), source);
  assert.deepEqual(buildProject({ configPath, check: true }).differences, []);
  for (const [bytes, error] of [
    [normal.replace('<text x="5" y="24" font-size="10"', '<text x="5" y="24" font-size="0"'), /실제로 보이는 SVG 텍스트/],
    [normal.replace('<text x="5" y="24" font-size="10"', '<text x="5" y="24" font-size="10" fill="none"'), /실제로 보이는 SVG 텍스트/],
    [normal.replace('data-stage-excerpt="true"', 'data-stage-excerpt="false"'), /실제 글자가 담긴 단일 text/],
    [normal.replace('fill="var(--stage-ink)"', 'fill="#b1a084"'), /paint는 none/]
  ]) {
    fs.writeFileSync(marked, bytes);
    for (const check of [false, true]) assert.throws(() => buildProject({ configPath, check }), error);
    assert.equal(fs.readFileSync(contentFile, 'utf8'), content);
  }
});

test('presenter requests carry the current slide and wait for the audience to confirm the selection', () => {
  const { context, article, note } = audience();
  const messages = [];
  Object.assign(context, {
    isPresenter: true,
    document: { querySelector: () => article },
    remoteAllowsEvidence: false,
    sendToAudience: (kind, message) => messages.push([kind, message.index, message.selected])
  });
  assert.equal(context.chooseEvidence(1), false);
  context.remoteAllowsEvidence = true;
  context.state.index = 3;
  assert.equal(context.chooseEvidence(1), true);
  assert.deepEqual(messages, [['evidence', 3, 1]]);
  assert.equal(note.textContent, '');
});

test('personal evidence captions rebalance only a measured one-character last line', () => {
  const { context } = audience();
  context.state.themeLocked = true;
  let rows, start;
  const note = { firstChild: {}, dataset: {} };
  context.document = {
    createRange: () => ({
      setStart(_text, offset) { start = offset; },
      setEnd() {},
      getClientRects() { return [{ top: rows[start] }]; }
    })
  };
  for (const [firstLine, lastLine] of [
    ['입문자 활동안의 시간과 할 일이', '행으로 나뉜 일정표'],
    ['주제 메모와 개념·비교, 질문 노트와', '활동안을 연결한 지도'],
    ['입문자가 무엇부터 할지 정리한 질문과', '답'],
    ['모임 전 할 일과 근거를 찾을 경로,', '다음 질문을 적은 안내 예']
  ]) {
    note.firstChild.data = firstLine + ' ' + lastLine;
    rows = Array.from(note.firstChild.data, (_, index) => index <= firstLine.length ? 15 : 45);
    context.protectEvidenceLastLine(note);
    assert.equal(note.dataset.singleCharacterLastLine, lastLine === '답' ? 'true' : undefined);
  }
});
