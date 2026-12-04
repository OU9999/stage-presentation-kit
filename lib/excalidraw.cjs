'use strict';

const path = require('node:path');
const { PERSONAL_PALETTE, validatePersonalSvg } = require('./personal-palette.cjs');

const rolesByColor = new Map(Object.entries(PERSONAL_PALETTE).map(([role, hex]) => [hex, role]));
const shapes = new Set(['rectangle', 'ellipse', 'diamond']);
const linear = new Set(['line', 'arrow']);
const ports = new Set(['north', 'east', 'south', 'west']);
const canvasPaint = 'var(--stage-canvas)';
const identifier = /^[\w-]+$/;
const maxCoordinate = 1e7;
const edgeFields = ['edgeId', 'from', 'to', 'fromPort', 'toPort'];
const stageFields = new Set(['canvas', 'title', 'description', 'nodeId', 'observeId', ...edgeFields]);
const sceneFields = new Set(['type', 'version', 'source', 'elements', 'appState', 'files']);
const commonFields = new Set('id type x y width height angle strokeColor backgroundColor fillStyle strokeWidth strokeStyle roundness roughness opacity seed version versionNonce index isDeleted groupIds frameId boundElements updated created link locked customData'.split(' '));
const linearFields = new Set('points startBinding endBinding startArrowhead endArrowhead lastCommittedPoint elbowed polygon fixedSegments startIsSpecial endIsSpecial'.split(' '));
const textFields = new Set('fontFamily fontSize text originalText textAlign verticalAlign lineHeight autoResize containerId labelPosition baseFontSize'.split(' '));
const sans = "Helvetica, Arial, 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif";
// Alphabetic baseline metrics for Excalidraw's Helvetica and Nunito families.
// https://github.com/excalidraw/excalidraw/blob/master/packages/common/src/font-metadata.ts
const fonts = new Map([
  [2, { family: sans, unitsPerEm: 2048, ascender: 1577, descender: -471 }],
  [6, { family: `Nunito, ${sans}`, unitsPerEm: 1000, ascender: 1011, descender: -353 }]
]);

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const escapeText = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const attribute = (name, value) => value === undefined ? '' : ` ${name}="${value}"`;

function number(value, fail, field, minimum = -maxCoordinate) {
  if (!Number.isFinite(value) || value < minimum || value > maxCoordinate) fail(`${field}에 범위 내 유한한 수가 필요합니다`);
  return value;
}

function text(value, fail, field) {
  if (typeof value !== 'string' || !value.trim() || /[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]|[\ud800-\udfff]/u.test(value)) {
    fail(`${field}에 유효한 문자열이 필요합니다`);
  }
  return value;
}

function paint(value, fail, field) {
  if (value === 'transparent') return 'none';
  const role = typeof value === 'string' && rolesByColor.get(value.toLowerCase());
  if (!role) fail(`${field}에 개인 발표의 고정 팔레트 또는 transparent를 사용하세요`);
  return `var(--stage-${role})`;
}

function stageMetadata(element, fail) {
  if (element.customData === undefined) return {};
  if (!object(element.customData) || Object.keys(element.customData).some(key => key !== 'stage') ||
      !object(element.customData.stage)) fail('customData에는 Stage 관측 및 접근성 메타데이터만 사용할 수 있습니다');
  const stage = element.customData.stage;
  for (const key of Object.keys(stage)) {
    if (!stageFields.has(key)) fail(`지원하지 않는 Stage 메타데이터입니다 (${key})`);
  }
  for (const key of ['nodeId', 'observeId', 'edgeId', 'from', 'to']) {
    if (stage[key] !== undefined && (typeof stage[key] !== 'string' || !identifier.test(stage[key]))) {
      fail(`${key}에 영문, 숫자, 밑줄 또는 하이픈으로 된 식별자가 필요합니다`);
    }
  }
  if (stage.canvas !== undefined || stage.title !== undefined || stage.description !== undefined) {
    if (stage.canvas !== true || Object.keys(stage).some(key => !['canvas', 'title', 'description'].includes(key))) {
      fail('캔버스 메타데이터에는 canvas, title, description만 사용하세요');
    }
    text(stage.title, fail, 'title');
    text(stage.description, fail, 'description');
  }
  if (stage.nodeId !== undefined && element.type !== 'rectangle') fail('nodeId는 네이티브 사각형에 지정하세요');
  if (edgeFields.some(key => stage[key] !== undefined)) {
    if (!linear.has(element.type) || edgeFields.some(key => stage[key] === undefined) ||
        !ports.has(stage.fromPort) || !ports.has(stage.toPort) || stage.from === stage.to) {
      fail('관계선에 edgeId와 서로 다른 from/to 노드 및 네 방향의 fromPort/toPort를 지정하세요');
    }
  }
  return stage;
}

