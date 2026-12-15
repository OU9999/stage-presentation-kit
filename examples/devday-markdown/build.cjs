'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parseDocument } = require('../../lib/index.cjs');
const { renderExcalidraw } = require('../../lib/excalidraw.cjs');
const { PERSONAL_PALETTE: palette } = require('../../lib/personal-palette.cjs');

const examples = { study: '위키 스터디', launch: '제품 시연', limits: '경계 사례' };
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const plain = node => node.value ?? node.children.map(plain).join('');
const tags = nodes => nodes.map(node => node.tag).join(' ');

// This experiment only renders the document parser's text subset. Never copy raw attributes.
function html(node) {
  if (node.type === 'text') return escape(node.value);
  if (node.tag === 'br') return '<br>';
  if (!/^(h[1-6]|p|strong|em|s|table|thead|tbody|tr|td|th|blockquote|ul|ol|li|pre|code)$/.test(node.tag)) {
    throw new Error('실험에서 지원하지 않는 요소 ' + node.tag);
  }
  return `<${node.tag}>${node.children.map(html).join('')}</${node.tag}>`;
}

function table(node) {
  const [head, body] = node.children;
  const cells = body.children.map(row => row.children);
  const headers = head.children[0].children;
  // Markdown-it can wrap strong emphasis in empty text tokens.
  const content = cell => cell.children.filter(n => n.value !== '');
  const simple = cell => {
    const parts = content(cell);
    return parts.length === 1 && plain(cell).trim() && (parts[0].type === 'text'
      || (parts[0].tag === 'strong' && parts[0].children.every(n => n.type === 'text')));
  };
  if (headers.length !== 2 || !headers.every(h => simple(h) && !content(h)[0].tag)
    || !cells.every(row => row.length === 2 && row.every(simple))) return null;
  return {
    headers: headers.map(plain),
    rows: cells.map(row => ({
      pair: row.map(plain), bold: row.map(cell => content(cell)[0].tag === 'strong')
    }))
  };
}

function allocation(node) {
  const data = table(node);
  // Only an explicit time budget is additive. Equal units alone don't imply a total.
  if (!data || data.headers[1] !== '배정 시간' || ![2, 3, 4].includes(data.rows.length)) return;
  const bars = [];
  for (const { pair: [label, value], bold } of data.rows) {
    const match = /^([1-9]\d?)(분|초)$/.exec(value);
    if (!match || label.length > 10 || (bars.length && bars[0].unit !== match[2])) return;
    bars.push({ label, unit: match[2], amount: Number(match[1]), focus: bold.some(Boolean) });
  }
  const max = Math.max(...bars.map(bar => bar.amount));
  const total = bars.reduce((sum, bar) => sum + bar.amount, 0);
  if (total > 99 || bars.some(bar => bar.amount / max < 0.1)
    || bars.filter(bar => bar.focus).length > 1) return;
  return { bars, max, total, unit: bars[0].unit };
}

function connections(blocks) {
  const [docs, links] = blocks.map(table);
  if (docs?.headers.join('|') !== '문서|내용' || links?.headers.join('|') !== '연결|의미'
    || docs.rows.length !== 3 || links.rows.length !== 3) return;
  const nodes = docs.rows.map(({ pair: [name, note], bold }) => ({ name, note, focus: bold[0] }));
  if (new Set(nodes.map(n => n.name)).size !== 3 || nodes.some(n => n.name.length > 7 || n.note.length > 19)
    || docs.rows.some(row => row.bold[1]) || nodes.filter(n => n.focus).length > 1) return;
  // The lower position belongs to the selected document. Keep source order in reading mode.
  nodes.sort((a, b) => Number(a.focus) - Number(b.focus));
  const edges = [];
  for (const { pair: [expression, caption], bold } of links.rows) {
    const pair = expression.split('↔').map(name => nodes.findIndex(n => n.name === name.trim()));
    if (pair.length !== 2 || pair.includes(-1) || pair[0] === pair[1] || caption.length > 7 || bold.some(Boolean)) return;
    const slot = ['01', '12', '02'].indexOf(pair.sort().join(''));
    if (edges[slot]) return;
    edges[slot] = caption;
  }
  return { nodes, edges, description: links.rows.map(row => row.pair.join(' · ')).join('. ') };
}

