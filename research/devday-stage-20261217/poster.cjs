'use strict';
const {chromium}=require('../../tools/design-qa/node_modules/playwright-core');
const {make}=require('../../examples/devday-markdown/2026/presenter/stage/build.cjs');
const {pathToFileURL}=require('node:url');
const {PNG}=require('../../tools/design-qa/node_modules/pngjs');
const fs=require('node:fs');
const path=require('node:path');
function ink(file) {
  const {width:w,height:h,data}=PNG.sync.read(fs.readFileSync(file));
  const rows=[];
  for(let y=0;y<h;y++) {
    let left=w,right=0;
    for(let x=0;x<w;x++){
      const offset=4*(w*y+x);
      if(Math.max(data[offset],data[offset+1],data[offset+2])<115)continue;
      left=Math.min(left,x);right=x;
    }
    if(right<=left) continue;
    const last=rows.at(-1);
    if(!last||y>last.bottom+8) rows.push({left,right,top:y,bottom:y});
    else Object.assign(last,{left:Math.min(last.left,left),right:Math.max(last.right,right),bottom:y});
  }
  return rows.map(({left,right,top,bottom})=>[left,w-right-1,top,bottom-top+1]);
}
(async()=>{
  const out=path.resolve('output/stage-source',process.argv[2]);
  fs.mkdirSync(out);
  const browser=await chromium.launch();
  const evidence = [];
  try {
    const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}});
    for(const {id,lines,accent} of require('./source/cases.json')) {
      const file=out+'/'+id+'.md', dest=out+'/'+id;
      fs.writeFileSync(file,'# '+lines[0]+'\n\n'+lines.slice(1).join('\\\n')+'\n');
      make(dest,file,{accent});
      await p.goto(pathToFileURL(dest+'/deck.html').href+'#custom/1/stage');
      await p.keyboard.press('f');
      await p.evaluate(async()=>{await document.fonts.ready;await new Promise(requestAnimationFrame);});
      const shot=dest+'/poster.png';
      await p.screenshot({path:shot});
      const row={id,original:ink(path.join(__dirname,'source/posters',id+'.png')).map(r=>r.map(t=>Math.round(t/1.5))),candidate:ink(shot)};
      evidence.push(row);console.log(JSON.stringify(row));
    }
  }finally{await browser.close();}
  fs.writeFileSync(out+'/ink.json',JSON.stringify(evidence,null,2)+'\n');
})();
