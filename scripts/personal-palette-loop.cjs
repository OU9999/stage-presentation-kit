'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { RUNTIME } = require('../lib/runtime.cjs');
const { buildProject } = require('../lib/project.cjs');
const { PERSONAL_PALETTE } = require('../lib/personal-palette.cjs');

// Exercise the project builder: checking the SVG parser alone misses detached build/verify hooks.
function checkPaletteLoop(repoRoot = path.resolve(__dirname, '..')) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'stage-palette-loop-'));
  const options = { repoRoot, configPath: path.join(directory, 'ou.config.json') };
  const talk = path.join(directory, 'talks', 'sample');
  const source = path.join(talk, 'slides.md');
  const asset = path.join(talk, 'document.svg');
  const notes = path.join(talk, 'materials', 'notes.md');
  const output = path.join(directory, 'out', 'sample', 'content.js');
  const rules = Object.entries(PERSONAL_PALETTE).map(([key, color]) => '--stage-' + key + ':' + color).join(';');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" data-stage-theme="stage" data-material-kind="document-reconstruction"><style>:root{' + rules + '}</style><rect width="100" height="100" fill="var(--stage-panel)"/></svg>';
  const captures = [];
  try {
    fs.mkdirSync(path.dirname(notes), { recursive: true });
    fs.writeFileSync(options.configPath, JSON.stringify({style:'personal', theme:'stage', sourceDir:'talks', outputDir:'out'}));
    fs.writeFileSync(source, '# 자료\n\n![문서](./document.svg)');
    fs.writeFileSync(notes, '# 해설\n\n그림을 함께 읽습니다.');
    fs.writeFileSync(asset, svg);
    buildProject(options);
    const stable = fs.readFileSync(output);
    if (buildProject({ ...options, check:true }).differences.length) throw new Error('정상 개인 발표의 생성·검증 결과가 다릅니다.');

    function challenge(name, bytes, input = asset, engine = options) {
      fs.writeFileSync(input, bytes);
      for (const check of [false, true]) {
        try { buildProject({ ...engine, check }); }
        catch (error) {
          if (!String(error.message).includes(path.basename(input))) throw error;
          if (!fs.readFileSync(output).equals(stable)) throw new Error(name + ': 실패가 이전 정상 배포를 변경했습니다.');
          captures.push({name, entry:check ? 'verify' : 'build', reason:error.message.replaceAll(directory, '<fixture>')});
          continue;
        }
        throw new Error(name + ': 금지한 예제가 ' + (check ? 'verify' : 'build') + '를 통과했습니다.');
      }
    }
    challenge('비지정 페인트', svg.replace('fill="var(--stage-panel)"', 'fill="#cbbdab"'));
    challenge('글자색을 넓은 문서면으로 사용', svg.replace('fill="var(--stage-panel)"', 'fill="var(--stage-ink)"'));
    challenge('OS 라이트 모드 분기', svg.replace('</style>', '@media(prefers-color-scheme:light){:root{--stage-panel:#f6f6f4}}</style>'));
    challenge('일반 SVG로 표시 책임 누락', svg.replace(' data-stage-theme="stage"', ''));
    fs.writeFileSync(source, '# 자료\n\n그림은 해설에 있습니다.');
    fs.writeFileSync(notes, '# 해설\n\n![문서](../document.svg)');
    challenge('학습자료에만 넣은 넓은 밝은 면', svg.replace('fill="var(--stage-panel)"', 'fill="var(--stage-ink)"'));
    // Mutate an isolated runtime copy to exercise CSS policy through the same build entry.
    fs.writeFileSync(asset, svg);
    const engineRoot = path.join(directory, 'engine');
    fs.cpSync(path.join(repoRoot, 'templates'), path.join(engineRoot, 'templates'), {recursive:true});
    for (const name of RUNTIME) fs.copyFileSync(path.join(repoRoot, name), path.join(engineRoot, name));
    const cssPath = path.join(engineRoot, 'templates/personal.css');
    const css = fs.readFileSync(cssPath, 'utf8');
    const engine = { ...options, repoRoot:engineRoot };
    challenge('개인 CSS에 직접 추가한 색', css + '\n.notice { color:#cbbdab; }', cssPath, engine);
    challenge('CSS에서 허용 글자색을 카드 배경에 사용', css + '\n.notice { background:var(--personal-ink); }', cssPath, engine);
    fs.writeFileSync(cssPath, css);
    for (const [file, property] of [
      ['styles.css', 'background:#f6f6f4'],
      ['blocks.css', 'color:hotpink'],
      ['visual.css', 'background:var(--slide-text)']
    ]) {
      const shared = path.join(engineRoot, file);
      const original = fs.readFileSync(shared, 'utf8');
      challenge('공통 ' + file + '에서 개인 발표 색 우회', original + '\n.slide .md-heading {' + property + ';}', shared, engine);
      fs.writeFileSync(shared, original);
    }
    const app = path.join(engineRoot, 'app.js');
    challenge('JS가 런타임에 추가한 밝은 카드', fs.readFileSync(app, 'utf8') +
      "\nfunction styleCard(card) { card.style.backgroundColor = '#f6f6f4'; }", app, engine);
    return {passed:true, accepted:'역할 색 문서의 생성·검증', challenges:captures};
  } finally {
    fs.rmSync(directory, {recursive:true, force:true});
  }
}

module.exports = { checkPaletteLoop };
if (require.main === module) {
  try { process.stdout.write(JSON.stringify(checkPaletteLoop(), null, 2) + '\n'); }
  catch (error) { process.stderr.write(error.message + '\n'); process.exitCode = 1; }
}
