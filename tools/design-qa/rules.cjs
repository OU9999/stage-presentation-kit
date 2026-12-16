'use strict';
const { checkGraphics } = require('./graphics.cjs');
const { checkMotion } = require('./motion.cjs');
const { registry } = require('./registry.cjs');
const compact = (x) => x.replace(/\s/g, '');
const round = (n) => (typeof n === 'number' ? Math.round(n * 100) / 100 : n);
const width = (b) => b[2] - b[0];
const center = (b) => (b[2] + b[0]) / 2;
const y = (b) => (b[3] + b[1]) / 2;
const overlaps = (a, b) =>
  Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1;

function typography({ s, scene, style, check }) {
  const stage = s.mode === 'stage',
    min = stage ? s.width * style.minBody.stage : style.minBody.read;
  const title = s.groups.find((g) => g.tag === 'h1');
  const body = s.groups.filter((g) => ['p', 'h2'].includes(g.tag));
  for (const g of body) {
    const floor = stage && s.role === 'photo' && g.caption ? style.minBody.caption * s.width : min;
    if (g.text) check('type.size', g.px >= floor - 0.02, g.px, floor, g.box);
  }
  const glyphs = [];
  check('type.width', s.docWidth <= s.width, s.docWidth, s.width, s.area);
  for (const run of s.runs) {
    for (const { ch, b } of run.chars) if (ch.trim()) glyphs.push({ ch, b, px: run.px });
    if (!run.chars.length) continue;
    const missing = run.missing || '';
    const hidden = !run.visible || missing.length > 0;
    check('type.ink', !hidden, hidden ? run.text.trim() : '표시', '글자 표시', run.chars[0].b);
    const out = run.chars.find(
      ({ b, ch }) => ch.trim() && (b[0] < -1 || b[2] > s.width + 1 || b[1] < -1 || b[3] > s.image.height + 1),
    );
    check('type.clip', !out, out?.b || '내부', [0, 0, s.width, s.image.height], out?.b);
  }
  const line = glyphs.map((g) => g.ch).join('');
  for (const para of scene.paragraphs) {
    const parts = para.split('\n').map(compact).filter(Boolean);
    // A poster uses optical spans and flex rows. Read the physical glyphs
    // on either side of the declared whitespace, not the number of BR tags.
    const offset = line.indexOf(parts.join(''));
    const pos = offset < 0 ? -1 : Array.from(line.slice(0, offset)).length;
    check('type.content', pos !== -1, pos === -1 ? '누락' : '표시', para.slice(0, 80), s.heading);
    if (pos < 0) continue;
    if (!stage && scene.copyBreaks && para.includes('\n')) {
      const expected = para.replace(/\s+/g, ' ').trim();
      check('type.copy', s.copyText === expected, s.copyText, expected, s.area);
      continue;
    }
    let i = pos;
    for (const part of parts.slice(0, -1)) {
      i += Array.from(part).length;
      const [left, right] = [glyphs[i - 1], glyphs[i]];
      const gap = right && left ? y(right.b) - y(left.b) : 0;
      const expected = Math.min(left?.px || min, right?.px || min) * 0.55;
      check('type.break', gap >= expected, gap, expected, right?.b);
    }
    if (stage && s.role === 'poster') {
      let cursor = pos,
        space = false;
      for (const ch of para) {
        if (!ch.trim()) {
          space = ch !== '\n';
          continue;
        }
        const prev = glyphs[cursor - 1],
          next = glyphs[cursor++];
        if (
          space &&
          prev &&
          next &&
          /[A-Za-z]/.test(prev.ch) &&
          /[A-Za-z]/.test(ch) &&
          Math.abs(y(prev.b) - y(next.b)) < next.px * 0.35
        ) {
          const gap = next.b[0] - prev.b[2];
          check('type.space', gap >= style.minWordGap * next.px, gap, style.minWordGap * next.px, next.b);
        }
        space = false;
      }
    }
  }
  if (!stage || s.role === 'matrix' || s.role === 'document') {
    for (const cell of scene.rows.flat(2)) {
      check('type.content', line.includes(compact(cell)), cell, '원문 표의 셀', s.area);
    }
  }
  if (s.role === 'topics' || s.role === 'summary')
    for (const item of scene.items)
      check('type.content', line.includes(compact(item)), item, '원문 목록의 항목', s.area);
  if (!stage) return;
  if (s.role === 'poster') {
    const expected = scene.paragraphs.flatMap((t) => t.split('\n')).map(compact);
    check(
      'type.rows',
      s.brand.length === expected.length && s.brand.every((g, i) => compact(g.text) === expected[i]),
      s.brand.map((b) => b.text),
      expected,
      s.area,
    );
  }
  const blocks = s.groups.filter((g) => g.ink && ['h1', 'h2', 'p', 'div', 'td', 'th'].includes(g.tag));
  for (const [i, g] of blocks.entries()) {
    for (const h of blocks.slice(i + 1))
      check('layout.overlap', !overlaps(g.ink, h.ink), [g.text, h.text], '문단 사이 겹침 없음', h.ink);
  }
  if (title && style.leaderRoles.includes(s.role)) {
    const ratio = (s.leadPx || 0) / title.px;
    check('layout.lead', ratio >= style.minSizeRatio, ratio, style.minSizeRatio, s.lead);
  }
  if (title?.ink && style.centerRoles.includes(s.role)) {
    const offset = Math.abs(center(title.ink) - s.width / 2);
    check(
      'layout.align',
      offset <= s.width * style.centerTolerance,
      offset,
      s.width * style.centerTolerance,
      title.ink,
    );
    const ratio = width(title.ink) / s.width;
    check('layout.space', ratio <= style.readableWidth, ratio, style.readableWidth, title.ink);
  }
}

