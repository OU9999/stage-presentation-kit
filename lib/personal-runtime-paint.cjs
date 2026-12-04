'use strict';

const path = require('node:path');
const { Script } = require('node:vm');

const files = ['app.js', 'blocks.js', 'visual.js', 'deck-model.js'];
const identifier = /(?:[$_\p{ID_Start}]|\\u(?:[\da-fA-F]{4}|\{[\da-fA-F]+\}))(?:[$_\p{ID_Continue}\u200c\u200d]|\\u(?:[\da-fA-F]{4}|\{[\da-fA-F]+\}))*/uy;
const quoted = /"(?:\\(?:\r\n|[\s\S])|[^"\\\r\n])*"|'(?:\\(?:\r\n|[\s\S])|[^'\\\r\n])*'/y;
const regex = /\/(?:\\[^\r\n]|\[(?:\\[^\r\n]|[^\]\\\r\n])*\]|[^[/\\\r\n])+\/[a-z]*/y;
const safeStyle = new Set('textAlign left width objectFit objectPosition transform transformOrigin gridRow gridColumn fontSize'.split(' '));
const sizing = new Set('--series-title-height --gallery-count --category-count --bento-columns --bento-rows --stage-scale --md-steps --md-share --md-columns --md-rows --md-column --md-row --md-col-span --md-row-span --q-row-count --q-zero --flow-count --heat-columns --heat-strength --bar-opacity'.split(' '));
const unsafeMember = new Set('cssText insertRule deleteRule addRule replaceSync adoptedStyleSheets attributeStyleMap computedStyleMap innerHTML outerHTML insertAdjacentHTML getContext fillStyle strokeStyle cssRules styleSheets createContextualFragment parseFromString setAttributeNS setAttributeNode setAttributeNodeNS CSSStyleSheet'.split(' '));
const specialTag = new Set('style link script iframe object embed canvas svg image font body marquee'.split(' '));
const svgFields = new Set('viewBox role aria-label x y x1 x2 y1 y2 cx cy r points fill stroke stroke-width stroke-linecap stroke-linejoin font-size text-anchor'.split(' '));
const modifying = new Set(['=', '+=', '-=', '*=', '/=', '||=', '&&=', '??=', '++', '--']);

function decode(value) {
  return value.replace(/\\(?:u\{([\da-fA-F]+)\}|u([\da-fA-F]{4})|x([\da-fA-F]{2})|(\r\n|[\s\S]))/g, (_, point, unicode, hex, char) => {
    if (point || unicode || hex) return String.fromCodePoint(parseInt(point || unicode || hex, 16));
    return ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', 0: '\0', '\n': '', '\r': '', '\r\n': '' })[char] ?? char;
  });
}

