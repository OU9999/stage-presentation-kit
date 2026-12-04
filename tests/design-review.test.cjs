'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const { RUNTIME } = require('../scripts/runtime.cjs');
const { sha256, collectInputs, createDraft, checkRecord } = require('../scripts/design-review.cjs');
const repo = path.resolve(__dirname, '..');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
const size = { width: 1440, height: 1000, devicePixelRatio: 1 };
const source = 'talks/new-topic/slides.md';
function write(root, name, bytes) {
  fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
  fs.writeFileSync(path.join(root, name), bytes);
}
function json(root, name, value) { write(root, name, JSON.stringify(value, null, 2)); }
function file(root, name) { return { path: name, sha256: sha256(fs.readFileSync(path.join(root, name))) }; }
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'stage-review-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const inputs = [...RUNTIME, 'DESIGN.md', 'package.json', 'package-lock.json', 'templates/presentation.html', 'templates/material.html', 'templates/materials.css'];
  for (const directory of ['scripts', 'lib']) for (const entry of fs.readdirSync(path.join(repo, directory))) if (entry.endsWith('.cjs')) inputs.push(directory + '/' + entry);
  for (const name of inputs) write(root, name, fs.readFileSync(path.join(repo, name)));
  json(root, 'stage.config.json', { sourceDir: 'talks', outputDir: 'out', theme: 'stage' });
  write(root, source, '# 새 발표\n\n![읽을 그림](assets/figure.svg)\n\n---\n\n# 다음 행동\n\n작은 시도부터 시작합니다.\n');
  write(root, 'talks/new-topic/assets/figure.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>');
  write(root, 'talks/new-topic/materials/guide.md', '# 보조자료\n\n[로컬 자료](../assets/detail.txt)\n');
  write(root, 'talks/new-topic/assets/detail.txt', '의미 있는 보존 자료');
  write(root, 'talks/new-topic/README.md', '빌드에서 참조하지 않는 안내');
  const record = createDraft({ repoRoot: root, source, mode: 'presentation-stage-only', viewport: size });
  const manifest = { revision: record.source.sha256, hashes: { [source]: record.source.sha256, 'DESIGN.md': record.design.sha256 }, captureMode: 'presentation-stage-only', observations: [1, 2].map(slide => ({ index: String(slide - 1), filename: '/original/machine/slide-' + slide + '.png', viewport: size, stage: { width: 1, height: 1 }, revision: record.source.sha256 })) };
  json(root, 'evidence/manifest.json', manifest);
  for (const slide of [1, 2]) write(root, 'evidence/slide-' + slide + '.png', png);
  record.capture = { designSha256: record.design.sha256, inputs: { ...record.inputs, 'DESIGN.md': record.design.sha256 }, manifest: file(root, 'evidence/manifest.json'), evidence: [1, 2].map(slide => ({ ...file(root, 'evidence/slide-' + slide + '.png'), slides: [slide], mode: 'presentation-stage-only', viewport: size })) };
  record.reviews = record.reviews.map((item, index) => ({ ...item, status: index ? 'needs-changes' : 'approved', reviewer: '직접 검토자', reviewedAt: '2026-11-02', reason: index ? '보조자료 링크와 첫 행동의 위계가 같은 크기로 보임' : '큰 제목 뒤 그림의 관계가 한 방향으로 읽힘', evidence: ['evidence/slide-' + (index + 1) + '.png'], owner: '다음 발표 수정 담당', nextAction: '내용을 보존하고 읽는 순서를 고친 뒤 다시 캡처' }));
  return { root, record, check: (options = {}) => checkRecord({ repoRoot: root, source, record, ...options }) };
}

