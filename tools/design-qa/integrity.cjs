'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { hash, digest, inputs } = require('./source.cjs');
const { judge } = require('./rules.cjs');
const { registry } = require('./registry.cjs');
const fingerprint = (value) => hash(JSON.stringify(value));
function requireMatch(value, expected, label) {
  if (fingerprint(value) !== fingerprint(expected)) throw Error('관측 불일치 · ' + label);
}
function evidenceBinding(item, revision) {
  const { binding, ...measurement } = item;
  return fingerprint([revision, measurement]);
}
function validate(deck, style, obs, folder) {
  const names = new Set();
  function png(item, expected, width, height) {
    if (item.name !== expected || names.has(item.name)) throw Error('누락 또는 중복된 장면 ' + expected);
    names.add(item.name);
    const bytes = fs.readFileSync(path.join(folder, item.name));
    if (
      hash(bytes) !== item.sha256 ||
      bytes.toString('ascii', 1, 4) !== 'PNG' ||
      bytes.readUInt32BE(16) !== width ||
      bytes.readUInt32BE(20) !== height
    )
      throw Error('캡처 크기 또는 내용 불일치 ' + expected);
  }
  const count = deck.scenes.length;
  const revision = fingerprint([deck.stamp, deck.assets, style]);
  for (const item of [...obs.shots, ...obs.states])
    requireMatch(item.binding, evidenceBinding(item, revision), '빌드와 장면의 연결');
  assert.ok(obs.offline && obs.browser && obs.print, '브라우저 정보 또는 인쇄 관측 누락');
  requireMatch(deck.stamp, inputs(deck.source, deck.plan), '현재 입력');
  requireMatch(obs.shots.length, count * style.screens.length, '기본 화면 수');
  const [baseWidth, baseHeight] = style.screens[0],
    steps = new Set();
  for (const [width, height, mode] of style.screens) {
    for (let n = 1; n <= count; n++) {
      const shot = obs.shots.find((s) => s.n === n && s.width === width && s.mode === mode);
      if (!shot || shot.height !== height || shot.dpr !== 1)
        throw Error('필수 viewport 누락 ' + [n, width, height]);
      if (mode === 'stage') requireMatch(shot.stage, [0, 0, width, height], '실제 발표 영역');
      if (!(shot.image.height >= height) || (mode === 'stage' && shot.image.height !== height))
        throw Error('잘못된 캡처 높이');
      png(shot.image, mode + '-' + width + '-' + n + '.png', width, shot.image.height);
      if (width !== baseWidth) continue;
      if (!shot.settled || shot.settled.n !== n) throw Error('완성 화면 누락');
      steps.add('reduced-' + n);
      if (shot.role === 'paired') for (const phase of ['axes', 'before', 'both']) steps.add(phase + '-' + n);
      if (n > 1 && style.fixedRoles.includes(shot.role))
        for (const phase of ['enter', 'middle', 'end']) steps.add(phase + '-' + n);
    }
  }
  if (deck.policy.opening) style.intro.forEach((v, i) => steps.add('intro-' + i + '-1'));
  for (const f of obs.states) {
    const key = f.step + '-' + f.n;
    if (!steps.delete(key)) throw Error('알 수 없거나 중복된 전환 ' + key);
    png(f.image, key + '.png', baseWidth, baseHeight);
  }
  if (steps.size) throw Error('전환 관측 누락 ' + [...steps].join(', '));
}
function bind(deck, style, observations) {
  const revision = fingerprint([deck.stamp, deck.assets, style]);
  for (const item of [...observations.shots, ...observations.states])
    item.binding = evidenceBinding(item, revision);
}
function assemble(deck, style, observations, folder) {
  validate(deck, style, observations, folder);
  const results = judge(deck, style, observations);
  for (const finding of results.findings) {
    const base = observations.shots.find((s) => s.n === finding.n && s.width === finding.width);
    const frame = observations.states.find((s) => s.n === finding.n && s.step === finding.step);
    finding.evidence = (frame || base).image.name;
  }
  return {
    format: 'design-qa-v1',
    visualApproval: false,
    style: style.id,
    profile: style,
    registry,
    source: path.basename(deck.source),
    scenes: deck.scenes,
    inputs: deck.stamp,
    assets: deck.assets,
    revision: fingerprint([deck.stamp, deck.assets, style]),
    ...observations,
    ...results,
  };
}
function replay(deck, profile, out) {
  const manifest = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json')));
  if (manifest.format !== 'design-qa-manifest-v1' || digest(path.join(out, 'index.html')) !== manifest.html)
    throw Error('HTML 보고서 불일치');
  if (
    !/^frames-[a-f0-9]+$/.test(manifest.frames) ||
    digest(path.join(out, 'report.json')) !== manifest.report
  )
    throw Error('보고서 또는 캡처 경로 불일치');
  const saved = JSON.parse(fs.readFileSync(path.join(out, 'report.json')));
  const { shots, states, print, browser, offline } = saved;
  const report = assemble(
    deck,
    profile,
    { browser, offline, shots, states, print },
    path.join(out, manifest.frames),
  );
  requireMatch(report, saved, '관측 당시 원고·자산·코드·규칙 또는 판정');
  return report;
}
function code(report, strict = false) {
  if (report.findings.some((f) => f.severity === 'incomplete')) return 2;
  return report.findings.some((f) => f.severity === 'error' || strict) ? 1 : 0;
}
module.exports = { validate, bind, assemble, replay, code, fingerprint };