function pointsFor(element, fail) {
  if (!Array.isArray(element.points) || element.points.length < 2) fail('선에는 점이 둘 이상 필요합니다');
  const points = element.points.map(pair => {
    if (!Array.isArray(pair) || pair.length !== 2) fail('선의 각 점에 x/y 좌표가 필요합니다');
    return pair.map(coordinate => number(coordinate, fail, 'points'));
  });
  if (points[0].some(coordinate => coordinate !== 0)) fail('선의 첫 점은 네이티브 원점 [0, 0]이어야 합니다');
  let minX = 0, maxX = 0, minY = 0, maxY = 0;
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const width = maxX - minX;
  const height = maxY - minY;
  if (width === 0 && height === 0 || Math.abs(width - element.width) > 1e-6 || Math.abs(height - element.height) > 1e-6) {
    fail('선의 width/height는 points가 이루는 실제 경계와 일치해야 합니다');
  }
  return points.map(([x, y]) => [number(element.x + x, fail, 'x + point'), number(element.y + y, fail, 'y + point')]);
}

function radiusFor(element, fail) {
  if (element.roundness == null) return undefined;
  const { roundness } = element;
  if (element.type !== 'rectangle' || !object(roundness) || ![1, 2, 3].includes(roundness.type) ||
      Object.keys(roundness).some(key => !['type', 'value'].includes(key)) ||
      (roundness.type !== 3 && roundness.value !== undefined)) fail('네이티브 사각형에만 모서리 둥글기를 사용할 수 있습니다');
  const proportional = Math.min(element.width, element.height) / 4;
  return roundness.type === 3 ? Math.min(proportional, number(roundness.value ?? 32, fail, 'roundness.value', 0)) : proportional;
}

function validateElement(element, fail) {
  const supported = shapes.has(element.type) || linear.has(element.type) || element.type === 'text';
  if (!supported) fail(`지원하지 않는 네이티브 요소입니다 (${element.type})`);
  const specificFields = linear.has(element.type) ? linearFields : element.type === 'text' ? textFields : undefined;
  for (const key of Object.keys(element)) {
    if (!commonFields.has(key) && !specificFields?.has(key)) fail(`지원하지 않는 네이티브 속성입니다 (${key})`);
  }
  const stroke = paint(element.strokeColor, fail, 'strokeColor');
  const fill = paint(element.backgroundColor, fail, 'backgroundColor');
  const exactShape = element.type === 'text' || (element.roughness === 0 && (stroke === 'none' || element.strokeStyle === 'solid'));
  if (element.angle !== 0 || !exactShape || element.opacity !== 100 || (fill !== 'none' && element.fillStyle !== 'solid')) {
    fail('angle 0, roughness 0, opacity 100과 solid 선 및 실제 채우기를 사용하세요');
  }
  if (element.frameId != null || element.link != null) fail('프레임 또는 링크는 지원하지 않습니다');
  if (!Array.isArray(element.groupIds) || element.groupIds.some(id => typeof id !== 'string' || !id) ||
      new Set(element.groupIds).size !== element.groupIds.length) fail('유효한 네이티브 groupIds 배열이 필요합니다');
  for (const key of ['x', 'y']) number(element[key], fail, key);
  for (const key of ['width', 'height', 'strokeWidth']) number(element[key], fail, key, 0);
  if (!linear.has(element.type) && (!element.width || !element.height)) fail('width/height에 양수 크기가 필요합니다');
  const stage = stageMetadata(element, fail);
  const radius = radiusFor(element, fail);
  let points, heads;
  if (linear.has(element.type)) {
    const { startArrowhead, endArrowhead } = element;
    const supportsHeads = element.type === 'arrow' && [null, 'arrow'].includes(endArrowhead);
    if (fill !== 'none' || stroke === 'none' || element.strokeWidth <= 0 || element.elbowed || element.polygon || element.fixedSegments != null ||
        !(supportsHeads ? startArrowhead == null || startArrowhead === 'arrow' : element.type === 'line' && startArrowhead == null && endArrowhead == null)) {
      fail('자동 꺾기, 채우기 없는 선 또는 기본 열린 화살촉을 사용하세요');
    }
    points = pointsFor(element, fail);
    heads = [];
    if (startArrowhead === 'arrow') heads.push(arrowhead(points, true));
    if (endArrowhead === 'arrow') heads.push(arrowhead(points, false));
  }
  const bindings = element.boundElements ?? [];
  if (!Array.isArray(bindings) || bindings.some(binding => !object(binding) || !['arrow', 'text'].includes(binding.type) || typeof binding.id !== 'string') ||
      new Set(bindings.map(binding => binding.id)).size !== bindings.length || (bindings.length && !shapes.has(element.type))) {
    fail('네이티브 도형에는 화살표와 텍스트를 연결할 수 있습니다');
  }
  const visible = fill !== 'none' || (stroke !== 'none' && (element.type === 'text' || element.strokeWidth > 0));
  return { element, fail, stage, fill, stroke, radius, points, heads, bindings, visible };
}

