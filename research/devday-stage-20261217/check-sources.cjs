'use strict';
// Preserve the original experiment, including the exact CSS/JS its tests read.
// Run it in an isolated checkout. The release is checked independently below.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {digest}=require('../../tools/design-qa/source.cjs');
const root=path.resolve(__dirname,'../..');
process.chdir(root);
const d=path.relative(root,__dirname),s=d+'/source',archive=d+'/notes/round-05';
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'devday-prior-'));
const load=f=>JSON.parse(fs.readFileSync(f,'utf8'));
function lines(file) {
  return fs.readFileSync(file,'utf8').trim().split('\n').map(l=>l.split('  '));
}
function copy(file,from=file){
  const out=path.join(temp,file);
  fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.copyFileSync(from,out);
}
try {
  for (const [hash,file] of lines(s+'/evidence.sha256')) {
    assert.equal(digest(file),hash,file);
    copy(file);
  }
  for (const [hash,file] of lines(d+'/freeze.sha256')) {
    const was=/^examples\/devday-markdown\/2026\/presenter\/stage\/(direction\.js|layout\.css)$/.test(file);
    copy(file,was?archive+'/'+path.basename(file):file);
    assert.equal(digest(path.join(temp,file)),hash,file);
  }
  fs.mkdirSync(path.join(temp,'tools/design-qa'),{recursive:true});
  fs.symlinkSync(path.join(root,'tools/design-qa/node_modules'),path.join(temp,'tools/design-qa/node_modules'),'dir');
  execFileSync(process.execPath,[s+'/verify.cjs'],{cwd:temp,stdio:'inherit'});
} finally {fs.rmSync(temp,{recursive:true,force:true});}

const current=load(d+'/source-current/observations.json');
const prior=load(s+'/roles-final/observations.json');
for (const [file,sha] of Object.entries(current.inputs))assert.equal(digest(file),sha,file);
const scenes=x=>[x.cover,...x.cases.flatMap(c=>[c.poster,c.mixed,c.paragraph])];
assert.equal(scenes(current).length,22);
for (const [i,entry] of scenes(current).entries()){
  const before=scenes(prior)[i];
  assert(entry.screen && entry.ink.sha256 && before.screen);
  assert.equal(entry.screen,before.screen);
  assert.equal(entry.ink.sha256,before.ink.sha256);
}
assert.deepEqual(current.horizontalBars,prior.horizontalBars);
assert.deepEqual(JSON.parse(execFileSync(process.execPath,[d+'/source-current/rows.cjs'],{encoding:'utf8'})),
  load(d+'/source-current/rows.json'));
if(process.argv[2]){
  const target=path.resolve(process.argv[2]);
  assert.deepEqual(load(target+'/observations.json'),current);
  for(const image of fs.readdirSync(s+'/roles-final').filter(x=>x.endsWith('.png'))){
    assert.equal(digest(path.join(target,image)),digest(s+'/roles-final/'+image),image);
  }
}
console.log('Current release · 22 full frames + crops and crossbar measurements match.');
