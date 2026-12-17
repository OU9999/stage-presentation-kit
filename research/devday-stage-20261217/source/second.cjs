'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {execFileSync} = require('node:child_process');
const {createHash,randomBytes} = require('node:crypto');
const assert = require('node:assert/strict');
const {chromium} = require('../../../tools/design-qa/node_modules/playwright-core');
const cases = require('./fresh.json');
const root = path.resolve(__dirname, '../../..');
const builder = path.join(root,'examples/devday-markdown/2026/presenter/stage/build.cjs');
const {make} = require(builder);
const hash = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const ff=(...args)=>execFileSync('ffmpeg',['-nostdin','-v','error',...args],{maxBuffer:8*1024*1024});
const [name,seed=randomBytes(16).toString('hex')]=process.argv.slice(2);
assert(/^[a-z][a-z0-9-]+$/.test(name||'') && /^[a-f0-9]{32}$/.test(seed),'second.cjs 새이름 [32자리 seed]');
const folder=path.join(root,'output/stage-source',name);
const target=(...f)=>path.join(folder,...f);
const frame=id=>path.join(__dirname,'fresh',id+'.png');
let cursor=0;
function shuffle(list){
  const pool=list.slice();
  return list.map(()=>{
    const n=createHash('sha256').update(seed+' '+cursor++).digest().readUInt32BE();
    return pool.splice(n%pool.length,1)[0];
  });
}
function order(){
  const ids=cases.filter(c=>c.role==='title').map(c=>c.id);
  const control=cases.find(c=>c.role==='control').id;
  const render=shuffle(ids).slice(0,2);
  const items=cases.filter(c=>c.role!=='poster').map(({id})=>({
    id, origin:id===control?'fault':render.includes(id)?'render':'source'
  }));
  let film,kinds;
  do {
    film=shuffle(items);
    kinds=film.map(c=>c.origin).join(',');
  }while(!['source,source','source,render','render,source'].every(t=>kinds.includes(t)));
  const left=shuffle(ids).slice(0,2);
  const one=()=>shuffle(['L','R'])[0];
  const pairs=shuffle([...ids,control]).map(id=>({id,answer:id===control?one():left.includes(id)?'L':'R'}));
  pairs.push({id:cases.find(c=>c.role==='poster').id,answer:one()});
  return {seed,film,pairs,control};
}

