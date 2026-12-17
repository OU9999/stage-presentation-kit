'use strict';
// Re-run the already exposed typography samples as production Markdown.
// A word in a screenshot is never treated as a product font instruction.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {pathToFileURL} = require('node:url');
const {chromium} = require('../../../tools/design-qa/node_modules/playwright-core');
const {PNG} = require('../../../tools/design-qa/node_modules/pngjs');
const cases = require('./letters.json').filter(c=>['body','ui','terminal'].includes(c.role));
const root = path.resolve(__dirname,'../../..');
const stage = path.join(root,'examples/devday-markdown/2026/presenter/stage');
const {make} = require(path.join(stage,'build.cjs'));
const hash = f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const name = process.argv[2];
assert(/^[a-z][a-z0-9-]+$/.test(name||''),'contexts.cjs 새이름');
const folder = path.join(root,'output/stage-source',name);
const target = (...f)=>path.join(folder,...f);
const image = f=>target('roles',f);
const ff = (...args)=>execFileSync('ffmpeg',['-nostdin','-v','error',...args]);
assert(!fs.existsSync(folder),'새 출력 이름을 쓰세요.');
fs.mkdirSync(image(''),{recursive:true});

// Measurements on exposed regression samples, never used by production.
function horizontalBars(variant) {
  const {data,width,height}=PNG.sync.read(fs.readFileSync(image('cover-'+variant+'.png')));
  assert.deepEqual([width,height],[1280,720]);
  const red=(x,y)=>data[4*(x+width*y)]>=128;
  const rows=Array.from({length:24},(_,i)=>i+245);
  const bands=[518,541].map(x=>rows.filter(y=>red(x,y)));
  const widths=rows.map(y=>Array.from({length:24},(_,x)=>red(x+518,y)).filter(v=>!v).length);
  return {bands,minimumMissingColumns:Math.min(...widths),continuousRows:rows.filter((_,i)=>!widths[i])};
}

function columns(file) {
  const {data,width,height}=PNG.sync.read(fs.readFileSync(file));
  const values=Array.from({length:width},(_,x)=>{
    let peak=0;
    for(let y=0;y<height;y++)peak=Math.max(peak,Math.abs(data[4*(x+width*y)+1]-data[1]));
    return peak;
  });
  const threshold=Math.max(...values)/2;
  const runs=[];
  for(let x=0;x<width;x++)if(values[x]>threshold){
    if(runs.length && runs.at(-1)[1]===x-1)runs.at(-1)[1]=x;
    else runs.push([x,x]);
  }
  return runs;
}

// Keep native pixel sizes. Crop to the ink with a black border. No stretching,
// thresholding, changes to kerning or line-height in the delivered image.
function crop(file,range,out) {
  const {data,width,height}=PNG.sync.read(fs.readFileSync(file));
  const [left,top,w,h]=range;
  let x0=width, x1=-1, y0=height, y1=-1;
  for(let y=top;y<top+h;y++)for(let x=left;x<left+w;x++) {
    const p=4*(x+width*y);
    if(Math.max(...data.subarray(p,p+3))<116)continue;
    x0=Math.min(x0,x);x1=Math.max(x1,x);
    y0=Math.min(y0,y);y1=Math.max(y1,y);
  }
  assert(x0<=x1&&y0<=y1&&x0>left&&x1<left+w-1&&y0>top&&y1<top+h-1,file+' ink touches crop '+[x0,y0,x1,y1]);
  const rect=[x1-x0+17,y1-y0+17,x0-8,y0-8];
  ff('-i',file,'-vf','crop='+rect.join(':'),'-frames:v','1',out);
  return {bounds:[x0,y0,x1,y1],sha256:hash(out)};
}