// Parse with Node first. The token reader then ignores comments, layout and quote style
// while retaining syntax inside template expressions and treating text as literal data.
function tokensOf(source) {
  const tokens = [];
  let offset = 0;
  const push = (value, type, start) => tokens.push({ value, type, start });
  const skip = re => { re.lastIndex = offset; const match = re.exec(source); if (match) offset = re.lastIndex; return match?.[0]; };
  const ignored = /(?:\s+|\/\/[^\r\n]*|\/\*[\s\S]*?\*\/)+/y;
  const number = /(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?/y;
  const operator = /(?:===|!==|\.\.\.|\?\?=|&&=|\|\|=|\?\.|=>|==|!=|<=|>=|\+\+|--|\+=|-=|\*=|\/=|\?\?|&&|\|\|)/y;
  function template() {
    let start = offset++;
    let interpolated = false;
    while (offset < source.length) {
      if (source[offset] === '\\') { offset += 2; continue; }
      if (source[offset] === '`') {
        push(decode(source.slice(start + 1, offset)), interpolated ? 'template' : 'string', start);
        offset++;
        return;
      }
      if (source.startsWith('${', offset)) {
        push(decode(source.slice(start + 1, offset)), 'template', start);
        push('{', 'syntax', offset + 1);
        offset += 2;
        read(true);
        start = offset - 1;
        interpolated = true;
      } else offset++;
    }
  }
  function read(interpolation = false) {
    let depth = 0;
    const parens = [];
    let afterControl = false;
    while (offset < source.length) {
      if (skip(ignored)) continue;
      const start = offset;
      if (source[offset] === '`') { template(); continue; }
      const string = skip(quoted);
      if (string) { push(decode(string.slice(1, -1)), 'string', start); continue; }
      const prior = tokens.at(-1);
      if (source[offset] === '/' && (afterControl || !prior || /^(?:[({\[;,=:!?]|&&|\|\||=>|return|throw|case|else)$/.test(prior.value))) {
        const literal = skip(regex);
        if (literal) { afterControl = false; push(literal, 'regex', start); continue; }
      }
      afterControl = false;
      const name = skip(identifier);
      if (name) { push(decode(name), 'word', start); continue; }
      const numeral = skip(number);
      if (numeral) { push(numeral, 'number', start); continue; }
      const symbol = skip(operator) || source[offset++];
      push(symbol, 'syntax', start);
      if (symbol === '(') parens.push(/^(?:if|while|for|with|switch|catch)$/.test(prior?.value || ''));
      if (symbol === ')') afterControl = parens.pop();
      if (symbol === '{') depth++;
      if (symbol === '}' && --depth < 0 && interpolation) return;
    }
  }
  read();
  return tokens;
}

const code = tokens => JSON.stringify(tokens.map(({ type, value }) => [type, value]));
const normalized = source => code(tokensOf(source));
const reviewed = values => new Set(values.map(normalized));
const paletteFunction = normalized('function palette(index,last){var colors=api().colors; return index===last ? colors.blue : [colors.muted,colors.purple,colors.green][index%3];}');
const visualColors = normalized('{bg:"var(--slide-bg)",text:"var(--slide-text)",muted:"var(--slide-muted)",line:"var(--slide-line)",blue:"var(--slide-accent)",green:"var(--visual-green)",purple:"var(--visual-purple)",orange:"var(--visual-orange)"}');
const paintWrites = new Map(Object.entries({
  '--series-color': ['palette(index,series.length-1)', 'palette(seriesIndex,series.length-1)'],
  '--bar-fill': ['palette(seriesIndex,series.length-1)'],
  '--composition-fill': ['shades[index%shades.length]'],
  '--heat-fill': ['"color-mix(in srgb, " + (value < 0 ? D.colors.orange : D.colors.blue) + " " + strength + "%, var(--slide-bg))"'],
  '--heat-ink': ['strength > 60 ? "var(--visual-cell-ink, #080808)" : D.colors.text'],
  '--heat-value': ['value < 0 ? "var(--personal-action)" : "var(--personal-link)"']
}).map(([key, expressions]) => [key, reviewed(expressions)]));
const upstream = new Map(Object.entries({
  colors: ['api().colors'],
  color: ['api().colors', 'active ? D.colors.blue : D.colors.muted'],
  stroke: ['palette(seriesIndex,series.length-1)'],
  shades: ['[colors.blue,colors.purple,colors.green,colors.orange,colors.muted]'],
  D: ['helpers()', 'local.VisualDesign']
}).map(([key, expressions]) => [key, reviewed(expressions)]));
upstream.get('colors').add(visualColors);
const chartPaint = reviewed([
  '"none"', 'opts.fill||colors.text', 'color', 'stroke', 'color.muted', 'color.line', 'tick===0 ? color.muted : color.line',
  'D.colors.muted', 'D.colors.bg', 'strong ? D.colors.muted : D.colors.line', 'active ? D.colors.blue : D.colors.text'
]);
const circleSizes = reviewed(['5', 'index===focus && seriesIndex===series.length-1 ? 7 : 3.5', 'cluster.length>1 ? 15 : active ? 9 : 6']);
const art = reviewed([
  '"rect", {width:280,height:180,fill:"var(--personal-canvas, #d8dee1)"}',
  '"circle", {cx:60,cy:100,r:105,fill:"var(--personal-panel, #80a9de)"}',
  '"circle", {cx:205,cy:180,r:107,fill:"var(--personal-rule, #e9b17c)"}',
  '"circle", {cx:233,cy:-10,r:43,fill:"var(--personal-panel, #b6a4cd)"}',
  '"path", {d:"M-10 172C40 75 90 13 137 53S208 172 290 50",fill:"none",stroke:"var(--personal-muted, #244b76)","stroke-width":8}',
  '"circle", {cx:point[0],cy:point[1],r:8,fill:"var(--personal-action, #eeede5)"}',
  '"path", {d:"M5 31V39M16 24V46M27 29V41M38 15V55M49 22V48M60 6V64M71 17V53M82 24V46M93 11V59M104 19V51M115 28V42M126 18V52M137 25V45M148 31V39M159 29V41",fill:"none",stroke:"currentColor","stroke-width":5,"stroke-linecap":"round"}',
  '"path", {d:"M0 32Q14 10 27 30T54 25",fill:"none",stroke:"currentColor","stroke-width":3}',
  '"circle", {cx:23,cy:29,r:22,fill:"var(--personal-rule, #86a8d0)"}',
  '"circle", {cx:37,cy:19,r:14,fill:"var(--personal-canvas, #e8ad7a)"}',
  '"path", {d:"M2 49Q27 1 52 49",fill:"none",stroke:"var(--personal-muted, #2f557f)","stroke-width":4}'
]);
const dynamicAttr = new Map([
  ['app.js', reviewed(['node.setAttribute(key,attrs[key])'])],
  ['visual.js', reviewed(['node.setAttribute(key,String(attrs[key]))'])],
  ['blocks.js', reviewed([
    'else if((key === "alt" && node.tag === "img") || key === "title") el.setAttribute(key,String(value))',
    'else if(key === "start" && node.tag === "ol" && Number.isInteger(Number(value))) el.setAttribute(key,String(value))'
  ])]
]);
const dynamicTags = new Map([
  ['app.js', reviewed(['tag'])],
  ['blocks.js', reviewed(['options.preview && node.tag === "a" ? "span" : node.tag', 'plan.wall.list.tag', 'preview ? "span" : "a"'])],
  ['visual.js', reviewed(['tag', 'i ? "td" : "th"'])]
]);
const publishedSvgViewBoxes = new Set(['0 0 24 24', '0 0 222 200']);
const artifactViewBox = normalized('kind === "cover" ? "0 0 280 180" : kind === "waveform" ? "0 0 170 70" : "0 0 54 54"');
const chartViewBox = normalized('"0 0 " + width + " " + height');
const imageSource = normalized('slide.video || slide.src');
const diagramSource = normalized('if (key === "src" && node.tag === "img" && safeUrl(value,true)) el.setAttribute("src",value)');

function literal(tokens) {
  if (tokens.length === 1 && tokens[0].type === 'string') return tokens[0].value;
  if (tokens.length > 1 && tokens.every((token, index) => index % 2 === 0 ? token.type === 'string' : token.value === '+')) {
    return tokens.filter((_, index) => index % 2 === 0).map(token => token.value).join('');
  }
}

function validateFile(bytes, filename) {
  const source = bytes.toString('utf8');
  new Script(source, { filename });
  const file = path.basename(filename);
  const tokens = tokensOf(source);
  const v = index => tokens[index]?.value;
  const fail = (index, message) => { throw new Error(filename + ':' + source.slice(0, tokens[index]?.start || 0).split('\n').length + ': ' + message); };
  const groupEnd = new Map();
  const groupStart = new Map();
  const stack = [];
  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'syntax') continue;
    if (['(', '{', '['].includes(token.value)) stack.push(index);
    if ([')', '}', ']'].includes(token.value)) {
      const start = stack.pop();
      groupEnd.set(start, index);
      groupStart.set(index, start);
    }
  }
  function pieces(start, end, separators = [',']) {
    const ranges = [];
    let first = start;
    for (let index = start; index < end; index++) {
      if (groupEnd.has(index)) { index = groupEnd.get(index); continue; }
      if (tokens[index].type === 'syntax' && separators.includes(v(index))) { ranges.push([first, index]); first = index + 1; }
    }
    if (first < end) ranges.push([first, end]);
    return ranges;
  }
  const same = (start, end, expected) => expected === code(tokens.slice(start, end));
  function atom(start, end) { return literal(tokens.slice(start, end)); }
  function hasPrefix(index, end, signatures) {
    if (!signatures) return false;
    for (let start = Math.max(0, index - 35); start < index; start++) if (signatures.has(code(tokens.slice(start, end + 1)))) return true;
    return false;
  }
  function member(index) {
    if (v(index) === '.' || v(index) === '?.') return { name: v(index + 1), end: index + 2 };
    if (v(index) === '[' && groupEnd.has(index)) {
      const end = groupEnd.get(index);
      return { name: atom(index + 1, end), end: end + 1 };
    }
  }
  function constructorTag(args, i, name) {
    const ns = name === 'createElementNS';
    const part = args[ns ? 1 : 0];
    const tag = part && literal(part);
    if (ns) {
      if (tag === 'svg' || tag === 'path' || code(part || []) === normalized('tag') && ['app.js', 'visual.js'].includes(file)) return;
    } else if (tag && (!specialTag.has(tag.toLowerCase()) || file === 'blocks.js' && name === 'createElement' && ['svg', 'path'].includes(tag))) return;
    else if (!tag && dynamicTags.get(file)?.has(code(part || []))) return;
    fail(i, '개인 화면의 런타임에 새 스타일·SVG·외부 화면을 삽입할 수 없습니다');
  }
  function chartCall(name, args, i) {
    if (file !== 'visual.js') fail(i, '공용 SVG의 색은 검사된 도형 생성 경로를 사용하세요');
    if (name === 'addText') {
      if (!chartPaint.has(code(args[5] || []))) fail(i, '차트 텍스트의 색은 검사된 팔레트 역할을 사용하세요');
      return;
    }
    const tag = name === 'svgText' ? 'text' : literal(args[0] || []);
    if (!['svg', 'title', 'text', 'line', 'polyline', 'circle'].includes(tag)) fail(i, '개인 차트는 검사된 SVG 관계선·점·글자를 사용하세요');
    const range = pieces(i + 1, groupEnd.get(i))[name === 'svgText' ? 3 : 1];
    if (!range && tag === 'title') return;
    if (!range || v(range[0]) !== '{' || groupEnd.get(range[0]) !== range[1] - 1) fail(i, '공용 SVG에는 검사할 수 있는 명시 속성이 필요합니다');
    let filled = false;
    for (const [start, end] of pieces(range[0] + 1, range[1] - 1)) {
      const key = v(start);
      if (v(start + 1) !== ':' || !(svgFields.has(key) || name === 'svgText' && ['size', 'anchor'].includes(key))) fail(start, '공용 SVG의 스타일·외부 자료는 명시 색 역할과 검사된 속성을 사용하세요');
      const value = tokens.slice(start + 2, end);
      if (key === 'viewBox' && code(value) !== chartViewBox) fail(start, '차트 SVG는 생성 시 지정한 전체 도형을 표시하세요');
      if (key === 'fill') filled = true;
      if (['fill', 'stroke'].includes(key) && !chartPaint.has(code(value))) fail(start, '차트 SVG의 색은 검사된 역할을 사용하세요');
      if (tag === 'polyline' && key === 'fill' && literal(value) !== 'none') fail(start, '차트 관계선에 밝은 면을 채울 수 없습니다');
      if (key === 'r' && !circleSizes.has(code(value))) fail(start, '차트의 색 표시 점은 기존 크기 범위를 사용하세요');
      if (key === 'stroke-width' && (value.length !== 1 || value[0].type !== 'number' || Number(value[0].value) > 4)) fail(start, '차트의 관계선 폭은 4 이내를 사용하세요');
      if (tag === 'text' && ['font-size', 'size'].includes(key) && !(value.length === 1 && value[0].type === 'number' && Number(value[0].value) <= 28) && code(value) !== normalized('opts.size||24') && code(value) !== normalized('size')) fail(start, '차트의 글자 크기는 기존 범위에서 사용하세요');
    }
    if (['text', 'polyline', 'circle'].includes(tag) && !filled) fail(i, '공용 SVG에 기본 검정 채우기 대신 색 역할을 지정하세요');
  }

  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'regex' && (token.type === 'word' && token.value === 'CSSStyleSheet' || ['{', ','].includes(v(index - 1)) && v(index + 1) === ':' && (unsafeMember.has(token.value) || token.value === 'style'))) {
      fail(index, '개인 런타임에 CSS 또는 HTML을 직접 주입할 수 없습니다: ' + token.value);
    }
    if (token.type === 'syntax' && ['.', '[', '?.'].includes(token.value)) {
      const property = member(index);
      const key = property?.name;
      const end = property?.end;
      if (unsafeMember.has(key)) fail(index, '개인 런타임에서 CSS 또는 HTML을 직접 주입할 수 없습니다: ' + key);
      if (key === 'style') {
        const field = member(end)?.name;
        const readMode = v(index - 1) === 'dataset' && ['===', '!=='].includes(v(end));
        if (!readMode && (!field || !(safeStyle.has(field) || ['setProperty', 'removeProperty', 'getPropertyValue'].includes(field)))) fail(index, '개인 런타임의 CSS 쓰기는 기존 레이아웃 속성과 검증된 색 변수만 사용하세요');
      }
      if (key === 'write' && v(index - 1) === 'document') fail(index, '개인 런타임에 HTML을 직접 주입할 수 없습니다');
      if (modifying.has(v(end)) && (/^(?:bgColor|background|color|fill|stroke)$/i.test(key || '') || file === 'visual.js' && ['color', 'colors', 'shades'].includes(v(index - 1)))) fail(index, '런타임에 직접 색을 쓰지 않고 검사된 색 역할을 사용하세요');
      if ((['src', 'poster', 'style'].includes(key) || key === 'theme' && v(index - 1) === 'dataset') && modifying.has(v(end))) {
        const rhs = pieces(end + 1, tokens.length, [';', ',', '}'])[0];
        const expression = rhs && code(tokens.slice(...rhs));
        const allowed = key === 'src' ? ['src'] : key === 'poster' ? ['slide.poster'] : ['state.theme', 'state.themeLocked ? state.theme : slide.theme || state.theme'];
        if (v(end) !== '=' || (key === 'src' || key === 'poster') && (file !== 'app.js' || v(index - 1) !== 'item') || !reviewed(allowed).has(expression)) fail(index, '개인 스타일 모드와 미디어는 검사된 입력 경로를 사용하세요: ' + key);
      }
    }
    if (file === 'app.js' && token.type === 'word' && token.value === 'src' && v(index + 1) === '=' && v(index - 1) !== '.' && !same(index + 2, pieces(index + 2, tokens.length, [';'])[0]?.[1], imageSource)) fail(index, '개인 발표에 삽입하는 소재는 검증된 슬라이드 입력을 사용하세요');
    if (file === 'visual.js' && token.type === 'word' && upstream.has(token.value) && modifying.has(v(index + 1))) {
      const [start, end] = pieces(index + 2, tokens.length, [',', ';', '}'])[0] || [];
      if (v(index + 1) !== '=' || !upstream.get(token.value).has(code(tokens.slice(start, end)))) fail(index, '차트 색 식별자는 검사된 역할 목록을 사용하세요: ' + token.value);
    }
    if (file === 'visual.js' && token.type === 'word' && token.value === 'palette' && v(index - 1) === 'function') {
      const body = groupEnd.get(index + 1) + 1;
      if (!same(index - 1, groupEnd.get(body) + 1, paletteFunction)) fail(index, '차트 팔레트는 검사된 역할 목록에서 선택하세요');
    }
    if (token.type !== 'syntax' || token.value !== '(' || !groupEnd.has(index)) continue;
    const bracket = v(index - 1) === ']' ? groupStart.get(index - 1) : undefined;
    const name = bracket === undefined ? v(index - 1) : atom(bracket + 1, index - 1);
    if (!name || v(index - 2) === 'function') continue;
    const end = groupEnd.get(index);
    const args = pieces(index + 1, end).map(range => tokens.slice(...range));
    const first = literal(args[0] || []);
    if (['createElement', 'createElementNS'].includes(name)) constructorTag(args, index, name);
    if (['element', 'el'].includes(name) && (first ? specialTag.has(first.toLowerCase()) : !dynamicTags.get(file)?.has(code(args[0] || [])))) constructorTag(args, index, name);
    if (name === 'shape' && (file !== 'app.js' || !art.has(code(tokens.slice(index + 1, end))))) fail(index, '개인 화면의 생성 삽화는 검사된 도형과 역할색을 사용하세요');
    if (['svg', 'svgText', 'addText'].includes(name)) chartCall(name, args, index);
    if (name === 'rootSvg' && (file !== 'visual.js' || args.slice(0, 2).some(arg => arg.length !== 1 || arg[0].type !== 'number' || ![350, 390, 400, 600, 1000, 1200].includes(Number(arg[0].value))))) fail(index, '차트 SVG는 전체 도형을 그리는 크기 범위를 사용하세요');
    if (name === 'setAttribute' || name === 'removeAttribute' || name === 'toggleAttribute') {
      if (name === 'setAttribute' && first === undefined) {
        if (!hasPrefix(index, end, dynamicAttr.get(file))) fail(index, '개인 런타임의 SVG·HTML 속성명은 명시적으로 지정하세요');
      } else if (first === 'fill' || first === 'stroke') {
        const paint = literal(args[1] || []);
        if (name !== 'setAttribute' || (first === 'fill' ? paint !== 'none' : paint !== 'currentColor')) fail(index, 'SVG 글자와 선은 검사된 색 역할을 사용하세요');
      } else if (first === 'viewBox' && name === 'setAttribute' && !publishedSvgViewBoxes.has(literal(args[1] || [])) && !(file === 'app.js' && code(args[1] || []) === artifactViewBox)) {
        fail(index, '생성 SVG에서 일부 면을 확대하는 viewBox는 사용할 수 없습니다');
      } else if (first === 'stroke-width' && name === 'setAttribute' && !['1.6', '1.8'].includes(literal(args[1] || []))) {
        fail(index, '생성 SVG의 연결선은 기존 폭 범위를 사용하세요');
      } else if (first === 'src' && name === 'setAttribute' && !(file === 'blocks.js' && hasPrefix(index, end, new Set([diagramSource])))) {
        fail(index, '개인 발표에 삽입하는 소재는 검증된 이미지 입력을 사용하세요');
      } else if (!first || !/^(?:aria-[a-z-]+|role|class|alt|title|start|src|href|viewBox|d|focusable|stroke-width|stroke-linecap|stroke-linejoin|spellcheck)$/.test(first)) {
        fail(index, '개인 런타임에서 변경할 수 없는 HTML·SVG 속성입니다: ' + (first || 'computed'));
      }
    }
    if (['setProperty', 'removeProperty', 'getPropertyValue'].includes(name)) {
      if (name === 'getPropertyValue' && ['--series-title-height', '--group-image-slides'].includes(first) || name === 'removeProperty' && first === 'font-size') continue;
      if (name !== 'setProperty' || (!sizing.has(first) && !(file === 'visual.js' && paintWrites.get(first)?.has(code(args[1] || []))))) fail(index, '개인 런타임에서 검사되지 않은 CSS 변수를 사용할 수 없습니다: ' + (first || 'computed'));
    }
  }
}

function validatePersonalRuntimePaint(runtime, repoRoot) {
  for (const file of files) validateFile(runtime[file], path.join(repoRoot, file));
}

module.exports = { validatePersonalRuntimePaint };
