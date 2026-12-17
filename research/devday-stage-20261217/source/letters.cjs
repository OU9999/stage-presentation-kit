'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash,randomBytes}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {chromium}=require('../../../tools/design-qa/node_modules/playwright-core');
const {PNG}=require('../../../tools/design-qa/node_modules/pngjs');
const rows=require('./letters.json');
const root=path.resolve(__dirname,'../../..');
const builder=path.join(root,'examples/devday-markdown/2026/presenter/stage/build.cjs');
const {make}=require(builder);
const sha=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const ff=(...args)=>execFileSync('ffmpeg',['-v','error',...args]);
const [name,seed=randomBytes(16).toString('hex')]=process.argv.slice(2);
assert(/^[a-z][a-z0-9-]+$/.test(name||'')&&/^[a-f0-9]{32}$/.test(seed),'letters.cjs 새이름 [32자리 seed]');
const out=(...f)=>path.join(root,'output/stage-source',name,...f);
const source=id=>path.join(__dirname,'letters',id+'.png');
const control=rows.find(r=>r.role==='control').id;
const tested=rows.filter(r=>r.role!=='original');
let counter=0;
function mix(list) {
  const remaining=list.slice();
  return list.map(()=>remaining.splice(createHash('sha256').update(seed+':'+counter++).digest().readUInt32BE()%remaining.length,1)[0]);
}
function select(){
  const ids=key=>mix(rows.filter(r=>r.role===key).map(r=>r.id));
  const picked=[...ids('body').slice(0,2),...ids('ui').slice(0,1)];
  if(mix([true,false])[0])picked.push(...ids('terminal'));
  const entries=rows.map(({id})=>({id,origin:id===control?'fault':picked.includes(id)?'render':'source'}));
  let film;
  do {film=mix(entries);}while(!['source,source','source,render','render,source'].every(s=>film.map(c=>c.origin).join(',').includes(s)));
  const left=mix(tested).slice(0,4).map(r=>r.id);
  return {film,control,pairs:mix(tested).map(({id})=>({id,answer:left.includes(id)?'L':'R'}))};
}

