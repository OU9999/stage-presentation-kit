// Evaluated via ego-browser nodejs. Inject root (absolute repo path with trailing
// slash), task (the shared TaskSpace), p (its review tab), deck and url.
const fsp=await import('node:fs/promises');
const {createHash}=await import('node:crypto');
const sha=b=>createHash('sha256').update(b).digest('hex');
const dir=root+'research/devday-2026-visual-20261216/'+deck+'/frames/';
const base=url+'lab26/'+deck+'/';
const build=root+'output/wiki-order/preview/lab26/'+deck+'/';
await fsp.mkdir(dir,{recursive:true});
const ms=async(name,obj)=>fsp.writeFile(dir+name,JSON.stringify(obj,null,2)+'\n');
const shots=[],actions=[],transition=[],phases=[],introFrames=[];
const viewport=(width,height)=>p.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
const ready=async n=>{
  await p.waitForFunction(n=>document.querySelector('article:not([hidden])')?.dataset.number==n,n,{timeout:18000});
  await p.evaluate(async()=>{
    await document.fonts.ready;
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  });
};
const settle=()=>p.evaluate(async()=>{await Promise.all(document.getAnimations()
  .filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))});
const inspect=()=>p.evaluate(()=>{
  const active=document.querySelector('article:not([hidden])');
  const view=document.body.dataset.view;
  const area=active.querySelector(view==='read'?'.reading':'.scene');
  const bounds=(view==='stage'?active.querySelector('.stage'):area).getBoundingClientRect();
  if(view==='stage' && (bounds.width!==innerWidth||bounds.height!==innerHeight))throw Error('발표 영역과 화면 크기가 다릅니다.');
  const walker=document.createTreeWalker(area,NodeFilter.SHOW_TEXT);
  const glyphs=[];
  const r=document.createRange();
  const round=x=>+x.toFixed(2);
  while(walker.nextNode()){
    const node=walker.currentNode,e=node.parentElement;
    if(!node.textContent.trim()||e.closest('title,desc,style,[hidden]')||!e.getClientRects().length)continue;
    const style=getComputedStyle(e), lines=[];
    for(let j=0;j<node.length;j++){
      if(!node.data[j].trim())continue;
      r.setStart(node,j);r.setEnd(node,j+1);
      const b=r.getBoundingClientRect();
      if(!b.width||!b.height)continue;
      const prev=lines.at(-1);
      if(prev&&Math.abs(prev.rect[1]-b.top)<1){
        prev.rect[0]=Math.min(prev.rect[0],round(b.left));
        prev.rect[2]=Math.max(prev.rect[2],round(b.right));prev.text+=node.data[j];
      }else lines.push({text:node.data[j],rect:[b.left,b.top,b.right,b.bottom].map(round)});
    }
    if(!lines.length)continue;
    const matrix=e.getScreenCTM?.();
    const scale=matrix?Math.hypot(matrix.a,matrix.b):1;
    glyphs.push({element:e.tagName,block:e.closest('h1,h2,p,blockquote,td,li,header')?.tagName,px:round(parseFloat(style.fontSize)*scale),lines});
  }
  const width=innerWidth,height=innerHeight,scroll=document.documentElement;
  const overflow=glyphs.filter(g=>g.lines.some(({rect:[l,t,r,b]})=>l<-.8||r>width+.8||(view==='stage'&&(b>height+.8||t<-.8)))).map(g=>g.lines[0].text);
  return {index:+active.dataset.number-1,role:active.dataset.kind,view,url:location.href,
    viewport:{width,height,devicePixelRatio},stage:{width:bounds.width,height:bounds.height},
    doc:[scroll.scrollWidth,scroll.scrollHeight],overflow,glyphs,
    surround:[...area.querySelectorAll('.crowd svg')].map(e=>[e.dataset.face,e.dataset.eyes,...['x','y','width'].map(k=>round(e.getBoundingClientRect()[k]))])};
});
async function actionTest(scope) {
  const result=await p.evaluate(async()=>{
    const active=document.querySelector('article:not([hidden])');
    const area=active.querySelector(document.body.dataset.view==='read'?'.reading':'.stage');
    const prompt=area.querySelector('.copy-prompt');
    if(!prompt)return null;
    const old=Object.getOwnPropertyDescriptor(navigator,'clipboard');
    const tests={number:+active.dataset.number};
    try{
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
        writeText: async t=>{tests.sent=t}
      }});
      await prompt.onclick();tests.success=prompt.textContent;
      navigator.clipboard.writeText=async()=>{throw Error('denied')};
      await prompt.onclick();tests.fallback=getSelection().toString();tests.denial=prompt.textContent;
    } finally {
      getSelection().removeAllRanges();
      if(old) Object.defineProperty(navigator,'clipboard',old);else delete navigator.clipboard;
    }
    return tests;
  });
  if(result)actions.push({scope,...result});
}
async function fontInfo(){
  const {root:{nodeId}}=await p.cdp('DOM.getDocument');
  const {nodeId:id}=await p.cdp('DOM.querySelector',{nodeId,selector:'article:not([hidden]) .scene :is(.bill strong,.bill>div:first-child:not(:has(strong)),h1)'});
  return (await p.cdp('CSS.getPlatformFontsForNode',{nodeId:id})).fonts;
}
try{
 await p.cdp('DOM.enable');await p.cdp('CSS.enable');
 const html=await fsp.readFile(build+'index.html');
 const offline=deck==='xconverter'?'Xconverter.html':'deck.html';
 const source=sha(await fsp.readFile(build+'custom.md'));
 let count,fonts;
 for(const [width,height,mode] of [[1280,720,'stage'],[1920,1080,'stage'],[390,844,'read'],[1440,1000,'read']]){
   await viewport(width,height);
   await p.goto(base+'?v='+sha(html).slice(0,12)+'-'+width+'#custom/1/'+mode);
   count=await p.evaluate(()=>document.querySelectorAll('article').length);
   if(mode==='stage' && !await p.evaluate(()=>document.body.classList.contains('focus-view')))await p.keyboard.press('f');
   await ready(1);
   if(mode==='stage')await p.waitForFunction(()=>document.body.classList.contains('focus-view'));
   if(width===1280)fonts=await fontInfo();
   for(let n=1;n<=count;n++){
     if(n>1){
       if(width===1280)await p.evaluate(()=>addEventListener('hashchange',()=>{
         for(const a of document.getAnimations()) if(a.effect.target.closest('.scene'))a.pause();
       },{once:true}));
       await p.keyboard.press('ArrowRight');await ready(n);
     }
     if(width===1280){
       const delays=await p.evaluate(()=>document.getAnimations().filter(a=>a.playState==='paused')
         .map(a=>a.effect.getComputedTiming().endTime));
       if(delays.length){
         const total=Math.max(...delays);
         for(const t of [0,Math.floor(total/2),total]){
           await p.evaluate(async t=>{
             for(const a of document.getAnimations()) if(a.playState==='paused')a.currentTime=t;
             await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
           },t);
           const filename='move-'+n+'-'+t+'.png';
           await p.screenshot({path:dir+filename});transition.push({n,t,total,filename});
         }
         await p.evaluate(()=>{for(const a of document.getAnimations())if(a.playState==='paused')a.finish()});
       }
     }
     await settle();
     const obs=await inspect(),filename=mode+'-'+width+'-'+n+'.png';
     await p.screenshot({path:dir+filename});
     shots.push({...obs,filename,revision:source});
     if(obs.overflow.length||obs.doc[0]>width)console.log('bounds',width,n,obs.overflow,obs.doc);
     await actionTest(mode+'-'+width);
     if(obs.role==='paired'&&width===1280){
       for(const phase of ['axes','before','both']){
         const snapshot=await p.evaluate(()=>{
           document.querySelector('.reveal').click();
           const active=document.querySelector('article:not([hidden])');
           const coords=[...active.querySelectorAll('.pair-row,.rail,.point,.key')].map(e=>{
             const {x,y,width,height}=e.getBoundingClientRect();return [x,y,width,height];
           });
           const visible=[...active.querySelectorAll('.point')].filter(e=>getComputedStyle(e).visibility==='visible').length;
           return {coords,visible,phase:active.dataset.phase};
         });
         const filename='phases-'+n+'-'+phase+'.png';
         await p.screenshot({path:dir+filename});phases.push({n,filename,...snapshot});
       }
     }
   }
   console.log(width,mode,count);
 }
 await viewport(1280,720);
 await p.goto(base+offline+'?v='+Date.now()+'#custom/1/stage');
 await p.keyboard.press('f');await ready(1);
 await p.evaluate(()=>{document.querySelector('.play-intro')?.click();for(const a of document.getAnimations())a.pause()});
 for(const t of [500,1140,1550,1850,2150,2500,2870]) {
   const current=await p.evaluate(async t=>{
     const as=document.getAnimations();
     for(const a of as)a.currentTime=t;
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     return as.filter(a=>getComputedStyle(a.effect.target).opacity==='1').map(a=>{
       const e=a.effect.target,s=e.querySelector('svg');
       return [+e.dataset.at,s.dataset.face,s.dataset.eyes,s.getBoundingClientRect().width];
     });
   },t);
   if(current.length){
     const filename='intro-'+t+'.png';
     await p.screenshot({path:dir+filename});introFrames.push({t,current,filename});
   }
 }
 const links=await p.evaluate(()=>[...document.querySelectorAll('a[download]')].map(a=>[a.download,a.href.startsWith('data:')]));
 const runtime=await p.evaluate(()=>({
   images:[...document.images].map(i=>[i.src.slice(0,12),i.naturalWidth]),
   resources:performance.getEntriesByType('resource').map(r=>r.name.slice(0,90)),
   markdown:document.querySelectorAll('.source pre').length,embedded:document.fonts.check('500 60px "Pretendard Variable"')
 }));
 await p.keyboard.press('i');
 const intro=await p.evaluate(()=>{const o=document.querySelector('.opening');return [o?.hidden,o?.getAnimations({subtree:true}).length]});
 if(intro[1])await p.waitForFunction(()=>document.querySelector('.opening').hidden,undefined,{timeout:20000});
 await p.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await p.keyboard.press('i');
 const reduced=[];
 for(let n=1;n<=count;n++){
   if(n>1)await p.keyboard.press('ArrowRight');
   await ready(n);
   reduced.push(await p.evaluate(()=>[document.getAnimations().length,document.querySelector('.opening')?.hidden]));
   await actionTest('offline');
 }
 const proof=await p.evaluate(()=>({mode:document.body.dataset.view,last:document.querySelector('article:not([hidden])').dataset.number}));
 await p.cdp('Emulation.setEmulatedMedia',{media:'print',features:[]});
 const print=await p.evaluate(()=>({stages:[...document.querySelectorAll('.stage')].filter(e=>e.offsetWidth===1280).length,
    buttons:[...document.querySelectorAll('button')].filter(e=>e.offsetWidth).length}));
 await p.cdp('Emulation.setEmulatedMedia',{media:'',features:[]});
 await p.evaluate(()=>{location.hash='custom/1/board'});
 await p.waitForFunction(()=>document.body.dataset.view==='board');
 await p.screenshot({path:dir+'board.png'});
 await ms('measurements.json',{source,build:sha(html),offline:sha(await fsp.readFile(build+offline)),fonts,shots,transition,phases,introFrames,links,runtime,actions,intro,reduced,proof,print});
 console.log({deck,count,fonts,actions:actions.length,print,runtime,intro,overflow:shots.filter(s=>s.overflow.length).length});
}finally {
 await p.cdp('Emulation.setEmulatedMedia',{media:'',features:[]});
 await p.cdp('Emulation.clearDeviceMetricsOverride');
}