function layout(slide) {
  const { title, blocks } = slide;
  const structure = tags(blocks);
  if (structure === 'p' && title.length <= 17 && plain(blocks[0]).length <= 34) return { kind: 'cover' };
  if (structure === 'p h2 p h2 p' && title.length <= 20 && blocks.every(b => plain(b).length <= 35)) {
    return { kind: 'comparison' };
  }
  if (structure === 'table table' && title.length <= 21) {
    const graph = connections(blocks);
    if (graph) return { kind: 'graph', ...graph };
  }
  if (structure === 'p table' && title.length <= 12 && plain(blocks[0]).length <= 23) {
    const chart = allocation(blocks[1]);
    if (chart) return { kind: 'chart', ...chart };
  }
  return { kind: 'document' };
}

function diagram(title, spec) {
  const scene = JSON.parse(read('../../research/devday-graphics-20261215/silk.excalidraw'));
  const byId = new Map(scene.elements.map(e => [e.id, e]));
  const replace = (id, text) => Object.assign(byId.get(id), { text, originalText: text });
  Object.assign(byId.get('sheet').customData.stage, { title, description: spec.description });
  ['source', 'concepts', 'plan'].forEach((id, index) => {
    replace(id + '-title', spec.nodes[index].name);
    replace(id + '-subtitle', spec.nodes[index].note);
    replace('link-' + index, spec.edges[index]);
  });
  // Close the gap to the upper arc and leave the sides clear of the outer fibres.
  byId.get('link-0').y += 6;
  byId.get('link-1').x += 24;
  byId.get('link-2').x -= 24;
  if (!spec.nodes[2].focus) {
    byId.get('plan-disc').backgroundColor = palette.link;
    byId.get('plan-title').strokeColor = palette.ink;
    byId.get('plan-rim').strokeColor = palette.link;
  }
  const bytes = Buffer.from(JSON.stringify(scene, null, 2) + '\n');
  return { bytes, svg: renderExcalidraw(bytes) };
}

function sectors(bars, total) {
  // Reserve equally sized gaps before dividing the visible circumference by duration.
  const gap = 1;
  let start = gap / 2;
  const parts = bars.map(({ amount }) => {
    const arc = (100 - bars.length * gap) * amount / total;
    const mid = (start + arc / 2) * Math.PI / 50;
    const side = Math.sin(mid) < 0 ? 'left' : 'right';
    const angle = (start * 3.6 - 90).toFixed(5);
    start += arc + gap;
    return { arc, angle, side, y: -Math.cos(mid) * 21.5 };
  });
  // Separate adjacent short labels without changing arc lengths or document order.
  for (const side of ['left', 'right']) {
    const labels = parts.filter(part => part.side === side).sort((a, b) => a.y - b.y);
    let next = -21.5;
    labels.forEach((part, i) => {
      const bottom = 21.5 - (labels.length - 1 - i) * 7;
      part.y = Math.min(bottom, Math.max(part.y, next));
      part.x = Math.sqrt(22 ** 2 - part.y ** 2) * (side === 'left' ? -1 : 1);
      next = part.y + 7;
    });
  }
  return parts;
}

function plot({ bars, max, total, unit }, heading, note) {
  const parts = sectors(bars, total);
  const columns = bars.map(({ label, amount, focus }, index) => {
    const ratio = amount / max;
    const { arc, angle, side, x, y } = parts[index];
    // The old striped version is kept for side-by-side evaluation with the same data.
    const count = Math.round(ratio * 30);
    const lines = Array.from({ length: count }, (_, k) => {
      const weight = .235 + .34 * (1 - k / (count - 1)) ** 1.1;
      return `<i style="height:${weight.toFixed(3)}cqw"></i>`;
    });
    return `<li class="bar${focus ? ' focus' : ''}${focus && ratio < .35 ? ' short' : ''}" data-side="${side}"
      style="--length:${(ratio * 100).toFixed(5)}%;--x:${x.toFixed(4)}cqw;--y:${y.toFixed(4)}cqw">
      <span class="label">${escape(label)}</span><span class="value">${amount}${unit}</span>
      <svg class="segment" aria-hidden="true" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="46" pathLength="100" transform="rotate(${angle} 50 50)"
          stroke-dasharray="${arc.toFixed(5)} 100" fill="none" stroke="currentColor"/>
      </svg>
      <div class="lines" aria-hidden="true">${lines.join('')}</div></li>`;
  });
  return `<header>${note}${heading}<div class="total">${total}<small>${unit}</small></div></header>
    <ul class="plot" style="--count:${bars.length}">${columns.join('')}</ul>`;
}

