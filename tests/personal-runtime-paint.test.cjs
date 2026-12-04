'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { validatePersonalRuntimePaint } = require('../lib/personal-runtime-paint.cjs');

const root = path.resolve(__dirname, '..');
const scripts = Object.fromEntries(['app.js', 'blocks.js', 'visual.js', 'deck-model.js'].map(file => [file, fs.readFileSync(path.join(root, file), 'utf8')]));
function check(file, mutate) {
  assert.ok(Object.hasOwn(scripts, file));
  const changed = mutate(scripts[file]);
  assert.notEqual(changed, scripts[file]);
  return validatePersonalRuntimePaint({ ...scripts, [file]: changed }, root);
}
const append = code => source => source + '\n' + code + '\n';
const edit = (before, after) => source => source.replace(before, after);

test('current chart, artwork and semantic icons pass with independent copy and control edits', () => {
  assert.doesNotThrow(() => validatePersonalRuntimePaint(scripts, root));
  assert.doesNotThrow(() => check('app.js', edit('"내용 편집"', '"문구 편집"')));
  assert.doesNotThrow(() => check('visual.js', edit('"관찰값 추세 · 좁은 화면"', '"모바일 관찰값"')));
  assert.doesNotThrow(() => check('blocks.js', append([
    '// CSS examples are ordinary text. node.style.background = "white";',
    'function adjustLayout(node, count) {',
    '  const revision = count / (count + 1);',
    '  if (revision) /[.{}]/.test("{}") && node.setAttribute("aria-label", `색상 안내 ${count}`);',
    '  node.style.width = String(revision * 100) + "%";',
    '  node.setAttribute("class", "chart-adjusted");',
    '}'
  ].join('\n'))));
});

test('shared scripts reject direct and computed style, stylesheet insertion and markup', () => {
  const variants = [
    ['app.js', 'document.body.style.background = "hotpink";', /CSS 쓰기/],
    ['blocks.js', 'document.body.style["back" + "groundColor"] = "white";', /CSS 쓰기/],
    ['deck-model.js', 'document.body.style.background = "white";', /CSS 쓰기/],
    ['app.js', 'document.body.st\\u0079le.cssText = "background:white";', /CSS 쓰기|직접 주입/],
    ['app.js', 'const local = document.body.style; local.background = "white";', /CSS 쓰기/],
    ['app.js', 'document.body.setAttribute("st"+"yle", "color:hotpink");', /변경할 수 없는/],
    ['app.js', 'document.body.setAttribute(`style`, "color:hotpink");', /변경할 수 없는/],
    ['app.js', 'document.body.setAttribute(`st${"yle"}`, "color:hotpink");', /명시적으로/],
    ['app.js', 'document["body"].style.setProperty("background", "var(--personal-ink)");', /검사되지 않은 CSS 변수/],
    ['app.js', 'document.body.style.setProperty("--personal-panel", "#f6f6f4");', /검사되지 않은 CSS 변수/],
    ['app.js', 'document.body.setAttributeNS(null,"style","color:white");', /직접 주입/],
    ['blocks.js', 'const wrapped = `${document.body.style.background = "hotpink"}`;', /CSS 쓰기/],
    ['blocks.js', 'document.head.append(document.createElement("STYLE"));', /새 스타일/],
    ['app.js', 'element("link", "", null);', /새 스타일/],
    ['app.js', 'const sheet = new CSSStyleSheet();', /직접 주입/],
    ['app.js', 'document.body.insertAdjacentHTML("afterbegin", "<style>*{color:white}</style>");', /직접 주입/],
    ['visual.js', 'Object.assign(document.body, {innerHTML:"<style>*{color:white}</style>"});', /직접 주입/],
    ['blocks.js', 'document.body.removeAttribute("data-style");', /변경할 수 없는/],
    ['app.js', 'document.body.dataset.style = "stage";', /CSS 쓰기|검사된 입력/]
  ];
  for (const [file, code, issue] of variants) assert.throws(() => check(file, append(code)), issue, `${file}: ${code}`);
});

test('generated chart and art reject new colors, changed role scope and large bright shapes', () => {
  for (const [file, mutate, issue] of [
    ['app.js', edit('fill: "var(--personal-canvas, #d8dee1)"', 'fill: "var(--personal-ink, #d8dee1)"'), /생성 삽화/],
    ['app.js', edit('fill: "var(--personal-rule, #e9b17c)"', 'fill: "white"'), /생성 삽화/],
    ['app.js', edit('r: 8, fill:', 'r: 100, fill:'), /생성 삽화/],
    ['visual.js', edit('bg:"var(--slide-bg)"', 'bg:"hot" + "pink"'), /차트 색 식별자/],
    ['visual.js', edit('var stroke = palette(seriesIndex, series.length - 1)', 'var stroke = "white"'), /차트 색 식별자/],
    ['visual.js', edit('colors.blue : [colors.muted', '"white" : [colors.muted'), /차트 팔레트/],
    ['visual.js', append('colors.blue = "hotpink";'), /직접 색/],
    ['visual.js', edit('r:5,fill:stroke', 'r:100,fill:stroke'), /표시 점/],
    ['visual.js', edit('fill: "none", stroke: stroke', 'fill: stroke, stroke: stroke'), /밝은 면/],
    ['visual.js', edit('"--heat-value", value < 0', '"--heat-value", true'), /검사되지 않은 CSS 변수/],
    ['visual.js', edit('"0 0 "+width+" "+height', '"0 0 3 3"'), /전체 도형/],
    ['blocks.js', edit('setAttribute("stroke", "currentColor")', 'setAttribute("stroke", "white")'), /SVG 글자와 선/],
    ['blocks.js', edit('setAttribute("stroke-width", "1.6")', 'setAttribute("stroke-width", "30")'), /연결선/],
    ['blocks.js', edit('setAttribute("viewBox", "0 0 24 24")', 'setAttribute("viewBox", "0 0 1 1")'), /일부 면을 확대/]
  ]) assert.throws(() => check(file, mutate), issue);
});

test('generated media use only validated presentation inputs', () => {
  assert.throws(() => check('app.js', edit('var src = slide.video || slide.src;', 'var src = "https://example.test/fake.svg";')), /검증된 슬라이드/);
  assert.throws(() => check('app.js', edit('item.src = src;', 'item.src = "data:image/svg+xml,<svg/>";')), /검사된 입력/);
  assert.throws(() => check('blocks.js', edit('el.setAttribute("src", value)', 'el.setAttribute("src", "https://example.test/fake.svg")')), /검증된 이미지/);
  assert.throws(() => check('blocks.js', edit('key === "alt" && node.tag === "img"', 'key === "style" && node.tag === "img"')), /명시적으로/);
});
