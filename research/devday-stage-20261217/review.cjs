'use strict';
// Two operations: save the actual screen set before review, then bind the
// independent, per-screen verdicts to exactly that set. No default verdict.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {createDraft} = require('../../scripts/design-review.cjs');
const {digest} = require('../../tools/design-qa/source.cjs');
const {run} = require('../../tools/design-qa/cli.cjs');
const {make} = require('../../examples/devday-markdown/2026/presenter/stage/build.cjs');
const root = path.resolve(__dirname,'../..');
process.chdir(root);
const [action,id,source,qa,deck] = process.argv.slice(2);
assert(/^[a-z0-9-]+$/.test(id) && source && qa && deck,'review.cjs capture|bind name slides.md qa deck.html');
const folder = path.join(path.relative(root,__dirname),'review',id);
const mode='presentation-stage-only',viewport={width:1280,height:720,devicePixelRatio:1};
const identity = file => ({path:file,sha256:digest(file)});
const load = name => JSON.parse(fs.readFileSync(name,'utf8'));
const save = (name,obj) => fs.writeFileSync(name,JSON.stringify(obj,null,2)+'\n',{flag:'wx'});
async function main() {
  const data = await run({source,style:'devday-2026',out:qa,check:true},make);
  assert.equal(data.findings.length,0);
  const draft = createDraft({repoRoot:root,source,mode,viewport});
  const manager='examples/devday-markdown/2026/presenter/';
  const extra = ['build.cjs','presenter.js','presenter.css','stage/build.cjs','stage/direction.js','stage/layout.css'].map(f=>manager+f);
  for (const name of ['devday.json','talk.json']) extra.push(path.join(path.dirname(source),name));
  const inputs={...draft.inputs,...data.inputs.code,...Object.fromEntries(extra.map(f=>[f,digest(f)])),
    'DESIGN.md':draft.design.sha256};
  const revision = draft.source.sha256;
  assert.equal(data.inputs.source,revision);
  const observations = data.shots.filter(s=>s.width===1280 && s.mode==='stage').map(s=>{
    assert.deepEqual([s.height,s.dpr,...s.stage],[720,1,0,0,1280,720]);
    return {index:s.n-1,revision,filename:s.image.name,sha256:s.image.sha256,viewport,
      stage:{width:s.stage[2],height:s.stage[3]}};
  });
  assert.equal(observations.length,draft.reviews.length);
  const manifest = {revision,captureMode:mode,hashes:inputs,observations,built:data.assets,
    presentation:digest(deck),report:digest(qa+'/report.json')};
  const file = folder+'/manifest.json';
  if(action==='capture') {
    fs.mkdirSync(path.dirname(folder),{recursive:true});
    fs.mkdirSync(folder);
    const from=qa+'/'+load(qa+'/manifest.json').frames;
    for (const o of observations) {
      fs.copyFileSync(from+'/'+o.filename,folder+'/'+o.filename);
      assert.equal(digest(folder+'/'+o.filename),o.sha256);
    }
    save(file,manifest);
    console.log('검토할 PNG',observations.length,folder);
    return;
  }
  assert.equal(action,'bind');
  assert.deepEqual(load(file),manifest,'관찰 뒤 입력이 달라졌습니다.');
  const evidence=observations.map(o=>{
    const item=identity(folder+'/'+o.filename);
    assert.equal(item.sha256,o.sha256);
    return {...item,slides:[o.index+1],mode,viewport};
  });
  const capture={designSha256:draft.design.sha256,manifest:identity(file),inputs,evidence};
  const records=[];
  for(const name of ['art','composition']){
    const answer=folder+'/'+name+'.json';
    const {reviewer,reviewedAt,reviews:raw,manifestSha256}=load(answer);
    assert.equal(manifestSha256,digest(file));
    assert.equal(raw.length,observations.length);
    const reviews=raw.map(({slide,status,reason,owner,nextAction},i)=>{
      assert.equal(slide,i+1);
      return {slide,status,reason,owner,nextAction,reviewer,reviewedAt,mode,viewport,evidence:[evidence[i].path]};
    });
    const record=folder+'/'+name+'.record.json';
    const value={...draft,inputs,recordAuthor:'root',reviewSource:identity(answer),reviews,capture};
    if(fs.existsSync(record))assert.deepEqual(load(record),JSON.parse(JSON.stringify(value)));
    else save(record,value);
    records.push(record);
  }
  execFileSync(process.execPath,['scripts/design-review.cjs','check','--require-approved','--source',source,
    '--record',records[0],'--second-record',records[1]],{stdio:'inherit'});
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
