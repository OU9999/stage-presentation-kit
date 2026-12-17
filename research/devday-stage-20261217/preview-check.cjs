'use strict';
// Exercise the delivered folder via file: so the local server cannot mask
// missing files, range failures or external dependencies.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL,fileURLToPath}=require('node:url');
const {chromium}=require('../../tools/design-qa/node_modules/playwright-core');
const {digest,hash}=require('../../tools/design-qa/source.cjs');
const dir=path.resolve(process.argv[2]||'output/wiki-order/preview/devday-stage');
async function check(){
  const b=await chromium.launch();
  const report={browser:b.version(),page:digest(dir+'/index.html'),links:0,chapters:0,checks:[],decks:[],network:[],errors:[]};
  try {
    const p=await b.newPage({viewport:{width:1280,height:720},offline:true,serviceWorkers:'block'});
    p.setDefaultTimeout(9000);
    p.on('pageerror',e=>report.errors.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))report.network.push(r.url());});
    const open=async name=>p.goto(pathToFileURL(path.join(dir,name)).href);
    await open('index.html');
    const ready=async t=>p.waitForFunction(t=>{
      const list=[...document.querySelectorAll('.figures video')];
      return list.length===2&&list.every(v=>!v.seeking&&v.readyState>=2&&v.seekable.end(0)===108&&Math.abs(v.currentTime-t)<.02)
        &&document.querySelector('#ref').naturalWidth>0;
    },t);
    await ready(2.6);
    const links=await p.locator('a[href]').evaluateAll(as=>as.map(a=>a.href).filter(h=>h.startsWith('file:')));
    for(const url of links){
      assert(fs.statSync(fileURLToPath(url)).isFile()); report.links++;
    }
    for (const width of [390,768,1280,1920]){
      await p.setViewportSize({width,height:width===390?844:Math.round(width*9/16)});
      await p.evaluate(()=>document.fonts.ready);
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
    }
    await p.setViewportSize({width:1280,height:720});
    const chapters=require('./report.json').timeline;
    assert.equal(await p.locator('nav button').count(),chapters.length);
    for(const [i,{start,line}] of chapters.entries()){
      await p.locator('nav button').nth(i).click();
      await ready(start);
      assert.equal(await p.locator('#line').innerText(),line);
      assert.equal(await p.locator('nav button').nth(i).getAttribute('aria-current'),'true');
      report.chapters++;
    }
    await p.locator('#home').click();
    await p.waitForFunction(()=>document.querySelector('#current video').currentTime>.8);
    await p.locator('#play').click();
    const times=await p.locator('.figures video').evaluateAll(m=>m.map(v=>v.currentTime));
    assert(Math.abs(times[0]-times[1])<.07);
    await p.locator('summary').click();
    for(const v of await p.locator('.clips video').all()){
      await v.evaluate(async v=>{await v.play();v.pause();});
    }
    for(const name of ['wiki','market','postcard']){
      await open('checks/'+name+'/index.html');
      const count=await p.locator('img').count();
      assert(count>0,name);
      assert(await p.evaluate(()=>[...document.images].every(im=>im.complete&&im.naturalWidth>0)));
      report.checks.push({name,count});
    }
    for (const [html,proof,n] of [['LLM-Wiki.html','./review/wiki-06',16],
        ['Saebom.html','./review/new-06',20],['Postcard.html','./review/card-02',20]]) {
      const stamp=require(proof+'/manifest.json');
      const file=path.join(dir,html);
      assert.equal(digest(file),stamp.presentation);
      const snapshots=[];
      for (const i of [1,n]){
        await p.goto('about:blank');
        await p.goto(pathToFileURL(file).href+'#custom/'+i+'/stage');
        await p.keyboard.press('f');
        await p.evaluate(async()=>{await document.fonts.ready;await Promise.allSettled(document.getAnimations().map(a=>a.finished));});
        await p.waitForFunction(()=>!document.getAnimations().length&&!document.querySelector('.scene[style*="will-change"]'));
        const sha=hash(await p.screenshot());
        assert.equal(sha,stamp.observations[i-1].sha256,html+' '+i);
        snapshots.push(sha);
      }
      report.decks.push({html,sha256:digest(file),snapshots});
    }
    assert.deepEqual(report.network,[]);assert.deepEqual(report.errors,[]);
    console.log(JSON.stringify(report,null,2));
  } finally{await b.close();}
}
check().catch(e=>{console.error(e);process.exitCode=1;});
