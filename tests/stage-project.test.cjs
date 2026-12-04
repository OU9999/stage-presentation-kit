'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { buildProject, startDev } = require('../scripts/stage.cjs');

const repoRoot = path.resolve(__dirname, '..');
function fixture(t, config = {}) {
  const directory = fs.mkdtempSync('/tmp/stage-project-');
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  fs.mkdirSync(path.join(directory, 'talks'), { recursive: true });
  const configPath = path.join(directory, 'stage.config.json');
  fs.writeFileSync(configPath, JSON.stringify({ title: '한 원고의 두 화면', sourceDir: 'talks', outputDir: 'out', ...config }));
  return { directory, configPath, output: path.join(directory, 'out'), options: { configPath, repoRoot } };
}
function write(project, file, content) {
  const filename = path.join(project.directory, file);
  fs.mkdirSync(path.dirname(filename), { recursive: true }); fs.writeFileSync(filename, content);
  return filename;
}
function deckAt(output, slug) {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(output, slug, 'content.js'), 'utf8'), context);
  return JSON.parse(JSON.stringify(context.window.PRESENTATION));
}
const outputText = output => fs.readFileSync(path.join(output, 'alpha', 'content.js'), 'utf8');
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
const digest = value => sha256(value).slice(0, 12);
const diagram = '<svg xmlns="http://www.w3.org/2000/svg" data-stage-theme="stage" data-material-kind="icon" viewBox="0 0 100 100" fill="none"><style>:root{--stage-link:#24a8ff}</style><path id="node" d="M10 10L80 80" stroke="var(--stage-link)"/></svg>';
const classicArt = '<svg xmlns="http://www.w3.org/2000/svg" data-stage-theme="adaptive" viewBox="0 0 100 100"><rect width="100" height="100" fill="white"/></svg>';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+bNE0AAAAASUVORK5CYII=', 'base64');

function scene(title = '편집할 관계') {
  const rectangle = {
    type: 'rectangle', x: 0, y: 0, width: 400, height: 240, angle: 0, roughness: 0, opacity: 100,
    strokeColor: 'transparent', backgroundColor: '#080808', strokeWidth: 1, strokeStyle: 'solid',
    fillStyle: 'solid', roundness: null, isDeleted: false, groupIds: [], frameId: null, boundElements: null,
    seed: 1, version: 1, versionNonce: 1, updated: 1, link: null, locked: false
  };
  return JSON.stringify({
    type: 'excalidraw', version: 2, source: 'https://excalidraw.com', appState: { viewBackgroundColor: '#080808' }, files: {},
    elements: [
      { ...rectangle, id: 'canvas', index: 'a0', customData: { stage: { canvas: true, title, description: '설명 예제' } } },
      { ...rectangle, id: 'note', index: 'a1', x: 40, y: 30, width: 120, height: 80, backgroundColor: '#1b1b1b' }
    ]
  });
}

test('personal build compiles editable Excalidraw embeds in Markdown, stage JSON and materials', t => {
  const project = fixture(t, { style: 'personal' });
  const sourceText = '# 관계\n\n![같이 볼 관계](./relation.excalidraw)\n\n---\n\n```stage\n' +
    JSON.stringify({ layout: 'image', title: '다른 배치', src: './relation.excalidraw', alt: '같이 볼 관계' }) + '\n```';
  const markdown = write(project, 'talks/alpha/slides.md', sourceText);
  const material = write(project, 'talks/alpha/materials/notes.md', '# 해설\n\n![같이 볼 관계](../relation.excalidraw)');
  const editable = write(project, 'talks/alpha/relation.excalidraw', scene());
  const result = buildProject(project.options);
  assert.ok(result.dependencies.includes(fs.realpathSync(editable)));
  assert.ok(result.dependencies.includes(fs.realpathSync(material)));
  const [file] = fs.readdirSync(path.join(project.output, 'alpha/assets'));
  assert.match(file, /^[a-f0-9]{12}-relation\.svg$/);
  const svg = fs.readFileSync(path.join(project.output, 'alpha/assets', file), 'utf8');
  assert.match(svg, /data-stage-source="excalidraw"/);
  assert.match(svg, /편집할 관계/);
  assert.match(outputText(project.output), new RegExp(file.replace('.', '\\.')));
  const deck = deckAt(project.output, 'alpha');
  assert.equal(deck.slides[0].blocks[0].children[0].attrs.src, 'assets/' + file);
  assert.equal(deck.slides[1].src, 'assets/' + file);
  assert.match(fs.readFileSync(path.join(project.output, 'alpha/materials/notes.html'), 'utf8'), /<img src="\.\.\/assets\/[^\"]+-relation\.svg" alt="같이 볼 관계">/);
  assert.equal(fs.readFileSync(markdown, 'utf8'), sourceText);
  assert.deepEqual(buildProject({ ...project.options, check: true }).differences, []);
  fs.writeFileSync(editable, scene('고친 관계'));
  const previous = snapshot(project.output);
  assert.ok(buildProject({ ...project.options, check: true }).differences.some(item => item.reason === 'changed'));
  assert.deepEqual(snapshot(project.output), previous);
  buildProject(project.options);
  assert.ok(!fs.existsSync(path.join(project.output, 'alpha/assets', file)));
});

