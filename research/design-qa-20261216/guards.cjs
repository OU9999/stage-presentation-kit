'use strict';
// Exercise failures through the real command, in a disposable directory.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { root, digest } = require('../../tools/design-qa/source.cjs');
const work = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'design qa smoke '));
const source = path.join(work, '한글과 공백.md'),
  config = path.join(work, '선택.json');
const out = path.join(work, 'inspection');
const log = [];
function command(label, expected, extra = [], contains) {
  const result = spawnSync(
    process.execPath,
    [
      'scripts/design-qa.cjs',
      '--source',
      source,
      '--style',
      'devday-2026',
      '--out',
      out,
      '--plan',
      config,
      ...extra,
    ],
    {
      cwd: root,
      encoding: 'utf8',
      timeout: 90000,
    },
  );
  assert.equal(result.status, expected, label + ' ' + result.stdout + ' ' + result.stderr);
  if (contains) assert.match(result.stderr + result.stdout, contains);
  log.push({ label, expected, actual: result.status });
}
try {
  const md = '# 새 원고\n\n---\n\n# 안내\n\n한 걸음\\\n**가까이**';
  fs.writeFileSync(source, md);
  const plan = JSON.stringify({ accent: 'purple', lead: 'body' });
  fs.writeFileSync(config, plan);
  command('새 파일명과 별도 설정', 0);
  const read = (name) => JSON.parse(fs.readFileSync(path.join(out, name)));
  const initial = read('report.json'),
    manifest = read('manifest.json');
  const update = (report) => {
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report) + '\n');
    fs.writeFileSync(
      path.join(out, 'manifest.json'),
      JSON.stringify({ ...manifest, report: digest(path.join(out, 'report.json')) }),
    );
  };
  const check = ['--check'];
  command('기존 관측 재검사', 0, check);
  fs.writeFileSync(source, md + '\n');
  command('다른 원고', 2, check, /불일치/);
  fs.writeFileSync(source, md);
  fs.writeFileSync(config, plan.replace('purple', 'green'));
  command('설정 혼입', 2, check, /불일치/);
  fs.writeFileSync(config, plan);
  const image = path.join(out, manifest.frames, initial.shots[0].image.name);
  const original = fs.readFileSync(image);
  fs.rmSync(image);
  command('기본 PNG 누락', 2, check, /ENOENT/);
  fs.writeFileSync(image, fs.readFileSync(path.join(out, manifest.frames, initial.shots[1].image.name)));
  command('서로 다른 화면 혼입', 2, check, /불일치/);
  fs.writeFileSync(image, original);
  for (const [name, mutate] of [
    [
      '다른 viewport',
      (report) => {
        report.shots[0].width = 1920;
      },
    ],
    ['필수 장 누락', (report) => report.shots.pop()],
    ['동작 줄이기 누락', (report) => report.states.pop()],
    [
      '과거 판정 복사',
      (report) => {
        report.visualApproval = true;
      },
    ],
    [
      '기록된 관측 변조',
      (report) => {
        report.shots[0].groups[0].text = '변조';
      },
    ],
  ]) {
    const altered = structuredClone(initial);
    mutate(altered);
    update(altered);
    command(name, 2, check, /불일치|누락/);
  }
  update(initial);
  command('원상 복구 후 재검사', 0, check);
  command('브라우저 기동 실패', 2, ['--browser', path.join(work, 'none')], /launch/);
  command('실패가 직전 관측을 덮어쓰지 않음', 0, check);
  assert.ok(!fs.readdirSync(out).some((n) => n.startsWith('.capture-')));
  fs.writeFileSync(source, '# ' + '아주 긴 제목 '.repeat(60));
  command('실제 화면 넘침', 1, [], /type.clip/);
  fs.writeFileSync(source, md);
  command('원고 교정', 0, ['--strict']);
  const reordered = md.split('\n\n---\n\n').reverse().join('\n\n---\n\n');
  fs.writeFileSync(source, reordered);
  command('장 순서 교환', 0, ['--strict']);
  const reorderedReport = read('report.json');
  assert.equal(reorderedReport.scenes[0].title, '안내');
  assert.equal(reorderedReport.scenes[1].title, '새 원고');
  fs.writeFileSync(config, plan.replace('purple', 'green'));
  command('강조색 변경 후 새 관측', 0, ['--strict']);
  const recolored = read('report.json');
  assert.notEqual(recolored.inputs.plan, reorderedReport.inputs.plan);
  assert.ok(recolored.shots.some((s, i) => s.image.sha256 !== reorderedReport.shots[i].image.sha256));
  console.log(JSON.stringify(log, null, 2));
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
