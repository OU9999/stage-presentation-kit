'use strict';

const PERSONAL_PALETTE = Object.freeze({
  canvas: '#080808', panel: '#1b1b1b', rule: '#353535', muted: '#a4a4a1',
  ink: '#f6f6f4', action: '#ff7a3d', link: '#24a8ff'
});

const SVG_NS = 'http://www.w3.org/2000/svg';
const tags = new Map(Object.entries({
  svg: 'xmlns width height viewBox preserveAspectRatio data-stage-theme',
  g: '', title: '', desc: '', style: '',
  rect: 'x y width height rx ry', circle: 'cx cy r', ellipse: 'cx cy rx ry',
  line: 'x1 x2 y1 y2', path: 'd', polygon: 'points', polyline: 'points',
  text: 'x y dx dy', tspan: 'x y dx dy'
}).map(([tag, fields]) => [tag, new Set(fields.split(' ').filter(Boolean))]));
const typography = new Set('font-family font-size font-weight font-style letter-spacing text-anchor dominant-baseline'.split(' '));
const presentation = new Set('fill stroke stroke-width stroke-linejoin stroke-linecap stroke-dasharray stroke-dashoffset stroke-miterlimit fill-rule paint-order'.split(' '));
const metadata = /^(?:id|class|role|(?:aria|data)-[\w-]+)$/;
const wrappers = new Set(['svg', 'g']);
const textTags = new Set(['text', 'tspan']);
const descriptions = new Set(['title', 'desc']);
const textContainers = new Set([...textTags, ...descriptions, 'style']);
const fontFamilies = new Set(['-apple-system', 'blinkmacsystemfont', 'apple sd gothic neo', 'malgun gothic', 'noto sans kr', 'noto sans', 'nunito', 'sans-serif', 'serif', 'monospace', 'system-ui', 'ui-monospace', 'menlo', 'arial', 'helvetica', 'georgia', 'times new roman']);
const number = '[+-]?(?:(?:\\d*\\.\\d+)|(?:\\d+\\.?))(?:[eE][+-]?\\d+)?';
const singleNumber = new RegExp('^' + number + '$');
const numbers = new RegExp('^' + number + '(?:[ ,\\t\\n\\r]+' + number + ')*$');
const maxCoordinate = 1e7;
const trimSpace = value => value.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '');

function numericList(value, fail, field) {
  if (!numbers.test(value.trim())) fail(field + '에 사용자 단위의 유한한 수를 사용하세요');
  const values = value.trim().split(/[ ,\t\n\r]+/).map(Number);
  if (values.some(value => Math.abs(value) > maxCoordinate)) fail(field + '의 수치 범위를 확인하세요');
  return values;
}

function scalar(value, fail, field) {
  if (!singleNumber.test(value.trim()) || Math.abs(Number(value)) > maxCoordinate) fail(field + '에 사용자 단위의 유한한 수를 사용하세요');
  return Number(value);
}