test('personal build and verify require a matching Excalidraw export for a retained SVG reference', t => {
  const project = fixture(t, { style: 'personal' });
  const sourceText = '# 관계\n\n![같이 볼 관계](./relation.svg)';
  const markdown = write(project, 'talks/alpha/slides.md', sourceText);
  write(project, 'talks/alpha/materials/notes.md', '# 해설\n\n[관계도 파일](../relation.svg)\n\n[편집 원본](../relation.excalidraw)');
  const editable = write(project, 'talks/alpha/relation.excalidraw', scene());
  const exported = path.join(path.dirname(editable), 'relation.svg');
  function runExport() {
    return spawnSync(process.execPath, [path.join(repoRoot, 'bin/ou-presentation.cjs'), 'export-diagram', 'talks/alpha/relation.excalidraw'], { cwd: project.directory, encoding: 'utf8' });
  }
  const created = runExport();
  assert.equal(created.status, 0, created.stderr);
  const result = buildProject(project.options);
  for (const file of [editable, exported]) assert.ok(result.dependencies.includes(fs.realpathSync(file)));
  const bytes = fs.readFileSync(exported);
  const stored = path.join(project.output, 'alpha/assets', digest(bytes) + '-relation.svg');
  assert.deepEqual(fs.readFileSync(stored), bytes);
  assert.deepEqual(fs.readFileSync(path.join(project.output, 'alpha/assets', digest(scene()) + '-relation.excalidraw'), 'utf8'), scene());
  assert.deepEqual(buildProject({ ...project.options, check: true }).differences, []);
  const previous = snapshot(project.output);
  fs.writeFileSync(editable, scene('고친 관계'));
  for (const check of [false, true]) {
    assert.throws(() => buildProject({ ...project.options, check }), error =>
      /slides\.md:3:.*SVG가.*\.excalidraw.*다릅니다/.test(error.message) && error.watchFiles.includes(fs.realpathSync(editable)) && error.watchFiles.includes(fs.realpathSync(exported)));
  }
  fs.rmSync(editable);
  for (const check of [false, true]) {
    assert.throws(() => buildProject({ ...project.options, check }), /slides\.md:3:.*\.excalidraw/);
  }
  assert.deepEqual(snapshot(project.output), previous);
  fs.writeFileSync(editable, '{}');
  assert.equal(runExport().status, 1);
  assert.deepEqual(fs.readFileSync(exported), bytes);
  fs.writeFileSync(editable, scene('고친 관계'));
  const updated = runExport();
  assert.equal(updated.status, 0, updated.stderr);
  assert.ok(!fs.readFileSync(exported).equals(bytes));
  buildProject(project.options);
  assert.equal(fs.readFileSync(markdown, 'utf8'), sourceText);
  assert.deepEqual(buildProject({ ...project.options, check: true }).differences, []);
});

test('personal build rejects native flows and diagram SVG imports from both presentations and materials', t => {
  const project = fixture(t, { style: 'personal' });
  const source = write(project, 'talks/alpha/slides.md', '# 관계');
  const material = write(project, 'talks/alpha/materials/notes.md', '# 해설');
  const markedDiagram = diagram.replace('data-material-kind="icon"', 'data-material-kind="diagram"');
  const svg = write(project, 'talks/alpha/visual.svg', markedDiagram);
  write(project, 'talks/alpha/unclassified.svg', diagram.replace(' data-material-kind="icon"', ''));
  write(project, 'talks/alpha/variant-original.svg', markedDiagram);
  write(project, 'talks/alpha/variant-display.svg', diagram);
  write(project, 'talks/alpha/stage-variants.json', JSON.stringify({ 'variant-original.svg': 'variant-display.svg' }));
  write(project, 'talks/alpha/registered.svg', diagram);
  const registration = write(project, 'talks/alpha/stage-diagrams.json', JSON.stringify({ 'registered.svg': 'registered.excalidraw' }));
  const flow = '```stage\n' + JSON.stringify({ layout: 'visual', title: '관계', visual: { kind: 'flow', items: ['입력', '결과'] } }) + '\n```';
  for (const [markdown, notes, message] of [
    [flow, '# 해설', /slides\.md:1:.*\.excalidraw/],
    ['# 관계\n\n![그림](./visual.svg)', '# 해설', /slides\.md:3:.*\.excalidraw/],
    ['# 관계\n\n![그림](./unclassified.svg)', '# 해설', /slides\.md:3:.*\.excalidraw/],
    ['# 관계\n\n![그림](./variant-original.svg)', '# 해설', /slides\.md:3:.*variant-original\.excalidraw/],
    ['# 관계\n\n![그림](./registered.svg)', '# 해설', /slides\.md:3:.*registered\.excalidraw/],
    ['# 관계', '# 해설\n\n![그림](../visual.svg)', /materials\/notes\.md:3:.*\.excalidraw/],
    ['# 관계', '# 해설\n\n[그림](../visual.svg)', /materials\/notes\.md:3:.*\.excalidraw/]
  ]) {
    fs.writeFileSync(source, markdown);
    fs.writeFileSync(material, notes);
    for (const check of [false, true]) assert.throws(() => buildProject({ ...project.options, check }), message);
  }
  fs.writeFileSync(registration, JSON.stringify({ 'registered.svg': 'elsewhere.excalidraw' }));
  for (const check of [false, true]) {
    assert.throws(() => buildProject({ ...project.options, check }), /stage-diagrams\.json:.*같은 이름/);
  }
  fs.writeFileSync(project.configPath, JSON.stringify({ style: 'stage', sourceDir: 'talks', outputDir: 'out' }));
  fs.writeFileSync(source, flow);
  assert.equal(buildProject(project.options).decks[0].slides[0].visual.kind, 'flow');
  assert.ok(fs.existsSync(svg));
});