function arrowhead(points, start) {
  const ordered = start ? points : points.toReversed();
  const [x, y] = ordered[0];
  const [nextX, nextY] = ordered.find(([px, py]) => px !== x || py !== y);
  const distance = Math.hypot(nextX - x, nextY - y);
  const size = Math.min(25, distance / 2);
  const opening = (20 + 10 * Math.min(1, (25 - size) / 15)) * Math.PI / 180;
  const heading = Math.atan2(nextY - y, nextX - x);
  const wing = angle => [x + size * Math.cos(heading + angle), y + size * Math.sin(heading + angle)];
  return [wing(opening), [x, y], wing(-opening)];
}

function validateBindings(entries, byId, nodes) {
  for (const { element, fail, stage, bindings } of entries) {
    if (stage.edgeId !== undefined && (!nodes.has(stage.from) || !nodes.has(stage.to))) fail('관계선의 양 끝 노드를 찾을 수 없습니다');
    if (element.containerId != null) {
      const container = byId.get(element.containerId);
      if (!container?.bindings.some(binding => binding.type === 'text' && binding.id === element.id)) {
        fail('네이티브 사각형, 타원 또는 마름모에 연결된 텍스트의 containerId를 확인하세요');
      }
    }
    for (const [key, nodeId] of [['startBinding', stage.from], ['endBinding', stage.to]]) {
      const binding = element[key];
      if (binding == null) continue;
      if (element.type !== 'arrow' || !object(binding) || typeof binding.elementId !== 'string') fail(`유효한 네이티브 화살표 ${key}이 필요합니다`);
      const target = byId.get(binding.elementId);
      if (!target?.bindings.some(mirror => mirror.type === 'arrow' && mirror.id === element.id) ||
          (nodeId !== undefined && target !== nodes.get(nodeId))) fail(`${key}의 연결 대상과 관계 메타데이터를 확인하세요`);
      if (binding.fixedPoint != null) {
        if (!Array.isArray(binding.fixedPoint) || binding.fixedPoint.length !== 2) fail(`${key}.fixedPoint에 x/y 비율이 필요합니다`);
        binding.fixedPoint.forEach(value => number(value, fail, `${key}.fixedPoint`));
      }
      for (const name of ['focus', 'gap']) if (binding[name] !== undefined) number(binding[name], fail, `${key}.${name}`);
      if (binding.mode !== undefined && !['inside', 'orbit', 'skip'].includes(binding.mode)) fail(`${key}.mode를 확인하세요`);
    }
    for (const binding of bindings) {
      const child = byId.get(binding.id)?.element;
      const connected = binding.type === 'text' ? child?.containerId === element.id :
        [child?.startBinding?.elementId, child?.endBinding?.elementId].includes(element.id);
      if (child?.type !== binding.type || !connected) fail('boundElements의 화살표 또는 텍스트가 이 도형을 가리켜야 합니다');
    }
  }
}

