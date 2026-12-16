'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {tmpdir}=require('node:os');
const {make}=require('../../examples/devday-markdown/2026/build.cjs');
const {renderDrawing}=require('../../examples/devday-markdown/devday.cjs');
const {createDraft}=require('../../scripts/design-review.cjs');
const root=path.resolve(__dirname,'../..');
process.chdir(root);
const src='examples/devday-markdown',study=path.relative(root,__dirname);
const decks={'xconverter':7,'night-library':20,'morning-bakery':12,'rehearsal':10,'film-festival':7};
const read=f=>fs.readFileSync(f,'utf8'),json=f=>JSON.parse(read(f));
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const identity=f=>({path:f,sha256:hash(f)});
const files=dir=>fs.readdirSync(dir).sort().filter(f=>fs.statSync(dir+'/'+f).isFile());
const hashes=paths=>Object.fromEntries(paths.map(f=>[f,hash(f)]));
const opts=process.argv.slice(2);
const save=opts.includes('--record');
const tech=opts.includes('--technical');
const mode='presentation-stage-only',viewport={width:1280,height:720,devicePixelRatio:1};
function checkFile(file,result){
  if(save)fs.writeFileSync(file,JSON.stringify(result,null,2)+'\n');
  else assert.deepEqual(json(file),result,'입력, 관측 또는 판정이 변경됨 '+file);
}
function audit(deck,count,temp,{folder=src+'/'+deck,observationOnly=false}={}){
  const base=study+'/'+deck,frames=base+'/frames',obsPath=frames+'/measurements.json';
  const source=folder+'/slides.md',plan=folder+'/devday.json';
  const observed=json(obsPath),out=path.join(temp,deck);
  const draft=createDraft({repoRoot:root,source,mode,viewport});
  assert.equal(draft.reviews.length,count);
  make(out,source,json(plan));
  assert.equal(observed.build,hash(out+'/index.html'));
  assert.equal(observed.offline,hash(out+(deck==='xconverter'?'/Xconverter.html':'/deck.html')));
  assert.equal(observed.source,hash(source));
  assert.equal(read(out+'/custom.md'),read(source));
  const exports=files(out);
  const built=Object.fromEntries(exports.map(file=>[file,hash(out+'/'+file)]));
  const drawings=exports.filter(f=>f.endsWith('.excalidraw'));
  for(const name of drawings){
    assert.deepEqual(Buffer.from(renderDrawing(fs.readFileSync(out+'/'+name))),fs.readFileSync(out+'/'+name.replace('.excalidraw','.svg')));
    const elements=json(out+'/'+name).elements;
    for(const e of elements.filter(e=>e.type==='arrow')){
      for(const end of ['startBinding','endBinding']){
        const node=elements.find(n=>n.id===e[end]?.elementId);
        assert.ok(node?.boundElements.some(b=>b.id===e.id),'끊어진 연결 '+e.id);
      }
    }
  }
  assert.equal(observed.shots.length,4*count);
  assert.equal(observed.runtime.markdown,count);
  assert.ok(observed.runtime.embedded&&observed.fonts.some(f=>f.isCustomFont&&f.familyName==='Pretendard Variable'));
  assert.deepEqual(observed.runtime.resources,[]);
  assert.equal(observed.links.length,count+drawings.length);
  assert.ok(observed.links.every(([name,inline])=>inline&&exports.includes(name)));
  assert.deepEqual(observed.print,{stages:count,buttons:0});
  assert.equal(+observed.proof.last,count);
  assert.deepEqual(observed.intro,[false,7]);
  assert.equal(observed.reduced.length,count);
  for(const state of observed.reduced)assert.deepEqual(state,[0,true]);
  const cues=observed.introFrames.map(({current})=>{assert.equal(current.length,1);return current[0].slice(0,3)});
  assert.deepEqual(cues,require('../../examples/devday-markdown/2026/faces.cjs').intro.map(x=>x.slice(0,3)));
  for(const [width,height,view] of [[1280,720,'stage'],[1920,1080,'stage'],[390,844,'read'],[1440,1000,'read']]){
    const shots=observed.shots.filter(o=>o.viewport.width===width);
    assert.equal(shots.length,count);
    shots.forEach((s,i)=>{
      assert.equal(s.index,i);
      assert.equal(s.revision,draft.source.sha256);
      assert.equal(s.view,view);
      assert.deepEqual(s.viewport,{width,height,devicePixelRatio:1});
      assert.ok(s.glyphs.length>0);
      assert.deepEqual(s.overflow,[]);
      assert.equal(s.doc[0],width);
      if(view==='stage')assert.deepEqual(s.stage,{width,height});
      const png=fs.readFileSync(frames+'/'+s.filename);
      assert.equal(png.readUInt32BE(16),width);
      assert.equal(png.readUInt32BE(20),height);
    });
    if(view==='stage'&&['night-library','morning-bakery'].includes(deck)){
      const groups=shots.filter(s=>s.surround.length);
      assert.equal(groups.length,2);
      assert.equal(groups[0].surround.length,6);
      assert.deepEqual(groups[0].surround,groups[1].surround);
    }
    if(view==='stage'&&observationOnly){
      // Check the actual word space on the third line of each English cover.
      const letters=shots[0].glyphs.flatMap(g=>g.lines);
      const pair={garden:'nt',rain:'nR',lake:'yT',bay:'tD'}[deck];
      const i=letters.findIndex((a,j)=>a.text===pair[0]&&letters[j+1]?.text===pair[1]);
      assert.ok(i>=0);
      const gap=letters[i+1].rect[0]-letters[i].rect[2];
      assert.ok(gap>width*.015&&gap<width*.04,'영문 표지의 단어 간격 '+gap);
    }
  }
  if(deck==='night-library'){
    assert.deepEqual(observed.phases.map(s=>[s.phase,s.visible]),[['axes',0],['before',3],['both',6]]);
    for(const p of observed.phases)assert.deepEqual(p.coords,observed.phases[0].coords);
    assert.equal(observed.shots[18].role,'action');
  }
  if(observationOnly||deck==='film-festival'){
    const roles=observed.shots.filter(s=>s.viewport.width===1280).map(s=>s.role);
    for(const role of ['poster','quote','metric','magnitude','process','action']){
      assert.ok(roles.includes(role),deck+'의 '+role+' 역할 누락');
    }
  }
  if(deck==='xconverter'){
    const original=read('research/xconverter-20261216/original.md');
    const prompts=[...original.matchAll(/^> (.+)$/gm)].map(m=>m[1]);
    assert.equal(drawings.length,2);
    assert.equal(observed.actions.length,10);
    for(const a of observed.actions){
      assert.equal(a.sent,prompts[a.number-6]);
      assert.equal(a.fallback,a.sent);
      assert.equal(a.success,'복사했어요');
      assert.equal(a.denial,'선택된 문장을 복사하세요');
    }
    assert.equal(observed.transition.length,6);
  }
  const customInputs=[plan,study+'/capture.mjs',study+'/playback.cjs',
    ...['','/2026','/fonts','/xconverter'].flatMap(dir=>files(src+dir)
      .filter(f=>/\.(cjs|js|css|html|woff2|txt|json)$/.test(f)).map(f=>src+dir+'/'+f))];
  const inputs={...draft.inputs,...hashes(customInputs),'DESIGN.md':hash('DESIGN.md')};
  const observations=observed.shots.filter(s=>s.viewport.width===1280)
    .map(({index,revision,filename,viewport,stage})=>({index,revision,filename,viewport,stage}));
  const manifest=frames+'/manifest.json';
  const proof=hashes([...files(frames).filter(f=>f.endsWith('.png')).map(f=>frames+'/'+f),obsPath,base+'/sequence.mp4']);
  checkFile(manifest,{revision:draft.source.sha256,captureMode:mode,observations,hashes:inputs,built,proof});
  console.log(deck,count+'장',observed.shots.length+'개 화면',drawings.length+'개 도식 OK');
  if(tech||observationOnly)return;
  const evidence=observations.map(o=>({...identity(frames+'/'+o.filename),slides:[o.index+1],mode,viewport}));
  const capture={designSha256:draft.design.sha256,manifest:identity(manifest),inputs,evidence,
    supportingEvidence:[obsPath,base+'/sequence.mp4'].map(identity)};
  const records=[];
  for(const [lens,reviewer] of [['art-direction','deck-eye-ou'],['composition','/root/structure']]){
    const answer=study+'/review/'+lens+'-final.json',form=json(answer);
    assert.ok(form.playback&&form[deck].length===count);
    const reviews=form[deck].map(({slide,status,reason},i)=>{
      assert.equal(slide,i+1);assert.ok(reason&&['approved','needs-changes'].includes(status));
      return {slide,status,reason,reviewer,reviewedAt:'2026-12-16',mode,viewport,evidence:[evidence[i].path]};
    });
    const dest=base+'/'+lens+'.json';
    checkFile(dest,{...draft,inputs,recordAuthor:'root',reviewSource:identity(answer),reviews,capture});
    records.push(dest);
  }
  execFileSync(process.execPath,['scripts/design-review.cjs','check','--require-approved','--source',source,'--record',records[0],'--second-record',records[1]],{stdio:'inherit'});
}
const tmp=fs.mkdtempSync(path.join(tmpdir(),'devday-replay-'));
try{
  for(const line of read(study+'/rules-before-transfer.sha256').trim().split('\n')){
    const [sum,file]=line.split('  ');assert.equal(hash(file),sum,'새 원고 검증 이후 공통 규칙이 변경됨');
  }
  for(const [name,count] of Object.entries(decks))audit(name,count,tmp);
  for(const name of ['garden','rain','lake','bay']){
    audit(name,7,tmp,{folder:study+'/specimens/'+name,observationOnly:true});
  }
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