test('new decks auto-collect actual assets/materials and separate review validity from approval', t => {
  const f = fixture(t);
  assert.ok(f.record.inputs['talks/new-topic/assets/figure.svg']);
  assert.ok(f.record.inputs['talks/new-topic/assets/detail.txt']);
  assert.ok(f.record.inputs['scripts/markdown-deck.cjs']);
  assert.ok(f.record.inputs['lib/project.cjs']);
  assert.ok(f.record.inputs['templates/presentation.html']);
  assert.equal(f.record.inputs['talks/new-topic/README.md'], undefined);
  assert.deepEqual(f.check().counts, { approved: 1, 'needs-changes': 1, unreviewed: 0 });
  assert.equal(f.check().passed, true);
  assert.equal(f.check({ requireApproved: true }).passed, false);
  f.record.reviews[1].status = 'approved';
  assert.equal(f.check({ requireApproved: true }).passed, true);
});

for (const [label, name] of [['manuscript', source], ['SVG', 'talks/new-topic/assets/figure.svg'], ['runtime', 'app.js'], ['DESIGN', 'DESIGN.md'], ['build helper', 'scripts/markdown-deck.cjs'], ['shared engine', 'lib/project.cjs'], ['template', 'templates/presentation.html']]) {
  test(label + ' changes invalidate the prior review even when other inputs match', t => {
    const f = fixture(t);
    fs.appendFileSync(path.join(f.root, name), '\nchanged');
    assert.throws(() => f.check(), /stale/);
  });
}

test('record author cannot omit mandatory local assets, runtime or new build inputs', t => {
  const f = fixture(t);
  delete f.record.inputs['talks/new-topic/assets/figure.svg'];
  assert.throws(() => f.check(), /필수 입력 누락/);
  f.record.inputs = collectInputs({ repoRoot: f.root, source }).inputs;
  write(f.root, 'scripts/new-build-helper.cjs', '// new rendering input');
  assert.throws(() => f.check(), /필수 입력 누락/);
});

test('missing and tampered screenshot/manifest fail with intact manuscript', t => {
  const f = fixture(t);
  write(f.root, 'evidence/slide-1.png', Buffer.concat([png, Buffer.from('tampered')]));
  assert.throws(() => f.check(), /stale 또는 변조/);
  write(f.root, 'evidence/slide-1.png', png);
  fs.rmSync(path.join(f.root, 'evidence/slide-1.png'));
  assert.throws(() => f.check(), /파일 누락/);
  write(f.root, 'evidence/slide-1.png', png);
  fs.appendFileSync(path.join(f.root, 'evidence/manifest.json'), ' ');
  assert.throws(() => f.check(), /stale 또는 변조/);
});

test('scope, reviewer, reason and each screenshot must correspond to the decision', t => {
  const f = fixture(t);
  const saved = structuredClone(f.record);
  f.record.reviews[0].viewport = { ...size, width: 960 };
  assert.throws(() => f.check(), /scope/);
  Object.assign(f.record, structuredClone(saved));
  f.record.reviews[0].evidence = ['evidence/slide-2.png'];
  assert.throws(() => f.check(), /대응/);
  Object.assign(f.record, structuredClone(saved));
  f.record.reviews[0].reviewer = '';
  assert.throws(() => f.check(), /검토자/);
  Object.assign(f.record, structuredClone(saved));
  f.record.reviews[1].reason = '';
  assert.throws(() => f.check(), /구체 이유/);
  Object.assign(f.record, structuredClone(saved));
  f.record.reviews.pop();
  assert.throws(() => f.check(), /판정이 없는/);
});

test('unreviewed drafts have no automatic approval or invented reasons and remain incomplete', t => {
  const f = fixture(t);
  const draft = createDraft({ repoRoot: f.root, source, mode: 'read', viewport: size });
  assert.ok(draft.reviews.every(item => item.status === 'unreviewed' && !item.reason && !item.reviewer));
  const result = f.check({ record: draft });
  assert.equal(result.valid, true);
  assert.equal(result.reviewedComplete, false);
  assert.equal(result.passed, false);
  assert.equal(result.approved, false);
  for (const slides of ['2-1', '1-999999999999', '0', '3', '1,1']) assert.throws(() => createDraft({ repoRoot: f.root, source, mode: 'read', viewport: size, slides }), /slides/);
});

