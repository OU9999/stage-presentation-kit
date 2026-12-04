import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const directory = path.dirname(fileURLToPath(import.meta.url));
const project = path.resolve(directory, '../../..');
const pinnedUpstream = '8392bd99256eaf043a1e15a44cdf817c473033e8';
const checkout = path.resolve(process.argv[2] ?? '');
const deckId = 'llm-wiki-jennifer';
const nativeDeck = path.join(checkout, 'slides', 'japan-2026');
const newDeck = path.join(checkout, 'slides', deckId);
const publicAssets = path.join(checkout, 'public', 'media', deckId);
const canonicalDeck = path.join(project, 'presentations', 'llm-wiki');

assert.ok(process.argv[2], 'Usage: node prepare.mjs /path/to/isolated-jennifer-checkout');
const git = (...args) => execFileSync('git', ['-C', checkout, ...args], { encoding: 'utf8' }).trim();
assert.equal(git('rev-parse', 'HEAD'), pinnedUpstream);
assert.equal(git('status', '--porcelain', '--untracked-files=no'), '', 'Tracked upstream files must match the pin');

const sha256 = contents => createHash('sha256').update(contents).digest('hex');
const content = await readFile(path.join(canonicalDeck, 'content.js'), 'utf8');
const expectedAssignment = /^\/\* Generated from Markdown\. Edit the source and rebuild\. \*\/\s*window\.PRESENTATION = (\{[\s\S]*\});\s*$/;
const match = expectedAssignment.exec(content);
assert.ok(match, 'Unexpected generated LLM Wiki input');
const talk = JSON.parse(match[1]);
const manuscript = await readFile(path.join(project, 'talks', 'llm-wiki', 'slides.md'));
assert.equal(talk.document.revision, sha256(manuscript), 'Rebuild the canonical deck before preparing the variant');
const native = JSON.parse(await readFile(path.join(nativeDeck, 'meta.json'), 'utf8'));

const html = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
function inline(node) {
  if (node.type === 'text') return html(node.value);
  if (node.tag === 'br') return '<br>';
  const children = node.children.map(inline).join('');
  if (node.tag === 'strong') return '<strong class="hl">' + children + '</strong>';
  return children;
}

function text(node) {
  if (node.type === 'text') return node.value;
  if (node.tag === 'br') return '\n';
  return node.children.map(text).join('');
}

function title(slide) {
  return slide.heading ? inline(slide.heading) : html(slide.title).replaceAll('\n', '<br>');
}

const assets = new Set();
function image(item) {
  assert.match(item.src, /^assets\/[a-z0-9.-]+\.svg$/);
  const file = path.basename(item.src);
  assets.add(file);
  return '<img src="/media/' + deckId + '/' + file + '" alt="' + html(item.alt) + '">';
}

function heading(slide, size) {
  const label = slide.sourceLabel
    ? '<p class="kr s variant-source" data-a style="--d:1">' + html(slide.sourceLabel) + '</p>'
    : '';
  return '<div><h2 data-a style="--d:1;font-size:' + size + 'px">' + title(slide) + '</h2>' + label + '</div>';
}

function section(slide, classes, id, body, { title: sectionTitle, script, steps, autoplay } = {}) {
  const support = slide.view.support;
  const notes = support.label + '\n' + support.href;
  const attributes = [
    'data-script-kind="overview"',
    'id="' + id + '"',
    'data-notes="' + html(notes) + '"',
    'data-script="' + html(script ?? sectionTitle ?? slide.title) + '"',
  ];
  if (steps) attributes.push('data-steps="' + steps + '"');
  if (autoplay) attributes.push('data-autoplay');
  return '<section class="slide ' + classes + '" ' + attributes.join(' ') + '>\n' + body + '\n</section>';
}

function cover(slide, closing = false) {
  const canvas = closing ? 'net2' : 'net';
  return section(slide, closing ? 'lg' : 'on', closing ? 'closing' : 'cover', `
  <canvas id="${canvas}" style="position:absolute;inset:0" aria-hidden="true"></canvas>
  <div class="spacer"></div>
  ${closing ? '' : '<p class="eyebrow" data-a style="--d:1">LLM Wiki</p>'}
  <h1 data-a style="--d:2;font-size:108px">${title(slide)}</h1>
  <div class="spacer"></div>`);
}

