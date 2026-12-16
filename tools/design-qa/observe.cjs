'use strict';
// Runs in the page. Coordinates are CSS pixels on the full screenshot, DPR 1.
function observe(drawings) {
  const a = document.querySelector('article:not([hidden])'),
    mode = document.body.dataset.view;
  const area = a.querySelector(mode === 'read' ? '.reading' : '.scene');
  const find = (s) => area.querySelector(s);
  const all = (s) => Array.from(area.querySelectorAll(s));
  const r = (v) => Math.round(v * 100) / 100;
  const rect = (b) => [b.left + scrollX, b.top + scrollY, b.right + scrollX, b.bottom + scrollY].map(r);
  const box = (e) => e && rect(e.getBoundingClientRect());
  const color = (c) =>
    c.startsWith('rgb(')
      ? '#' +
        c
          .match(/\d+/g)
          .map((x) => (+x).toString(16).padStart(2, '0'))
          .join('')
      : c;
  const visible = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const txt = (e) => e?.textContent.trim() || '';
  const css = (e) => getComputedStyle(e);
  const pixels = (e) =>
    r(
      parseFloat(css(e).fontSize) * (e.getScreenCTM ? Math.hypot(e.getScreenCTM().a, e.getScreenCTM().b) : 1),
    );
  const desc = (e) => ({ text: txt(e), box: box(e), px: pixels(e), visible: visible(e) });
  const blockSelector = 'h1,h2,p,li,td,th,pre,.figure,.measure,.bill>div,text';
  const blocks = all(blockSelector);
  const id = (e) => e?.dataset.observeId || e?.tagName.toLowerCase();
  const groups = blocks.map((e) => ({ ...desc(e), tag: id(e), caption: !!e.closest('figcaption') }));
  const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
  const range = document.createRange(),
    runs = [];
  while (walker.nextNode()) {
    const node = walker.currentNode,
      e = node.parentElement;
    if (!node.data.trim() || e.closest('button,style,title,desc,script,[hidden]')) continue;
    const svg = !!e.ownerSVGElement;
    const block = e.closest(blockSelector);
    const run = {
      block: blocks.indexOf(block),
      tag: id(e),
      px: pixels(e),
      visible: visible(e),
      fg: color(svg ? css(e).fill : css(e).color),
      text: node.data,
      chars: [],
    };
    // Use the actual DOM ranges, including transforms and SVG scaling.
    let start = 0;
    for (const ch of node.data) {
      range.setStart(node, start);
      start += ch.length;
      range.setEnd(node, start);
      const b = rect(range.getBoundingClientRect());
      run.chars.push({ ch, b });
    }
    if (!run.visible && (!block || css(block).display === 'none') && !e.getClientRects().length) continue;
    runs.push(run);
  }
  const colors = new Map();
  for (const el of [area, ...all('*')]) {
    if (!visible(el) || el.closest('button,style,desc,title,img,video,figure img')) continue;
    const s = css(el);
    const inks = [s.backgroundColor];
    if (el.ownerSVGElement) inks.push(s.fill, s.stroke);
    else if (Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.data.trim())) inks.push(s.color);
    for (const c of inks.map(color))
      if (c !== 'none' && c !== 'rgba(0, 0, 0, 0)' && !colors.has(c)) colors.set(c, box(el));
  }
  const topics = all(':is(.topics,.summary) li>span:first-child').map((e) => ({
    ...desc(e),
    fill: color(css(e).backgroundColor),
  }));
  const faces = all('.crowd svg').map((e) => ({
    box: box(e),
    tone: e.dataset.face,
    eyes: e.dataset.eyes,
    fill: color(css(e.querySelector('circle')).fill),
    visible: visible(e),
  }));
  const series = find('.series');
  const plot = find('.plot');
  const paired = all('.pair-row').map((e) => ({
    label: e.firstChild.textContent.trim(),
    rail: box(e.querySelector('.rail')),
    points: Array.from(e.querySelectorAll('.point'), (p) => ({
      ...desc(p),
      value: box(p.querySelector('b')),
    })),
  }));
  const graph = find('svg[data-stage-source="excalidraw"]');
  let drawing = null;
  if (graph) {
    const name = a.querySelector('a[download$=".excalidraw"]')?.download;
    const ref = drawings[name];
    const tmp = document.createElement('template');
    tmp.innerHTML = ref?.svg.trim() || '';
    const clone = graph.cloneNode(true);
    for (const svg of [clone, tmp.content.firstElementChild])
      if (svg) {
        svg.removeAttribute('aria-labelledby');
        svg.querySelectorAll('title,desc').forEach((n) => n.removeAttribute('id'));
      }
    const nodes = all('[data-node-id]').map((g) => {
      const dot = g.querySelector('ellipse') || g.querySelector('rect');
      const labels = Array.from(g.querySelectorAll('text'), (t) => ({ ...desc(t), tag: id(t) }));
      return {
        id: g.dataset.nodeId,
        box: box(dot),
        visible: dot && visible(dot),
        fill: dot && color(css(dot).fill),
        labels,
      };
    });
    const edges = all('path[data-edge-id]').map((p) => {
      // Arrowheads are separate subpaths. Sample the shaft in screen space.
      const line = p.cloneNode(false);
      line.setAttribute('d', p.getAttribute('d').split(/(?=M)/)[0]);
      const matrix = p.getScreenCTM();
      const point = (t) => {
        const q = line.getPointAtLength(line.getTotalLength() * t).matrixTransform(matrix);
        return [r(q.x + scrollX), r(q.y + scrollY)];
      };
      return {
        id: p.dataset.edgeId,
        from: p.dataset.from,
        to: p.dataset.to,
        visible: visible(p) && css(p).stroke !== 'none',
        start: point(0),
        end: point(1),
        box: box(p),
      };
    });
    drawing = {
      name,
      box: box(graph),
      matches: !!(ref?.matches && clone.isEqualNode(tmp.content.firstElementChild)),
      nodes,
      edges,
    };
  }
  const numerical = all('.bar,.piece,.sample').map((e) => ({
    ...desc(e),
    label: txt(e.querySelector('.label,span')),
    value: txt(e.querySelector('.value,b')),
    valueBox: box(e.querySelector('.value,b')),
    labelBox: box(e.querySelector('.label,span')),
  }));
  const shape = find('.series polyline');
  const points = shape
    ? Array.from(shape.points, (p) => {
        const q = p.matrixTransform(shape.getScreenCTM());
        return [r(q.x + scrollX), r(q.y + scrollY)];
      })
    : [];
  const axisX = series
    ? r(box(series)[0] + parseFloat(getComputedStyle(series, '::after').left))
    : plot
      ? box(plot)[0]
      : null;
  const brand = all('.bill>div').map(desc);
  return {
    n: +a.dataset.number,
    mode,
    role: a.dataset.kind,
    width: innerWidth,
    height: innerHeight,
    dpr: devicePixelRatio,
    stage: box(a.querySelector('.stage')),
    docWidth: document.documentElement.scrollWidth,
    area: box(area),
    groups,
    runs,
    colors: [...colors],
    topics,
    faces,
    brand,
    drawing,
    copyText: find('button.copy-prompt') ? txt(find('blockquote')) : null,
    body: all('p').map(desc),
    leadPx: find('blockquote,.figure,.action header p')
      ? pixels(find('blockquote,.figure,.action header p'))
      : null,
    heading: box(find('h1')),
    lead: box(find('blockquote,.figure,.action header p')),
    chart: {
      paired,
      numerical,
      points,
      axisX,
      metric: txt(find('.figure')),
      axisName: txt(find('.axis-name')),
      plot: box(plot || series || find('.share ul')),
      ticks: all('.ticks span,.bound').map(desc),
    },
    emphasis: all('strong').map((e) => ({ ...desc(e), color: color(css(e).color) })),
  };
}
module.exports = { observe };