test('DESIGN-only rereview preserves capture criterion and requires explicit manual rereview', t => {
  const f = fixture(t);
  const oldDesign = f.record.capture.designSha256;
  fs.appendFileSync(path.join(f.root, 'DESIGN.md'), '\n새 기준');
  f.record.design = file(f.root, 'DESIGN.md');
  assert.throws(() => f.check(), /직접 재검토/);
  f.record.reReview = { reviewer: '새 기준으로 직접 읽은 사람', reviewedAt: '2026-11-02', reason: '제품 입력은 그대로이며 새 기준의 주역·읽는 순서로 기존 화면을 다시 판단함' };
  assert.equal(f.check().passed, true);
  assert.equal(f.record.capture.designSha256, oldDesign);
  f.record.capture.designSha256 = f.record.design.sha256;
  assert.throws(() => f.check(), /캡처 당시 DESIGN/);
});

test('capture input gaps need actual Git bytes, not author assertions', t => {
  const f = fixture(t);
  const git = (...args) => execFileSync('git', args, { cwd: f.root, stdio: 'pipe' });
  git('init'); git('add', '.'); git('-c', 'user.name=Review fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-m', 'capture');
  const revision = git('rev-parse', 'HEAD').toString().trim();
  const name = 'templates/presentation.html';
  const hash = f.record.capture.inputs[name];
  delete f.record.capture.inputs[name];
  assert.throws(() => f.check(), /미확인 캡처 입력/);
  f.record.capture.supplemental = { revision, inputs: { [name]: hash } };
  assert.equal(f.check().passed, true);
  fs.appendFileSync(path.join(f.root, name), '\nchanged after capture');
  f.record.inputs = collectInputs({ repoRoot: f.root, source }).inputs;
  f.record.capture.supplemental.inputs[name] = f.record.inputs[name];
  assert.throws(() => f.check(), /캡처 HEAD와 현재/);
});

test('operational npm scripts and unreferenced README do not stale render input, dependency drift does', t => {
  const f = fixture(t);
  const packageInfo = JSON.parse(fs.readFileSync(path.join(f.root, 'package.json'), 'utf8'));
  packageInfo.scripts['new-local-check'] = 'node local.cjs';
  json(f.root, 'package.json', packageInfo);
  write(f.root, 'talks/new-topic/README.md', '안내 수정');
  assert.equal(f.check().passed, true);
  packageInfo.dependencies.yaml = '0.0.1';
  json(f.root, 'package.json', packageInfo);
  assert.throws(() => f.check(), /package.json과 lock/);
  packageInfo.dependencies.yaml = JSON.parse(fs.readFileSync(path.join(f.root, 'package-lock.json'), 'utf8')).packages[''].dependencies.yaml;
  packageInfo.devDependencies = { 'unlocked-build-helper': '1.0.0' };
  json(f.root, 'package.json', packageInfo);
  assert.throws(() => f.check(), /devDependencies/);
});

test('manual audit source and historical input manifest cannot be removed or silently rewritten', t => {
  const f = fixture(t);
  write(f.root, 'audit.md', '두 화면의 직접 판정');
  f.record.reviewSource = file(f.root, 'audit.md');
  json(f.root, 'evidence/inputs.json', f.record.capture.inputs);
  f.record.capture.inputManifest = file(f.root, 'evidence/inputs.json');
  assert.equal(f.check().passed, true);
  f.record.capture.inputs['DESIGN.md'] = 'a'.repeat(64);
  assert.throws(() => f.check(), /이력은/);
  f.record.capture.inputs['DESIGN.md'] = f.record.design.sha256;
  write(f.root, 'audit.md', '검토 후 변경된 감사');
  assert.throws(() => f.check(), /stale 또는 변조/);
  fs.rmSync(path.join(f.root, 'audit.md'));
  assert.throws(() => f.check(), /파일 누락/);
});