// Match visible ink height with a single uniform scale on both surfaces.
function fragment(png,window,out) {
  const [x,y,w,h]=window;
  const raw=ff('-i',png,'-vf',`format=rgb24,crop=${w}:${h}:${x}:${y}`,'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','pipe:1');
  assert.equal(raw.length,w*h*3);
  let x0=w,y0=h,x1=-1,y1=-1;
  for(let index=0;index<w*h;index++){
    const offset=index*3;
    if(Math.min(raw[offset],raw[offset+1],raw[offset+2])<116) continue;
    const dx=index%w,dy=Math.floor(index/w);
    x0=Math.min(x0,dx); x1=Math.max(x1,dx); y0=Math.min(y0,dy); y1=Math.max(y1,dy);
  }
  const width=x1-x0+1,height=y1-y0+1;
  assert(x0>0&&x1<w-1&&y0>0&&y1<h-1&&width>0&&height>0,png+' invalid crop');
  const rect=[width,height,x+x0,y+y0];
  ff('-i',png,'-vf','format=rgb24,crop='+rect.join(':')+',scale=-1:36:flags=lanczos,pad=640:360:(ow-iw)/2:(oh-ih)/2:black',
     '-frames:v','1',out);
  return rect;
}
async function render(){
  const browser=await chromium.launch();
  const records=[];
  try {
    const p=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1920,height:1080},deviceScaleFactor:1});
    const errors=[];
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
    p.on('pageerror',e=>errors.push(e.message));
    for (const {id,role,lines,label,window} of cases) {
      const r={id,role,source:hash(frame(id))};
      records.push(r);
      if(window)r.sourceInk=fragment(frame(id),window,target(id+'-source.png'));
      if(role==='original')continue;
      if(role==='control'){
        ff('-i',target(id+'-source.png'),'-vf','drawbox=x=204:y=169:w=223:h=14:color=magenta:t=fill',
          '-frames:v','1',target(id+'-render.png'));
        continue;
      }
      const source=target(id+'.md'),dir=target(id);
      const content=lines||[label,'**A**','B','C'];
      fs.writeFileSync(source,'# '+content[0]+'\n\n'+content.slice(1).join('\\\n')+'\n');
      make(dir,source,role==='poster'?{accent:'orange',poster:{rows:3}}:{accent:'blue'});
      const html=path.join(dir,'deck.html');
      await p.goto(pathToFileURL(html).href+'#custom/1/stage');
      await p.keyboard.press('f');
      await p.evaluate(async()=>{
        await document.fonts.ready;
        await Promise.allSettled(document.getAnimations().map(a=>a.finished));
      });
      const rows=await p.locator('article:not([hidden]) .poster .bill>div').allTextContents();
      assert.deepEqual(rows.map(row=>row.replace(/\s/g,'')),content.map(row=>row.replace(/[\s*]/g,'')));
      const png=target(id,'poster.png');
      await p.screenshot({path:png});
      r.md=hash(source); r.deck=hash(html); r.render=hash(png);
      if(window)r.renderInk=fragment(png,[0,0,1920,320],target(id+'-render.png'));
    }
    assert.deepEqual(errors,[]);
    return {browser:browser.version(),records};
  }finally{await browser.close();}
}
function encode(draw){
  const result=target('viewer');
  const full=draw.pairs.at(-1).id;
  const input=(id,source)=>id===full ? (source?frame(id):target(id,'poster.png')) : target(id+(source?'-source.png':'-render.png'));
  function movie(images,out){
    const params=images.flatMap(f=>['-i',f]);
    const frames=images.map((_,i)=>'['+i+':v]scale=1280:720:flags=lanczos,setsar=1,format=yuv420p,'+
      'loop=loop=59:size=1:start=0,settb=1/30,setpts=N[s'+i+']');
    const join=images.map((_,i)=>'[s'+i+']').join('')+'concat=n='+images.length+':v=1:a=0,fps=30[out]';
    ff(...params,'-filter_complex',[...frames,join].join(';'),'-map','[out]','-map_metadata','-1',
       '-an','-c:v','libx264','-crf','16','-g','60','-keyint_min','60','-sc_threshold','0','-movflags','+faststart',out);
    const count=execFileSync('ffprobe',['-v','error','-show_entries','stream=nb_frames','-of','csv=p=0',out]);
    assert.equal(Number(count),images.length*60);
  }
  movie(draw.film.map(c=>input(c.id,c.origin==='source')),target('viewer','film.mp4'));
  const photos=draw.pairs.flatMap(({id,answer})=>['L','R'].map(side=>input(id,side!==answer)));
  movie(photos,target('comparisons.mp4'));
  ff('-i',target('comparisons.mp4'),'-vf','select=eq(mod(n\\,60)\\,30)','-fps_mode','vfr',target('%02d.png'));
  photos.forEach((_,i)=>fs.renameSync(target(String(i+1).padStart(2,'0')+'.png'),
    target('viewer','pairs',(Math.floor(i/2)+1)+(i%2?'R':'L')+'.png')));
  fs.copyFileSync(path.join(__dirname,'viewer2.md'),target('viewer','README.md'));
  return Object.fromEntries(['film.mp4',...fs.readdirSync(target('viewer','pairs')).sort().map(f=>'pairs/'+f)]
    .map(f=>[f,hash(path.join(result,f))]));
}
(async()=>{
  assert(!fs.existsSync(folder),'새 이름을 사용하세요.');
  fs.mkdirSync(target('viewer','pairs'),{recursive:true});
  const draw=order();
  const inputs=[__filename,'fresh.json','viewer2.md','second-protocol.md','sessions.json',...cases.map(c=>frame(c.id)),builder];
  const hashes=Object.fromEntries(inputs.map(f=>{
    const full=path.resolve(__dirname,f); return [path.relative(root,full),hash(full)];
  }));
  const source=await render();
  const media=encode(draw);
  fs.writeFileSync(target('key.json'),JSON.stringify({...draw,hashes,...source,media},null,2)+'\n');
  console.log(path.relative(root,target('viewer')));
})().catch(e=>{console.error(e);process.exitCode=1;});
