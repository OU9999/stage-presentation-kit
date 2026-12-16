'use strict';
const w = (b) => b[2] - b[0],
  h = (b) => b[3] - b[1],
  x = (b) => b[0] + w(b) / 2,
  y = (b) => b[1] + h(b) / 2;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const num = (s) => parseFloat(s);

function chart({ s, scene, check, style }) {
  const c = s.chart,
    [headers, ...rows] = scene.rows[0] || [],
    role = s.role;
  if (!['magnitude', 'trend', 'paired', 'share', 'metric', 'chart'].includes(role)) return;
  const values = rows.flatMap((row) => row.slice(1));
  const max = Math.max(...values.map(num)),
    unit = values[0]?.replace(/^\d+/, '');
  const tol = s.width * style.positionTolerance;
  const labels = c.numerical.map((m) => m.label);
  const actual =
    role === 'metric'
      ? [c.metric]
      : role === 'paired'
        ? c.paired.flatMap((p) => p.points.map((v) => v.text))
        : c.numerical.map((m) => m.value);
  check('chart.value', same(actual, values), actual, values, c.plot || s.lead);
  if (role === 'metric') return;
  const names = rows.map((row) => row[0]),
    actualNames = role === 'paired' ? c.paired.map((e) => e.label) : labels;
  check('chart.labels', same(actualNames, names), actualNames, names, c.plot);
  if (role === 'paired') {
    for (const [i, row] of c.paired.entries())
      for (const [j, p] of row.points.entries()) {
        const expected = row.rail[0] + (w(row.rail) * num(values[i * 2 + j])) / max;
        check('chart.scale', Math.abs(x(p.box) - expected) <= tol, x(p.box), expected, p.box);
      }
    return;
  }
  if (!c.plot) {
    check('source.measure', false, '자료면 누락', '차트 좌표', s.area);
    return;
  }
  if (['magnitude', 'trend'].includes(role)) {
    const label = headers[1] + ' (' + unit + ')';
    check('chart.axis', c.axisName === label, c.axisName, label, c.plot);
    const first = c.numerical[0]?.valueBox;
    const nearest = first ? first[0] - c.axisX : -1;
    check('chart.gap', nearest >= s.width * style.minAxisGap, nearest, style.minAxisGap * s.width, first);
    for (const tick of c.ticks) {
      const gap = c.axisX - tick.box[2];
      check('chart.gap', gap >= style.minAxisGap * s.width, gap, style.minAxisGap * s.width, tick.box);
    }
  }
  const ceiling = role === 'magnitude' ? num(c.ticks.at(-1)?.text) : max;
  if (role === 'magnitude') {
    check(
      'chart.axis',
      ceiling >= max &&
        c.ticks.length >= 2 &&
        c.ticks.every(
          (t, i) =>
            t.visible &&
            t.text.endsWith(unit) &&
            Math.abs(y(t.box) - (c.plot[3] - (h(c.plot) * num(t.text)) / ceiling)) <= tol &&
            (i ? num(t.text) > num(c.ticks[i - 1].text) : num(t.text) === 0),
        ),
      c.ticks.map((t) => t.text),
      '0부터 최댓값까지 비례 눈금',
      c.plot,
    );
  }
  for (const [i, m] of c.numerical.entries()) {
    if (i >= values.length) break;
    const value = num(values[i]);
    if (role === 'share') {
      const expected = (w(c.plot) * value) / 100;
      check('chart.scale', Math.abs(w(m.box) - expected) <= tol, w(m.box), expected, m.box);
    } else if (role === 'trend') {
      const expected = [
        c.plot[0] + (i * w(c.plot)) / (values.length - 1),
        c.plot[3] - (value * h(c.plot)) / max,
      ];
      const point = c.points[i];
      check(
        'chart.scale',
        point && point.every((v, j) => Math.abs(v - expected[j]) <= tol),
        point || [],
        expected,
        m.valueBox,
      );
    } else {
      const expected = (h(c.plot) * value) / ceiling;
      check(
        'chart.scale',
        Math.abs(h(m.box) - expected) <= tol && Math.abs(m.box[3] - c.plot[3]) <= tol,
        h(m.box),
        expected,
        m.box,
      );
    }
  }
}