test('stage screenshot dimensions account for declared DPR', t => {
  const f = fixture(t);
  const manifest = JSON.parse(fs.readFileSync(path.join(f.root, 'evidence/manifest.json'), 'utf8'));
  const retina = { ...size, devicePixelRatio: 2 };
  f.record.scope[0].viewport = retina;
  for (const item of [...f.record.reviews, ...f.record.capture.evidence]) item.viewport = retina;
  for (const observation of manifest.observations) { observation.viewport = retina; observation.stage = { width: 0.5, height: 0.5 }; }
  json(f.root, 'evidence/manifest.json', manifest);
  f.record.capture.manifest = file(f.root, 'evidence/manifest.json');
  assert.equal(f.check().passed, true);
  manifest.observations[0].stage.width = 1;
  json(f.root, 'evidence/manifest.json', manifest);
  f.record.capture.manifest = file(f.root, 'evidence/manifest.json');
  assert.throws(() => f.check(), /크기\/DPR/);
});

test('declared supporting boards preserve file existence and bytes without a visual verdict', t => {
  const f = fixture(t);
  write(f.root, 'evidence/contact.jpg', 'supporting board bytes');
  f.record.capture.supportingEvidence = [file(f.root, 'evidence/contact.jpg')];
  assert.equal(f.check().passed, true);
  write(f.root, 'evidence/contact.jpg', 'changed board bytes');
  assert.throws(() => f.check(), /stale 또는 변조/);
  fs.rmSync(path.join(f.root, 'evidence/contact.jpg'));
  assert.throws(() => f.check(), /파일 누락/);
});

test('independent review gate requires two named reviewers to approve each identical frame', t => {
  const { checkReviewPair } = require('../scripts/design-review.cjs');
  const { root, record } = fixture(t);
  const second = structuredClone(record);
  const run = () => checkReviewPair({ repoRoot: root, source, record, second });
  assert.throws(run, /서로 다른 두 검증관/);
  second.reviews.forEach(review => { review.reviewer = '두 번째 검증관'; });
  assert.equal(run().passed, false);
  record.reviews.forEach(review => { review.status = 'approved'; });
  assert.equal(run().approved, false);
  assert.equal(run().counts['needs-changes'], 1);
  second.reviews.forEach(review => { review.status = 'approved'; });
  assert.equal(run().passed, true);
});

