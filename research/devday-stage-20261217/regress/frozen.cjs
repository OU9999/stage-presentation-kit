'use strict';
// Recover the original experiment from Git, never by re-stamping the current checkout.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const root = path.resolve(__dirname, '../../..');
const commit = '32be63f093128f01a13e7cfadc15bee529d96d5d';
const qa = 'research/design-qa-20261216';
const name = process.argv[2];
assert(/^[a-z0-9][a-z0-9-]+$/.test(name || ''), 'node frozen.cjs <new-run-name>');
const base = path.join(root, 'output/stage-regress');
fs.mkdirSync(base, { recursive:true });
const dir = path.join(base, name);
fs.mkdirSync(dir);
const archive = execFileSync('git', ['archive', commit, qa, 'assets/photos', 'deck-model.js', 'lib',
  'examples/devday-markdown', 'tools/design-qa', 'scripts/design-qa.cjs', 'package.json', 'package-lock.json',
  'research/devday-graphics-20261215/silk.excalidraw', 'research/devday-2026-visual-20261216/specimens'],
  { cwd:root, maxBuffer:32*1024*1024 });
execFileSync('tar', ['-xf', '-'], { cwd:dir, input:archive });
process.chdir(dir);
for (const pkg of ['', 'tools/design-qa']) {
  const lock = path.join(pkg, 'package-lock.json');
  assert.equal(hash(lock), hash(path.join(root, lock)), '설치된 의존성의 잠금 파일을 확인하세요.');
  const local = path.join(root, pkg, 'node_modules');
  for (const [sub, data] of Object.entries(JSON.parse(fs.readFileSync(lock)).packages))
    if (sub) assert.equal(JSON.parse(fs.readFileSync(path.join(root, pkg, sub, 'package.json'))).version, data.version);
  fs.symlinkSync(local, path.join(pkg, 'node_modules'), 'dir');
}
const rules = path.join(qa, 'rules.sha256');
const files = fs.readFileSync(rules, 'utf8').trim().split('\n');
assert.equal(files.length, 63);
for (const line of files) {
  const [digest, file] = line.split('  ');
  assert.equal(hash(file), digest, file);
}
console.log(commit, files.length, 'frozen files verified');
const sandbox = process.platform === 'darwin' && fs.existsSync('/usr/bin/sandbox-exec');
const cmd = [process.execPath, path.join(qa, 'reproduce.cjs')];
// The unmodified archive already applies sandbox-exec to every child on macOS.
if (!sandbox) cmd.unshift('unshare', '--net', '--');
const log = execFileSync(cmd[0], cmd.slice(1), { cwd:dir, encoding:'utf8',
  stdio:['ignore','pipe','inherit'] });
fs.writeFileSync('reproduction.txt', log.replaceAll(dir + path.sep,''));
const output = 'output/design-qa/';
const read = file => JSON.parse(fs.readFileSync(output + file + '.json'));
const decks = [...read('reference'), read('holdout').a];
const experiments = ['base','fresh'].map(group => read('experiments/' + group + '/summary'));
const sum = (items, key) => items.reduce((n, item) => n + item[key], 0);
const summary = { commit, rules:hash(rules), frozen:files.length, browser:decks[0].browser,
  sandbox:sandbox ? 'sandbox-exec' : 'unshare --net', slides:sum(decks, 'slides'), screens:sum(decks,'screens'),
  states:sum(decks,'states'), findings:sum(decks,'findings'), controls:sum(experiments,'total'),
  passed:sum(experiments,'passed'), guards:read('guards').length,
  checksums:Object.fromEntries(['guards','reference','holdout','base','fresh'].map(id=>{
    const file = ['base','fresh'].includes(id) ? 'experiments/'+id+'/summary' : id;
    const measured = hash(output + file + '.json');
    return [id, { measured, sameAsArchive: measured === hash(qa+'/evidence/'+id+'.json') }];
  })) };
assert.deepEqual([summary.slides,summary.screens,summary.states,summary.findings,summary.controls,summary.passed,summary.guards],
  [104,416,201,0,24,24,18]);
fs.writeFileSync('frozen.json', JSON.stringify(summary,null,2)+'\n');
console.log(log, summary);