(async()=>{
  const browser=await chromium.launch();
  const report={browser:browser.version(),viewport:[1920,1080],dpr:1,inputs:{},cases:[]};
  for(const file of [__filename,path.join(__dirname,'letters.json'),path.join(__dirname,'fresh.json'),
    path.join(__dirname,'second','art-pairs.mp4'),path.join(__dirname,'second','art-key.json'),
    ...['build.cjs','layout.css','direction.js','../../build.cjs','../../style.css','../../latin.css'].map(f=>path.join(stage,f))]){
    report.inputs[path.relative(root,file)]=hash(file);
  }
  try {
    const page=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1920,height:1080},deviceScaleFactor:1});
    const errors=[];
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
    page.on('pageerror',e=>errors.push(e.message));
    async function render({id,label},role,md,policy){
      const stem=id+'-'+role,dir=target(stem),source=target(stem+'.md');
      const html=path.join(dir,'deck.html'),png=path.join(dir,'full.png');
      fs.writeFileSync(source,md);
      make(dir,source,policy);
      await page.goto(pathToFileURL(html).href+'#custom/1/stage');
      await page.keyboard.press('f');
      await page.evaluate(async()=>{
        await document.fonts.ready;
        await Promise.allSettled(document.getAnimations().map(a=>a.finished));
      });
      const result=await page.evaluate(({role})=>{
        const container=document.querySelector('article:not([hidden]) .scene');
        const row=container.querySelector(role==='paragraph'?'p':role==='cover'?'.bill > div:nth-child(2)':'.bill > div');
        const selectors='.hook,.leg,[data-join]';
        const style=getComputedStyle(row);
        return {kind:container.className,content:row.textContent,
          latin:!!container.querySelector('.bill.latin'),
          joins:[...row.querySelectorAll('[data-join]')].map(f=>f.dataset.join),
          legs:row.querySelectorAll('.leg').length,
          allMarkers:document.querySelectorAll(selectors).length,
          inReading:document.querySelectorAll('.reading :is(.hook,.leg,[data-join])').length,
          font:[style.fontFamily,style.fontSize,style.fontWeight,style.fontFeatureSettings]};
      },{role});
      assert.equal(result.content,label);
      assert.equal(result.inReading,0);
      const display=['poster','cover'].includes(role);
      assert.equal(result.latin,display);
      if(display) {
        assert.deepEqual(result.joins,Array.from(label.matchAll(/f([itl])/g),m=>m[1]));
        assert.equal(result.legs,(label.match(/R/g)||[]).length);
      } else assert.equal(result.allMarkers,0);
      await page.screenshot({path:png});
      if(role==='cover'){
        ff('-i',png,'-vf','scale=1280:720:flags=lanczos,setsar=1,format=yuv420p,'+
           'loop=loop=59:size=1:start=0,settb=1/30,setpts=N,fps=30','-an','-c:v','libx264',
           '-crf','16','-g','60','-keyint_min','60','-sc_threshold','0',target('cover.mp4'));
        ff('-i',target('cover.mp4'),'-vf','select=eq(n\\,30)','-frames:v','1',image('cover-after.png'));
      }
      const range=role==='paragraph'?[0,0,1920,1080]:role==='cover'?[0,293,1920,242]:[0,0,1920,294];
      let clip=range;
      if(role==='paragraph'){
        const rect=await page.locator('.scene p').first().boundingBox();
        clip=[0,Math.floor(rect.y),1920,Math.ceil(rect.height)];
      }
      const ink=crop(png,clip,image(stem+'.png'));
      return {...result,md:hash(source),deck:hash(html),screen:hash(png),ink};
    }
    for(const row of cases){
      const {id,label,role,rect}=row;
      const file=path.join(__dirname,'letters',id+'.png');
      ff('-i',file,'-vf','format=rgb24,crop='+[rect[2],rect[3],rect[0],rect[1]].join(':'),'-frames:v','1',image(id+'-source.png'));
      const data={id,label,sourceRole:role,source:hash(file)};
      for(const [kind,text,policy] of [
        ['poster','# '+label+'\n\n**A**\\\nB\\\nC\n',{accent:'blue'}],
        ['mixed','# '+label+'\n\n**가**\\\n나\\\n다\n',{accent:'blue'}],
        ['paragraph','# 자료\n\n'+label+'\n',{lead:'body'}]
      ])data[kind]=await render(row,kind,text,policy);
      data.columns=Object.fromEntries(['source','poster','mixed','paragraph'].map(key=>[key,columns(image(id+'-'+key+'.png'))]));
      report.cases.push(data);
    }
    report.cover=await render({id:'6_11',label:'Has Left'},'cover',
      '# *Codex*\n\nHas Left\\\n*The Laptop*\n',{accent:'orange',poster:{rows:3}});
    const art=path.join(__dirname,'second','art-pairs.mp4');
    // Keep the original pair's encoded center frames for before + source.
    assert.deepEqual(require('./second/art-key.json').pairs[5],{id:'6_11',answer:'L'});
    for(const [origin,n] of [['before',630],['source',690]])
      ff('-i',art,'-vf','select=eq(n\\,'+n+')','-frames:v','1',image('cover-'+origin+'.png'));
    report.horizontalBars=Object.fromEntries(['source','before','after'].map(key=>[key,horizontalBars(key)]));
    assert.deepEqual(errors,[]);
    fs.writeFileSync(image('observations.json'),JSON.stringify(report,null,2)+'\n');
    console.log(report.cases.length+' three-role samples and 1 full poster checked.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