function renderText({ element, fail, fill, stroke }, attributes) {
  const font = fonts.get(element.fontFamily);
  if (!font || !['top', 'middle', 'bottom'].includes(element.verticalAlign) || !['left', 'center', 'right'].includes(element.textAlign) ||
      stroke === 'none' || fill !== 'none') fail('텍스트에 Helvetica(2) 또는 Nunito(6), 네이티브 정렬, 글자색과 투명한 채우기를 사용하세요');
  const content = text(element.text, fail, 'text');
  if (/[\t\r]/.test(content)) fail('텍스트에는 일반 공백과 LF 줄바꿈을 사용하세요');
  const fontSize = number(element.fontSize, fail, 'fontSize', Number.EPSILON);
  const lineHeight = fontSize * number(element.lineHeight, fail, 'lineHeight', Number.EPSILON);
  const alignment = { left: [0, 'start'], center: [element.width / 2, 'middle'], right: [element.width, 'end'] };
  const [dx, anchor] = alignment[element.textAlign];
  const baseline = element.y + (lineHeight + fontSize * (font.ascender + font.descender) / font.unitsPerEm) / 2;
  const style = ` font-family="${font.family}" font-size="${fontSize}" text-anchor="${anchor}" fill="${stroke}"`;
  const lines = content.split('\n');
  const runs = lines.map((line, index) => {
    if (!line.trim()) return '';
    const y = baseline + index * lineHeight;
    const glyphs = escapeText(line).replace(/^ +| +$| {2,}/g, spaces => '&#160;'.repeat(spaces.length));
    return `<text${lines.length === 1 ? attributes : ''} x="${element.x + dx}" y="${y}"${style}>${glyphs}</text>`;
  }).filter(Boolean);
  return lines.length === 1 ? runs[0] : `<g${attributes}>${runs.join('')}</g>`;
}

