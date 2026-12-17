'use strict';
// Build and inspect a previously unseen manuscript. Optional cues are only
// needed for the timed film. The navigation walk discovers its own stops.
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../../tools/design-qa/node_modules/playwright-core');
const {run}=require('../../tools/design-qa/cli.cjs');
const {digest,hash}=require('../../tools/design-qa/source.cjs');
const {build,make}=require('../../examples/devday-markdown/2026/presenter/stage/build.cjs');
const [source,out,timing]=process.argv.slice(2);
const load=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const fps=30;
async function main(){
  assert(source&&out,'node show.cjs slides.md 새출력폴더 [cues.json]');
  const folder=path.dirname(source), plan=path.join(folder,'talk.json');
  const config=path.join(folder,'devday.json');
  const cues=timing?load(timing):null;
  fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.mkdirSync(out);
  const policy=fs.existsSync(config)?load(config):{};
  const film=path.join(out,'film.mp4'), frames=fs.mkdtempSync(path.join(out,'.frames-'));
  const usePresenter=fs.existsSync(plan)&&policy.format!=='branches';
  if(usePresenter) build(out,source,plan);
  else make(out,source,policy);
  const file=path.join(out,policy.format==='branches'?'Xconverter.html':'deck.html');
  const qa=await run({style:'devday-2026',source,out:path.join(out,'qa')},make);
  if(qa.findings.length) throw Error('정적 관측을 확인하세요. '+out+'/qa/index.html');
  const result={source:digest(source),plan:usePresenter?digest(plan):null,deck:digest(file),
    static:qa.assets[path.basename(file)],qa:qa.revision,timing:timing?digest(timing):null,stops:[],errors:[],back:0,restore:0};
  const browser=await chromium.launch({args:['--disable-threaded-animation']});
  let frame=0;
  const sequence=()=>path.join(frames,String(frame++).padStart(5,'0')+'.png');
  try{
    const p=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,offline:true,serviceWorkers:'block'});
    result.browser=browser.version();
    p.setDefaultTimeout(5500);
    p.on('pageerror',e=>result.errors.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))result.errors.push(r.url());});
    const url=pathToFileURL(path.resolve(file)).href;
    await p.goto(url+'#custom/1/stage');
    await p.evaluate(async()=>{await document.fonts.ready;});
    await p.keyboard.press('f');
    const settle=async()=>{
      await p.evaluate(()=>document.getAnimations().forEach(a=>a.finish()));
      await p.waitForFunction(()=>!document.getAnimations().length&&!document.querySelector('.scene[style*="will-change"]'));
    };
    const state=()=>p.evaluate(()=>{
      const el=document.querySelector('article:not([hidden])');
      const [i=1,total=1]=(document.querySelector('.cue-count')?.textContent.match(/\d+/g)??[]).map(Number);
      return {n:Number(el.dataset.number),i,total,kind:el.dataset.kind};
    });
    const go=async key=>{
      const before=await state();
      await p.keyboard.press(key);
      await p.waitForFunction(prev=>{
        const n=Number(document.querySelector('article:not([hidden])').dataset.number);
        const i=parseInt(document.querySelector('.cue-count')?.textContent)||1;
        return n!==prev.n||i!==prev.i;
      },before);
    };
    const shots=qa.shots.filter(s=>s.width===1280);
    for(let j=0;j<shots.length*12;j++){
      if(j) await go('ArrowRight');
      const s=await state();
      if(cues) {
        const [n,i,seconds,line]=cues[j];
        assert.deepEqual([s.n,s.i],[n,i]);
        assert(Number.isInteger(seconds)&&seconds>0&&line);
        s.line=line;s.start=frame/fps;s.seconds=seconds;
        const end=await p.evaluate(async()=>{
          const a=document.getAnimations();
          for(const e of a){e.pause();e.currentTime=0;}
          await Promise.all(a.map(e=>e.ready));
          return Math.max(0,...a.map(e=>e.effect.getComputedTiming().endTime));
        });
        assert(end<seconds*1000);
        for(let k=0;k*1000/fps<end;k++){
          await p.evaluate(async ms=>{
            for(const a of document.getAnimations()){
              if(a.effect.getComputedTiming().endTime<=ms)a.finish();else a.currentTime=ms;
            }
            await new Promise(requestAnimationFrame);
          },k*1000/fps);
          await p.screenshot({path:sequence()});
        }
      }
      await settle();
      const png=path.join(out,s.n+'-'+s.i+'.png');
      s.image=hash(await p.screenshot({path:png}));
      if(s.i===s.total)assert.equal(s.image,shots.find(r=>r.n===s.n).image.sha256,'정지판과 불일치 '+s.n);
      if(s.kind==='code'&&s.total>1) {
        const pending=await p.locator('article:not([hidden]) code .reference').isVisible();
        if(await p.locator('article:not([hidden]) code .reference').count()) assert.equal(pending,s.i===s.total);
        await go('Shift+ArrowLeft');await settle();
        await go('ArrowRight');await settle();
        assert.equal(hash(await p.screenshot()),s.image,'답·질문으로 돌아오기');
        result.restore++;
      }
      if(cues)while(frame<(s.start+s.seconds)*fps)fs.linkSync(png,sequence());
      result.stops.push(s);
      if(await p.locator('.next').isDisabled())break;
    }
    assert.deepEqual(result.stops.filter(s=>s.i===s.total).map(s=>s.n),shots.map(s=>s.n));
    if(cues)assert.equal(cues.length,result.stops.length);
    for(const step of result.stops.slice(0,-1).reverse()){
      await go('ArrowLeft');await settle();
      assert.equal(hash(await p.screenshot()),step.image,'역방향 '+step.n+' '+step.i);result.back++;
    }
    assert.deepEqual(result.errors,[]);
    if(cues){
      execFileSync('ffmpeg',['-v','error','-framerate',String(fps),'-i',path.join(frames,'%05d.png'),
        '-an','-c:v','libx264','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',film]);
      result.film={frames:frame,seconds:frame/fps,sha256:digest(film)};
    }
    fs.writeFileSync(path.join(out,'show.json'),JSON.stringify(result,null,2)+'\n');
    console.log(shots.length,'장',result.stops.length,'단계',result.restore,'복귀',result.back,'역방향',result.film||'');
  }finally{await browser.close();fs.rmSync(frames,{recursive:true,force:true});}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