test('personal bento uses editable media for connected artifacts and preserves single concepts', t => {
  const project = fixture(t, { style: 'personal' });
  const source = write(project, 'talks/alpha/slides.md', '# 관계');
  const editorScene = JSON.parse(scene());
  editorScene.elements.shift();
  write(project, 'talks/alpha/relation.excalidraw', JSON.stringify(editorScene));
  const bento = item => '```stage\n' + JSON.stringify({
    layout: 'bento', variant: 'editorial', preset: 'seoul',
    items: [item, ...Array.from({ length: 11 }, () => ({ type: 'text', text: '관찰' }))]
  }) + '\n```';
  const visual = bento({ type: 'media', src: './relation.excalidraw', alt: '같이 볼 관계' });
  fs.writeFileSync(source, visual);
  buildProject(project.options);
  assert.deepEqual(buildProject({ ...project.options, check: true }).differences, []);
  assert.match(deckAt(project.output, 'alpha').slides[0].items[0].src, /assets\/.*-relation\.svg$/);
  for (const kind of ['process', 'concepts']) {
    fs.writeFileSync(source, bento({ type: 'artifact', kind, items: ['관찰', '결과'] }));
    for (const check of [false, true]) assert.throws(() => buildProject({ ...project.options, check }), /slides\.md:1:.*items\.0.*\.excalidraw/);
  }
  fs.writeFileSync(source, bento({ type: 'artifact', kind: 'concepts', items: ['관찰'] }));
  assert.doesNotThrow(() => buildProject(project.options));
});

test('personal style validates displayed illustrations and keeps source Markdown and historical attachments', t => {
  const project = fixture(t, { style: 'personal' });
  const markdown = '# 두 자료\n\n![도식](./diagram.svg#node)\n\n[이전 판](./art.svg)';
  const source = write(project, 'talks/alpha/slides.md', markdown);
  write(project, 'talks/alpha/diagram.svg', diagram);
  write(project, 'talks/alpha/art.svg', classicArt);
  const result = buildProject(project.options);
  const css = fs.readFileSync(path.join(repoRoot, 'templates/personal.css'));
  assert.deepEqual(fs.readFileSync(path.join(project.output, '_runtime/personal.css')), css);
  assert.ok(result.dependencies.includes(path.join(repoRoot, 'templates/personal.css')));
  for (const file of ['index.html', 'read.html']) {
    const html = fs.readFileSync(path.join(project.output, 'alpha', file), 'utf8');
    assert.match(html, /<body data-style="personal"/);
    assert.ok(html.includes('../_runtime/personal.css?v=' + digest(css)));
    const url = 'assets/' + digest(diagram) + '-diagram.svg';
    for (const selector of ['img[src="' + url + '"]', 'img[src^="' + url + '?"]', 'img[src^="' + url + '#"]']) {
      assert.ok(html.includes(selector));
    }
    assert.match(html, /object-fit:contain!important;transform:none!important/);
    assert.ok(!html.includes('img[src="assets/' + digest(classicArt)));
  }
  const content = outputText(project.output);
  assert.ok(content.includes(digest(diagram) + '-diagram.svg#node'));
  for (const [file, bytes] of [['art.svg',classicArt], ['diagram.svg',diagram]]) {
    assert.equal(fs.readFileSync(path.join(project.output,'alpha/assets', digest(bytes) + '-' + file),'utf8'),bytes);
  }
  fs.writeFileSync(project.configPath, JSON.stringify({ sourceDir:'talks', outputDir:'out', style:'stage' }));
  buildProject(project.options);
  assert.equal(outputText(project.output), content);
  assert.equal(fs.readFileSync(source, 'utf8'), markdown);
  assert.equal(fs.existsSync(path.join(project.output, '_runtime/personal.css')), false);
  assert.match(fs.readFileSync(path.join(project.output, 'alpha/index.html'), 'utf8'), /color-scheme:light/);
});

