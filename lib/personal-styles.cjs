'use strict';

const { PERSONAL_PALETTE } = require('./personal-palette.cjs');

const roleScope = ':root:has(> body[data-style="personal"])';
const darkRoles = new Set(['canvas', 'panel', 'rule']);
const roles = Object.keys(PERSONAL_PALETTE);
const roleNames = roles.map(role => '--personal-' + role);
const inkAliases = new Set(['--personal-copy', '--slide-text', '--slide-muted', '--slide-line', '--tone-color', '--md-accent']);
const surfaceAliases = new Set([
  '--chrome-bg', '--chrome-panel', '--chrome-hover', '--chrome-border', '--slide-bg', '--slide-wash', '--slide-line',
  '--quote-card-bg', '--tile-emphasis-bg', '--tile-list-bg', '--tile-rule', '--wall-icon-bg', '--slide-caption-bg'
]);
// These native selectors paint indicators whose tracks, marks or selection bound the area.
const indicatorBackgrounds = new Map([
  ['body[data-style="personal"] ::selection', ['link']],
  ['body[data-style="personal"] #slideProgress', ['action']],
  ['body[data-style="personal"] .chart-bar', ['muted']],
  ['body[data-style="personal"] .chart-row.is-highlighted .chart-bar', ['action']],
  ['body[data-style="personal"] .layout-blocks .md-measure-bar', ['muted']],
  ['body[data-style="personal"] .layout-blocks .md-measure-bar[data-selected]', ['action']],
  ['body[data-style="personal"] .heat-cell:not(.is-missing)::after', ['--heat-value']]
]);
const colors = new Set(['transparent', 'none', 'inherit', 'currentcolor']);
const lineWords = new Set(['solid', 'dotted', 'dashed', 'double', 'none', 'inset', 'outset', 'hidden', 'thin']);
const unit = /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:px|em|rem|lh|pt)?$/;
const noImage = /\b(?:url|image|image-set|cross-fade|element|paint|(?:repeating-)?(?:linear|radial|conic)-gradient)\s*\(/i;
const alternatePaint = /^(?:-webkit-)?(?:filter|backdrop-filter|mix-blend-mode|background-blend-mode|mask(?:-image)?|border-image(?:-source)?)$/;
const brightBorder = /(?:\[aria-pressed="true"\]|:hover|\.is-focus)/;

function normalizeWhitespace(value) {
  return (value.match(/"[^"]*"|'[^']*'|[^"']+/g) || []).map(part =>
    /^['"]/.test(part) ? part : part.replace(/\s+/g, ' ')).join('').trim();
}

// The project stylesheet uses ordinary declaration blocks, including media query blocks.
// Read their delimiters outside strings so every active or conditional declaration is audited.
function readDeclarations(css, fail, shared = false) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, value => value.replace(/[^\n]/g, ' '));
  if (/\\/.test(text)) fail(0, '개인 CSS에서 이스케이프 대신 실제 속성명·값을 사용하세요');
  const delimiters = /"[^"\r\n]*"|'[^'\r\n]*'|[{};]/g;
  const stack = [];
  const declarations = [];
  let start = 0;
  function declaration(raw, offset) {
    const value = raw.trim();
    if (!value) return;
    if (!stack.length || stack.at(-1).startsWith('@') && !(shared && /^@(?:page|font-face|property)\b/.test(stack.at(-1)))) fail(offset, '개인 CSS 선언은 선택자 블록 안에 두세요');
    const match = /^([\w-]+)\s*:\s*([\s\S]+)$/.exec(value);
    if (!match) fail(offset, '개인 CSS 선언을 확인하세요: ' + value);
    const key = match[1].startsWith('--') ? match[1] : match[1].toLowerCase();
    declarations.push({ selector: stack.at(-1), context: stack.slice(0, -1), nested: stack.length > 1, key,
      value: match[2].replace(/\s*!important\s*$/i, '').trim(), important: /!important\s*$/i.test(match[2]), offset });
  }
  for (const match of text.matchAll(delimiters)) {
    const token = match[0];
    if (token.length > 1) continue;
    const raw = text.slice(start, match.index);
    const offset = start + raw.search(/\S|$/);
    if (token === '{') {
      const selector = normalizeWhitespace(raw);
      const valid = shared ? /^(?:[^@]|@(?:media|supports|container|layer|keyframes|page|font-face|property)\b)/ : /^(?:[^@]|@(?:media|supports|container|layer|keyframes)\b)/;
      if (!selector || !valid.test(selector)) fail(offset, '개인 CSS의 조건 또는 선택자를 확인하세요');
      stack.push(selector);
    } else {
      declaration(raw, offset);
      if (token === '}' && !stack.pop()) fail(offset, '개인 CSS의 선택자 블록이 일치하지 않습니다');
    }
    start = match.index + 1;
  }
  if (stack.length || text.slice(start).trim()) fail(start, '개인 CSS 블록 또는 선언이 닫히지 않았습니다');
  return declarations;
}