// A luminance trace, not a reconstruction of the frame. Apply identical geometry
// to both sources. Preserve the contrast polarity of the foreground as white.
function trace(input,[x,y,w,h],dest) {
  const {data,width,height}=PNG.sync.read(fs.readFileSync(input));
  assert(x+w<=width&&y+h<=height);
  const black=data[4*(x+y*width)+1], ink=new PNG({width:w,height:h});
  let peak=0, x0=w, y0=h, x1=-1, y1=-1;
  for(let i=0;i<w*h;i++) {
    const px=x+i%w,py=y+Math.floor(i/w);
    const contrast=Math.abs(data[4*(px+py*width)+1]-black);
    ink.data[4*i]=contrast;
    peak=Math.max(peak,contrast);
  }
  assert(peak>60);
  for(let i=0;i<w*h;i++){
    const c=Math.round(255*ink.data[4*i]/peak);
    ink.data.fill(c,4*i,4*i+3);
    ink.data[4*i+3]=255;
    if(c<128)continue;
    x0=Math.min(x0,i%w);x1=Math.max(x1,i%w);
    y0=Math.min(y0,Math.floor(i/w));y1=Math.max(y1,Math.floor(i/w));
  }
  assert(x0>0&&x1<w-1&&y0>0&&y1<h-1&&x0<x1&&y0<y1,input+' unexpected clipping');
  const crop=[x1-x0+1,y1-y0+1,x0,y0];
  const temp=out('crop.png');
  fs.writeFileSync(temp,PNG.sync.write(ink));
  ff('-i',temp,'-vf','format=rgb24,crop='+crop.join(':')+',scale=-1:18:flags=lanczos,pad=320:180:(ow-iw)/2:(oh-ih)/2:black,scale=1280:720:flags=lanczos','-frames:v','1',dest);
  return {peak,black,crop};
}
async function render(){
  const browser=await chromium.launch();
  const records=[];
  try {
    const p=await browser.newPage({offline:true,serviceWorkers:'block',viewport:{width:1920,height:1080},deviceScaleFactor:1});
    const errors=[];
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
    p.on('pageerror',e=>errors.push(e.message));
    for(const {id,role,label,rect} of rows){
      const orig=source(id), sample=out(id+'-source.png'), other=out(id+'-render.png');
      const r={id,role,source:sha(orig),originalInk:trace(orig,rect,sample)};
      records.push(r);
      if(role==='original') continue;
      if(role==='control'){
        ff('-i',sample,'-vf','drawbox=x=550:y=351:w=180:h=33:color=magenta:t=fill','-frames:v','1',other);
        continue;
      }
      const file=out(id+'.md'), html=out(id,'deck.html'), png=out(id,'poster.png');
      fs.writeFileSync(file,'# '+label+'\n\n**A**\\\nB\\\nC\n');
      make(out(id),file,{accent:'blue'});
      await p.goto(pathToFileURL(html).href+'#custom/1/stage');
      await p.keyboard.press('f');
      await p.evaluate(async()=>{await document.fonts.ready;await Promise.allSettled(document.getAnimations().map(a=>a.finished));});
      assert.equal(await p.locator('.bill > div').first().textContent(),label);
      await p.screenshot({path:png});
      r.renderInk=trace(png,[0,0,1920,320],other);
      r.render=sha(png);r.deck=sha(html);r.md=sha(file);
    }
    assert.deepEqual(errors,[]);
    fs.unlinkSync(out('crop.png'));
    return {records,browser:browser.version()};
  }finally{await browser.close();}
}
function movie(images,dest) {
  const params=images.flatMap(f=>['-i',f]);
  const graph=images.map((_,i)=>'['+i+':v]setsar=1,format=yuv420p,loop=loop=59:size=1:start=0,settb=1/30,setpts=N[s'+i+']');
  const join=images.map((_,i)=>'[s'+i+']').join('')+'concat=n='+images.length+':v=1:a=0,fps=30[out]';
  ff(...params,'-filter_complex',[...graph,join].join(';'),'-map','[out]','-map_metadata','-1','-an',
    '-c:v','libx264','-crf','16','-g','60','-keyint_min','60','-sc_threshold','0','-movflags','+faststart',dest);
  assert.equal(Number(execFileSync('ffprobe',['-v','error','-show_entries','stream=nb_frames','-of','csv=p=0',dest])),images.length*60);
}
(async()=>{
  assert(!fs.existsSync(out()),'새 출력 이름을 지정하세요.');
  fs.mkdirSync(out('viewer','pairs'),{recursive:true});
  const draw=select();
  const files=[__filename,'letters.json','letters-protocol.md','viewer3.md','sessions.json',...rows.map(r=>source(r.id)),builder];
  const hashes=Object.fromEntries(files.map(f=>{
    const p=path.resolve(__dirname,f);return [path.relative(root,p),sha(p)];
  }));
  const result=await render();
  const image=(id,isRender)=>out(id+(isRender?'-render.png':'-source.png'));
  movie(draw.film.map(c=>image(c.id,c.origin!=='source')),out('viewer','film.mp4'));
  const photos=draw.pairs.flatMap(({id,answer})=>['L','R'].map(s=>image(id,s===answer)));
  movie(photos,out('comparisons.mp4'));
  ff('-i',out('comparisons.mp4'),'-vf','select=eq(mod(n\\,60)\\,30)','-fps_mode','vfr',out('%02d.png'));
  photos.forEach((_,i)=>fs.renameSync(out(String(i+1).padStart(2,'0')+'.png'),
    out('viewer','pairs',(Math.floor(i/2)+1)+(i%2?'R':'L')+'.png')));
  fs.copyFileSync(path.join(__dirname,'viewer3.md'),out('viewer','README.md'));
  const media=Object.fromEntries(['film.mp4',...fs.readdirSync(out('viewer','pairs')).sort().map(f=>'pairs/'+f)].map(f=>[f,sha(out('viewer',f))]));
  fs.writeFileSync(out('key.json'),JSON.stringify({seed,...draw,hashes,...result,media},null,2)+'\n');
  console.log(path.relative(root,out('viewer')));
})().catch(e=>{console.error(e);process.exitCode=1;});
