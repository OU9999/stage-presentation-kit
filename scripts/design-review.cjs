#!/usr/bin/env node
'use strict';

// This checks review provenance, never visual quality. Reuse the build's parsers
// so a second, incomplete Markdown reference parser cannot omit render inputs.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { parseDocument, collectReferences } = require('./markdown-document.cjs');
const { parseMaterial, renderMaterial } = require('./materials.cjs');
const { RUNTIME, TEMPLATE } = require('./runtime.cjs');
const { CONFIG_NAMES } = require('../lib/config.cjs');
const FORMAT = 'stage-design-review-v1';
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const nonempty = value => typeof value === 'string' && Boolean(value.trim());
const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const inside = (root, file) => file.startsWith(root + path.sep);
function need(condition, message) { if (!condition) throw new Error(message); }
function local(root, name) {
  need(nonempty(name) && !path.isAbsolute(name), '저장소 상대 경로가 필요합니다: ' + name);
  const file = path.resolve(root, name);
  need(inside(root, file), '저장소 밖 경로: ' + name);
  need(fs.existsSync(file) && fs.statSync(file).isFile(), '파일 누락: ' + name);
  need(inside(root, fs.realpathSync(file)), '저장소 밖 실제 경로: ' + name);
  return file;
}
const relative = (root, file) => path.relative(root, file).split(path.sep).join('/');
function fingerprint(root, name) { return sha256(fs.readFileSync(local(root, name))); }
function verifyFile(root, item, label) {
  need(item && digest(item.sha256), label + ': SHA256이 필요합니다.');
  need(fingerprint(root, item.path) === item.sha256, 'stale 또는 변조: ' + item.path);
}
function walk(root) {
  return fs.readdirSync(root, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(root, entry.name);
    need(!entry.isSymbolicLink(), '입력 심볼릭 링크는 지원하지 않습니다: ' + file);
    return entry.isDirectory() ? walk(file) : entry.isFile() ? [file] : [];
  });
}