function comparison(slide) {
  const items = slide.blocks.map(block => block.children[0].attrs);
  return section(slide, 'lg variant-comparison', 'wiki-comparison', `
  <div class="row" style="margin:auto 0;align-items:stretch">
    ${items.map((item, index) => `
      <figure class="card variant-media" data-a style="--d:${index + 1}">
        <figcaption><h2>${html(item.title)}</h2></figcaption>
        ${image(item)}
      </figure>`).join('')}
  </div>`, { title: items.map(item => item.title).join(' · ') });
}

function quote(slide) {
  const [quotation, evidence] = slide.blocks;
  const attribution = slide.sourceLabel ? '<p class="kr s">' + html(slide.sourceLabel) + '</p>' : '';
  const body = `<div class="row variant-quote" style="margin:auto 0;align-items:center">
    ${evidence ? '<figure class="variant-media" data-a style="--d:1">' + image(evidence.children[0].attrs) + '</figure>' : ''}
    <blockquote data-a style="--d:2">${inline(quotation)}${attribution}</blockquote>
  </div>`;
  return section(slide, 'lg', evidence ? 'wiki-evidence' : 'wiki-prompt',
    (slide.heading ? heading(slide, 68) : '') + body, { script: text(quotation) });
}

function results(slide) {
  assert.equal(slide.items.length, 4);
  const body = `
  ${heading(slide, 64)}
  <div class="row" style="flex:1;min-height:0;gap:28px;align-items:stretch">
    <div class="chat" data-a style="--d:2;flex:0.8">
      ${slide.items.map((item, index) => {
        // A canonical description is visible on entry before the first artwork appears.
        const lead = index === 0 ? 'class="msg" data-hold="1000"' : 'class="msg ai"';
        return '<div ' + lead + ' data-step="' + (index + 1) + '">' + html(item.alt) + '</div>';
      }).join('')}
    </div>
    <div class="shots" data-a style="--d:2;flex:1.2">
      ${slide.items.map((item, index) => '<figure data-step="' + (index + 1) + '">' + image(item) + '</figure>').join('')}
    </div>
  </div>`;
  return section(slide, 'wiki-results', 'wiki-results', body, {
    steps: slide.items.length,
    autoplay: true,
    script: slide.title + '\n\n' + slide.items.map(item => item.alt).join('\n\n'),
  });
}

function definition(slide) {
  const explanation = slide.blocks[0];
  return section(slide, 'sec lg', 'wiki-definition', `
  <div class="spacer"></div>
  <h2 data-a style="--d:2;font-size:100px">${title(slide)}</h2>
  <p class="kr" data-a style="--d:3">${inline(explanation)}</p>
  <div class="spacer"></div>`, { script: slide.title + '\n' + text(explanation) });
}

function editorial(slide, id) {
  const parts = [];
  for (let index = 0; index < slide.blocks.length; index += 2) {
    const [label, body] = slide.blocks.slice(index, index + 2);
    assert.equal(label.tag, 'h2');
    assert.equal(body.tag, 'p');
    parts.push({ label, body });
  }
  return section(slide, 'lg', id, `
  ${heading(slide, 68)}
  <div class="${parts.length === 3 ? 'skill' : 'row'} variant-editorial" style="margin:auto 0">
    ${parts.map(({ label, body }, index) => `<div class="card" data-a style="--d:${index + 2}">
      <h3>${inline(label)}</h3><p class="kr s">${inline(body)}</p>
    </div>`).join('')}
  </div>`, {
    script: slide.title + '\n\n' + parts.map(({ label, body }) => text(label) + '\n' + text(body)).join('\n\n'),
  });
}

const variantScenePath = path.join(directory, 'relationship.excalidraw');
const sceneBytes = await readFile(variantScenePath);
const scene = JSON.parse(sceneBytes);
const originalScenePath = path.join(project, 'talks', 'llm-wiki', 'assets', 'devday-current', 'connected-knowledge.excalidraw');
const originalSceneBytes = await readFile(originalScenePath);
const originalScene = JSON.parse(originalSceneBytes);
const visibleText = source => source.elements.filter(element => element.type === 'text' && !element.isDeleted)
  .map(element => element.text).sort();