function drawing({ s, scene, deck, check, style }) {
  if (!['copies', 'returns', 'graph', 'process', 'timeline'].includes(s.role)) return;
  const d = s.drawing;
  check('source.measure', !!d && d.nodes.length > 0, d?.nodes.length || 0, '도식과 노드', s.area);
  if (!d) return;
  check('graph.export', d.matches, d.name || '원본 누락', '편집 원본과 SVG 일치', d.box);
  const { nodes, edges } = d,
    policy = deck.policy,
    tol = s.width * style.positionTolerance;
  const rows = scene.rows[0].slice(1);
  const process = s.role === 'process',
    flow = process || s.role === 'timeline';
  if (flow || s.role === 'graph') {
    const expectedEdges = flow ? rows.length - 1 : scene.rows[1].length - 1;
    check(
      'graph.structure',
      nodes.length === rows.length && edges.length === expectedEdges,
      [nodes.length, edges.length],
      [rows.length, expectedEdges],
      d.box,
    );
  }
  const numbered = process && policy.process?.some(Number.isInteger);
  const full = numbered ? nodes.find((_, i) => Number.isInteger(policy.process[i])) : null;
  for (const edge of edges) {
    for (const [id, point] of [
      [edge.from, edge.start],
      [edge.to, edge.end],
    ]) {
      const b = nodes.find((n) => n.id === id)?.box;
      // Curved graph links run underneath opaque nodes. Only a positive
      // distance beyond the rim is a visible break in the connection.
      const gap = b ? Math.hypot(point[0] - x(b), point[1] - y(b)) - w(b) / 2 : null;
      check('graph.contact', edge.visible && b && gap <= tol, gap, tol, b || edge.box);
    }
  }
  for (const [i, node] of nodes.entries()) {
    const b = node.box;
    check('graph.node', !!(b && node.visible), node.id, '표시된 접점', b);
    if (!b) continue;
    if (flow) {
      const main = node.labels.filter((l) => !l.tag.startsWith('number-'));
      const actual = main.map((l) => l.text);
      check('graph.label', same(actual, rows[i]), actual, rows[i], b);
      for (const label of main) {
        const delta = Math.abs(x(label.box) - x(b));
        check('graph.attach', label.visible && delta <= tol, delta, tol, label.box);
      }
    } else if (s.role === 'graph') {
      const shown = node.labels.map((l) => l.text);
      check(
        'graph.label',
        rows.some((row) => same(shown, row)),
        shown,
        rows,
        b,
      );
      const name = node.labels[0];
      if (name) {
        const distance = (q) => Math.hypot(x(q) - x(name.box), y(q) - y(name.box));
        const nearest = nodes
          .filter((other) => other.box)
          .sort((u, v) => distance(u.box) - distance(v.box))[0];
        check('graph.attach', nearest === node, distance(b), distance(nearest.box), name.box);
      }
    }
    const token = (process ? policy.process : s.role === 'graph' ? policy.graph : null)?.[i];
    if (token !== undefined) {
      const topic = Number.isInteger(token);
      const expected = style.tones[topic ? (policy.topics || style.defaults)[token - 1] : token];
      check('color.topic', node.fill === expected, node.fill, expected, b);
      if (process) {
        const digit = node.labels.find((l) => l.tag.startsWith('number-'))?.text || '';
        check('graph.order', digit === (topic ? String(token) : ''), digit, topic ? String(token) : '', b);
        if (numbered && !topic && full?.box) {
          const ratio = w(b) / w(full.box);
          check('graph.event', ratio < style.eventMax, ratio, style.eventMax, b);
        }
      }
    }
  }
}

function checkGraphics(ctx) {
  chart(ctx);
  drawing(ctx);
}
module.exports = { checkGraphics };