// The accepted language is a small, fixed-paint subset of standalone SVG.
function readSvg(source, fail) {
  const tokens = /<!--[\s\S]*?-->|<\?xml\s[^<>]*\?>|<\/?[A-Za-z][\w-]*(?:[^<>"']|"[^"<]*"|'[^'<]*')*>|[^<]+/gy;
  const attrs = /\s+([A-Za-z][\w:-]*)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')/gy;
  const stack = [];
  let root;
  let index = 0;
  while (index < source.length) {
    tokens.lastIndex = index;
    const token = tokens.exec(source)?.[0];
    if (!token) fail(index, '지원하지 않는 XML 구문입니다');
    const start = index;
    index += token.length;
    if (token.startsWith('<!--') && !token.slice(4, -3).includes('--')) continue;
    if (start === 0 && /^<\?xml\s+version=(?:"1\.0"|'1\.0')(?:\s+encoding=(?:"UTF-8"|'UTF-8'))?\s*\?>$/i.test(token)) continue;
    if (token.startsWith('</')) {
      const close = /^<\/([\w-]+)\s*>$/.exec(token);
      if (!close || stack.at(-1)?.tag !== close[1]) fail(start, 'XML 종료 태그가 일치하지 않습니다');
      stack.pop();
      continue;
    }
    const parent = stack.at(-1);
    if (token[0] !== '<') {
      if (!token.trim()) continue;
      if (!parent || !textContainers.has(parent.tag)) fail(start, 'SVG의 이 위치에는 텍스트를 사용할 수 없습니다');
      if (token.includes(']]>') || (/&/.test(token) && /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);)/.test(token))) fail(start, '지원하지 않는 XML 문자 참조입니다');
      parent.text += token;
      continue;
    }
    const opening = /^<([A-Za-z][\w-]*)/.exec(token);
    const tag = opening?.[1];
    if (!tags.has(tag)) fail(start, '지원하지 않는 요소입니다: ' + (tag || token.slice(0, 18)));
    if (!parent && (root || tag !== 'svg')) fail(start, '독립된 SVG 루트가 하나 필요합니다');
    if (parent && (tag === 'svg' || (tag === 'style' && parent.tag !== 'svg') || (tag === 'tspan' ? !textTags.has(parent.tag) : !wrappers.has(parent.tag)))) fail(start, '지원하지 않는 SVG 중첩입니다: ' + tag);
    if (stack.length >= 64) fail(start, 'SVG 중첩이 너무 깊습니다');
    const node = { tag, offset: start, values: Object.create(null), children: [], text: '' };
    const empty = token.endsWith('/>');
    const end = token.length - (empty ? 2 : 1);
    let cursor = opening[0].length;
    while (token.slice(cursor, end).trim()) {
      attrs.lastIndex = cursor;
      const found = attrs.exec(token);
      if (!found) fail(start, '지원하지 않는 SVG 속성 구문입니다');
      const [, key, double, single] = found;
      cursor = attrs.lastIndex;
      const value = double ?? single;
      if (Object.hasOwn(node.values, key)) fail(start, '중복 SVG 속성입니다: ' + key);
      const allowed = descriptions.has(tag) ? metadata.test(key) : tags.get(tag).has(key) || typography.has(key) || presentation.has(key) || metadata.test(key);
      if (tag === 'style' || !allowed) fail(start, '지원하지 않는 SVG 속성입니다: ' + key);
      if (value.includes('&') && !metadata.test(key)) fail(start, 'SVG 역할과 기하 속성에는 XML 문자 참조를 쓸 수 없습니다: ' + key);
      node.values[key] = value;
    }
    if (parent) parent.children.push(node);
    else root = node;
    if (!empty) stack.push(node);
  }
  if (!root || stack.length) fail(source.length, 'SVG 문서가 닫히지 않았습니다');
  return root;
}

function readRoles(style, fail) {
  const block = /^[ \t\r\n]*:root[ \t\r\n]*\{([^{}]*)\}[ \t\r\n]*$/.exec(style.text);
  if (!block) fail('style에 :root 팔레트 변수만 선언하세요');
  const roles = new Set();
  const declarations = trimSpace(block[1]).replace(/;$/, '').split(';');
  for (const declaration of declarations) {
    const variable = /^[ \t\r\n]*--stage-([a-z]+)[ \t\r\n]*:[ \t\r\n]*(#[\da-fA-F]{6})[ \t\r\n]*$/.exec(declaration);
    if (!variable || PERSONAL_PALETTE[variable[1]] !== variable[2].toLowerCase() || roles.has(variable[1])) {
      fail('고정된 --stage-* 역할과 HEX 값을 한 번씩 선언하세요: ' + declaration.trim());
    }
    roles.add(variable[1]);
  }
  return roles;
}

function roleFor(value, roles, fail) {
  if (value === 'none' || value === 'transparent') return 'none';
  const reference = /^var\(--stage-([a-z]+)\)$/.exec(value);
  if (!reference || !roles.has(reference[1])) fail('paint는 none 또는 이 SVG의 :root에 선언된 var(--stage-역할)이어야 합니다: ' + value);
  return reference[1];
}

function decodeXml(value, fail) {
  return value.replace(/&#(x[\da-fA-F]+|\d+);|&(amp|lt|gt|quot|apos);/g, (_, numeric, name) => {
    if (name) return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[name];
    const point = numeric[0] === 'x' ? parseInt(numeric.slice(1), 16) : Number(numeric);
    if (point > 0x10ffff || (point < 32 && ![9, 10, 13].includes(point)) || (point >= 0xd800 && point <= 0xdfff) || [0xfffe, 0xffff].includes(point)) fail('유효한 XML 글자만 사용하세요');
    return String.fromCodePoint(point);
  });
}