test('visual approval binds two visual lenses to each reviewer’s references, calibration and per-slide observations', t => {
  const { checkReviewPair } = require('../scripts/design-review.cjs');
  const { root, record } = fixture(t);
  const second = structuredClone(record);
  const secondPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGMsLy9nYGAAAAcHAWcMNYkwAAAAAElFTkSuQmCC', 'base64');
  const frames = [png, secondPng].map((bytes, i) => {
    const target = 'evidence/candidate-' + i + '.png';
    write(root, target, bytes);
    return file(root, target);
  });
  for (const [entry, lens] of [[record, 'art-direction'], [second, 'composition']]) {
    entry.visualReview = {
      lens, reviewer: lens,
      references: [{ url: 'https://example.com/talk', frame: frames[0], observation: '어두운 면이 먼저 보인다.' }],
      calibration: { candidates: frames, finding: '첫 행과 그 아래 설명의 대비가 달라진다.' }
    };
    entry.reviews.forEach(item => Object.assign(item, { reviewer: lens, status: 'approved', visualObservation: '제목과 보조 문장이 같은 축에서 읽힌다.' }));
    const name = 'evidence/' + lens + '-walkthrough.json';
    const scenes = entry.reviews.map(item => ({
      slide: item.slide, mode: item.mode, viewport: item.viewport, currentUrl: 'http://localhost/deck/#' + item.slide,
      referenceUrl: 'https://example.com/talk', frameSha256: file(root, item.evidence[0]).sha256,
      action: '앞 장에서 다음 장으로 이동', observation: '화면 왼쪽 제목 다음에 그 아래의 자료가 보인다.'
    }));
    json(root, name, { reviewer: lens, source, scenes });
    entry.visualReview.walkthrough = file(root, name);
  }
  const run = () => checkReviewPair({ repoRoot: root, source, record, second });
  assert.equal(run().passed, true);
  const proof = second.visualReview.walkthrough;
  const log = JSON.parse(fs.readFileSync(path.join(root, proof.path), 'utf8'));
  for (const mutate of [
    value => { value.reviewer = record.visualReview.reviewer; },
    value => { value.scenes.pop(); },
    value => { value.scenes[0].frameSha256 = frames[1].sha256; },
    value => { value.scenes[0].referenceUrl = value.scenes[0].currentUrl; },
    value => { value.scenes[0].action = ''; }
  ]) {
    const altered = structuredClone(log);
    mutate(altered);
    json(root, proof.path, altered);
    second.visualReview.walkthrough = file(root, proof.path);
    assert.throws(run, /직접 비교|직접 조작/);
  }
  delete second.visualReview.walkthrough;
  assert.throws(run, /직접 조작/);
  json(root, proof.path, log);
  second.visualReview.walkthrough = file(root, proof.path);
  second.visualReview.lens = 'art-direction';
  assert.throws(run, /다른 관점/);
  second.visualReview.lens = 'composition';
  second.visualReview.calibration.candidates = [frames[0], frames[0]];
  assert.throws(run, /중복/);
  second.visualReview.calibration.candidates = frames;
  delete second.reviews[0].visualObservation;
  assert.throws(run, /장별 시선/);
  delete second.visualReview;
  assert.throws(run, /역할이 필요/);
});