test('personal variant retargets embedded images and accessible text in both Markdown surfaces', t => {
  const project = fixture(t, { style: 'personal' });
  const source = '# 표지\n\n![이전 푸른 색](./original.svg?asset=2#node)\n\n[원본 파일](./original.svg)';
  const material = '# 해설\n\n![이전 푸른 색](../original.svg)\n\n[원본 파일](../original.svg)';
  const filename = write(project, 'talks/alpha/slides.md', source);
  const materialName = write(project, 'talks/alpha/materials/notes.md', material);
  const original = write(project, 'talks/alpha/original.svg', classicArt);
  const variant = write(project, 'talks/alpha/variant.svg', diagram);
  const registry = write(project, 'talks/alpha/stage-variants.json', JSON.stringify({ 'original.svg': { src: 'variant.svg', alt: '두 & 세 문서' } }));
  const result = buildProject(project.options);
  for (const file of [original, variant, registry]) assert.ok(result.dependencies.includes(fs.realpathSync(file)));
  const generated = outputText(project.output);
  assert.ok(generated.includes(digest(diagram) + '-variant.svg?asset=2#node'));
  assert.ok(generated.includes(digest(classicArt) + '-original.svg'));
  assert.ok(generated.includes('두 & 세 문서'));
  const read = fs.readFileSync(path.join(project.output, 'alpha/materials/notes.html'), 'utf8');
  assert.match(read, /<body data-style="personal"/);
  assert.match(read, /\.\.\/\.\.\/_runtime\/personal\.css/);
  assert.ok(read.includes('<img src="../assets/' + digest(diagram) + '-variant.svg" alt="두 &amp; 세 문서"'));
  assert.ok(read.includes('<a href="../assets/' + digest(classicArt) + '-original.svg"'));
  assert.match(fs.readFileSync(path.join(project.output, 'index.html'), 'utf8'), /<body data-style="personal"/);
  assert.equal(fs.readFileSync(filename, 'utf8'), source);
  assert.equal(fs.readFileSync(materialName, 'utf8'), material);
  assert.equal(fs.readFileSync(original, 'utf8'), classicArt);
  assert.deepEqual(buildProject({ ...project.options, check: true }).differences, []);
  fs.writeFileSync(variant, classicArt);
  assert.throws(() => buildProject({ ...project.options, check: true }), /slides\.md:3:.*variant\.svg:1:.*data-stage-theme/);
  assert.equal(outputText(project.output), generated);
});

test('personal evidence matches local bytes, source identity, format and each displayed scope', t => {
  const project = fixture(t, { style: 'personal' });
  const filename = write(project, 'talks/alpha/slides.md', '# 사진\n\n![기록](./original.png)\n\n---\n\n# 다음 장');
  const media = write(project, 'talks/alpha/original.png', png);
  write(project, 'talks/alpha/materials/notes.md', '# 해설\n\n![기록](../original.png)');
  const registry = write(project, 'talks/alpha/stage-evidence.json', '{}');
  assert.throws(() => buildProject(project.options), /slides\.md:3:.*stage-evidence\.json에 맞는/);
  const item = { kind: 'photo', source: 'https://www.example.com/photo/original', sha256: sha256(png), slides: [1] };
  const register = () => fs.writeFileSync(registry, JSON.stringify({ 'original.png': item }));
  register();
  assert.throws(() => buildProject(project.options), /materials\/notes\.md:3:.*사용 범위/);
  item.materials = ['materials/notes.md'];
  register();
  buildProject(project.options);
  const lastOutput = snapshot(project.output);
  assert.deepEqual(fs.readFileSync(path.join(project.output, 'alpha/assets', digest(png) + '-original.png')), png);
  fs.appendFileSync(filename, '\n\n![다른 사용](./original.png)');
  assert.throws(() => buildProject(project.options), /slides\.md:9:.*사용 범위/);
  item.slides.push(2);
  register();
  fs.writeFileSync(media, Buffer.concat([png, Buffer.from('modified')]));
  assert.throws(() => buildProject(project.options), /SHA-256이 원본 바이트와 다릅니다/);
  fs.writeFileSync(media, classicArt);
  item.sha256 = sha256(classicArt);
  register();
  assert.throws(() => buildProject(project.options), /원본 JPEG·PNG·WebP/);
  assert.deepEqual(snapshot(project.output), lastOutput);
});

