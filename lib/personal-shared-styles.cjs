'use strict';

const path = require('node:path');
const { normalizeWhitespace, readDeclarations } = require('./personal-styles.cjs');
const { PERSONAL_PALETTE } = require('./personal-palette.cjs');
const { RUNTIME } = require('./runtime.cjs');

const sharedFiles = Object.freeze(['styles.css', 'blocks.css', 'visual.css', 'templates/materials.css']);
const dark = new Set(['--personal-canvas', '--personal-panel', '--personal-rule']);
const ink = new Set(Object.keys(PERSONAL_PALETTE).map(role => '--personal-' + role));
const surfaceAliases = new Set([
  '--slide-bg', '--slide-wash', '--slide-line', '--slide-caption-bg', '--chrome-bg', '--chrome-panel', '--chrome-hover',
  '--chrome-border', '--quote-card-bg', '--tile-emphasis-bg', '--tile-list-bg', '--wall-icon-bg', '--tile-rule',
  '--material-paper', '--material-panel', '--material-rule', '--material-quote-rule', '--material-table-rule'
]);
const inkAliases = new Set(['--slide-text', '--slide-muted', '--chrome-text', '--chrome-muted', '--material-ink', '--material-muted', '--material-code', '--material-link']);
const colorProperty = /^(?:color|[\w-]+-color|color-scheme|forced-color-adjust|print-color-adjust|-webkit-print-color-adjust)$/;
const effects = /^(?:(?:-webkit-)?(?:filter|mask(?:-[\w-]+)?|backdrop-filter|text-stroke(?:-[\w-]+)?)|(?:mix|background)-blend-mode|box-shadow|text-shadow)$/;
const surface = /^background(?:-color|-image)?$/;
const edge = /^(?:border(?:-(?:top|right|bottom|left|block|inline|block-start|block-end|inline-start|inline-end|image)(?:-source)?)?|outline)$/;
const edgeColor = /^(?:border(?:-[\w-]+)?|outline)-color$/;
const edgeWidth = /^(?:border(?:-[\w-]+)?|outline|stroke)-width$/;
const image = /\b(?:url|image-set|cross-fade|element|paint|(?:repeating-)?(?:linear|radial|conic)-gradient)\s*\(/i;
const activeColors = new Set(['inherit', 'currentcolor', 'transparent', 'none']);
const noSurface = new Set(['none', 'transparent']);
const units = /^-?(?:\d+|\d*\.\d+)(?:px)?$/;

function varName(value) { return /^var\(\s*(--[\w-]+)\s*\)$/.exec(value)?.[1]; }
function vars(value) { return [...value.matchAll(/\bvar\(\s*(--[\w-]+)/gi)].map(match => match[1]); }
function isPaint({ key, value, selector }) {
  return colorProperty.test(key) || effects.test(key) || surface.test(key) || edge.test(key) || edgeWidth.test(key) || /^(?:fill|stroke)$/.test(key) ||
    selector.startsWith('@property') || (selector.startsWith('@font-face') && key === 'src') || image.test(value);
}

// Commas inside :is(), attributes or strings do not create another selector in the list.
function classicOnly(selector) {
  const selectors = [];
  let depth = 0, start = 0;
  for (const match of selector.matchAll(/"[^"]*"|'[^']*'|[()[\],]/g)) {
    const token = match[0];
    if (token === '(' || token === '[') depth++;
    if (token === ')' || token === ']') depth--;
    if (token === ',' && depth === 0) {
      selectors.push(selector.slice(start, match.index));
      start = match.index + 1;
    }
  }
  selectors.push(selector.slice(start));
  return selectors.every(part => /^body:not\(\[data-style=(?:"personal"|'personal')\]\)(?=$|[ >.#:\[])/.test(part.trim()));
}

function safePaint({ key, value }) {
  const variable = varName(value);
  const color = value.toLowerCase();
  const darkRole = dark.has(variable) || surfaceAliases.has(variable);
  if (key.startsWith('--')) {
    if (surfaceAliases.has(key)) return dark.has(variable) || noSurface.has(color);
    return inkAliases.has(key) && ink.has(variable);
  }
  if (surface.test(key) || key === 'fill') return darkRole || noSurface.has(color);
  if (edgeColor.test(key)) return darkRole || noSurface.has(color);
  if (edgeWidth.test(key)) return value.split(/\s+/).every(part => part === 'thin' || (units.test(part) && parseFloat(part) >= 0 && parseFloat(part) <= 4));
  if (key === 'color-scheme') return color === 'only dark';
  if (key === 'forced-color-adjust') return color === 'auto';
  if (key.endsWith('print-color-adjust')) return color === 'exact';
  if (key === 'stroke') return darkRole || noSurface.has(color);
  if (colorProperty.test(key)) {
    return activeColors.has(color) || ink.has(variable) || darkRole || inkAliases.has(variable);
  }
  if (edge.test(key) || key === 'box-shadow' || key === 'text-shadow') {
    const parts = value.match(/var\([^()]+\)|[^\s,]+/g) || [];
    const darkLine = parts.some(part => part === 'transparent' || dark.has(varName(part)) || surfaceAliases.has(varName(part)));
    return parts.length > 0 && parts.every(part => {
      if (units.test(part)) return darkLine || Math.abs(parseFloat(part)) <= 4;
      return /^(?:none|transparent|solid|dotted|dashed|inset)$/i.test(part) || dark.has(varName(part)) || surfaceAliases.has(varName(part));
    });
  }
  return false;
}

function knownPaintDeclarations(inputs, personalCss, repoRoot) {
  const fileNames = sharedFiles.filter(name => inputs[name]);
  const reference = [...fileNames, 'templates/personal.css'];
  const files = reference.map(name => {
    const css = (inputs[name] || personalCss).toString('utf8');
    const fail = (offset, message) => { throw new Error(path.join(repoRoot, name) + ':' + css.slice(0, offset).split('\n').length + ': ' + message); };
    return { name, fail, declarations: readDeclarations(css, fail, true) };
  });
  // Track custom properties transitively whenever any stylesheet uses them to paint.
  const paintVars = new Set(ink);
  const definitions = new Map();
  for (const file of files) for (const declaration of file.declarations) {
    if (isPaint(declaration)) for (const variable of vars(declaration.value)) paintVars.add(variable);
    if (declaration.key.startsWith('--')) {
      const dependencies = [...(definitions.get(declaration.key) || []), ...vars(declaration.value)];
      definitions.set(declaration.key, dependencies);
    }
  }
  for (const variable of paintVars) for (const dependency of definitions.get(variable) || []) paintVars.add(dependency);
  return files.slice(0, -1).map(file => ({ ...file, tracked: file.declarations.filter(declaration => {
    return (isPaint(declaration) || paintVars.has(declaration.key)) && !safePaint(declaration) &&
      !classicOnly(declaration.selector);
  }).map(declaration => ({ ...declaration, signature: JSON.stringify([
    ...declaration.context, declaration.selector, declaration.key, normalizeWhitespace(declaration.value), declaration.important
  ]) })) }));
}

function validateSharedStyles(inputs, personalCss, repoRoot) {
  const contract = require('./personal-shared-style-contract.cjs');
  for (const { name, fail, tracked } of knownPaintDeclarations(inputs, personalCss, repoRoot)) {
    const expected = contract[name].map(item => JSON.stringify(item));
    const remaining = new Map();
    for (const signature of expected) remaining.set(signature, (remaining.get(signature) || 0) + 1);
    for (const { signature, selector, key, value, offset } of tracked) {
      const count = remaining.get(signature) || 0;
      if (count === 0) fail(offset, '공통 CSS의 새 색 선언은 개인 팔레트 역할을 사용하거나 각 선택자를 body:not([data-style="personal"])로 한정하세요 (' + selector + ' / ' + key + ': ' + value + ')');
      remaining.set(signature, count - 1);
    }
    if (tracked.length !== expected.length || tracked.some((declaration, i) => declaration.signature !== expected[i])) {
      fail(0, '공통 CSS의 기존 색 선언 순서 또는 조건이 달라졌습니다. 개인판에서 그대로 이어지는 색을 확인하세요');
    }
  }
}

function validatePersonalTemplate(html, filename) {
  const source = html.replace(/<!--[\s\S]*?-->/g, value => value.replace(/[^\n]/g, ' '));
  const fail = (offset, message) => { throw new Error(filename + ':' + source.slice(0, offset).split('\n').length + ': ' + message); };
  const tags = /<([a-z][\w:-]*)(?=[\s/>])((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
  for (const tag of source.matchAll(tags)) {
    const name = tag[1].toLowerCase();
    const attrs = new Map();
    for (const [, key, double, single, bare] of tag[2].matchAll(/\s+([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s'"=<`>]+)))?/g)) {
      const attr = key.toLowerCase();
      if (!attrs.has(attr)) attrs.set(attr, double ?? single ?? bare ?? '');
    }
    if ([...attrs.keys()].some(key => key === 'style' || /^on[a-z]/.test(key)) || /^(?:svg|canvas|iframe|object|embed|img|video|picture)$/.test(name)) {
      fail(tag.index, '개인판 템플릿의 표시 재료와 색은 검사하는 원고·스타일 경로를 사용하세요');
    }
    if (name === 'link' && /(?:^|\s)stylesheet(?:$|\s)/i.test(attrs.get('rel') || '')) {
      const local = (attrs.get('href') || '').replace(/^\.\//, '').split(/[?#]/)[0];
      if (local !== '{{STYLESHEET}}' && !sharedFiles.slice(0, 3).includes(local)) fail(tag.index, '개인판 템플릿의 stylesheet는 검사된 공통 CSS를 사용하세요');
    }
    if (name !== 'style' && name !== 'script') continue;
    const contentStart = tag.index + tag[0].length;
    const closing = new RegExp('</' + name + '\\s*>', 'i').exec(source.slice(contentStart));
    if (!closing) fail(tag.index, '개인판 템플릿의 ' + name + ' 태그를 닫으세요');
    const body = source.slice(contentStart, contentStart + closing.index);
    if (name === 'script') {
      const local = (attrs.get('src') || '').replace(/^\.\//, '').split(/[?#]/)[0];
      if (body.trim() || !['content.js', ...RUNTIME.filter(file => file.endsWith('.js'))].includes(local)) fail(tag.index, '개인판 템플릿은 검사된 런타임 스크립트를 사용하세요');
      continue;
    }
    for (const declaration of readDeclarations(body, (offset, message) => fail(contentStart + offset, message), true)) {
      if ((isPaint(declaration) || declaration.key.startsWith('--')) && !safePaint(declaration) && !classicOnly(declaration.selector)) {
        fail(contentStart + declaration.offset, '개인판 템플릿의 색은 지정된 역할 또는 검사된 스타일시트를 사용하세요');
      }
    }
  }
}

module.exports = { sharedFiles, validateSharedStyles, validatePersonalTemplate };