function variable(value) {
  return /^var\(\s*(--[\w-]+)\s*\)$/.exec(value)?.[1];
}

function colorValue(value) {
  const name = variable(value);
  return colors.has(value) || roleNames.includes(name) || inkAliases.has(name) || surfaceAliases.has(name) ||
    value === 'var(--tone-color, var(--personal-ink))';
}

function validatePersonalStyles(bytes, filename) {
  const css = bytes.toString('utf8');
  const fail = (offset, message) => { throw new Error(filename + ':' + css.slice(0, offset).split('\n').length + ': ' + message); };
  const declarations = readDeclarations(css, fail);
  const declared = new Set();
  for (const { selector, nested, key, value, offset } of declarations) {
    const bad = message => fail(offset, message + ' (' + key + ': ' + value + ')');
    const name = variable(value);
    const role = name?.replace(/^--personal-/, '');
    if (roleNames.includes(key)) {
      if (nested || selector !== roleScope || declared.has(key) || value.toLowerCase() !== PERSONAL_PALETTE[key.slice('--personal-'.length)]) {
        bad('고정된 역할색은 개인 팔레트 루트에서 한 번만 정의하세요');
      }
      declared.add(key);
      continue;
    }
    if (/#[\da-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark|device-cmyk)\s*\(/i.test(value) || noImage.test(value) || alternatePaint.test(key)) {
      bad('개인 CSS에서 지정 역할 밖의 색·이미지·필터를 사용할 수 없습니다');
    }
    if (key === 'color-scheme' && value !== 'only dark') bad('개인 CSS에서 color-scheme은 only dark를 사용하세요');
    if (surfaceAliases.has(key) && !darkRoles.has(role) && value !== 'transparent') bad('문서면과 경계의 색은 어두운 역할을 사용하세요');
    if (key.startsWith('--') && (key.startsWith('--series-') || key === '--group-image-slides')) continue;
    if (key.startsWith('--') && !surfaceAliases.has(key) && !colorValue(value)) bad('색 별칭은 지정 역할에 연결하세요');
    if (key === 'background' || key === 'background-color' || key === 'background-image') {
      const selected = indicatorBackgrounds.get(selector)?.includes(role);
      if (value !== 'transparent' && value !== 'none' && !darkRoles.has(role) && !selected) bad('바탕은 어두운 역할을 사용하고 밝은 색은 제한된 선택 표시에서 사용하세요');
    }
    if (/^border(?:-[\w-]+)?-color$/.test(key) && !darkRoles.has(role) && !surfaceAliases.has(name) && value !== 'transparent' && !brightBorder.test(selector)) {
      bad('문서와 표의 경계는 어두운 역할로 그리고 선택선에만 강조색을 사용하세요');
    }
    if ((key === 'color' || key.endsWith('-color') && key !== 'background-color' || /^(?:fill|stroke)$/.test(key)) && !colorValue(value)) {
      bad('글자·선·표시에는 지정 역할색을 사용하세요');
    }
    if (/^(?:border(?:-(?:block|inline|inline-end|inline-start|block-end|block-start|top|right|bottom|left))?|outline|(?:box|text)-shadow)$/.test(key)) {
      const parts = value.match(/var\([^()]+\)|[^\s,]+/g) || [];
      if (!parts.length || parts.some(part => !unit.test(part) && !lineWords.has(part) && !colorValue(part))) bad('선과 그림자에는 지정 역할색을 사용하세요');
      if (/(?:box|text)-shadow$/.test(key) && parts.some(part => colorValue(part) && part !== 'transparent' && part !== 'none' && !darkRoles.has(variable(part)?.replace(/^--personal-/, ''))) && parts.some(part => unit.test(part) && Math.abs(parseFloat(part)) > 3)) {
        bad('밝은 그림자는 폭 3px 이내의 선택선으로 사용하세요');
      }
    }
  }
  const heat = declarations.filter(item => item.selector === 'body[data-style="personal"] .heat-cell:not(.is-missing)::after');
  if (heat.some(item => variable(item.value) === '--heat-value')) {
    const heights = heat.filter(item => /^(?:height|min-height|block-size|min-block-size|padding|border-width)$/.test(item.key));
    if (heights.length !== 1 || heights[0].key !== 'height' || heights[0].value !== '2px') fail(heights[0]?.offset || 0, '히트맵 표시는 높이 2px의 선이어야 합니다');
  }
  if (declared.size !== roleNames.length) fail(0, '개인 CSS에 고정된 역할색 7개가 필요합니다');
}

module.exports = { normalizeWhitespace, readDeclarations, validatePersonalStyles };
