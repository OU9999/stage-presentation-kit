'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { make } = require('../build.cjs');

function read(name) {
  return fs.readFileSync(name, 'utf8');
}
function validate(plan) {
  const roles = {
    advance: ['matrix', 'comparison', 'duo', 'graph', 'process', 'magnitude'],
    entrance: ['poster', 'statement', 'topics', 'comparison', 'magnitude', 'process'],
    explain: ['graph', 'code'],
  };
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) throw Error('동작 설정을 확인하세요.');
  for (const [key, value] of Object.entries(plan)) {
    if (!Object.hasOwn(roles, key) || !Array.isArray(value) ||
        value.some(item => !roles[key].includes(item)) || new Set(value).size !== value.length)
      throw Error('지원하지 않거나 중복된 동작 설정 ' + key);
  }
  const all = Object.values(plan).flat();
  if (new Set(all).size !== all.length) throw Error('한 자료에 두 진행 방식을 지정할 수 없습니다.');
  return { advance: [], entrance: [], explain: [], ...plan };
}
function build(out, source, motion, render = make) {
  const folder = path.dirname(source);
  const plan = validate(JSON.parse(read(motion || path.join(folder, 'motion.json'))));
  const config = path.join(folder, 'devday.json');
  const style = fs.existsSync(config) ? JSON.parse(read(config)) : {};
  if (style.format && style.format !== 'markdown') throw Error('일반 DevDay Markdown 원고가 필요합니다.');
  const css = read(path.join(__dirname, 'presenter.css'));
  const script = read(path.join(__dirname, 'presenter.js'));
  render(out, source, style);
  for (const name of ['index.html', 'deck.html']) {
    const file = path.join(out, name);
    const html = read(file);
    if (!html.includes('class="pagination"') || !html.includes('</head>') || !html.includes('</body>'))
      throw Error('기본 발표 HTML 구조가 달라졌습니다.');
    fs.writeFileSync(file, html
      .replace('</head>', () => '<style>' + css + '</style></head>')
      .replace('</body>', () => '<script type="application/json" id="presentation-plan">' +
        JSON.stringify(plan) + '</script><script>' + script + '</script></body>'));
  }
}
if (require.main === module) {
  const { values } = parseArgs({ options: { source:{type:'string'}, motion:{type:'string'}, out:{type:'string'} } });
  if (!values.source || !values.out) throw Error('--source 원고.md --out 출력폴더 [--motion 동작.json]');
  build(path.resolve(values.out), path.resolve(values.source), values.motion);
}
module.exports = { build, validate };
