'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { buildProject } = require('../../../lib/project.cjs');
const { collectReferences, parseDocument } = require('../../../lib/markdown-document.cjs');
const { parseMaterial } = require('../../../lib/materials.cjs');

const repo = path.resolve(__dirname, '../../..');
const variants = ['current', 'personal'];
const marker = '.stage-generated.json';
const format = 'stage-theme-pilot-v1';
const within = (parent, child) => {
  const relative = path.relative(parent, child);
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
};
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function snapshotSource(source, bytes, scratch, outputs) {
  const sourceDir = path.dirname(source);
  // Leave room for ../ references without including the author's absolute path in generated files.
  const input = path.join(scratch, 'input');
  const depth = path.relative(path.parse(sourceDir).root, sourceDir).split(path.sep).filter(Boolean).length;
  const sourceRoot = path.join(input, ...Array(depth).fill('parent'));
  const sample = path.join(sourceRoot, 'sample');
  const slides = path.join(sample, 'slides.md');
  const copied = new Map();
  const assertOutsideOutputs = file => {
    const real = fs.realpathSync(file);
    if (outputs.some(output => within(output, real))) throw new Error('입력이 생성 폴더에 있습니다: ' + real);
  };
  const copyReference = (original, staged, reference) => {
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(reference)) return;
    const name = decodeURIComponent(reference.split(/[?#]/, 1)[0]);
    if (!name) return;
    const target = path.resolve(path.dirname(original), name);
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) return; // The project build reports the reference and line.
    assertOutsideOutputs(target);
    if (path.isAbsolute(name)) return; // The project build resolves absolute filesystem references directly.
    const destination = path.resolve(path.dirname(staged), name);
    if (!within(input, destination)) throw new Error('입력 폴더 밖으로 해석되는 참조입니다: ' + reference);
    const realTarget = fs.realpathSync(target);
    if (copied.has(destination)) {
      if (copied.get(destination) !== realTarget) throw new Error('시안에서 같은 경로에 놓이는 두 로컬 참조입니다: ' + reference);
      return;
    }
    if (/\.md$/i.test(target)) {
      throw new Error('같은 발표의 #장번호, slides.md 또는 등록된 materials/*.md로 연결하세요: ' + reference);
    }
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(target, destination);
    copied.set(destination, realTarget);
  };

  assertOutsideOutputs(source);
  fs.mkdirSync(sample, { recursive: true });
  fs.writeFileSync(slides, bytes);
  copied.set(slides, fs.realpathSync(source));
  const sourceMaterials = path.join(sourceDir, 'materials');
  const stagedMaterials = path.join(sample, 'materials');
  const materials = [];
  if (fs.existsSync(sourceMaterials)) {
    fs.mkdirSync(stagedMaterials);
    for (const entry of fs.readdirSync(sourceMaterials, { withFileTypes: true })) {
      if (!entry.isFile() || !/\.md$/i.test(entry.name)) continue;
      const original = path.join(sourceMaterials, entry.name);
      const staged = path.join(stagedMaterials, entry.name);
      assertOutsideOutputs(original);
      const contents = fs.readFileSync(original);
      fs.writeFileSync(staged, contents);
      copied.set(staged, fs.realpathSync(original));
      materials.push({ original, staged, contents });
    }
  }
  const deck = parseDocument(bytes.toString('utf8'), { sourcePath: source });
  for (const ref of collectReferences(deck)) copyReference(source, slides, ref.owner[ref.key]);
  for (const { original, staged, contents } of materials) {
    for (const ref of parseMaterial(contents.toString('utf8'), { sourcePath: original }).references) {
      copyReference(original, staged, ref.value);
    }
  }
  return sourceRoot;
}

function exists(filename) {
  return fs.lstatSync(filename, { throwIfNoEntry: false }) !== undefined;
}

function checkOutput(output, variant) {
  const entry = fs.lstatSync(output, { throwIfNoEntry: false });
  if (!entry) return false;
  let generated;
  try {
    if (entry.isDirectory()) generated = JSON.parse(fs.readFileSync(path.join(output, marker), 'utf8'));
  } catch { /* An unreadable marker does not establish ownership. */ }
  if (generated?.format !== format || generated.variant !== variant) {
    throw new Error('시안 빌더가 관리하는 생성 폴더가 아닙니다: ' + output);
  }
  return true;
}

function publish(scratch, outputRoot, outputs) {
  const backups = [];
  const installed = [];
  try {
    for (const [index, variant] of variants.entries()) {
      const destination = outputs[index];
      if (checkOutput(destination, variant)) {
        const backup = path.join(scratch, variant + '.previous');
        fs.renameSync(destination, backup);
        backups.push({ destination, backup });
      }
      fs.renameSync(path.join(scratch, variant), destination);
      installed.push(destination);
    }
  } catch (error) {
    try {
      for (const destination of installed.reverse()) {
        fs.renameSync(destination, path.join(scratch, path.basename(destination)));
      }
      for (const { destination, backup } of backups.reverse()) fs.renameSync(backup, destination);
    } catch (rollbackError) {
      // The caller keeps scratch if a filesystem error blocks restoration.
      const failure = new AggregateError([error, rollbackError], '시안 출력을 복원하지 못했습니다. 이전 출력 위치: ' + scratch + ' (대상: ' + outputRoot + ')');
      failure.keepScratch = true;
      throw failure;
    }
    throw error;
  }
}

function build(source, destination) {
  const bytes = fs.readFileSync(source);
  const revision = sha256(bytes);
  fs.mkdirSync(destination, { recursive: true });
  const outputRoot = fs.realpathSync(destination);
  const outputs = variants.map(variant => path.join(outputRoot, variant));
  const lock = path.join(outputRoot, '.stage-theme-pilot.lock');
  fs.mkdirSync(lock);
  let scratch;
  let keepScratch = false;
  try {
    variants.forEach((variant, index) => checkOutput(outputs[index], variant));
    scratch = fs.mkdtempSync(path.join(outputRoot, '.stage-theme-pilot-'));
    const sourceRoot = snapshotSource(source, bytes, scratch, outputs);
    const results = variants.map(variant => {
      const configPath = path.join(sourceRoot, '.stage-pilot-' + crypto.randomUUID() + '.json');
      const outputDir = path.join(scratch, variant);
      fs.writeFileSync(configPath, JSON.stringify({ theme: 'stage', style: variant === 'personal' ? 'personal' : 'stage', sourceDir: '.', outputDir }), { flag: 'wx' });
      // Keep the original control for the before/after comparison.
      const baseline = path.join(repo, 'research/devday-rebuild-20261117/main-10/source');
      const result = buildProject({ configPath, repoRoot: variant === 'personal' ? repo : baseline });
      assert.equal(result.decks.length, 1);
      assert.equal(result.manifest.decks[0].slug, 'sample');
      assert.equal(result.decks[0].document.revision, revision, '원고 스냅샷 해시가 다릅니다.');
      fs.writeFileSync(path.join(outputDir, marker), JSON.stringify({ format, variant, revision }) + '\n');
      return result;
    });
    assert.deepEqual(results[0].decks, results[1].decks, '기존판과 개인판의 발표 데이터가 다릅니다.');
    assert.ok(fs.readFileSync(source).equals(bytes), '생성 도중 원고가 바뀌었습니다.');
    publish(scratch, outputRoot, outputs);
    return { source, revision, slides: results[0].decks[0].slides.length, outputs };
  } catch (error) {
    keepScratch = !!error.keepScratch;
    throw error;
  } finally {
    if (scratch && !keepScratch) fs.rmSync(scratch, { recursive: true, force: true });
    fs.rmdirSync(lock);
  }
}

try {
  const { values } = parseArgs({ options: { source: { type: 'string' }, 'out-dir': { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
  if (values.help) {
    process.stdout.write('node research/stage-theme-20261123/pilot/build.cjs [--source <markdown>] [--out-dir <directory>]\n');
  } else {
    const source = path.resolve(values.source ?? path.join(__dirname, 'input/slides.md'));
    const destination = path.resolve(values['out-dir'] ?? path.join(repo, 'output/theme-pilot'));
    process.stdout.write(JSON.stringify(build(source, destination), null, 2) + '\n');
  }
} catch (error) {
  process.stderr.write(error.message + '\n');
  process.exitCode = 1;
}