function collectInputs({ repoRoot, source }) {
  const root = fs.realpathSync(repoRoot);
  const sourceFile = local(root, source);
  need(path.basename(sourceFile) === 'slides.md', '--source는 Markdown 정본 slides.md여야 합니다.');
  const files = new Set(RUNTIME.concat([TEMPLATE, 'templates/material.html', 'templates/materials.css', 'package-lock.json']));
  // npm commands/README metadata do not render slides. The lock fingerprints
  // dependencies and engines; reject package.json drift from that locked input.
  const packageInfo = JSON.parse(fs.readFileSync(local(root, 'package.json'), 'utf8'));
  const locked = JSON.parse(fs.readFileSync(local(root, 'package-lock.json'), 'utf8')).packages?.[''];
  for (const key of ['dependencies', 'optionalDependencies', 'devDependencies', 'peerDependencies', 'peerDependenciesMeta', 'engines']) {
    need(JSON.stringify(packageInfo[key] || {}) === JSON.stringify(locked?.[key] || {}), 'package.json과 lock의 ' + key + '가 다릅니다.');
  }
  // Conservative build-code closure: new build helpers also invalidate old reviews.
  for (const file of ['scripts', 'lib'].flatMap(directory => fs.existsSync(path.join(root, directory)) ? walk(path.join(root, directory)) : [])) {
    // Only the inert, CLI-only QA launcher is outside the build graph.
    // Any other content at that path falls back to normal input tracking.
    if (relative(root, file) === 'scripts/design-qa.cjs' &&
        fs.readFileSync(file, 'utf8') === "#!/usr/bin/env node\n'use strict';\nif (require.main === module) require('../tools/design-qa/cli.cjs').main();\n") continue;
    if (/\.(?:cjs|mjs|js)$/.test(file) && path.basename(file) !== 'design-review.cjs') files.add(relative(root, file));
  }
  let configFile;
  for (let directory = path.dirname(sourceFile); directory !== path.dirname(root); directory = path.dirname(directory)) {
    const candidate = CONFIG_NAMES.map(name => path.join(directory, name)).find(file => fs.existsSync(file));
    if (candidate) { configFile = candidate; break; }
  }
  need(configFile, '대상 원고의 ou.config.json 또는 stage.config.json을 찾을 수 없습니다.');
  files.add(relative(root, configFile));
  const config = JSON.parse(fs.readFileSync(configFile, 'utf8'));
  if (config.style === 'personal') files.add('templates/personal.css');
  const sourceRoot = path.resolve(path.dirname(configFile), config.sourceDir || 'talks');
  need(inside(sourceRoot, sourceFile), '원고가 설정의 sourceDir 밖에 있습니다.');
  const visited = new Set();
  let slideCount;
  function reference(owner, value) {
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(value)) return;
    const target = path.resolve(path.dirname(owner), decodeURIComponent(value.split(/[?#]/)[0]));
    const name = relative(root, target);
    local(root, name); files.add(name);
    if (config.style === 'personal' && /\.svg$/i.test(target)) {
      const scene = target.replace(/\.svg$/i, '.excalidraw');
      if (fs.existsSync(scene)) {
        const sceneName = relative(root, scene);
        local(root, sceneName);
        files.add(sceneName);
      }
    }
    if (/\.md$/i.test(target)) visit(target);
  }
  function visit(file) {
    if (visited.has(file)) return;
    visited.add(file); files.add(relative(root, file));
    const text = fs.readFileSync(file, 'utf8');
    if (path.basename(file) === 'slides.md') {
      const deck = parseDocument(text, { sourcePath: relative(root, file), theme: config.theme || 'stage' });
      const labels = path.join(path.dirname(file), 'source-labels.json');
      if (fs.existsSync(labels)) files.add(relative(root, labels));
      if (config.style === 'personal') {
        const variants = path.join(path.dirname(file), 'stage-variants.json');
        const evidence = path.join(path.dirname(file), 'stage-evidence.json');
        const diagrams = path.join(path.dirname(file), 'stage-diagrams.json');
        if (fs.existsSync(diagrams)) {
          files.add(relative(root, diagrams));
          for (const [image, scene] of Object.entries(JSON.parse(fs.readFileSync(diagrams, 'utf8')))) {
            reference(file, image);
            reference(file, scene);
          }
        }
        if (fs.existsSync(evidence)) files.add(relative(root, evidence));
        if (fs.existsSync(variants)) {
          files.add(relative(root, variants));
          for (const [original, variant] of Object.entries(JSON.parse(fs.readFileSync(variants, 'utf8')))) {
            reference(file, original);
            reference(file, typeof variant === 'string' ? variant : variant.src);
          }
        }
      }
      if (file === sourceFile) slideCount = deck.slides.length;
      for (const ref of collectReferences(deck)) reference(file, ref.owner[ref.key]);
      const materials = path.join(path.dirname(file), 'materials');
      if (fs.existsSync(materials)) {
        for (const entry of fs.readdirSync(materials, { withFileTypes: true })) {
          if (entry.isFile() && /\.md$/i.test(entry.name)) visit(path.join(materials, entry.name));
        }
      }
    } else {
      const material = parseMaterial(text, { sourcePath: relative(root, file) });
      renderMaterial(material, value => { reference(file, value); return value; });
    }
  }
  visit(sourceFile);
  return { inputs: Object.fromEntries([...files].sort().map(name => [name, fingerprint(root, name)])), slideCount };
}

function viewport(value) {
  need(value && ['width', 'height', 'devicePixelRatio'].every(key => Number.isFinite(value[key]) && value[key] > 0), 'viewport width/height/devicePixelRatio가 필요합니다.');
  return [value.width, value.height, value.devicePixelRatio].join('x');
}
function scopeKey(slide, mode, size) {
  need(Number.isInteger(slide) && slide > 0 && nonempty(mode), '유효한 장/모드가 필요합니다.');
  return slide + ':' + mode + ':' + viewport(size);
}
function identity(item, label) {
  need(item && nonempty(item.reviewer) && nonempty(item.reason) && nonempty(item.reviewedAt) && Number.isFinite(Date.parse(item.reviewedAt)), label + ': 검토자·검토시점·구체 이유가 필요합니다.');
}

function checkRecord({ repoRoot, source, record, requireApproved = false }) {
  const root = fs.realpathSync(repoRoot);
  need(record && record.format === FORMAT, '지원하지 않는 검토 기록 형식입니다.');
  need(record.source?.path === source, '--source와 기록의 대상이 다릅니다.');
  verifyFile(root, record.source, 'source');
  need(record.design?.path === 'DESIGN.md', '현재 기준은 DESIGN.md여야 합니다.');
  verifyFile(root, record.design, 'design');
  if (record.reviewSource) verifyFile(root, record.reviewSource, '수동 검토 원문');
  const current = collectInputs({ repoRoot: root, source });
  need(record.inputs && typeof record.inputs === 'object', '필수 입력 fingerprints가 없습니다.');
  for (const [name, hash] of Object.entries(current.inputs)) {
    need(record.inputs[name] === hash, 'stale 또는 필수 입력 누락: ' + name);
  }
  for (const [name, hash] of Object.entries(record.inputs)) {
    need(digest(hash) && fingerprint(root, name) === hash, 'stale 입력: ' + name);
  }
  const scoped = new Set();
  need(Array.isArray(record.scope) && record.scope.length > 0, '검토 scope가 필요합니다.');
  for (const scope of record.scope) {
    need(Array.isArray(scope.slides) && scope.slides.length > 0, 'scope 장 목록이 필요합니다.');
    for (const slide of scope.slides) {
      need(slide <= current.slideCount, '원고에 없는 scope 장: ' + slide);
      const key = scopeKey(slide, scope.mode, scope.viewport);
      need(!scoped.has(key), '중복 scope: ' + key); scoped.add(key);
    }
  }
  const counts = { approved: 0, 'needs-changes': 0, unreviewed: 0 };
  const reviewed = new Set();
  need(Array.isArray(record.reviews), 'reviews 목록이 필요합니다.');
  const completed = record.reviews.some(item => item.status !== 'unreviewed');
  const evidence = new Map();
  if (completed || record.capture) {
    const capture = record.capture;
    need(capture && digest(capture.designSha256), '캡처 당시 DESIGN hash가 필요합니다.');
    verifyFile(root, capture.manifest, 'capture manifest');
    if (capture.supportingEvidence !== undefined) {
      need(Array.isArray(capture.supportingEvidence), '보조 근거는 목록이어야 합니다.');
      for (const item of capture.supportingEvidence) verifyFile(root, item, '보조 근거');
    }
    const manifest = JSON.parse(fs.readFileSync(local(root, capture.manifest.path), 'utf8'));
    need(manifest.hashes?.['DESIGN.md'] === capture.designSha256, '캡처 당시 DESIGN hash와 manifest가 다릅니다.');
    need(manifest.revision === record.source.sha256, 'stale 캡처 원고 revision');
    need(capture.inputs && typeof capture.inputs === 'object', '캡처 당시 입력이 필요합니다.');
    if (capture.inputManifest) {
      verifyFile(root, capture.inputManifest, 'capture input manifest');
      const historical = JSON.parse(fs.readFileSync(local(root, capture.inputManifest.path), 'utf8'));
      need(JSON.stringify(Object.entries(historical).sort()) === JSON.stringify(Object.entries(capture.inputs).sort()), '캡처 입력 이력은 input manifest 그대로 보존해야 합니다.');
      need(historical['DESIGN.md'] === capture.designSha256, '캡처 기준 이력이 다릅니다.');
    }
    for (const [name, hash] of Object.entries(manifest.hashes || {})) {
      need(capture.inputs[name] === hash, 'manifest와 캡처 입력 이력이 다릅니다: ' + name);
    }
    for (const [name, hash] of Object.entries(current.inputs)) {
      if (capture.inputs[name] === hash) continue;
      const proof = capture.supplemental;
      need(capture.inputs[name] === undefined && proof?.inputs?.[name] === hash && /^[a-f0-9]{7,40}$/.test(proof.revision || ''), 'stale 또는 미확인 캡처 입력: ' + name);
      let bytes;
      try { bytes = execFileSync('git', ['show', proof.revision + ':' + name], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] }); }
      catch (_) { throw new Error('캡처 HEAD 보강 근거를 확인할 수 없습니다: ' + name); }
      need(sha256(bytes) === hash, '캡처 HEAD와 현재 입력이 다릅니다: ' + name);
    }
    if (capture.designSha256 !== record.design.sha256) identity(record.reReview, '새 DESIGN 직접 재검토');
    need(Array.isArray(capture.evidence), '화면 근거 목록이 필요합니다.');
    for (const item of capture.evidence) {
      verifyFile(root, item, '화면 근거');
      const bytes = fs.readFileSync(local(root, item.path));
      need(bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')), '화면 근거는 실제 PNG여야 합니다: ' + item.path);
      need(!evidence.has(item.path), '중복 화면 근거: ' + item.path);
      need(Array.isArray(item.slides) && item.slides.length === 1, '장별 원본 PNG 한 개를 연결하세요.');
      const key = scopeKey(item.slides[0], item.mode, item.viewport);
      need(scoped.has(key), 'scope 밖 화면 근거: ' + key);
      const observation = manifest.observations?.find(value => Number(value.index) + 1 === item.slides[0]);
      need(observation && item.mode === manifest.captureMode && viewport(observation.viewport) === viewport(item.viewport), 'manifest와 화면 scope가 다릅니다: ' + item.path);
      need(path.resolve(root, item.path) === path.resolve(path.dirname(local(root, capture.manifest.path)), path.basename(observation.filename || '')), 'manifest와 PNG 경로가 다릅니다: ' + item.path);
      need(observation.revision === record.source.sha256, '화면 원고 revision 불일치');
      if (item.mode === 'presentation-stage-only') need(bytes.readUInt32BE(16) === Math.round(observation.stage?.width * item.viewport.devicePixelRatio) && bytes.readUInt32BE(20) === Math.round(observation.stage?.height * item.viewport.devicePixelRatio), 'PNG와 stage 측정 크기/DPR이 다릅니다.');
      evidence.set(item.path, key);
    }
  }
  for (const item of record.reviews) {
    const key = scopeKey(item.slide, item.mode, item.viewport);
    need(scoped.has(key) && !reviewed.has(key), 'scope 불일치 또는 중복 판정: ' + key);
    reviewed.add(key);
    need(Object.hasOwn(counts, item.status), '판정은 approved/needs-changes/unreviewed여야 합니다.');
    counts[item.status]++;
    if (item.status === 'unreviewed') {
      need(nonempty(item.owner) && nonempty(item.nextAction), '미확인 범위의 담당·다음 행동이 필요합니다.');
    } else {
      identity(item, key);
      need(Array.isArray(item.evidence) && item.evidence.length > 0 && item.evidence.every(name => evidence.get(name) === key), '판정과 실제 화면 근거가 대응하지 않습니다: ' + key);
      if (item.status === 'needs-changes') need(nonempty(item.owner) && nonempty(item.nextAction), '개선 필요의 담당·교정 행동이 필요합니다.');
    }
  }
  need(reviewed.size === scoped.size, 'scope에 판정이 없는 장이 있습니다.');
  const reviewedComplete = counts.unreviewed === 0;
  const approved = counts.approved === scoped.size;
  return { valid: true, reviewedComplete, approved, passed: reviewedComplete && (!requireApproved || approved), counts, scopeCount: scoped.size, slideCount: current.slideCount };
}

function createDraft({ repoRoot, source, slides, mode, viewport: size, owner = '미배정' }) {
  repoRoot = fs.realpathSync(repoRoot);
  const current = collectInputs({ repoRoot, source });
  let chosen = slides || Array.from({ length: current.slideCount }, (_, index) => index + 1);
  if (typeof chosen === 'string') {
    const range = /^(\d+)-(\d+)$/.exec(chosen);
    if (range) {
      const first = Number(range[1]); const last = Number(range[2]);
      need(first >= 1 && first <= last && last <= current.slideCount, '--slides 범위가 원고와 맞지 않습니다.');
      chosen = Array.from({ length: last - first + 1 }, (_, index) => first + index);
    } else chosen = chosen.split(',').map(Number);
  }
  need(Array.isArray(chosen) && chosen.length > 0 && chosen.every(slide => Number.isInteger(slide) && slide > 0 && slide <= current.slideCount) && new Set(chosen).size === chosen.length, '--slides는 중복 없는 실제 원고 장이어야 합니다.');
  viewport(size); need(nonempty(mode), '--mode가 필요합니다.');
  return { format: FORMAT, source: { path: source, sha256: fingerprint(repoRoot, source) }, design: { path: 'DESIGN.md', sha256: fingerprint(repoRoot, 'DESIGN.md') }, inputs: current.inputs, scope: [{ slides: chosen, mode, viewport: size }], capture: null, reviews: chosen.map(slide => ({ slide, mode, viewport: size, status: 'unreviewed', owner, nextAction: '현재 화면을 캡처하고 DESIGN에 따라 직접 검토한 뒤 검토자·시점·이유·근거를 기록' })) };
}

function checkVisualPreparation(root, record) {
  const review = record.visualReview;
  need(review && ['art-direction', 'composition'].includes(review.lens), '개인 발표 시각 승인에는 미감과 구성 검증관의 역할이 필요합니다.');
  need(nonempty(review.reviewer), '시각 기준을 대조한 검증관을 지정하세요.');
  function checkImage(image) {
    verifyFile(root, image, '시각 대조 근거');
    const bytes = fs.readFileSync(local(root, image.path));
    const png = bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
    const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const webp = bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
    need(png || jpeg || webp, '시각 대조 근거에는 실제 이미지가 필요합니다.');
  }
  need(Array.isArray(review.references) && review.references.length > 0, '검증관이 관찰한 비교 발표 장면이 필요합니다.');
  for (const reference of review.references) {
    need(URL.canParse(reference.url) && /^https?:$/.test(new URL(reference.url).protocol) && nonempty(reference.observation),
      '비교 발표의 주소와 구체적으로 본 점이 필요합니다.');
    checkImage(reference.frame);
  }
  const trial = review.calibration;
  need(Array.isArray(trial?.candidates) && trial.candidates.length >= 2 && nonempty(trial.finding),
    '미감 판별에 사용한 비교 후보와 검증관의 독립 판단이 필요합니다.');
  trial.candidates.forEach(checkImage);
  need(new Set(trial.candidates.map(file => file.sha256)).size === trial.candidates.length, '판별 후보의 실제 화면이 서로 같거나 중복됩니다.');
  for (const item of record.reviews.filter(item => item.status !== 'unreviewed')) {
    need(item.reviewer === review.reviewer && nonempty(item.visualObservation), '장별 시선·배치 관찰과 시각 검증관의 신원이 필요합니다.');
  }
}

// Walkthroughs are written by the person who operated the presentation. The
// checker binds that account to the reviewed scope; it cannot assess taste.
function checkWalkthrough(root, source, record) {
  const proof = record.visualReview.walkthrough;
  need(proof, '검증관 본인이 직접 조작한 비교 화면 기록이 필요합니다.');
  verifyFile(root, proof, '직접 비교 기록');
  const log = JSON.parse(fs.readFileSync(local(root, proof.path), 'utf8'));
  need(log.source === source && log.reviewer === record.visualReview.reviewer && Array.isArray(log.scenes),
    '직접 비교 기록의 원고·검증관·장면이 맞아야 합니다.');
  const scenes = new Map();
  for (const scene of log.scenes) {
    const key = scopeKey(scene.slide, scene.mode, scene.viewport);
    need(!scenes.has(key), '직접 비교 장면 중복: ' + key);
    scenes.set(key, scene);
  }
  const webUrl = value => nonempty(value) && URL.canParse(value) && ['http:', 'https:'].includes(new URL(value).protocol);
  for (const item of record.reviews.filter(item => item.status === 'approved')) {
    const scene = scenes.get(scopeKey(item.slide, item.mode, item.viewport));
    const frames = record.capture.evidence.filter(frame => item.evidence.includes(frame.path));
    need(scene && webUrl(scene.currentUrl) && webUrl(scene.referenceUrl) && scene.currentUrl !== scene.referenceUrl
      && record.visualReview.references.some(reference => reference.url === scene.referenceUrl)
      && frames.some(frame => frame.sha256 === scene.frameSha256)
      && nonempty(scene.action) && nonempty(scene.observation), item.slide + '장의 직접 조작·비교 장면·현재 화면·시선 관찰이 필요합니다.');
  }
}

function checkCorrectedStates(root, record, review, check, requirements, rejected, seen) {
  const current = record.capture.evidence.find(frame => frame.path === check.evidence);
  if (!requirements) {
    need(!rejected.has(current.sha256), check.id + '의 반려 당시 화면이 교정 근거로 재사용됐습니다.');
    return;
  }
  const { required, changed } = requirements;
  need(Array.isArray(required) && required.length && new Set(required).size === required.length
    && Array.isArray(changed) && changed.length && changed.every(state => required.includes(state)), check.id + '의 재검수 상태 정의가 잘못되었습니다.');
  const displayed = new Map();
  const stageHeader = fs.readFileSync(local(root, current.path)).subarray(0, 24);
  for (const state of required) {
    const path = check.states?.[state];
    const frame = record.capture.supportingEvidence?.find(item => item.path === path && item.state === state
      && item.slide === review.slide && item.mode === review.mode && viewport(item.viewport) === viewport(review.viewport));
    need(frame && nonempty(frame.action) && frame.path.endsWith('.png'), check.id + '의 ' + state + ' 조작·화면·범위가 필요합니다.');
    need(fs.readFileSync(local(root, frame.path)).subarray(0, 24).equals(stageHeader), check.id + '의 상태 화면 형식이나 크기가 다릅니다.');
    const mustChange = changed.includes(state);
    need(!displayed.has(frame.sha256) || (!displayed.get(frame.sha256) && !mustChange),
      check.id + '의 서로 다른 교정 상태에 같은 장면이 제출됐습니다.');
    displayed.set(frame.sha256, mustChange);
    if (mustChange) {
      need(frame.sha256 !== current.sha256 && !rejected.has(frame.sha256),
        check.id + '의 ' + state + '에 기본 화면 또는 반려 당시 화면이 재사용됐습니다.');
    }
    const key = scopeKey(review.slide, review.mode, review.viewport) + '/' + state;
    need(!seen.has(key) || seen.get(key) === frame.sha256, check.id + '의 같은 상태에서 두 판정이 본 화면이 다릅니다.');
    seen.set(key, frame.sha256);
  }
}

// Read the deck's own audit history even when a submitted review omits it.
// A later audit can add findings without discarding an earlier rejection.
function checkFindingRechecks(root, source, records) {
  const name = path.posix.join(path.posix.dirname(source), 'qa/visual-findings.json');
  if (!fs.existsSync(path.resolve(root, name))) return;
  const history = JSON.parse(fs.readFileSync(local(root, name), 'utf8'));
  need(history.source === source && Array.isArray(history.audits) && history.audits.length, '발표별 미감 지적 이력이 잘못되었습니다.');
  for (const entry of history.audits) {
    verifyFile(root, entry, '과거 비교 판정');
    const audit = JSON.parse(fs.readFileSync(local(root, entry.path), 'utf8'));
    need(nonempty(entry.mode) && Array.isArray(audit.slides) && audit.slides.length, '비교 판정의 장·모드가 필요합니다.');
    const bySlide = new Map();
    const ids = new Set();
    const rejectedBySlide = new Map();
    for (const [file, proof] of Object.entries(entry.frames || {})) {
      verifyFile(root, { path: file, sha256: proof.sha256 }, '반려 당시 화면');
      if (!rejectedBySlide.has(proof.slide)) rejectedBySlide.set(proof.slide, new Set());
      rejectedBySlide.get(proof.slide).add(proof.sha256);
    }
    for (const slide of audit.slides) {
      need(Number.isInteger(slide.slide) && slide.slide > 0 && !bySlide.has(slide.slide) && Array.isArray(slide.issues), '비교 판정에 장 누락 또는 중복이 있습니다.');
      const evidence = [slide.evidence, ...slide.issues.map(issue => issue.evidence)];
      need(evidence.every(file => entry.frames?.[file]?.slide === slide.slide), '반려 당시 장과 화면이 다릅니다.');
      for (const issue of slide.issues) {
        need(nonempty(issue.id) && !ids.has(issue.id) && ['major', 'moderate', 'minor'].includes(issue.severity), '비교 판정의 지적 번호·정도가 잘못되었습니다.');
        ids.add(issue.id);
      }
      bySlide.set(slide.slide, slide.issues);
    }
    for (const id of Object.keys(entry.stateRequirements || {})) need(ids.has(id), '등록된 지적과 재검수 상태 번호가 다릅니다: ' + id);
    const seenStates = new Map();
    for (const record of records) {
      for (const review of record.reviews.filter(item => item.status === 'approved' && item.mode === entry.mode)) {
        for (const issue of bySlide.get(review.slide) || []) {
          const checks = (review.findingRechecks || []).filter(check => check.id === issue.id && check.auditSha256 === entry.sha256);
          need(checks.length === 1, review.slide + '장 ' + issue.id + '에 대한 ' + review.reviewer + '의 재점검이 필요합니다.');
          const check = checks[0];
          need(check.outcome === 'corrected' || (issue.severity === 'minor' && check.outcome === 'retained'), issue.id + '의 교정이 남아 있습니다.');
          need(nonempty(check.observation) && review.evidence.includes(check.evidence),
            issue.id + '의 재관찰과 해당 장의 검증된 화면 근거가 필요합니다.');
          if (check.outcome === 'corrected') {
            checkCorrectedStates(root, record, review, check, entry.stateRequirements?.[issue.id], rejectedBySlide.get(review.slide), seenStates);
          }
        }
      }
    }
  }
}

function checkReviewPair({ repoRoot, source, record, second }) {
  repoRoot = fs.realpathSync(repoRoot);
  const firstResult = checkRecord({ repoRoot, source, record, requireApproved: true });
  const secondResult = checkRecord({ repoRoot, source, record: second, requireApproved: true });
  need(firstResult.scopeCount === secondResult.scopeCount, '두 검토 범위의 크기가 다릅니다.');
  const key = r => scopeKey(r.slide, r.mode, r.viewport);
  const other = new Map(second.reviews.map(r => [key(r), r]));
  const counts = { approved: 0, 'needs-changes': 0, unreviewed: 0 };
  if (Object.hasOwn(record.inputs, 'templates/personal.css') || record.visualReview || second.visualReview) {
    checkVisualPreparation(repoRoot, record);
    checkVisualPreparation(repoRoot, second);
    need(record.visualReview.lens !== second.visualReview.lens, '미감과 구성을 서로 다른 관점에서 검토해야 합니다.');
  }
  // A personal deck cannot earn dual approval if the shipped builder accepts off-palette inputs.
  if (Object.hasOwn(record.inputs, 'templates/personal.css')) {
    require('./personal-palette-loop.cjs').checkPaletteLoop(repoRoot);
  }
  checkFindingRechecks(repoRoot, source, [record, second]);
  if (record.visualReview || second.visualReview) {
    for (const entry of [record, second]) checkWalkthrough(repoRoot, source, entry);
  }
  const digestFor = (entry, review) => entry.capture?.evidence.find(e =>
    e.slides[0] === review.slide && scopeKey(review.slide, e.mode, e.viewport) === key(review))?.sha256;
  for (const review of record.reviews) {
    const peer = other.get(key(review));
    need(peer, '두 검토의 장·모드·화면 크기가 다릅니다.');
    const statuses = [review.status, peer.status];
    const status = statuses.includes('unreviewed') ? 'unreviewed' : statuses.includes('needs-changes') ? 'needs-changes' : 'approved';
    counts[status]++;
    if (status !== 'unreviewed') {
      need(review.reviewer.trim() !== peer.reviewer.trim(), '같은 장에 서로 다른 두 검증관이 필요합니다.');
      need(digestFor(record, review) === digestFor(second, peer), '두 검증관이 본 장별 화면이 다릅니다.');
    }
  }
  return { ...firstResult, counts, reviewedComplete: counts.unreviewed === 0,
    approved: firstResult.approved && secondResult.approved, passed: firstResult.passed && secondResult.passed };
}

module.exports = { FORMAT, sha256, collectInputs, createDraft, checkRecord, checkReviewPair };
if (require.main === module) {
  try {
    const args = process.argv.slice(2); const command = args.shift(); const options = {};
    while (args.length) {
      const name = args.shift();
      if (name === '--require-approved') options.requireApproved = true;
      else { need(['--source', '--record', '--slides', '--mode', '--viewport', '--dpr', '--owner', '--second-record'].includes(name) && args.length, '알 수 없거나 값이 없는 옵션: ' + name); options[name.slice(2)] = args.shift(); }
    }
    need(['draft', 'check'].includes(command) && options.source && options.record, '사용법: node scripts/design-review.cjs draft|check --source talks/<id>/slides.md --record review.json [draft --mode presentation-stage-only --viewport 1440x1000 --slides 1-26] [check --require-approved]');
    const repoRoot = fs.realpathSync(path.join(__dirname, '..'));
    need(!options['second-record'] || (command === 'check' && options.requireApproved), '--second-record는 check --require-approved에서 사용하세요.');
    const recordFile = path.resolve(repoRoot, options.record);
    need(inside(repoRoot, recordFile), '기록은 저장소 안에 저장하세요.');
    if (command === 'draft') {
      need(!options.requireApproved, 'draft는 승인을 생성하지 않습니다.');
      const dimensions = /^(\d+)x(\d+)$/.exec(options.viewport || '');
      need(dimensions, '--viewport WIDTHxHEIGHT가 필요합니다.');
      const record = createDraft({ ...options, repoRoot, viewport: { width: Number(dimensions[1]), height: Number(dimensions[2]), devicePixelRatio: Number(options.dpr || 1) } });
      checkRecord({ repoRoot, source: options.source, record });
      fs.mkdirSync(path.dirname(recordFile), { recursive: true });
      fs.writeFileSync(recordFile, JSON.stringify(record, null, 2) + '\n', { flag: 'wx' });
      process.stdout.write('미확인 초안 생성: ' + options.record + ' (승인 없음)\n');
    } else {
      const record = JSON.parse(fs.readFileSync(recordFile, 'utf8'));
      const result = options['second-record']
        ? checkReviewPair({ repoRoot, source: options.source, record, second: JSON.parse(fs.readFileSync(local(repoRoot, options['second-record']), 'utf8')) })
        : checkRecord({ repoRoot, source: options.source, record, requireApproved: options.requireApproved });
      if (options.requireApproved && Object.hasOwn(record.inputs, 'templates/personal.css')) {
        need(options['second-record'], '개인 발표 시각 승인에는 --second-record로 미감·구성의 두 기록을 함께 확인하세요.');
      }
      if (options['second-record']) process.stdout.write('동일한 장별 화면의 두 검증관 승인 ' + (result.passed ? '통과' : '미완료') + '\n');
      process.stdout.write('기록 최신성·범위 유효 · 검토 ' + (result.reviewedComplete ? '완료' : '미완료') + ': 승인 ' + result.counts.approved + ' · 개선 필요 ' + result.counts['needs-changes'] + ' · 미확인 ' + result.counts.unreviewed + ' (' + result.scopeCount + '개 장/모드/viewport 범위, 원고 ' + result.slideCount + '장)\n');
      if (options.requireApproved) process.stdout.write('제품 시각 승인: ' + (result.approved ? '명시 범위 승인' : '완료되지 않음') + '\n');
      else process.stdout.write('현재 제품의 시각 승인 여부는 --require-approved로 확인하세요.\n');
      if (!result.passed) process.exitCode = 1;
    }
  } catch (error) { process.stderr.write(error.message + '\n'); process.exitCode = 1; }
}
