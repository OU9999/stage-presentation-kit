'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '../..');
const base = path.join(root, 'examples/devday-markdown');
const { parseDocument } = require('../../lib/index.cjs');
const { layout } = require('../../examples/devday-markdown/build.cjs');
const { classify, make } = require('../../examples/devday-markdown/2026/build.cjs');
const { renderDrawing } = require('../../examples/devday-markdown/devday.cjs');

const hash = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
const digest = (file) => hash(fs.readFileSync(file));
const text = (n) => (n.tag === 'br' ? '\n' : (n.value ?? (n.children || []).map(text).join('')));
const walk = (n) => [n, ...(n.children || []).flatMap(walk)];
function intent(slide, policy) {
  const { heading, blocks, origin } = slide;
  const all = [heading, ...blocks].flatMap(walk);
  const paragraphs = all.filter((n) => ['p', 'h1', 'h2'].includes(n.tag)).map(text);
  const rows = blocks
    .filter((b) => b.tag === 'table')
    .map((table) =>
      walk(table)
        .filter((n) => n.tag === 'tr')
        .map((row) => row.children.map(text)),
    );
  const native = layout(slide);
  let roles = [
    classify(slide) || (native.kind === 'cover' && policy.lead === 'body' ? 'action' : native.kind),
  ];
  if (policy.format === 'branches') {
    const branches = {
      'p p': ['welcome'],
      'h2 p h2 p': ['terms', 'steps'],
      'table p': ['copies', 'returns'],
      'blockquote p': ['start', 'finish'],
    };
    roles = branches[blocks.map((n) => n.tag).join(' ')] || [];
  }
  return {
    line: origin.line,
    title: slide.title,
    roles,
    paragraphs,
    rows,
    copyBreaks: policy.format === 'branches' && blocks[0]?.tag === 'blockquote',
    emphasis: all.filter((n) => n.tag === 'strong').map(text),
    items: all.filter((n) => n.tag === 'li').map(text),
    framed:
      policy.frame === true ||
      (policy.frame === 'highlighted' && walk(heading).some((n) => n.tag === 'strong')),
  };
}
function files(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((ent) => {
      const name = path.join(dir, ent.name);
      return ent.isDirectory() ? files(name) : [name];
    })
    .sort();
}
function inputs(source, plan) {
  const renderer = [
    base,
    path.join(base, '2026'),
    path.join(base, 'xconverter'),
    path.join(base, 'fonts'),
  ].flatMap((dir) =>
    fs
      .readdirSync(dir)
      .map((n) => path.join(dir, n))
      .filter((f) => fs.statSync(f).isFile() && !f.endsWith('.md')),
  );
  const paths = [
    ...renderer,
    ...files(path.join(root, 'lib')),
    ...fs
      .readdirSync(__dirname)
      .filter((n) => /\.(cjs|js|json|css)$/.test(n))
      .map((n) => path.join(__dirname, n)),
    ...[
      'package-lock.json',
      'scripts/design-qa.cjs',
      'research/devday-graphics-20261215/silk.excalidraw',
    ].map((n) => path.join(root, n)),
  ];
  return {
    source: digest(source),
    plan: fs.existsSync(plan) ? digest(plan) : null,
    code: Object.fromEntries(paths.sort().map((f) => [path.relative(root, f), digest(f)])),
  };
}
function prepare(opts, dir, build = make) {
  const source = path.resolve(opts.source);
  const plan = path.resolve(opts.plan || path.join(path.dirname(source), 'devday.json'));
  const policy = opts.plan || fs.existsSync(plan) ? JSON.parse(fs.readFileSync(plan, 'utf8')) : {};
  const stamp = inputs(source, plan);
  const { slides } = parseDocument(fs.readFileSync(source, 'utf8'), { id: 'custom', sourcePath: source });
  if (!slides.length) throw Error('검사할 장이 없습니다.');
  const scenes = slides.map((s) => intent(s, policy));
  build(dir, source, policy);
  const assets = Object.fromEntries(files(dir).map((f) => [path.relative(dir, f), digest(f)]));
  if (assets['custom.md'] !== stamp.source) throw Error('빌드와 원고가 일치하지 않습니다.');
  const drawings = {};
  for (const key in assets)
    if (key.endsWith('.excalidraw')) {
      const bytes = fs.readFileSync(path.join(dir, key));
      const svg = key.replace('.excalidraw', '.svg');
      let matches = false;
      try {
        matches = hash(renderDrawing(bytes)) === assets[svg];
      } catch {
        /* invalid drawing */
      }
      drawings[key] = { matches, svg: fs.readFileSync(path.join(dir, svg), 'utf8') };
    }
  return {
    stamp,
    assets,
    scenes,
    policy,
    drawings,
    source,
    plan,
    offline: path.join(dir, policy.format === 'branches' ? 'Xconverter.html' : 'deck.html'),
  };
}
module.exports = { prepare, inputs, hash, digest, root };