// A typographic cover ornament that echoes the curves of the map.
function ribbon() {
  const paths = Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    const color = i === 0 || i === 24 ? 'link' : i % 3 === 0 ? 'muted' : 'rule';
    return `<path stroke="var(--${color})" d="M -64 ${620 + 245*t}
      C 472 ${1068 - 634*t}, 699 ${338 + 685*t}, 1118 ${522 - 333*t}
      C 1350 ${624 - 897*t}, 1440 ${-50 + 854*t}, 1680 ${135 + 430*t}"/>`;
  });
  return `<svg aria-hidden="true" viewBox="0 0 1600 900" fill="none" stroke-width="1.9">${paths.join('')}</svg>`;
}

function compile(source, id, save) {
  const { slides } = parseDocument(source, { id, sourcePath: id + '/slides.md' });
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  return slides.map((slide, index) => {
    const spec = layout(slide);
    const heading = html(slide.heading);
    const blocks = slide.blocks.map(html);
    let reading = heading + blocks.join('');
    const original = lines.slice(slide.origin.line - 1, slide.origin.endLine).join('\n');
    let stage = reading;
    const base = `${id}-${index + 1}`;
    switch (spec.kind) {
      case 'cover':
        stage = ribbon() + `<header>${reading}</header>`;
        break;
      case 'graph': {
        const { bytes, svg } = diagram(slide.title, spec);
        save(base + '.excalidraw', bytes);
        save(base + '.svg', svg);
        // Standalone exports have local title/desc IDs. Namespace them in a shared DOM.
        stage = svg.toString().replace('aria-labelledby="title desc"', `aria-labelledby="${base}-title ${base}-desc"`)
          .replace('<title id="title">', `<title id="${base}-title">`)
          .replace('<desc id="desc">', `<desc id="${base}-desc">`) + heading;
        break;
      }
      case 'comparison':
        stage = `<header>${heading}${blocks[0]}</header><div class="pair">
          <section>${blocks[1]}${blocks[2]}</section><section>${blocks[3]}${blocks[4]}</section></div>`;
        break;
      case 'chart':
        stage = plot(spec, heading, blocks[0]);
        reading += `<p class="sum">합계 ${spec.total}${spec.unit}</p>`;
        break;
    }
    return `<article data-deck="${escape(id)}" data-number="${index+1}" data-kind="${spec.kind}" hidden>
      <div class="stage"><div class="scene ${spec.kind}">${stage}</div></div>
      <div class="reading">${reading}</div>
      <div class="source"><pre>${escape(original)}</pre>
      <a href="${id}.md" download>원고 전체 다운로드</a>
      ${spec.kind === 'graph' ? `<a href="${base}.excalidraw" download>도식 원본 다운로드</a>` : ''}</div>
    </article>`;
  }).join('\n');
}

function build(out) {
  fs.mkdirSync(out, { recursive: true });
  const save = (name, content) => fs.writeFileSync(path.join(out, name), content);
  const decks = Object.keys(examples).map(id => {
    const source = read(id + '/slides.md');
    save(id + '.md', source);
    return compile(source, id, save);
  });
  const menu = Object.entries(examples).map(([id, title]) => `<button data-id="${id}">${title}</button>`);
  const colors = Object.entries(palette).map(([name, value]) => `--${name}:${value}`).join(';');
  save('index.html', read('preview.html')
    .replace('/*colors*/', colors).replace('/*style*/', read('preview.css'))
    .replace('<!--menu-->', menu.join('')).replace('<!--slides-->', () => decks.join('\n')));
}

if (require.main === module) {
  build(path.resolve(process.argv[2] || path.join(__dirname, '../../output/wiki-order/preview/markdown')));
}
module.exports = { build, compile, layout, diagram };
