'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { run } = require('../../../tools/design-qa/cli.cjs');
const { code, fingerprint } = require('../../../tools/design-qa/integrity.cjs');
const { digest, root } = require('../../../tools/design-qa/source.cjs');
const { controls } = require('./controls.cjs');
const { values:opt, positionals } = parseArgs({ allowPositionals:true, options:{
  list:{type:'boolean'}, stock:{type:'boolean'}, check:{type:'boolean'},
  source:{type:'string'}, lock:{type:'string'}, only:{type:'string'}
}});
const docs = 'examples/devday-markdown';
const base = 'research/design-qa-20261216';
const rules = base + '/rules.sha256';
const read = file => fs.readFileSync(file, 'utf8');
const sources = {};
const sizes = {
  'night-library':20, 'morning-bakery':12, rehearsal:10, xconverter:7, 'film-festival':7,
  garden:7, rain:7, lake:7, bay:7, holdout:20, 'llm-wiki':16
};
for (const name of Object.keys(sizes)) {
  const folder = name === 'holdout' ? base : fs.existsSync(docs+'/'+name+'/slides.md') ? docs :
    'research/devday-2026-visual-20261216/specimens';
  sources[name] = folder+'/'+name;
}
const renderer = docs+'/2026/'+(opt.stock ? 'build.cjs' : 'presenter/stage/build.cjs');

function hashes() {
  const paths = new Set([rules,'DESIGN.md','deck-model.js',renderer]);
  const append = (dir, recursive = false) => {
    for (const ent of fs.readdirSync(dir,{withFileTypes:true})) {
      const file = path.join(dir,ent.name);
      if (ent.isDirectory()) {
        if (recursive) append(file,true);
      } else if (ent.name !== 'README.md') paths.add(file);
    }
  };
  for (const line of read(rules).trim().split('\n')) paths.add(line.split('  ')[1]);
  for (const dir of ['lib','assets/photos',docs+'/2026/presenter']) append(dir,true);
  for (const dir of Object.values(sources)) append(dir);
  for (const file of fs.readdirSync(__dirname).filter(name=>name.endsWith('.cjs')))
    paths.add(path.relative(root,path.join(__dirname,file)));
  return [...paths].sort().map(file => digest(file)+'  '+file).join('\n')+'\n';
}

function verifyLock(inputs) {
  if (!opt.lock) return null;
  const frozen = new Set();
  for (const row of read(opt.lock).trim().split('\n')) {
    const pair = /^([a-f0-9]{64}) [ *](.+)$/.exec(row);
    assert(pair,'동결 형식 오류 '+row);
    const name = path.relative(root, pair[2]);
    assert.equal(digest(name),pair[1],name+' 변경됨');
    frozen.add(pair[1]+'  '+name);
  }
  for (const row of inputs.trim().split('\n')) assert(frozen.has(row),'동결 입력 누락 '+row);
  return digest(opt.lock);
}

async function observe(args, builder) {
  const options = { style:'devday-2026',...args };
  if (!opt.check) await run(options, builder);
  // Replay validates every saved PNG, its viewport and all measured values against the rebuilt HTML.
  const report = await run({...options,check:true},builder);
  assert.equal(report.visualApproval,false);
  assert.equal(report.offline,true);
  assert.equal(report.print.stages, report.scenes.length);
  assert.equal(report.print.controls,0);
  const result = {
    exit:code(report,true), revision:report.revision, report:digest(path.join(args.out,'report.json')),
    browser:report.browser, source:report.inputs.source, plan:report.inputs.plan,
    html:report.assets['deck.html'] || report.assets['Xconverter.html'],
    images:fingerprint([...report.shots,...report.states].map(s=>[s.image.name,s.image.sha256])),
    findings:report.findings
  };
  assert(result.html);
  return {report,result};
}