function glyphs(value, fail) {
  const decoded = decodeXml(value, fail);
  if (/[\p{Emoji_Presentation}\ufe0f\u2580-\u259f\u25a0-\u25a3\u25a9\u25aa\u25ac-\u25af\u2b1b\u2b1c]/u.test(decoded)) fail('색상 이모지와 면을 대신하는 블록 글리프는 개인 SVG에 사용할 수 없습니다');
  return [...decoded.replace(/\s/gu, '')].length;
}

const bright = role => ['muted', 'ink', 'action', 'link'].includes(role);
const svgNumberFields = new Set('width height x y x1 x2 y1 y2 cx cy r rx ry dx dy'.split(' '));

function validatePersonalSvg(bytes, filename, { projectExcerpt = false } = {}) {
  let source;
  try { source = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch (_) { throw new Error(filename + ':1: 개인 발표용 SVG는 UTF-8로 저장하세요'); }
  const error = (offset, message) => { throw new Error(filename + ':' + source.slice(0, offset).split('\n').length + ': ' + message); };
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(source)) error(0, 'SVG에 지원하지 않는 제어 문자가 있습니다');
  const root = readSvg(source, error);
  const rootError = message => error(root.offset, message);
  if (root.values.xmlns !== SVG_NS || root.values['data-stage-theme'] !== 'stage') rootError('개인 발표의 설명용 SVG 루트에 data-stage-theme="stage"와 SVG 네임스페이스가 필요합니다');
  const viewBox = numericList(root.values.viewBox || '', rootError, 'viewBox');
  if (viewBox.length !== 4 || viewBox[2] <= 0 || viewBox[3] <= 0) rootError('개인 SVG에 양수 크기를 포함한 네 수의 viewBox가 필요합니다');
  const aspect = root.values.preserveAspectRatio;
  if (aspect !== undefined && !/^x(?:Min|Mid|Max)Y(?:Min|Mid|Max)(?:\s+meet)?$/.test(aspect.trim())) rootError('viewBox를 전부 보이도록 preserveAspectRatio의 meet 정렬을 사용하세요');
  const width = root.values.width === undefined ? viewBox[2] : scalar(root.values.width, rootError, 'width');
  const height = root.values.height === undefined ? viewBox[3] : scalar(root.values.height, rootError, 'height');
  if (width <= 0 || height <= 0 || Math.abs((width / height) / (viewBox[2] / viewBox[3]) - 1) > .0001) rootError('SVG의 width·height 비율은 전체 viewBox 비율과 같아야 합니다');
  const styles = root.children.filter(child => child.tag === 'style');
  if (styles.length !== 1) rootError('개인 SVG에는 단일 :root 역할 style이 필요합니다');
  const roles = readRoles(styles[0], message => error(styles[0].offset, message));
  const area = viewBox[2] * viewBox[3];
  const edge = Math.min(viewBox[2], viewBox[3]);
  let brightFill = 0;
  let brightStroke = 0;
  let brightText = 0;
  const excerpt = [];
  const paintedText = [];

  function inspect(node, inherited) {
    const fail = message => error(node.offset, message);
    const values = node.values;
    const mark = projectExcerpt ? values['data-stage-excerpt'] : undefined;
    if (mark !== undefined && (mark !== 'true' || !textTags.has(node.tag) || node.children.length)) {
      fail('data-stage-excerpt="true"는 실제 글자가 담긴 단일 text 또는 tspan에 지정하세요');
    }
    if (node.tag === 'style' || descriptions.has(node.tag)) return;
    const paint = { ...inherited };
    for (const key of ['fill', 'stroke']) if (values[key] !== undefined) paint[key] = roleFor(trimSpace(values[key]), roles, fail);
    if (values['stroke-width'] !== undefined) paint.width = scalar(values['stroke-width'], fail, 'stroke-width');
    if (paint.width < 0) fail('stroke-width는 0 이상이어야 합니다');
    const dimensions = {};
    for (const [key, value] of Object.entries(values)) {
      if (svgNumberFields.has(key)) dimensions[key] = scalar(value, fail, key);
    }
    if (values['font-size'] !== undefined) paint.font = scalar(values['font-size'], fail, 'font-size');
    if (paint.font < 0) fail('font-size는 0 이상이어야 합니다');
    if (values['font-family'] !== undefined && values['font-family'].split(',').some(value => {
      const family = value.trim().replace(/^(['"])(.*)\1$/, '$2').toLowerCase();
      return !fontFamilies.has(family);
    })) fail('개인 SVG의 font-family에 일반 문자 글꼴만 사용하세요');
    if (values['stroke-miterlimit'] !== undefined) {
      paint.miter = scalar(values['stroke-miterlimit'], fail, 'stroke-miterlimit');
      if (paint.miter < 1 || paint.miter > 4) fail('stroke-miterlimit은 1~4 범위에서 사용하세요');
    }
    if (values['stroke-linejoin'] !== undefined && !/^(?:miter|round|bevel)$/.test(values['stroke-linejoin'])) fail('stroke-linejoin은 miter, round, bevel 중 하나를 사용하세요');
    if (!wrappers.has(node.tag)) {
      if (node.tag !== 'line' && paint.fill === undefined) fail('기본 검정 fill 대신 명시한 역할 또는 fill="none"이 필요합니다');
      if (textTags.has(node.tag)) {
        const count = glyphs(node.text, fail);
        const visible = count && paint.font && (paint.fill !== 'none' || (paint.stroke !== 'none' && paint.width));
        if (projectExcerpt && visible) paintedText.push(decodeXml(node.text, fail));
        if (mark !== undefined) {
          if (!visible) {
            fail('data-stage-excerpt에는 실제로 보이는 SVG 텍스트를 지정하세요');
          }
          excerpt.push(decodeXml(node.text, fail).replace(/\s+/gu, ' ').trim());
        }
        if (bright(paint.fill) || bright(paint.stroke)) {
          const size = paint.font + (bright(paint.stroke) ? paint.width : 0);
          brightText += count * size ** 2;
          if (size > edge * .4 || brightText + brightFill + brightStroke > area * .75) fail('밝은 SVG 글자가 면을 차지하지 않도록 크기나 양을 줄이세요');
        }
      } else {
        const { fillArea, length, joins } = geometry(node, dimensions, fail);
        if (bright(paint.fill) && node.tag !== 'line') {
          if (fillArea === undefined) fail('밝은 path·polygon 채우기 대신 밝은 선이나 작은 점을 사용하세요');
          brightFill += fillArea;
          if (fillArea > area * .05 || brightFill > area * .12) fail('밝은 채우기를 작은 표시로 제한하세요 (도형 5%, 전체 12%)');
        }
        if (bright(paint.stroke)) {
          brightStroke += paint.width * length + joins * paint.miter * paint.width ** 2;
          if (paint.width > edge * .075 || brightStroke > area * .24) fail('밝은 stroke를 가는 관계선과 윤곽으로 제한하세요');
        }
      }
      if (bright(paint.stroke) && paint.width > edge * .075) fail('밝은 stroke 폭은 viewBox의 짧은 변 7.5% 이내여야 합니다');
    }
    for (const child of node.children) inspect(child, paint);
  }
  inspect(root, { fill: undefined, stroke: 'none', width: 1, miter: 4, font: 16 });
  if (brightText + brightFill + brightStroke > area * .75) rootError('밝은 요소가 합쳐져 넓은 면을 차지합니다');
  if (projectExcerpt) {
    const title = root.children.find(node => node.tag === 'title');
    if (excerpt.length) return excerpt.join(' ');
    if (!title) return;
    const name = decodeXml(title.text, rootError).replace(/\s+/gu, ' ').trim();
    // A visible title already has a place in the enlarged document.
    if (!paintedText.join(' ').replace(/\s/gu, '').includes(name.replace(/\s/gu, ''))) return name;
  }
}

function geometry(node, d, fail) {
  const { tag, values } = node;
  const distance = (x, y) => Math.hypot(x || 0, y || 0);
  if (tag === 'line') return { length: distance((d.x2 || 0) - (d.x1 || 0), (d.y2 || 0) - (d.y1 || 0)), joins: 2 };
  if (tag === 'rect') {
    if (!d.width || !d.height || d.width < 0 || d.height < 0) fail('rect에 양수 width와 height가 필요합니다');
    return { fillArea: d.width * d.height, length: 2 * (d.width + d.height), joins: 4 };
  }
  if (tag === 'circle' || tag === 'ellipse') {
    const rx = tag === 'circle' ? d.r : d.rx;
    const ry = tag === 'circle' ? d.r : d.ry;
    if (!rx || !ry || rx < 0 || ry < 0) fail(tag + '에 양수 반지름이 필요합니다');
    return { fillArea: Math.PI * rx * ry, length: 2 * Math.PI * Math.max(rx, ry), joins: 0 };
  }
  if (tag === 'path') return pathLength(values.d || '', fail);
  const points = numericList(values.points || '', fail, 'points');
  if (points.length < 4 || points.length % 2) fail('points에 좌표의 쌍이 필요합니다');
  let length = 0;
  for (let i = 2; i < points.length; i += 2) length += distance(points[i] - points[i - 2], points[i + 1] - points[i - 1]);
  if (tag === 'polygon') length += distance(points[0] - points.at(-2), points[1] - points.at(-1));
  return { length, joins: points.length / 2 };
}

function pathLength(value, fail) {
  const syntax = new RegExp('[MLHVCSQTAZmlhvcsqtaz]|' + number + '|[ ,\\t\\n\\r]+', 'gy');
  const tokens = [];
  while (syntax.lastIndex < value.length) {
    const match = syntax.exec(value);
    if (!match) fail('지원하지 않는 path 기하 구문입니다');
    if (!/^[ ,\t\n\r]/.test(match[0])) tokens.push(match[0]);
  }
  if (!/^[Mm]$/.test(tokens[0])) fail('path는 M 또는 m으로 시작해야 합니다');
  const fields = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
  let i = 0, command, x = 0, y = 0, startX = 0, startY = 0, control, previous;
  let length = 0, joins = 0;
  while (i < tokens.length) {
    if (/^[a-z]$/i.test(tokens[i])) command = tokens[i++];
    if (!command) fail('path 명령을 확인하세요');
    const op = command.toUpperCase();
    const relative = op !== command;
    const count = fields[op];
    const args = tokens.slice(i, i + count).map(Number);
    if (args.length !== count || args.some(value => !Number.isFinite(value) || Math.abs(value) > maxCoordinate)) fail('path 명령의 수치와 개수를 확인하세요');
    i += count;
    const originX = relative ? x : 0;
    const originY = relative ? y : 0;
    const point = index => [args[index] + originX, args[index + 1] + originY];
    const segment = (nextX, nextY) => { length += Math.hypot(nextX - x, nextY - y); x = nextX; y = nextY; };
    if (op === 'M') {
      [x, y] = point(0);
      startX = x;
      startY = y;
      command = relative ? 'l' : 'L';
    } else if (op === 'H') segment(args[0] + originX, y);
    else if (op === 'V') segment(x, args[0] + originY);
    else if (op === 'Z') { segment(startX, startY); command = undefined; }
    else if (op === 'A') {
      if (args[0] < 0 || args[1] < 0 || ![0, 1].includes(args[3]) || ![0, 1].includes(args[4])) fail('path arc의 반지름과 플래그를 확인하세요');
      const [endX, endY] = point(5);
      const chord = Math.hypot(endX - x, endY - y);
      const minRadius = Math.min(args[0], args[1]);
      const maxRadius = Math.max(args[0], args[1]);
      length += minRadius ? 2 * Math.PI * maxRadius * Math.max(1, chord / (2 * minRadius)) : chord;
      [x, y] = [endX, endY];
    } else {
      const points = [];
      for (let n = 0; n < count; n += 2) points.push(point(n));
      const smooth = op === 'S' ? ['C', 'S'] : op === 'T' ? ['Q', 'T'] : [];
      if (smooth.length) points.unshift(smooth.includes(previous) ? [2 * x - control[0], 2 * y - control[1]] : [x, y]);
      if (points.length > 1) control = points.at(-2);
      for (const next of points) segment(...next);
    }
    joins++;
    previous = op;
  }
  return { length, joins };
}

module.exports = { PERSONAL_PALETTE, validatePersonalSvg };
