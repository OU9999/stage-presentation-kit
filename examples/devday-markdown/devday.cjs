'use strict';

const { renderExcalidraw } = require('../../lib/excalidraw.cjs');
const { PERSONAL_PALETTE } = require('../../lib/personal-palette.cjs');

// Project values for projection, derived from the 2026 video study. Type needs
// more contrast than a large mark, especially the blue and purple on black.
const palette = Object.freeze({
  canvas:'#000000', ink:'#ffffff', muted:'#acacb1', panel:'#232326', rule:'#45454b',
  link:'#0085e7', action:'#319cff', green:'#5eb771', orange:'#ff793c', purple:'#9066ff'
});

// Drawings use seven distinct inks. Keep their native colors in the editable
// file. The shared geometry renderer accepts only its own fixed color tokens.
// Translate only color properties, never text, markup, paths or user strings.
const inks = Object.freeze({
  canvas:palette.canvas, ink:palette.ink, muted:palette.muted,
  link:palette.action, action:palette.orange, panel:palette.green, rule:palette.purple
});
function renderDrawing(bytes) {
  const file = JSON.parse(bytes);
  const roles = new Map(Object.entries(inks).map(([key, value]) => [value, key]));
  function translate(color) {
    if (color === 'transparent') return color;
    const key = roles.get(color);
    if (!key) throw new Error('DevDay 도식의 팔레트에 없는 색입니다.');
    return PERSONAL_PALETTE[key];
  }
  if (file.appState.viewBackgroundColor !== palette.canvas) throw new Error('DevDay 도식은 검정 배경을 사용합니다.');
  file.appState.viewBackgroundColor = translate(file.appState.viewBackgroundColor);
  for (const e of file.elements) {
    if (e.backgroundColor !== 'transparent' && e.backgroundColor !== palette.canvas &&
        (e.type !== 'ellipse' || e.width !== e.height || e.width > 128 || e.backgroundColor === palette.ink)) {
      throw new Error('DevDay 도식의 색 채우기는 작은 원에만 사용합니다.');
    }
    e.backgroundColor = translate(e.backgroundColor);
    e.strokeColor = translate(e.strokeColor);
  }
  const svg = renderExcalidraw(Buffer.from(JSON.stringify(file))).toString();
  const defs = Object.entries(inks).map(([key, hex]) => `--stage-${key}: ${hex};`).join(' ');
  return Buffer.from(svg
    .replace('data-stage-theme="stage"', 'data-stage-theme="devday"')
    .replace(/<style>[^<]*<\/style>/, `<style>svg[data-stage-theme="devday"] { ${defs} }</style>`));
}

function drawing(scene) {
  scene.appState.viewBackgroundColor = palette.canvas;
  scene.elements[0].backgroundColor = palette.canvas;
  const bytes = Buffer.from(JSON.stringify(scene, null, 2)+'\n');
  return { bytes, svg: renderDrawing(bytes) };
}

function orbit(scene, spec) {
  // Preserve the three native, bound arcs. Drop the parallel decorative strokes.
  scene.elements = scene.elements.filter(e => e.type !== 'line' && (e.id !== 'plan-rim' || spec.nodes[2].focus));
  const colors = {source:palette.action, concepts:palette.green, plan:palette.purple};
  for (const e of scene.elements) {
    if (e.type === 'arrow') {
      e.strokeColor = palette.muted;
      e.strokeWidth = 1.7;
    } else if (e.type === 'ellipse') {
      const color = colors[e.id.split('-')[0]];
      const ring = e.id === 'plan-rim';
      e.backgroundColor = ring ? 'transparent' : color;
      e.strokeColor = ring ? color : palette.canvas;
    } else if (e.type === 'text') {
      const title = e.id.endsWith('-title');
      if (e.id === 'link-1') e.x -= 22;
      if (e.id === 'link-2') e.x += 22;
      if (e.id === 'plan-title' && !spec.nodes[2].focus) e.fontSize = 41;
      e.strokeColor = title ? palette.ink : palette.muted;
      if (!title) {
        e.fontSize = 32;
        e.height = 40;
      }
    }
  }
  if (!spec.nodes[2].focus) {
    const disc = scene.elements.find(e => e.id === 'plan-disc');
    Object.assign(disc, { x:disc.x+5, y:disc.y+5, width:30, height:30 });
  }
  return drawing(scene);
}

module.exports = { palette, orbit, drawing, renderDrawing };