async function main() {
  const inputs = hashes();
  if (opt.list) return process.stdout.write(inputs);
  const [name] = positionals;
  assert(positionals.length === 1 && /^[a-z0-9][a-z0-9-]+$/.test(name),'node run.cjs <new-run-name>');
  const lock = verifyLock(inputs);
  const deckList = Object.entries(sources).map(([id,dir])=>[id,dir+'/slides.md',sizes[id]]);
  if (opt.source) {
    assert(lock && !opt.stock,'새 원고 검사는 동결한 새 렌더러에만 허용합니다.');
    const source = path.relative(root, opt.source);
    assert(!deckList.some(([,file])=>digest(file)===digest(source)),'기존 원고 재사용');
    assert(!read(opt.lock).includes(digest(source)),'동결 이전에 존재한 원고입니다.');
    deckList.push(['new',source,20]);
  }
  const out = path.join(root,'output/stage-regress',name);
  const tasks = deckList.filter(([id])=>!opt.only || opt.only===id);
  assert(tasks.length || opt.only==='controls','알 수 없는 검사 범위');
  const { make } = require(path.join(root,renderer));
  assert.equal(typeof make,'function');
  if (!opt.check) {
    fs.mkdirSync(path.dirname(out),{recursive:true});
    fs.mkdirSync(out);
    fs.writeFileSync(path.join(out,'inputs.sha256'),inputs);
  } else assert.equal(read(path.join(out,'inputs.sha256')),inputs,'현재 코드가 관측본과 다릅니다.');
  const decks = [];
  for (const [id,source,slides] of tasks) {
    const args = { source, out:path.join(out,'decks',id) };
    const {report:r,result} = await observe(args,make);
    assert.equal(r.scenes.length,slides);
    assert.equal(r.shots.length,slides*4);
    const extra = {};
    for (const { step } of r.states) {
      const kind = step.split('-')[0];
      extra[kind] = (extra[kind] || 0) + 1;
    }
    decks.push({id,path:source,slides,screens:r.shots.length,states:r.states.length,extra,
      print:r.print,checked:Object.values(r.counts).reduce((n,x)=>n+x.checked,0),...result});
    console.log(id,slides,r.shots.length,r.states.length,r.findings.length,'findings');
    for (const f of r.findings) console.log(' ',f.id,f.n,f.mode,f.width,f.step,f.actual,f.expected);
  }
  const trials = !opt.only || opt.only==='controls' ? await controls({ out,sources,make,observe,check:opt.check }) : [];
  const sum = field => decks.reduce((n,d)=>n+d[field],0);
  const totals = { slides:sum('slides'),screens:sum('screens'),states:sum('states'),checks:sum('checked'),
    findings:decks.reduce((n,d)=>n+d.findings.length,0),
    controls:trials.length, hits:trials.filter(t=>t.hit).length,
    missed:trials.filter(t=>!t.hit).length,
    normalAlerts:trials.filter(t=>t.results[0].exit!==0).length,
    repairedAlerts:trials.filter(t=>t.results[2].exit!==0).length,
    passed:trials.filter(t=>t.pass).length };
  if (!opt.only) {
    assert.equal(totals.screens,opt.source ? 560 : 480);
    assert.equal(totals.controls,24);
  }
  assert.equal(fingerprint(hashes()),fingerprint(inputs),'실측 진행 중 입력 변경');
  assert.equal(verifyLock(inputs),lock);
  for (const item of decks) {
    assert.equal(item.source,digest(item.path));
    const plan = path.join(path.dirname(item.path),'devday.json');
    assert.equal(item.plan, fs.existsSync(plan) ? digest(plan) : null);
  }
  const data = { renderer, lock, scope:opt.only || (opt.source ? 'final':'baseline'),
    inputs:digest(path.join(out,'inputs.sha256')),visualApproval:false,
    offline:true,boundary:process.platform==='darwin' ? 'sandbox-exec':'unshare --net',
    totals,decks,trials };
  const file = path.join(out,'summary.json');
  const json = JSON.stringify(data,null,2)+'\n';
  const overview = require('./overview.cjs')(data);
  if (opt.check) {
    assert.equal(fingerprint(json),fingerprint(read(file)),'관측 재검사 불일치');
    assert.equal(fingerprint(overview),fingerprint(read(path.join(out,'index.html'))),'목록 불일치');
  }
  else {
    fs.writeFileSync(file,json);
    fs.writeFileSync(path.join(out,'index.html'),overview);
  }
  console.log(name,totals);
  if (totals.findings || totals.passed!==totals.controls) process.exitCode = 1;
}
main().catch(e=>{console.error(e);process.exitCode=2;});
