'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { prepare, hash } = require('./source.cjs');
const { devday } = require('./profile.cjs');
const { bind, assemble, replay, code } = require('./integrity.cjs');
const { render } = require('./report.cjs');

async function run(opts, build) {
  if (!opts.source || !opts.out || opts.style !== devday.id)
    throw Error(
      '사용법: node scripts/design-qa.cjs --source 원고.md --style devday-2026 --out 결과폴더 [--plan 설정.json] [--strict] [--check] [--browser 실행파일]',
    );
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'stage-design-qa-'));
  let pending;
  try {
    const out = path.resolve(opts.out);
    const deck = prepare(opts, temp, build);
    if (opts.check) return replay(deck, devday, out);
    fs.mkdirSync(out, { recursive: true });
    // Never overwrite the manuscript, a review record or an unrelated index.
    const marker = path.join(out, 'manifest.json');
    if (fs.existsSync(marker)) {
      if (JSON.parse(fs.readFileSync(marker)).format !== 'design-qa-manifest-v1')
        throw Error('다른 작업의 출력 폴더입니다.');
    } else if (['index.html', 'report.json'].some((f) => fs.existsSync(path.join(out, f))))
      throw Error('전용 출력 폴더를 지정하세요.');
    for (const key of ['manifest.json', 'report.json', 'index.html']) {
      for (const input of [deck.source, deck.plan])
        if (path.resolve(out, key) === input) throw Error('입력 파일을 덮어쓸 수 없습니다.');
    }
    pending = fs.mkdtempSync(path.join(out, '.capture-'));
    const obs = await require('./browser.cjs').capture(deck, devday, pending, opts.browser);
    bind(deck, devday, obs);
    const report = assemble(deck, devday, obs, pending);
    const data = JSON.stringify(report) + '\n';
    const manifest = {
      format: 'design-qa-manifest-v1',
      report: hash(data),
      frames: 'frames-' + require('node:crypto').randomBytes(8).toString('hex'),
    };
    const html = render(report, manifest.frames);
    manifest.html = hash(html);
    for (const [file, value] of [
      ['report.json', data],
      ['index.html', html],
      ['manifest.json', JSON.stringify(manifest, null, 2) + '\n'],
    ])
      fs.writeFileSync(path.join(pending, file), value);
    const frames = path.join(out, manifest.frames);
    fs.renameSync(pending, frames);
    pending = null;
    for (const f of ['report.json', 'index.html', 'manifest.json'])
      fs.renameSync(path.join(frames, f), path.join(out, f));
    return report;
  } finally {
    if (pending) fs.rmSync(pending, { recursive: true, force: true });
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
async function main() {
  try {
    const options = Object.fromEntries(
      ['source', 'style', 'out', 'browser', 'plan'].map((k) => [k, { type: 'string' }]),
    );
    const { values } = parseArgs({
      options: { ...options, strict: { type: 'boolean' }, check: { type: 'boolean' } },
    });
    const report = await run(values);
    console.log(
      values.check ? '저장된 관측 재검사' : '새 브라우저 관측',
      report.scenes.length + '장',
      report.shots.length + '개 화면',
      report.states.length + '개 추가 상태',
      report.findings.length + '건',
    );
    for (const f of report.findings)
      console.log(
        f.severity,
        f.id,
        f.n + '장 ' + f.line + '행',
        f.mode,
        f.width,
        f.step,
        f.message,
        JSON.stringify(f.actual),
        '→',
        JSON.stringify(f.expected),
        f.unit,
      );
    console.log(path.resolve(values.out, 'index.html'));
    process.exitCode = code(report, values.strict);
  } catch (err) {
    console.error(
      '검사 미완료 ·',
      err.code === 'MODULE_NOT_FOUND'
        ? 'npm ci --prefix tools/design-qa 실행 후 의존성을 확인하세요. ' + err.message
        : err.message,
    );
    process.exitCode = 2;
  }
}
module.exports = { run, main };
