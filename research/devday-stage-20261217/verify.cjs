'use strict';
// Fast evidence audit. Does not manufacture approvals, run live input timing
// again, or turn a single browser observation into a claim about audiences.
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const {digest}=require('../../tools/design-qa/source.cjs');
const {build}=require('../../examples/devday-markdown/2026/presenter/stage/build.cjs');
const root=path.resolve(__dirname,'../..');
process.chdir(root);
const d=path.relative(root,__dirname);
const file=name=>path.join(d,name);
const data=name=>JSON.parse(fs.readFileSync(file(name),'utf8'));
const run=(script,...args)=>execFileSync(process.execPath,[script,...args],{stdio:'inherit'});
function check(name,lines){
  const rows=fs.readFileSync(file(name),'utf8').trim().split('\n');
  if(name.endsWith('.txt'))rows.shift();
  assert.equal(rows.length,lines);
  for(const row of rows){
    const [sha,f]=row.split('  ');
    assert.equal(digest(f),sha,f);
  }
}
check('polish.sha256',146);check('transfer.txt',6);check('card.txt',6);
run(file('check-sources.cjs'));
const deck=file('release/LLM-Wiki.html');
const rehearsal=data('report.json');
assert.equal(digest(deck),rehearsal.deck);
assert.equal(digest(file('rehearsal.mp4')),rehearsal.video.sha256);
assert.equal(rehearsal.video.frames,3240);
assert.equal(rehearsal.timeline.length,20);
assert.equal(rehearsal.script,digest('research/devday-2026-rehearsal-20261217/rehearse.cjs'));
run(file('practice-check.cjs'),deck,file('review/wiki-06/manifest.json'),file('report.json'));
const live=data('practice-final.json');
assert.deepEqual(live.network,[]); assert.deepEqual(live.errors,[]);assert.equal(live.print.pages,16);
const presenter=data('presenter.json');
assert.deepEqual([presenter.identical,presenter.reverse,presenter.restore,presenter.reduced],[64,38,16,16]);
for(const [f,h] of Object.entries(presenter.files))if(!f.startsWith('output/'))assert.equal(digest(f),h,f);
assert.equal(presenter.files['output/wiki-order/preview/wiki-stage/deck.html'],rehearsal.deck);
const frozen=data('regress/frozen.json');
assert.deepEqual([frozen.frozen,frozen.slides,frozen.screens,frozen.passed,frozen.findings],[63,104,416,24,0]);
const release=data('regress/release.json'),market=data('regress/market.json');
for(const group of [release,market]){
  assert(group.offline);assert.equal(group.lock,digest(file('polish.sha256')));
  assert.equal(group.totals.findings,0);
  for(const record of group.decks){
    assert.equal(digest(record.path),record.source);
    assert.equal(record.screens,record.slides*4);
    assert.deepEqual(record.print,{stages:record.slides,controls:0});
    assert.equal(record.extra.reduced,record.slides);
    assert.deepEqual(record.findings,[]);
  }
}
assert.equal(new Set([...release.decks,...market.decks].map(x=>x.source)).size,13);
assert.deepEqual([release.totals.slides,release.totals.screens,market.totals.screens],[140,560,80]);
assert.equal(release.decks.at(-1).source,digest(file('card/slides.md')));
assert.equal(market.decks.at(-1).source,digest(file('new/slides.md')));
assert.equal(release.trials.length,24);
for(const trial of release.trials)assert(trial.pass && trial.hit && trial.changed && trial.restored);
const visual=data('controls.json'), letters=data('type-controls.json'), phrases=data('phrases.json');
for(const [name,value] of [['controls',visual],['type-controls',letters],['phrases',phrases]])
  assert.equal(value.script,digest(file(name+'.cjs')));
assert.equal(visual.html,rehearsal.deck);
assert.deepEqual(visual.errors,[]);
assert.equal(visual.rows.length,39);
for (const row of visual.rows)assert.deepEqual(row.found,row.phase==='fault'?[row.id]:[]);
assert.equal(letters.results.length,18);
for (const row of letters.results)assert.equal(row.detected,row.phase==='fault');
assert.equal(phrases.reports.length,8);
assert.equal(phrases.reports.filter(r=>r.fault).length,4);
for(const row of phrases.reports.filter(r=>r.fault)){
  assert(!row.normal.broken&&row.fault.broken);
  assert.deepEqual(row.repair,row.normal);
}
const setup=[
  ['wiki-06','examples/devday-markdown/llm-wiki','LLM-Wiki',16],
  ['new-06',file('new'),'Saebom',20],
  ['card-02',file('card'),'Postcard',20]
];
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'devday-rebuild-'));
try {
  for(const [id,src,name,count] of setup){
    const dir=file('review/'+id),source=src+'/slides.md',manifest=data('review/'+id+'/manifest.json');
    assert.equal(digest(source),manifest.revision);
    assert.equal(manifest.observations.length,count);
    for(const frame of manifest.observations)assert.equal(digest(dir+'/'+frame.filename),frame.sha256);
    const target=path.join(tmp,name);
    build(target,path.resolve(source),path.resolve(src,'talk.json'));
    assert.equal(digest(path.join(target,'deck.html')),manifest.presentation);
    assert.equal(digest(file('release/'+name+'.html')),manifest.presentation);
    if(count===20){
      const folder=path.basename(src),show=data(folder+'/show.json'),qa=data(folder+'/qa/observed.json');
      assert.equal(show.deck,manifest.presentation);
      assert.equal(show.source,manifest.revision);
      assert.equal(digest(file(folder+'/film.mp4')),show.film.sha256);
      assert.deepEqual([show.stops.length,show.back,show.restore],[24,23,2]);
      assert.deepEqual(show.errors,[]);
      for(const kind of ['magnitude','trend','share','graph','process','code','matrix'])
        assert(show.stops.some(s=>s.kind===kind),kind);
      for(const step of show.stops.filter(s=>s.i===s.total))
        assert.equal(step.image,manifest.observations[step.n-1].sha256);
      assert.equal(qa.inputs.deck,show.deck);
      assert.equal(qa.inputs.show,digest(file(folder+'/show.json')));
      assert.deepEqual(qa.errors,[]);
      assert.equal(qa.inputs.freezeList,release.lock);
      for(const item of fs.readdirSync(target).filter(x=>x.endsWith('.excalidraw')))
        assert.equal(digest(path.join(target,item)),digest(file(folder+'/'+item)));
    }
    for (const role of ['art','composition']){
      const answer=dir+'/'+role+'.json',record=dir+'/'+role+'.record.json';
      assert.equal(JSON.parse(fs.readFileSync(answer)).manifestSha256,digest(dir+'/manifest.json'));
      assert.equal(JSON.parse(fs.readFileSync(record)).reviewSource.sha256,digest(answer));
    }
    run('scripts/design-review.cjs','check','--require-approved','--source',source,
      '--record',dir+'/art.record.json','--second-record',dir+'/composition.record.json');
  }
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
const portal=data('preview-check.json');
assert.equal(portal.chapters,20);assert.equal(portal.decks.length,3);
assert.deepEqual(portal.network,[]);assert.deepEqual(portal.errors,[]);
for(const item of portal.decks)assert.equal(item.sha256,digest(file('release/'+item.html)));
console.log('160 slides · 640 screens · 284 additional states · 56 reviewed stills at 1280 × 720');
