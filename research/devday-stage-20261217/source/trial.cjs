'use strict';
// The key and input files are producer-only. Each viewer gets a separate draw.
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {execFileSync} = require('node:child_process');
const {createHash, randomBytes} = require('node:crypto');
const assert = require('node:assert/strict');
const {chromium} = require('../../../tools/design-qa/node_modules/playwright-core');
const cases = require('./cases.json');
const root = path.resolve(__dirname, '../../..');
const buildFile = 'examples/devday-markdown/2026/presenter/stage/build.cjs';
const {make} = require(path.join(root,buildFile));
const digest = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const poster = id => path.join(__dirname,'posters',id+'.png');
const ff = (...args) => execFileSync('ffmpeg',['-nostdin','-v','error',...args]);
const write = (f,v) => fs.writeFileSync(f, JSON.stringify(v,null,2)+'\n',{flag:'wx'});
function choose(seed) {
  let counter = 0;
  const random = n => createHash('sha256').update(seed+' '+counter++).digest().readUInt32BE() % n;
  function shuffled(array) {
    const pool = array.slice();
    return array.map(() => pool.splice(random(pool.length),1)[0]);
  }
  const ids = cases.map(c=>c.id);
  const control = '10_12';
  const rendered = shuffled(ids).slice(0,2);
  const cuts = [...ids,'3_11','9_11',control].map(id => ({
    id, origin: id===control ? 'fault' : rendered.includes(id) ? 'render' : 'source'
  }));
  let film, transitions;
  do {
    film = shuffled(cuts);
    transitions = film.slice(1).map(({origin},i) => film[i].origin+'→'+origin);
  } while (!['source→source','source→render','render→source'].every(t=>transitions.includes(t)));
  const left = shuffled(ids).slice(0,2);
  if (random(2)) left.push(control);
  const pairs = shuffled([...ids,control]).map(id=>({id,answer:left.includes(id) ? 'L' : 'R'}));
  return {seed,film,pairs};
}

async function render(folder) {
  const browser = await chromium.launch();
  const records = [];
  try {
    const p = await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1920,height:1080},deviceScaleFactor:1});
    const errors=[];
    p.on('request',r=>{if (/^https?:/.test(r.url())) errors.push(r.url());});
    p.on('pageerror',e=>errors.push(e.message));
    for (const {id,lines,accent} of cases) {
      const src=path.join(folder,id+'.md'), dest=path.join(folder,id), html=path.join(dest,'deck.html');
      fs.writeFileSync(src,'# '+lines[0]+'\n\n'+lines.slice(1).join('\\\n')+'\n');
      make(dest,src,{accent});
      await p.goto(pathToFileURL(html).href+'#custom/1/stage');
      await p.keyboard.press('f');
      const actual = await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.allSettled(document.getAnimations().map(a=>a.finished));
        return Array.from(document.querySelectorAll('article:not([hidden]) .poster .bill>div'),row=>{
          const r=document.createRange();
          r.selectNodeContents(row);
          const {x,y,width,height} = r.getBoundingClientRect();
          return {text:row.innerText.replace(/\s/g,''),x,y,width,height};
        });
      });
      assert.deepEqual(actual.map(r=>r.text), lines.map(l=>l.replace(/[\s*]/g,'')),id+' 문구 불일치');
      const png = path.join(dest,'poster.png');
      await p.screenshot({path:png});
      records.push({id,original:digest(poster(id)),md:digest(src),deck:digest(html),render:digest(png),actual});
    }
    assert.deepEqual(errors,[]);
    return {browser:browser.version(),records};
  } finally { await browser.close(); }
}

// Common 2s GOP for both the cut reel and the still test. Only the final PNGs
// from the second encode and the first MP4 are passed on to the reviewer.
function reel(files,out) {
  const args = files.flatMap(file=>['-i',file]);
  const scenes = files.map((_,i)=>'['+i+':v]scale=1280:720:flags=lanczos,setsar=1,format=yuv420p,'+
    'loop=loop=59:size=1:start=0,settb=1/30,setpts=N[s'+i+']');
  const join = files.map((_,i)=>'[s'+i+']').join('')+'concat=n='+files.length+':v=1:a=0,fps=30[out]';
  ff(...args,'-filter_complex',[...scenes,join].join(';'),'-map','[out]','-map_metadata','-1',
    '-an','-c:v','libx264','-crf','16','-g','60','-keyint_min','60','-sc_threshold','0','-movflags','+faststart',out);
  const frames=execFileSync('ffprobe',['-v','error','-show_entries','stream=nb_frames','-of','csv=p=0',out]);
  assert.equal(Number(frames),files.length*60);
}
function produce(folder,draw) {
  const viewer=path.join(folder,'viewer');
  const stills=path.join(viewer,'pairs');
  fs.mkdirSync(stills,{recursive:true});
  const get = (id,origin) => origin==='source' ? poster(id) : origin==='fault' ?
    path.join(folder,'fault.png') : path.join(folder,id,'poster.png');
  ff('-i',poster('10_12'),'-vf','crop=1920:760:0:0,pad=1920:1080:0:320:black,drawbox=x=400:y=635:w=1200:h=94:color=magenta:t=fill',
    '-frames:v','1',get(null,'fault'));
  const film=path.join(viewer,'film.mp4');
  reel(draw.film.map(c=>get(c.id,c.origin)),film);
  const all = draw.pairs.flatMap(({id,answer})=>['L','R'].map(side=>
    get(id, side!==answer ? 'source' : id==='10_12' ? 'fault':'render')));
  const compare=path.join(folder,'comparisons.mp4');
  reel(all,compare);
  ff('-i',compare,'-vf','select=eq(mod(n\\,60)\\,30)','-fps_mode','vfr',path.join(folder,'%02d.png'));
  for (let i=0; i<all.length; i++) {
    const png=path.join(folder,String(i+1).padStart(2,'0')+'.png');
    fs.renameSync(png,path.join(stills,(Math.floor(i/2)+1)+(i%2?'R':'L')+'.png'));
  }
  const media=Object.fromEntries(['film.mp4',...fs.readdirSync(stills).sort().map(f=>'pairs/'+f)]
    .map(f=>[f,digest(path.join(viewer,f))]));
  fs.copyFileSync(path.join(__dirname,'viewer.md'),path.join(viewer,'README.md'));
  return media;
}

(async()=>{
  const [name,seed=randomBytes(16).toString('hex')]=process.argv.slice(2);
  assert(/^[a-z][a-z0-9-]+$/.test(name||'') && /^[a-f0-9]{32}$/.test(seed),'trial.cjs 새이름 [32자리 seed]');
  const folder=path.join(root,'output/stage-source',name);
  assert(!fs.existsSync(folder),'새 이름을 사용하세요.');
  fs.mkdirSync(folder,{recursive:true});
  const draw=choose(seed);
  const inputs=[__filename,'cases.json','viewer.md','protocol.md','sessions.json',
    ...draw.film.map(row=>poster(row.id)),path.join(root,buildFile)];
  const hashes=Object.fromEntries(inputs.map(f=>{
    const full=path.resolve(__dirname,f); return [path.relative(root,full),digest(full)];
  }));
  const source=await render(folder);
  const media=produce(folder,draw);
  write(path.join(folder,'key.json'),{...draw,hashes,...source,media});
  console.log(path.relative(root,path.join(folder,'viewer')));
})().catch(e=>{console.error(e);process.exitCode=1;});