function identity({ s, scene, deck, style, check, previous }) {
  const { policy } = deck;
  const allowed = [...style.neutral, ...Object.values(style.tones), ...Object.values(style.discs)];
  for (const [color, box] of s.colors) check('color.palette', allowed.includes(color), color, allowed, box);
  if (s.mode !== 'stage') return;
  if (s.role === 'poster' || s.role === 'speaker') {
    const required = style.discs[policy.accent || 'blue'];
    const target =
      s.role === 'speaker'
        ? s.runs.filter((g) => g.block === 0)
        : scene.emphasis.length
          ? s.emphasis.map((g) => ({ fg: g.color }))
          : s.runs;
    const inks = [...new Set(target.map((r) => r.fg))];
    check('color.accent', inks.length === 1 && inks[0] === required, inks, required, s.heading);
  }
  const topics = policy.topics || style.defaults;
  if (['topics', 'summary'].includes(s.role)) {
    check('color.count', s.topics.length === scene.items.length, s.topics.length, scene.items.length, s.area);
    s.topics.forEach((g, i) => {
      const ink = style.tones[topics[i]];
      check('color.topic', g.visible && g.fill === ink && g.text === String(i + 1), g.fill, ink, g.box);
    });
  }
  if (['action', 'statement', 'quote'].includes(s.role)) {
    for (const g of s.emphasis) {
      const ink = style.tones[policy.accent || 'blue'];
      check('color.accent', g.color === ink, g.color, ink, g.box);
    }
  }
  if (s.role === 'statement') {
    const cast = policy.cast || style.intro.slice(0, 6);
    check(
      'face.count',
      s.faces.length === (scene.framed ? cast.length : 0),
      s.faces.length,
      scene.framed ? cast.length : 0,
      s.area,
    );
    const title = s.groups.find((g) => g.tag === 'h1');
    for (const [i, face] of s.faces.entries()) {
      const { tone, eyes, expression } = cast[i] || {};
      check(
        'face.cast',
        face.visible && face.fill === style.discs[tone] && face.eyes === (expression || eyes),
        [face.fill, face.eyes],
        [style.discs[tone], expression || eyes],
        face.box,
      );
      if (title?.ink) {
        const b = face.box,
          t = title.ink;
        const gap =
          Math.hypot(Math.max(t[0] - center(b), center(b) - t[2], 0), Math.max(t[1] - y(b), y(b) - t[3], 0)) -
          width(b) / 2;
        check('face.cover', gap >= 0, gap, 0, b);
      }
      if (previous?.faces[i]) {
        const delta = Math.max(...face.box.map((v, k) => Math.abs(v - previous.faces[i].box[k])));
        check(
          'face.anchor',
          delta < s.width * style.positionTolerance,
          delta,
          s.width * style.positionTolerance,
          face.box,
          'base',
          previous.n,
        );
      }
    }
  }
}

function judge(deck, style, obs) {
  const findings = [],
    counts = {},
    anchors = new Map();
  for (const id of Object.keys(registry))
    counts[id] = { checked: 0, passed: 0, error: 0, review: 0, incomplete: 0, notApplicable: 0 };
  for (const s of obs.shots) {
    const scene = deck.scenes[s.n - 1],
      applicable = new Set();
    const check = (id, pass, actual, expected, box, step = 'base', related) => {
      const rule = registry[id],
        stat = counts[id];
      if (!rule) throw Error('미등록 규칙 ' + id);
      stat.checked++;
      applicable.add(id);
      if (pass) {
        stat.passed++;
        return;
      }
      stat[rule.severity]++;
      findings.push({
        id,
        severity: rule.severity,
        n: s.n,
        line: scene.line,
        role: s.role,
        mode: s.mode,
        width: s.width,
        height: s.height,
        step,
        related,
        actual: round(actual),
        expected: round(expected),
        unit: rule.unit,
        box: box || s.area,
        message: rule.message,
      });
    };
    const context = { s, deck, style, scene, check, obs, previous: anchors.get(s.width) };
    check(
      'source.role',
      scene.roles.includes(s.role) && style.roles.includes(s.role),
      s.role,
      scene.roles,
      s.area,
    );
    check(
      'source.measure',
      s.runs.length > 0 && s.groups.length > 0,
      s.runs.length,
      '실제 글자 관측',
      s.area,
    );
    typography(context);
    identity(context);
    if (s.faces.length) anchors.set(s.width, s);
    if (s.mode === 'stage') checkGraphics(context);
    if (s.width === style.screens[0][0]) checkMotion(context);
    for (const key of Object.keys(counts)) if (!applicable.has(key)) counts[key].notApplicable++;
  }
  return { findings, counts };
}
module.exports = { judge };