test('registered findings follow the deck into future approvals and require both reviewers to revisit each issue in scope', t => {
  const { root, record } = fixture(t);
  const second = structuredClone(record);
  second.reviews.forEach(item => { item.reviewer = '구성 담당'; });
  const run = () => require('../scripts/design-review.cjs').checkReviewPair({ repoRoot: root, source, record, second });
  const audit = 'evidence/art.json';
  const rejected = 'evidence/rejected.png';
  write(root, rejected, png);
  const secondRejected = 'evidence/rejected-2.png';
  write(root, secondRejected, png);
  json(root, audit, { slides: [
    { slide: 1, evidence: rejected, issues: [{ id: 'A01-1', severity: 'major', evidence: rejected }] },
    { slide: 2, evidence: secondRejected, issues: [{ id: 'A02-1', severity: 'minor', evidence: secondRejected }] }
  ] });
  const entry = { ...file(root, audit), mode: record.scope[0].mode, frames: { [rejected]: { slide: 1, sha256: sha256(png) }, [secondRejected]: { slide: 2, sha256: sha256(png) } } };
  json(root, 'talks/new-topic/qa/visual-findings.json', { source, audits: [entry] });
  const retest = { auditSha256: entry.sha256, id: 'A01-1', outcome: 'corrected', observation: '다음 장에서 같은 지점에 근거가 들어온다.', evidence: 'evidence/slide-1.png' };
  assert.throws(run, /A01-1.*재점검/);
  record.reviews[0].findingRechecks = [retest];
  assert.throws(run, /반려 당시 화면이 교정/);
  const fresh = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGPg4OAAAAA0ABl8aCr0AAAAAElFTkSuQmCC', 'base64');
  write(root, 'evidence/slide-1.png', fresh);
  for (const reviewer of [record, second]) reviewer.capture.evidence[0].sha256 = sha256(fresh);
  assert.throws(run, /구성 담당.*재점검/);
  second.reviews[0].findingRechecks = [{ ...retest, outcome: 'retained' }];
  assert.throws(run, /교정이 남아/);
  second.reviews[0].findingRechecks = [{ ...retest, evidence: 'evidence/slide-2.png' }];
  assert.throws(run, /해당 장/);
  second.reviews[0].findingRechecks = [retest];
  assert.equal(run().counts['needs-changes'], 1);
  entry.stateRequirements = { 'A01-1': { required: ['select', 'clear'], changed: ['select'] } };
  json(root, 'talks/new-topic/qa/visual-findings.json', { source, audits: [entry] });
  assert.throws(run, /select 조작/);
  const supporting = 'evidence/selected.png';
  const selected = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4X2ULAAQyAbd31W9LAAAAAElFTkSuQmCC', 'base64');
  write(root, supporting, selected);
  for (const reviewer of [record, second]) {
    reviewer.capture.supportingEvidence = [
      { ...file(root, supporting), slide: 1, mode: record.scope[0].mode, viewport: size, state: 'select', action: '자료 선택' },
      { ...file(root, 'evidence/slide-1.png'), slide: 1, mode: record.scope[0].mode, viewport: size, state: 'clear', action: '선택 해제' }
    ];
    reviewer.reviews[0].findingRechecks = [{ ...retest, states: { select: supporting, clear: 'evidence/slide-1.png' } }];
  }
  assert.equal(run().counts['needs-changes'], 1);
  const peerFrame = second.capture.supportingEvidence[0];
  second.capture.supportingEvidence[0] = { ...peerFrame, slide: 2 };
  assert.throws(run, /select 조작/);
  for (const [name, bytes, reason] of [
    ['old', png, /반려 당시 화면이 재사용/],
    ['default', fresh, /기본 화면/],
    ['different-state', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNQWfEfAAK\/AcxmVyshAAAAAElFTkSuQmCC', 'base64'), /두 판정이 본 화면이 다릅니다/]
  ]) {
    const target = 'evidence/' + name + '.png';
    write(root, target, bytes);
    second.capture.supportingEvidence[0] = { ...peerFrame, ...file(root, target) };
    second.reviews[0].findingRechecks[0].states.select = target;
    assert.throws(run, reason);
  }
  second.capture.supportingEvidence[0] = peerFrame;
  second.reviews[0].findingRechecks[0].states.select = supporting;
  for (const reviewer of [record, second]) {
    reviewer.reviews[1].status = 'approved';
    reviewer.reviews[1].findingRechecks = [{ ...retest, id: 'A02-1', outcome: 'retained', evidence: 'evidence/slide-2.png' }];
  }
  assert.equal(run().passed, true);
  fs.appendFileSync(path.join(root, audit), ' ');
  assert.throws(run, /stale 또는 변조/);
});

test('personal review fingerprints the authored image, displayed variant and evidence registry independently', t => {
  const { root } = fixture(t);
  const folder = 'talks/new-topic/';
  const config = { sourceDir:'talks', outputDir:'out', theme:'stage', style:'personal' };
  json(root, 'stage.config.json', config);
  write(root, 'templates/personal.css', fs.readFileSync(path.join(repo, 'templates/personal.css')));
  const variant = 'assets/figure.stage.svg';
  write(root, folder + variant, '<svg/>');
  json(root, folder + 'stage-variants.json', { 'assets/figure.svg':{src:variant, alt:'연결 도식'} });
  json(root, folder + 'stage-evidence.json', {});
  const previous = createDraft({ repoRoot:root, source, mode:'presentation-stage-only', viewport:size });
  for (const name of [variant, 'assets/figure.svg', 'stage-evidence.json', 'stage-variants.json']) {
    assert.equal(previous.inputs[folder + name], file(root, folder + name).sha256);
  }
  write(root, folder + variant, '<svg><title>변경된 자료</title></svg>');
  assert.throws(() => checkRecord({repoRoot:root, source, record:previous}), /stale/);
});
