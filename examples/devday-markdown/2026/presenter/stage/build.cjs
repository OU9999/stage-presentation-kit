'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {parseArgs} = require('node:util');
const {make: base} = require('../../build.cjs');
const presenter = require('../build.cjs');
const read = file => fs.readFileSync(file, 'utf8');

// Three-line covers occupy the same four-row grid with a quiet final row.
// Keep the semantic cover in reading mode and the exact original Markdown.
function shortPoster(html) {
  let found = false;
  const result = html.replace(/<div class="scene cover"><header><h1>(.*?)<\/h1><p>(.*?)<\/p><\/header><\/div>/gs,
    (original,heading,body) => {
      const lines = [heading,...body.split('<br>')];
      if (lines.length !== 3) return original;
      found = true;
      const ink = lines.some(line=>line.includes('<strong>')) ? 'split' : 'solid';
      return '<div class="scene poster short-bill"><div class="bill '+ink+'">'+
        lines.map(line=>'<div>'+line+'</div>').join('')+'</div></div>';
    });
  if (!found) throw Error('세 행 표지는 제목과 강제 개행 한 번을 포함한 본문이 필요합니다.');
  return result;
}

// A layout and its guided version share every line of type and every drawing.
// Do not infer a topic, a quote's provenance, or a datum from its words.
function make(out, source, policy = {}, edition = 'stage') {
  if (!['stage','axis','cut'].includes(edition)) throw Error('조판 이름을 확인하세요.');
  const {poster,...settings} = policy;
  if (poster !== undefined && (!poster || poster.rows !== 3 || Object.keys(poster).length !== 1 ||
      settings.format === 'branches' || settings.lead === 'body')) throw Error('세 행 표지 설정을 확인하세요.');
  base(out, source, settings);
  if (policy.format === 'branches') return;
  const css = read(path.join(__dirname, 'layout.css'));
  const direction = read(path.join(__dirname, 'direction.js'));
  for (const name of ['index.html', 'deck.html']) {
    const file = path.join(out, name);
    const html = read(file).replace('<body data-edition=', '<body data-score="'+edition+'" data-edition=')
      .replace('</head>', () => '<style>'+css+'</style></head>')
      .replace('</body>', () => '<script>'+direction+'</script></body>');
    fs.writeFileSync(file, poster ? shortPoster(html) : html);
  }
}
function build(out, source, plan, edition = 'stage') {
  presenter.build(out, source, plan, (out, source, policy) => make(out, source, policy, edition));
}
if (require.main === module) {
  const {values} = parseArgs({options:{
    source:{type:'string'},out:{type:'string'},motion:{type:'string'},edition:{type:'string'},still:{type:'boolean'}
  }});
  if (!values.source || !values.out) throw Error('--source 원고.md --out 출력폴더 [--motion 진행.json] [--still]');
  const source = path.resolve(values.source), folder = path.dirname(source), out = path.resolve(values.out);
  const config = path.join(folder, 'devday.json');
  const motion = values.motion || path.join(folder, 'talk.json');
  if (values.still || (!values.motion && !fs.existsSync(motion)))
    make(out, source, fs.existsSync(config) ? JSON.parse(read(config)) : {}, values.edition);
  else build(out, source, motion, values.edition);
}
module.exports = {make,build};