test('personal video retains declared MP4 bytes and rejects unregistered or remote embeds', t => {
  const project = fixture(t, { style: 'personal' });
  const source = video => '# 영상\n\n---\n\n```stage\n' + JSON.stringify({ layout: 'media', video, poster: './poster.svg' }) + '\n```';
  const filename = write(project, 'talks/alpha/slides.md', source('./original.mp4'));
  const bytes = Buffer.from('000000186674797069736f6d0000020069736f6d6d703431', 'hex');
  write(project, 'talks/alpha/original.mp4', bytes);
  write(project, 'talks/alpha/poster.svg', diagram);
  assert.throws(() => buildProject(project.options), /slides\.md:5:.*stage-evidence\.json/);
  write(project, 'talks/alpha/stage-evidence.json', JSON.stringify({ 'original.mp4': { kind: 'video', source: 'https://www.example.com/video/original', sha256: sha256(bytes), slides: [2] } }));
  buildProject(project.options);
  assert.deepEqual(fs.readFileSync(path.join(project.output, 'alpha/assets', digest(bytes) + '-original.mp4')), bytes);
  const html = fs.readFileSync(path.join(project.output, 'alpha/index.html'), 'utf8');
  assert.ok(html.includes('video[poster="assets/' + digest(diagram) + '-poster.svg"]'));
  for (const value of ['https://www.example.com/video.mp4', 'data:video/mp4;base64,AAAA', '//www.example.com/video.mp4']) {
    fs.writeFileSync(filename, source(value));
    assert.throws(() => buildProject(project.options), /slides\.md:5:.*로컬 파일/);
  }
});

test('personal build rejects Paper, Midnight, bright surfaces, external images and SVG view fragments at source locations', t => {
  const project = fixture(t, { style: 'personal', theme: 'paper' });
  const filename = write(project, 'talks/alpha/slides.md', '# 첫 줄');
  assert.throws(() => buildProject(project.options), /stage\.config\.json: theme:.*stage/);
  fs.writeFileSync(project.configPath, JSON.stringify({ style: 'personal', sourceDir: 'talks', outputDir: 'out' }));
  write(project, 'talks/alpha/diagram.svg', diagram);
  for (const [source, warning] of [
    ['---\ntitle: 제목\ntheme: midnight\n---\n# 첫 줄', /slides\.md:3:.*theme/],
    ['```stage\n{"layout":"statement","theme":"paper","title":"첫 줄"}\n```', /slides\.md:1:.*장별 theme/],
    ['```stage\n{"layout":"statement","surface":"butter","title":"첫 줄"}\n```', /slides\.md:1:.*surface/],
    ['# 첫 줄\n\n![외부](https://www.example.com/light.svg)', /slides\.md:3:.*로컬 파일/],
    ['# 첫 줄\n\n![자르기](./diagram.svg#svgView%28viewBox%280%200%2010%2010%29%29)', /slides\.md:3:.*viewBox/],
    ['# 첫 줄\n\n![직접](data:image/png;base64,' + png.toString('base64') + ')', /slides\.md:3:.*로컬 파일/]
  ]) {
    fs.writeFileSync(filename, source);
    assert.throws(() => buildProject(project.options), warning);
  }
});

test('site callers can lock personal project style without changing classic CLI defaults', t => {
  const project = fixture(t, { theme: 'paper' });
  write(project, 'talks/alpha/slides.md', '# 한 장');
  assert.throws(() => buildProject({ ...project.options, requiredStyle: 'personal' }), /stage\.config\.json:.*style: personal/);
  assert.equal(buildProject(project.options).decks[0].theme, 'paper');
  fs.writeFileSync(project.configPath, JSON.stringify({ style: 'stage', sourceDir: 'talks', outputDir: 'out' }));
  assert.throws(() => buildProject({ ...project.options, requiredStyle: 'personal' }), /style: personal/);
  fs.writeFileSync(project.configPath, JSON.stringify({ style: 'personal', sourceDir: 'talks', outputDir: 'out' }));
  assert.equal(buildProject({ ...project.options, requiredStyle: 'personal' }).decks[0].theme, 'stage');
});
function snapshot(directory) {
  const files = {};
  function visit(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const filename = path.join(current, entry.name);
      if (entry.isDirectory()) visit(filename);
      else files[path.relative(directory, filename)] = crypto.createHash('sha256').update(fs.readFileSync(filename)).digest('hex');
    }
  }
  visit(directory); return files;
}
async function until(check, message) {
  const deadline = Date.now() + 7000;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise(resolve => setTimeout(resolve, 60));
  }
  assert.fail(message);
}