assert.deepEqual(visibleText(scene), visibleText(originalScene), 'Retain all nine canonical relation and node labels');
function relationPairs(source) {
  return source.elements.filter(element => element.customData?.stage?.edgeId && !element.isDeleted).map(element => {
    assert.equal(element.startArrowhead, null);
    assert.equal(element.endArrowhead, null);
    const { from, to } = element.customData.stage;
    return [from, to].sort().join('-');
  }).sort();
}
assert.deepEqual(relationPairs(scene), relationPairs(originalScene), 'Retain the three undirected canonical relationships');
const nodeLabels = Object.fromEntries(
  scene.elements.filter(element => element.id.endsWith('-text-0')).map(element => [element.id.split('-')[0], element.text])
);
const edgeLabels = ['source-concepts', 'source-plan', 'concepts-plan'].map(id => {
  const { from, to } = scene.elements.find(element => element.id === id).customData.stage;
  return nodeLabels[from] + ' ↔ ' + nodeLabels[to];
});

function relationship(slide) {
  const alt = slide.blocks[0].children[0].attrs.alt;
  return section(slide, 'lg wiki-relationship', 'wiki-relationship', `
  ${heading(slide, 64)}
  <div class="arch">
    <img src="/media/${deckId}/relationship.svg" alt="${html(alt)}" data-a style="--d:2">
  </div>
  <div class="skill arch-pts">
    ${edgeLabels.map((label, index) => '<div class="card" data-a style="--d:' + (5 + index * 0.3) + '"><h3>' + html(label) + '</h3></div>').join('')}
  </div>`, { script: slide.title + '\n\n' + edgeLabels.join('\n') });
}

const hereRequire = createRequire(import.meta.url);
const { renderExcalidraw } = hereRequire(path.join(project, 'lib', 'excalidraw.cjs'));
const slides = talk.slides;
assert.equal(slides.length, 11, 'Review the variant slide mapping if the deck changes');
const rendered = [
  cover(slides[0]), comparison(slides[1]), quote(slides[2]), results(slides[3]),
  definition(slides[4]), editorial(slides[5], 'wiki-preparation'), relationship(slides[6]),
  editorial(slides[7], 'wiki-revision'), editorial(slides[8], 'wiki-start'), quote(slides[9]), cover(slides[10], true),
];

const addedCss = await readFile(path.join(directory, 'variant.css'), 'utf8');
const upstreamCss = await readFile(path.join(nativeDeck, 'deck.css'), 'utf8');
const sourceAssetHashes = {};
await mkdir(newDeck, { recursive: true });
await mkdir(publicAssets, { recursive: true });
for (const asset of assets) {
  const sourcePath = path.join(canonicalDeck, 'assets', asset);
  sourceAssetHashes[asset] = sha256(await readFile(sourcePath));
  await copyFile(sourcePath, path.join(publicAssets, asset));
}

const sceneSvg = renderExcalidraw(sceneBytes, 'relationship.excalidraw');
await Promise.all([
  writeFile(path.join(newDeck, 'meta.json'), JSON.stringify({
    title: 'LLM Wiki · Jennifer 비교 실험',
    description: '같은 LLM Wiki 원고를 Jennifer Japan 2026의 조판과 조작으로 살펴보는 비교판',
    theme: native.theme,
    date: '2026-12',
    lang: 'ko',
    fonts: native.fonts,
  }, null, 2) + '\n'),
  writeFile(path.join(newDeck, 'slides.html'), rendered.join('\n') + '\n<div class="variant-marker">LLM Wiki · Jennifer 비교 실험</div>\n'),
  writeFile(path.join(newDeck, 'deck.css'), upstreamCss + '\n' + addedCss),
  copyFile(path.join(nativeDeck, 'deck.js'), path.join(newDeck, 'deck.js')),
  writeFile(path.join(publicAssets, 'relationship.svg'), sceneSvg),
]);
console.log(JSON.stringify({
  checkout,
  upstream: pinnedUpstream,
  url: '/slides/' + deckId,
  slides: rendered.length,
  manuscript: talk.document.revision,
  compiledContent: sha256(content),
  originalScene: sha256(originalSceneBytes),
  variantScene: sha256(sceneBytes),
  variantSvg: sha256(sceneSvg),
  sourceAssets: sourceAssetHashes,
  canonicalRelationships: relationPairs(scene),
}, null, 2));
