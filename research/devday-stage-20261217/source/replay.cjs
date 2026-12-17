'use strict';
// Rebuild the two anonymous folders from the archived film and the paired
// images' exact encoded frames. Do not use today's builder to replay old work.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const [round,name]=process.argv.slice(2);
assert(['diagnosis','second','contrast'].includes(round) && /^[a-z][a-z0-9-]+$/.test(name||''),'replay.cjs diagnosis|second|contrast 새이름');
const out=path.resolve(__dirname,'../../../output/stage-source',name);
assert(!fs.existsSync(out),'새 출력 이름을 쓰세요.');
for(const person of ['art','composition']){
  const file=ext=>path.join(__dirname,round,person+'-'+ext);
  const key=JSON.parse(fs.readFileSync(file('key.json')));
  const viewer=path.join(out,person,'viewer');
  fs.mkdirSync(path.join(viewer,'pairs'),{recursive:true});
  fs.copyFileSync(file('film.mp4'),path.join(viewer,'film.mp4'));
  fs.copyFileSync(path.join(__dirname,round==='diagnosis'?'viewer.md':round==='second'?'viewer2.md':'viewer3.md'),path.join(viewer,'README.md'));
  execFileSync('ffmpeg',['-v','error','-i',file('pairs.mp4'),'-vf','select=eq(mod(n\\,60)\\,30)','-fps_mode','vfr',path.join(viewer,'%02d.png')]);
  for(let i=0;i<2*key.pairs.length;i++){
    fs.renameSync(path.join(viewer,String(i+1).padStart(2,'0')+'.png'),
      path.join(viewer,'pairs',(Math.floor(i/2)+1)+(i%2?'R':'L')+'.png'));
  }
  for(const [f,sha] of Object.entries(key.media))assert.equal(hash(path.join(viewer,f)),sha,f);
  console.log(path.relative(process.cwd(),viewer),Object.keys(key.media).length+' hashes verified');
}
