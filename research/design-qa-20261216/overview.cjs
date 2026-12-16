'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { root, digest } = require('../../tools/design-qa/source.cjs');
const { fingerprint } = require('../../tools/design-qa/integrity.cjs');
const out = path.join(root, 'output/design-qa');
const read = (p) => JSON.parse(fs.readFileSync(path.join(out, p)));
const summary = [...read('reference.json'), read('holdout.json').a];
const trials = ['base', 'fresh'].flatMap((group) =>
  read('experiments/' + group + '/summary.json').results.map((x) => ({ ...x, group })),
);
const guards = read('guards.json');
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
function snapshot(dir, n, step) {
  const manifest = read(dir + '/manifest.json');
  assert.equal(manifest.report, digest(path.join(out, dir, 'report.json')));
  assert.equal(manifest.html, digest(path.join(out, dir, 'index.html')));
  const report = read(dir + '/report.json');
  const f =
    step === 'base'
      ? report.shots.find((s) => s.width === 1280 && s.n === n)
      : report.states.find((s) => s.step === step && s.n === n);
  const image = dir + '/' + manifest.frames + '/' + f.image.name;
  assert.equal(f.image.sha256, digest(path.join(out, image)));
  return { report, image, checksum: f.image.sha256 };
}
function decks() {
  return summary
    .map((d) => {
      const dir = 'screens/' + d.name;
      const { image, report } = snapshot(dir, 1, 'base');
      assert.equal(fingerprint(report), d.report);
      return (
        '<a href="' +
        dir +
        '/index.html"><img loading="lazy" src="' +
        image +
        '" alt=""><strong>' +
        escape(report.scenes[0].title) +
        '</strong><span>' +
        d.slides +
        '장　·　' +
        d.screens +
        '개 화면</span></a>'
      );
    })
    .join('');
}
function pairs() {
  return trials
    .map((t) => {
      const previews = t.results
        .map((r, i) => {
          const dir = 'experiments/' + t.group + '/' + t.id + '/' + r.name;
          const { image, checksum } = snapshot(dir, t.n, t.step);
          assert.equal(checksum, r.image);
          return (
            '<a href="' +
            dir +
            '/index.html"><img loading="lazy" src="' +
            image +
            '" alt=""><span>' +
            ['정상', '결함', '복구'][i] +
            '　↗</span></a>'
          );
        })
        .join('');
      const finding = t.results[1].findings.find((f) => f.id === t.id && f.n === t.n && f.step === t.step);
      return (
        '<section><small>' +
        (t.group === 'base' ? '기존 원고' : '수리 카페') +
        '　/　' +
        escape(t.id) +
        '</small><h3>' +
        escape(finding.message) +
        '</h3><div class="grid three">' +
        previews +
        '</div></section>'
      );
    })
    .join('');
}
assert.equal(summary.length, 10);
assert.ok(summary.every((d) => d.findings === 0));
assert.ok(trials.length >= 18 && trials.every((t) => t.pass && t.hit && t.changed && t.restored));
assert.ok(guards.length > 0 && guards.every((g) => g.expected === g.actual));
const total = (k) => summary.reduce((s, d) => s + d[k], 0);
assert.equal(total('screens'), 416);
const html =
  '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>디자인 검사 · 실험 결과</title>' +
  '<style>body{font:16px/1.5 system-ui,sans-serif;background:#f7f7f5;color:#161619;margin:0;word-break:keep-all}main{max-width:1160px;margin:auto;padding:4vw}a{color:inherit;text-decoration:none}nav{display:flex;gap:18px;border-bottom:1px solid #cacacb;padding-bottom:18px}nav b{margin-right:auto;color:#164ec4}h1{font-size:clamp(34px,5vw,68px);line-height:1.14;letter-spacing:-.05em;margin:6vw 0 20px}h2{margin:60px 0 20px}h3{font-size:21px;margin:6px 0 16px}p,small,span{color:#61636c}.grid{display:grid;gap:22px;grid-template-columns:repeat(5,minmax(0,1fr))}.three{grid-template-columns:repeat(3,minmax(0,1fr))}img{aspect-ratio:16/9;width:100%;display:block;margin-bottom:10px;border-radius:6px}span{display:block;font-size:14px}a:hover img{outline:3px solid #1362fa}section{border-top:1px solid #d3d3d3;padding:24px 0}.three a:nth-child(2) span{color:#ac3600}@media(max-width:825px){.grid{grid-template-columns:1fr 1fr}.three{grid-template-columns:1fr}nav{font-size:14px}h1{margin-top:42px}}</style>' +
  '<main><nav><b>DESIGN QA</b><a href="#reports">발표별 결과</a><a href="#pairs">결함 대조</a></nav>' +
  '<h1>' +
  total('screens') +
  '개 화면 검사 완료<br>의도한 결함 ' +
  trials.length +
  '건 모두 검출</h1>' +
  '<p>' +
  summary.length +
  '편 ' +
  total('slides') +
  '장　·　추가 상태 ' +
  total('states') +
  '개　·　정상 및 복구 대조군의 오탐 0건<br>원고 10편에서 발견한 오류는 없습니다. 아래 결함은 별도 복제본에서 시험했습니다.</p>' +
  '<h2 id="reports">발표별 결과</h2><div class="grid">' +
  decks() +
  '</div>' +
  '<h2 id="pairs">어떤 문제를 검출했나</h2><p>각 그림을 열면 진단 위치, 측정값과 전환 단계를 확인할 수 있습니다.</p>' +
  pairs() +
  '</main></html>';
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log('Overview', total('screens'), total('states'), trials.length, guards.length);