test('STAGE project keeps two decks, semantic content and assets inside the output root', t => {
  const project = fixture(t);
  const title = '제목 $& $` $\' 끝';
  const source = '---\ntitle: ' + JSON.stringify(title) + '\n---\n\n# **제품** 회고\n\n![설명](../../shared/space%20name.svg?v=2#figure)\n\n- 관찰\n- 결정\n\n[다른 발표](../beta/slides.md?view=all#2) · [첨부](./details.txt)\n\n---\n\n# 코드\n\n```text\n---\n원문\n```\n';
  const input = write(project, 'talks/alpha/slides.md', source);
  write(project, 'talks/alpha/details.txt', '첨부의 원문');
  write(project, 'talks/beta/slides.md', '# 팀 학습\n\n| 항목 | 값 |\n| --- | --- |\n| 기록 | 하나 |');
  const image = write(project, 'shared/space name.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>');
  const result = buildProject(project.options);
  assert.deepEqual(result.manifest.decks.map(deck => deck.id), ['alpha', 'beta']);
  assert.equal(result.manifest.decks[0].links.read, 'alpha/read.html');
  const deck = deckAt(project.output, 'alpha');
  assert.equal(deck.format, 'markdown-v1');
  assert.equal(deck.slides.length, 2);
  const serialized = JSON.stringify(deck);
  assert.match(serialized, /assets\/[a-f0-9]{12}-space-name\.svg\?v=2#figure/);
  assert.match(serialized, /\.\.\/beta\/read\.html\?view=all#2/);
  assert.match(serialized, /---\\n원문/);
  assert.equal(fs.readFileSync(input, 'utf8'), source);
  assert.equal(fs.readFileSync(image, 'utf8'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  assert.equal(fs.readdirSync(path.join(project.output, 'alpha', 'assets')).length, 2);
  assert.equal(fs.readdirSync(path.join(project.output, '_runtime')).length, 7);
  assert.equal(fs.existsSync(path.join(project.output, 'alpha', 'slides.md')), false);
  const html = fs.readFileSync(path.join(project.output, 'alpha', 'index.html'), 'utf8');
  assert.equal(html.match(/<title>([\s\S]*?)<\/title>/)[1], '제목 $&amp; $` $&#39; 끝 — Stage');
  const help = html.slice(html.indexOf('id="helpDialog"'));
  assert.match(help, /읽기 전용/);
  assert.doesNotMatch(help, /data-action="reset"|content\.js.*교체|href="[^\"]*slides\.md/);
  assert.match(fs.readFileSync(path.join(project.output, 'alpha', 'read.html'), 'utf8'), /data-view="read"/);
  assert.doesNotMatch(html, /EventSource/);
});

test('STAGE project preserves the complete successful output on parser, model, asset and identity errors', t => {
  const project = fixture(t);
  const source = write(project, 'talks/alpha/slides.md', '# 정상 원고\n\n보존할 내용');
  write(project, 'talks/beta/slides.md', '# 독립된 두 번째 원고');
  buildProject(project.options);
  const before = outputText(project.output);
  const collectionBefore = snapshot(project.output);
  for (const invalid of [
    '---\nnotes: SECRET\n---\n# 노트',
    '<!-- stage\nlayout: visual\n-->\n# 자료 누락',
    '# 없는 이미지\n\n![설명](./missing.svg)',
    '# 등록하지 않은 원고\n\n[원본](./notes.md)',
    '# 지원하지 않는 anchor\n\n[제목](#heading)'
  ]) {
    fs.writeFileSync(source, invalid);
    assert.throws(() => buildProject(project.options));
    assert.equal(outputText(project.output), before);
    assert.deepEqual(snapshot(project.output), collectionBefore);
  }
  fs.writeFileSync(source, '---\nid: stable\n---\n# 첫 원고');
  write(project, 'talks/beta/slides.md', '---\nid: stable\n---\n# 두 번째');
  assert.throws(() => buildProject(project.options), /중복 id/);
  assert.equal(outputText(project.output), before);
  assert.deepEqual(snapshot(project.output), collectionBefore);
  fs.rmSync(path.join(project.directory, 'talks/beta'), { recursive: true });
  write(project, 'talks/a b/slides.md', '# 공백');
  write(project, 'talks/a-b/slides.md', '# 연결');
  assert.throws(() => buildProject(project.options), /중복 slug/);
  assert.equal(outputText(project.output), before);
  assert.deepEqual(snapshot(project.output), collectionBefore);
});

test('STAGE nested decks use relative collection/runtime/read URLs and retain explicit legacy media', t => {
  const project = fixture(t);
  write(project, 'talks/alpha/slides.md', '# 연결 대상');
  const media = 'data:video/mp4;base64,AAAA';
  write(project, 'talks/group/nested/slides.md', '# 중첩 원고\n\n[다른 발표](../../alpha/slides.md)\n\n---\n\n```stage\n' + JSON.stringify({ layout: 'media', video: media, caption: '명시 미디어' }) + '\n```');
  buildProject(project.options);
  const deck = deckAt(project.output, 'group/nested');
  assert.equal(deck.id, 'group/nested');
  assert.equal(deck.slides[1].video, media);
  assert.match(JSON.stringify(deck.slides[0]), /\.\.\/\.\.\/alpha\/read\.html/);
  const html = fs.readFileSync(path.join(project.output, 'group/nested/index.html'), 'utf8');
  assert.match(html, /src="\.\.\/\.\.\/_runtime\/blocks\.js\?v=/);
  assert.match(html, /href="\.\.\/\.\.\/index\.html"/);
});

test('STAGE refuses existing non-generated directories, overlapping output and symlinked source', t => {
  const project = fixture(t);
  write(project, 'talks/alpha/slides.md', '# 제목');
  write(project, 'out/keep.txt', '기존 파일');
  assert.throws(() => buildProject(project.options), /생성한 폴더가 아닙니다/);
  assert.equal(fs.readFileSync(path.join(project.output, 'keep.txt'), 'utf8'), '기존 파일');
  for (const outputDir of ['.', 'talks', 'talks/generated', '..', repoRoot]) {
    fs.writeFileSync(project.configPath, JSON.stringify({ sourceDir: 'talks', outputDir }));
    assert.throws(() => buildProject(project.options), /겹칩니다/);
  }
  fs.writeFileSync(project.configPath, JSON.stringify({ sourceDir: 'talks', outputDir: 'generated' }));
  fs.symlinkSync(path.join(project.directory, 'talks'), path.join(project.directory, 'source-alias'), 'dir');
  fs.writeFileSync(project.configPath, JSON.stringify({ sourceDir: 'talks', outputDir: 'source-alias' }));
  assert.throws(() => buildProject(project.options), /겹칩니다/);
  fs.writeFileSync(project.configPath, JSON.stringify({ sourceDir: 'talks', outputDir: 'generated' }));
  fs.symlinkSync(path.join(project.directory, 'talks/alpha'), path.join(project.directory, 'talks/alias'), 'dir');
  assert.throws(() => buildProject(project.options), /심볼릭 링크/);
});

test('STAGE restores the previous collection when publication rename fails and cleans staging', t => {
  const project = fixture(t);
  const source = write(project, 'talks/alpha/slides.md', '# 이전 성공본');
  buildProject(project.options);
  const before = outputText(project.output);
  fs.writeFileSync(source, '# 다음 원고');
  const canonicalOutput = fs.realpathSync(project.output);
  const rename = fs.renameSync;
  let injected = false;
  try {
    fs.renameSync = function (from, to) {
      if (!injected && from.includes('.out.stage-') && !from.endsWith('.previous') && to === canonicalOutput) { injected = true; throw new Error('injected publish failure'); }
      return rename.call(this, from, to);
    };
    assert.throws(() => buildProject(project.options), /injected publish failure/);
  } finally { fs.renameSync = rename; }
  assert.equal(injected, true);
  assert.equal(outputText(project.output), before);
  assert.equal(fs.readdirSync(project.directory).some(name => name.startsWith('.out.stage-')), false);
});

test('STAGE generated project rebuilds after the whole project moves', t => {
  const project = fixture(t);
  write(project, 'talks/alpha/slides.md', '# 옮길 수 있는 원고');
  buildProject(project.options);
  const moved = project.directory + '-moved';
  t.after(() => fs.rmSync(moved, { recursive: true, force: true }));
  fs.renameSync(project.directory, moved);
  const result = buildProject({ ...project.options, configPath: path.join(moved, 'stage.config.json') });
  assert.equal(result.manifest.decks[0].id, 'alpha');
  const marker = JSON.parse(fs.readFileSync(path.join(moved, 'out', '.stage-generated.json'), 'utf8'));
  assert.equal(marker.config, '../stage.config.json');
  assert.equal(path.isAbsolute(marker.config), false);
});

test('STAGE dev watches both source files when identical assets share one generated URL', async t => {
  const project = fixture(t);
  write(project, 'talks/alpha/slides.md', '# 두 첨부\n\n[첫째](../../shared/one/same.txt) [둘째](../../shared/two/same.txt)');
  const first = write(project, 'shared/one/same.txt', 'same bytes');
  write(project, 'shared/two/same.txt', 'same bytes');
  const dev = await startDev({ ...project.options, port: 0, quiet: true });
  t.after(() => dev.close());
  assert.equal(fs.readdirSync(path.join(project.output, 'alpha/assets')).length, 1);
  fs.writeFileSync(first, 'changed first source');
  await until(() => fs.readdirSync(path.join(project.output, 'alpha/assets')).length === 2, 'deduplicated first asset was not watched');
});

test('STAGE dev serves only output, injects reload into HTML, rebuilds and recovers an external missing asset', async t => {
  const project = fixture(t);
  const privateRuntime = path.join(project.directory, 'runtime-source');
  fs.mkdirSync(privateRuntime);
  for (const file of ['index.html', 'styles.css', 'visual.css', 'blocks.css', 'deck-model.js', 'visual.js', 'blocks.js', 'app.js']) fs.copyFileSync(path.join(repoRoot, file), path.join(privateRuntime, file));
  fs.cpSync(path.join(repoRoot, 'templates'), path.join(privateRuntime, 'templates'), { recursive: true });
  project.options.repoRoot = privateRuntime;
  const input = write(project, 'talks/alpha/slides.md', '# 첫 성공본\n\n본문');
  const dev = await startDev({ ...project.options, port: 0, quiet: true });
  t.after(() => dev.close());
  const get = file => fetch(dev.url + file);
  const html = await (await get('/alpha/index.html')).text();
  assert.match(html, /EventSource/);
  assert.doesNotMatch(await (await get('/_runtime/app.js')).text(), /__stage_error/);
  assert.equal((await get('/talks/alpha/slides.md')).status, 404);
  assert.equal((await get('/.stage-generated.json')).status, 404);
  const streamController = new AbortController();
  const stream = await fetch(dev.url + '/__stage/events', { signal: streamController.signal });
  const reader = stream.body.getReader(); let events = '';
  const reading = (async () => { try { for (;;) { const part = await reader.read(); if (part.done) break; events += Buffer.from(part.value).toString(); } } catch (_) {} })();
  try {
    fs.writeFileSync(input, '# 갱신된 제목\n\n다음 본문');
    await until(() => outputText(project.output).includes('갱신된 제목'), 'source change did not rebuild');
    await until(() => events.includes('event: built'), 'reload event missing');
    const before = outputText(project.output);
    fs.writeFileSync(input, '# 외부 첨부\n\n[자료](../../shared/new%20file.txt)');
    await until(() => events.includes('event: build-error'), 'missing asset diagnostic missing');
    assert.equal(outputText(project.output), before);
    // No further Markdown edit: creating the previously missing external dependency must recover.
    write(project, 'shared/new file.txt', '나중에 만든 자료');
    await until(() => outputText(project.output).includes('new-file.txt'), 'external asset recovery did not rebuild');
    const last = deckAt(project.output, 'alpha');
    assert.match(JSON.stringify(last), /assets\/[a-f0-9]{12}-new-file\.txt/);
    const content = await (await get('/alpha/content.js')).text();
    assert.match(content, /외부 첨부/);
    fs.writeFileSync(project.configPath, JSON.stringify({ title: '설정 변경도 반영', sourceDir: 'talks', outputDir: 'out' }));
    await until(() => fs.readFileSync(path.join(project.output, 'index.html'), 'utf8').includes('설정 변경도 반영'), 'config change did not rebuild');
    fs.appendFileSync(path.join(privateRuntime, 'blocks.css'), '\n/* watched-runtime */\n');
    await until(() => fs.readFileSync(path.join(project.output, '_runtime/blocks.css'), 'utf8').includes('watched-runtime'), 'runtime change did not rebuild');
    fs.appendFileSync(path.join(privateRuntime, 'templates/presentation.html'), '\n<!-- watched-template -->\n');
    await until(() => fs.readFileSync(path.join(project.output, 'alpha/index.html'), 'utf8').includes('watched-template'), 'template change did not rebuild');
    const errorCount = (events.match(/event: build-error/g) || []).length;
    const good = outputText(project.output);
    fs.renameSync(path.join(project.directory, 'talks'), path.join(project.directory, 'talks-away'));
    await until(() => (events.match(/event: build-error/g) || []).length > errorCount, 'missing source root diagnostic missing');
    assert.equal(outputText(project.output), good);
    assert.equal((await get('/alpha/index.html')).status, 200);
    const builtCount = (events.match(/event: built/g) || []).length;
    fs.renameSync(path.join(project.directory, 'talks-away'), path.join(project.directory, 'talks'));
    await until(() => (events.match(/event: built/g) || []).length > builtCount, 'source root restoration did not recover');
    const nextInput = write(project, 'next-talks/beta/slides.md', '---\nnotes: unsupported\n---\n# 새 원고');
    const configErrors = (events.match(/event: build-error/g) || []).length;
    fs.writeFileSync(project.configPath, JSON.stringify({ sourceDir: 'next-talks', outputDir: 'out' }));
    await until(() => (events.match(/event: build-error/g) || []).length > configErrors, 'candidate source error missing');
    assert.equal(outputText(project.output), good);
    // Fix only the newly selected source, without touching config or the old source tree.
    fs.writeFileSync(nextInput, '# 새 폴더에서 복구\n\n본문');
    await until(() => fs.existsSync(path.join(project.output, 'beta/content.js')), 'candidate source edit did not recover');
    assert.match(fs.readFileSync(path.join(project.output, 'beta/content.js'), 'utf8'), /새 폴더에서 복구/);
  } finally { streamController.abort(); await reading; }
});

test('source labels follow a material anchor, preserve Markdown, and reject stale or empty entries', t => {
  const project = fixture(t);
  const markdown = '<!-- stage-slide\nsupport:\n  label: 근거 보기\n  href: ./materials/notes.md#조건\n-->\n# 예시';
  const source = write(project, 'talks/alpha/slides.md', markdown);
  write(project, 'talks/alpha/materials/notes.md', '# 근거\n\n## 조건\n\n사례 본문');
  const href = './materials/notes.md#조건';
  const file = write(project, 'talks/alpha/source-labels.json', JSON.stringify({ [href]: { label:'가상 사례', readingNote:'세 문서의 관계', supportLabel:'조건 메모 원문' } }));
  const built = buildProject(project.options);
  assert.ok(built.dependencies.includes(fs.realpathSync(file)));
  const slide = deckAt(project.output, 'alpha').slides[0];
  assert.equal(slide.sourceLabel, '가상 사례');
  assert.equal(slide.readingNote, '세 문서의 관계');
  assert.equal(slide.view.support.label, '조건 메모 원문');
  assert.match(slide.view.support.href, /notes\.html#조건$/);
  assert.equal(fs.readFileSync(source, 'utf8'), markdown);
  for (const labels of [{ './materials/notes.md#이전':'설명' }, { [href]: { label:' ' } }]) {
    fs.writeFileSync(file, JSON.stringify(labels));
    assert.throws(() => buildProject(project.options), /source-labels.json/);
  }
});
