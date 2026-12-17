'use strict';
// Rehearse the same talk in order. No change to the presenter or the speaker's source.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../../tools/design-qa/node_modules/playwright-core');
const cues = require('./cues.json');
const revision = '32be63f093128f01a13e7cfadc15bee529d96d5d';
const root = path.resolve(__dirname, '../..');
const folder = 'examples/devday-markdown';
const master = folder + '/llm-wiki/slides.md';
const sha = data => createHash('sha256').update(data).digest('hex');
const digest = file => sha(fs.readFileSync(file));
const fps = 30;
process.chdir(root);

function prepare(temp, baseline, edition) {
  // The pinned source is unpacked under output so Node finds the installed root modules.
  const stock = path.join(temp, 'source');
  fs.mkdirSync(stock);
  const blob = execFileSync('git', ['archive', revision, folder, 'lib', 'assets/photos',
    'deck-model.js', 'research/devday-graphics-20261215/silk.excalidraw',
    'research/devday-motion-review-20261216/report.json'], {maxBuffer:16*1024*1024});
  execFileSync('tar', ['-xf','-', '-C',stock], {input:blob});
  const base = baseline ? stock : root;
  const source = path.join(base, master);
  assert.equal(digest(source),digest(path.join(stock,master)), '원고가 바뀌면 같은 내용의 대조가 아닙니다.');
  const plan = path.join(base,folder,'llm-wiki/talk.json');
  const deck = path.join(temp,'deck');
  const renderer = edition ? '2026/presenter/stage/build.cjs' : '2026/presenter/build.cjs';
  require(path.join(base,folder,renderer)).build(deck,source,plan,edition);
  const file = path.join(deck,'deck.html');
  const still = require(path.join(stock,folder,'llm-wiki/review/report.json'));
  const motion = require(path.join(stock,'research/devday-motion-review-20261216/report.json'));
  assert.equal(still.revision, motion.baseline);
  if (baseline) assert.equal(digest(file), motion.files['output/wiki-order/preview/llm-wiki-motion/deck.html']);
  return {file,still,motion,source:digest(source),plan:digest(plan)};
}

async function run() {
  const [mode, name = mode, edition] = process.argv.slice(2);
  assert(['baseline','candidate'].includes(mode) && /^[a-z0-9][a-z0-9-]*$/.test(name) &&
    (mode === 'baseline' || name !== 'baseline'), '사용법: node rehearse.cjs baseline | candidate [round-01]');
  const baseline = mode === 'baseline';
  assert(!edition || !baseline && ['stage','axis','cut'].includes(edition));
  const dir = path.resolve('output/devday-2026-rehearsal');
  fs.mkdirSync(dir,{recursive:true});
  const dest = path.join(dir,name);
  assert(!fs.existsSync(dest), '이 이름의 관측이 이미 있습니다. 새 이름을 지정하세요. ' + name);
  const temp = fs.mkdtempSync(path.join(dir,'.render-'));
  try {
    const {file,still,motion,source,plan} = prepare(temp,baseline,edition);
    const results = path.join(temp,'record');
    fs.mkdirSync(results);
    const browser = await chromium.launch({args:['--disable-threaded-animation']});
    const report = {mode, edition, reference:revision, browser:browser.version(), width:1280,height:720,fps,
      source,plan,deck:digest(file),script:digest(__filename),cues:digest(path.join(__dirname,'cues.json')),timeline:[]};
    let frame = 0;
    try {
      const p = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1280,height:720},deviceScaleFactor:1});
      const errors = [];
      p.setDefaultTimeout(5000);
      p.on('pageerror',e => errors.push(e.message));
      p.on('request',r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
      await p.goto(pathToFileURL(file).href+'#custom/1/stage');
      await p.evaluate(async()=>{await document.fonts.ready;});
      await p.keyboard.press('f');
      assert.equal(await p.locator('article').count(),16);
      const frameName = () => path.join(temp,String(frame++).padStart(5,'0')+'.png');
      for (const [k,[n,step,seconds,line]] of cues.entries()) {
        if (k) await p.keyboard.press('ArrowRight');
        const count = cues.filter(row => row[0]===n).length;
        await p.waitForFunction(([n,label]) =>
          Number(document.querySelector('article:not([hidden])')?.dataset.number)===n &&
          document.querySelector('.cue-count')?.textContent===label,
          [n,count>1 ? step+' / '+count+' 단계' : '']);
        const end = await p.evaluate(async () => {
          const effects = document.getAnimations();
          for (const a of effects) { a.pause(); a.currentTime=0; }
          await Promise.all(effects.map(a => a.ready));
          return Math.max(0,...effects.map(a=>a.effect.getComputedTiming().endTime));
        });
        assert(Number.isFinite(end) && end<seconds*1000, n+'장 동작이 다음 입력까지 끝나지 않습니다.');
        const start = frame/fps;
        const samples = createHash('sha256');
        for (let i=0; i*1000/fps < end; i++) {
          await p.evaluate(async ms => {
            for (const a of document.getAnimations()) {
              if (a.effect.getComputedTiming().endTime<=ms) a.finish();
              else a.currentTime=ms;
            }
            await new Promise(requestAnimationFrame);
          },i*1000/fps);
          const bytes = await p.screenshot();
          samples.update(bytes);
          fs.writeFileSync(frameName(),bytes);
        }
        await p.evaluate(async()=> {
          for (const a of document.getAnimations()) a.finish();
          await new Promise(requestAnimationFrame);
        });
        await p.waitForFunction(()=>!document.getAnimations().length && !document.querySelector('.scene[style*="will-change"]'));
        const png = path.join(results,n+'-'+step+'.png');
        const image = sha(await p.screenshot({path:png}));
        const ref = still.shots.find(s=>s.width===1280 && s.n===n);
        const previous = step===count ? ref.image.sha256 : motion.images['1280-'+n+'-'+step];
        assert(previous);
        if (baseline) assert.equal(image,previous,n+'장 '+step+'단계 기준판과 다릅니다.');
        report.timeline.push({n,step,start,seconds,line,endMs:end,animation:end ? samples.digest('hex') : null,
          image,sameAsBaseline:image===previous});
        while (frame < (start+seconds)*fps) fs.linkSync(png,frameName());
      }
      assert(await p.locator('.next').isDisabled(), '마지막 장 뒤에 미확인 단계가 남았습니다.');
      assert.deepEqual(errors,[]);
    } finally { await browser.close(); }
    const video = path.join(results,'rehearsal.mp4');
    execFileSync('ffmpeg',['-v','error','-framerate',String(fps),'-i',path.join(temp,'%05d.png'),
      '-an','-c:v','libx264','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',video]);
    const frames = execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries',
      'stream=nb_frames','-of','csv=p=0',video],{encoding:'utf8'});
    assert.equal(Number(frames),frame);
    report.video={frames:frame,seconds:frame/fps,sha256:digest(video)};
    fs.writeFileSync(path.join(results,'report.json'),JSON.stringify(report,null,2)+'\n');
    fs.renameSync(results,dest);
    console.log(mode,report.timeline.length,'상태',frame,'프레임',frame/fps,'초',dest);
  } finally { fs.rmSync(temp,{recursive:true,force:true}); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