function renderElement(entry, attributes) {
  const { element, fill, stroke, radius, points, heads, stage } = entry;
  if (element.type === 'text') return renderText(entry, attributes);
  const paint = ` fill="${fill}" stroke="${stroke}" stroke-width="${element.strokeWidth}" stroke-linejoin="round"`;
  const { x, y, width, height } = element;
  if (element.type === 'rectangle') return `<rect${attributes} x="${x}" y="${y}" width="${width}" height="${height}"${attribute('rx', radius)}${paint}/>`;
  if (element.type === 'ellipse') return `<ellipse${attributes} cx="${x + width / 2}" cy="${y + height / 2}" rx="${width / 2}" ry="${height / 2}"${paint}/>`;
  if (element.type === 'diamond') {
    const vertices = [[x + width / 2, y], [x + width, y + height / 2], [x + width / 2, y + height], [x, y + height / 2]];
    return `<polygon${attributes} points="${vertices.map(point => point.join(' ')).join(' ')}"${paint}/>`;
  }
  const relation = attribute('data-edge-id', stage.edgeId) + attribute('data-from', stage.from) +
    attribute('data-to', stage.to) + attribute('data-from-port', stage.fromPort) + attribute('data-to-port', stage.toPort);
  const subpath = segment => segment.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x} ${y}`).join('');
  return `<path${attributes}${relation} d="${[points, ...heads].map(subpath).join('')}"${paint}/>`;
}

function renderGroups(entries) {
  const output = [];
  const members = new Map();
  for (const entry of entries) {
    const group = entry.element.groupIds.at(-1);
    if (!group) continue;
    if (!members.has(group)) members.set(group, []);
    members.get(group).push(entry);
  }
  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index];
    const { element, stage, fail } = entry;
    const group = members.get(element.groupIds.at(-1));
    const node = attribute('data-node-id', stage.nodeId);
    const observe = attribute('data-observe-id', stage.observeId);
    if (group?.length > 1 && group[0] === entry && (stage.nodeId !== undefined || stage.observeId !== undefined)) {
      if (group.some((member, offset) => member !== entries[index + offset] || (offset && member.stage.nodeId !== undefined))) {
        fail('관측용 네이티브 그룹은 첫 요소에 노드 메타데이터를 갖고 그리기 순서에서 연속해야 합니다');
      }
      const children = group.map((member, offset) => renderElement(member, offset ? attribute('data-observe-id', member.stage.observeId) : ''));
      output.push(`<g${node}${observe}>`, ...children, '</g>');
      index += group.length - 1;
    } else if (stage.nodeId !== undefined) {
      if (group?.length > 1) fail('그룹 노드의 네이티브 사각형을 그룹의 첫 요소로 배치하세요');
      output.push(`<g${node}${observe}>`, renderElement(entry, ''), '</g>');
    } else {
      output.push(renderElement(entry, observe));
    }
  }
  return output;
}

function fittingViewport(entries) {
  const bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const { element, visible, points, heads, stroke } of entries) {
    if (!visible) continue;
    const { x, y, width, height } = element;
    const extents = points ? [...points, ...heads.flat()] : [[x, y], [x + width, y + height]];
    const halfStroke = stroke === 'none' || element.type === 'text' ? 0 : element.strokeWidth / 2;
    for (const [px, py] of extents) {
      bounds.left = Math.min(bounds.left, px - halfStroke);
      bounds.top = Math.min(bounds.top, py - halfStroke);
      bounds.right = Math.max(bounds.right, px + halfStroke);
      bounds.bottom = Math.max(bounds.bottom, py + halfStroke);
    }
  }
  const padding = 24;
  const x = Math.floor(bounds.left - padding);
  const y = Math.floor(bounds.top - padding);
  return { x, y, width: Math.ceil(bounds.right + padding) - x, height: Math.ceil(bounds.bottom + padding) - y };
}

function renderExcalidraw(bytes, filename = 'drawing.excalidraw') {
  const fail = message => { throw new Error(`${filename}: ${message}`); };
  let scene;
  try {
    scene = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch (_) {
    fail('Excalidraw 도식은 UTF-8 JSON으로 저장하세요');
  }
  if (!object(scene) || scene.type !== 'excalidraw' || scene.version !== 2 || !Array.isArray(scene.elements) ||
      !object(scene.appState) || !object(scene.files) || Object.keys(scene.files).length ||
      Object.keys(scene).some(key => !sceneFields.has(key))) {
    fail('첨부 파일 없는 네이티브 Excalidraw v2 장면이 필요합니다');
  }
  if (!['none', canvasPaint].includes(paint(scene.appState.viewBackgroundColor, fail, 'viewBackgroundColor'))) {
    fail('viewBackgroundColor에는 무대색 또는 투명 배경을 사용하세요');
  }
  const entries = [];
  const byId = new Map();
  const nodes = new Map();
  const edges = new Set();
  const observations = new Set();
  const ids = new Set();
  for (const [index, element] of scene.elements.entries()) {
    const elementFail = message => fail(`elements[${index}]${typeof element?.id === 'string' ? ` (${element.id})` : ''}: ${message}`);
    if (!object(element) || typeof element.id !== 'string' || !identifier.test(element.id) || ids.has(element.id) ||
        typeof element.isDeleted !== 'boolean') elementFail('고유한 네이티브 id 및 isDeleted 상태가 필요합니다');
    ids.add(element.id);
    if (element.isDeleted) continue;
    const entry = validateElement(element, elementFail);
    const { nodeId, edgeId, observeId } = entry.stage;
    if (nodes.has(nodeId) || edges.has(edgeId) || observations.has(observeId)) elementFail('노드, 관계선, 관측 식별자는 각각 고유해야 합니다');
    if (nodeId !== undefined) nodes.set(nodeId, entry);
    if (edgeId !== undefined) edges.add(edgeId);
    if (observeId !== undefined) observations.add(observeId);
    entries.push(entry);
    byId.set(element.id, entry);
  }
  const canvas = entries.find(entry => entry.stage.canvas);
  const foreground = canvas ? entries.slice(1) : entries;
  if (canvas && (canvas !== entries[0] || canvas.element.type !== 'rectangle' || canvas.fill !== canvasPaint ||
      canvas.stroke !== 'none' || canvas.radius !== undefined || canvas.element.groupIds.length ||
      canvas.bindings.length || foreground.some(entry => entry.stage.canvas))) {
    fail('명시 캔버스는 첫 표시 요소에 무대색 채우기와 투명 윤곽의 네이티브 사각형 하나로 배치하세요');
  }
  if (!foreground.some(entry => entry.visible)) fail('표시할 수 있는 네이티브 전경 요소가 하나 이상 필요합니다');
  validateBindings(entries, byId, nodes);
  const { x, y, width, height } = canvas ? canvas.element : fittingViewport(foreground);
  const title = canvas?.stage.title ?? text(path.basename(filename, path.extname(filename)), fail, '제목');
  const description = canvas?.stage.description ?? 'Excalidraw로 작성한 설명용 도식';
  const svg = Buffer.from([
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}" data-material-kind="explanatory-reconstruction" data-stage-source="excalidraw" role="img" aria-labelledby="title desc" data-stage-theme="stage">`,
    `<title id="title">${escapeText(title)}</title>`,
    `<desc id="desc">${escapeText(description)}</desc>`,
    `<style>:root { ${Object.entries(PERSONAL_PALETTE).map(([role, hex]) => `--stage-${role}: ${hex};`).join(' ')} }</style>`,
    canvas ? renderElement(canvas, '') : `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${canvasPaint}"/>`,
    ...renderGroups(foreground),
    '</svg>',
    ''
  ].join('\n'));
  validatePersonalSvg(svg, filename);
  return svg;
}

module.exports = { renderExcalidraw };
