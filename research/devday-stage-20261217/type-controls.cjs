'use strict';
// Pixel probes on the original display specimens. These rectangles describe
// the test data, never the placement algorithm or the body / UI fonts.
const fs=require('node:fs'),path=require('node:path'), assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('../../tools/design-qa/node_modules/playwright-core');
const {PNG}=require('../../tools/design-qa/node_modules/pngjs');
const {make}=require('../../examples/devday-markdown/2026/presenter/stage/build.cjs');
const {hash,digest}=require('../../tools/design-qa/source.cjs');
const samples=[
  ['ft','6_11',750,811,369,401], ['fl','12_11',1180,1231,83,122],
  ['fi','13_11',654,718,120,155], ['R','15_11',720,775,224,245],
  ['ft-step','6_11',750,811,369,401,773,810],
  ['fi-step','13_11',654,718,120,155,665,696]
];
const out=process.argv[2];
(async()=>{
  fs.mkdirSync(out);
  const b=await chromium.launch();
  const results=[];
  try {
    const p=await b.newPage({offline:true,viewport:{width:1920,height:1080},deviceScaleFactor:1});
    for(const [pair,id,l,r,top,bottom,a,z] of samples){
      const {lines,label}=require('./source/fresh.json').find(x=>x.id===id);
      const stem=a?pair:id,source=path.join(out,stem+'.md'),dir=path.join(out,stem);
      const content=lines||[label,'**A**','B','C'];
      fs.writeFileSync(source,'# '+content[0]+'\n\n'+content.slice(1).join('\\\n')+'\n');
      make(dir,source,lines?{accent:'orange',poster:{rows:3}}:{accent:'blue'});
      const file=path.join(dir,'deck.html');
      let normal;
      for (const phase of ['normal','fault','repaired']) {
        await p.goto(pathToFileURL(file).href+'#custom/1/stage');
        await p.evaluate(async()=>{await document.fonts.ready;});
        if(!await p.locator('.focus-view').count()) await p.keyboard.press('f');
        if(phase==='fault') await p.addStyleTag({content:a?
          '.bill.latin .hook[data-join]{transform:scaleY(.95)} .bill.latin .hook[data-join]::after{top:.347em;height:.074em}':
          pair==='R'?
          '.bill.latin .leg span{clip-path:none}.bill.latin .leg::after{display:none}':
          '.bill.latin .hook[data-join]::after{display:none}'});
        const shot=await p.screenshot();
        const {data,width}=PNG.sync.read(shot);
        const rows=[];
        for(let y=top;y<bottom;y++){
          const ink=[];
          for(let x=l;x<=r;x++)if(data[4*(y*width+x)]>110)ink.push(x);
          rows.push(ink);
        }
        const joined=rows.filter(row=>row.length===r-l+1).length;
        const edge=rows.map(row=>row.at(-1)??0);
        const drift=Math.max(...edge)-Math.min(...edge);
        const ends=a?[a,z].map(x=>rows.findIndex(row=>row.includes(x))):null;
        const detected=a?ends.includes(-1)||Math.abs(ends[0]-ends[1])>1:
          pair==='R'?drift>2||!edge[0]:joined<5;
        assert.equal(detected,phase==='fault',pair+' '+phase);
        if(phase==='normal')normal=hash(shot);
        assert.equal(hash(shot)===normal,phase!=='fault');
        results.push({pair,id,phase,detected,joined,drift,ends,image:hash(shot),html:digest(file)});
        if(phase!=='repaired')fs.writeFileSync(path.join(out,stem+'-'+phase+'.png'),shot);
        await p.goto('about:blank');
      }
    }
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({browser:b.version(),script:digest(__filename),results},null,2)+'\n');
    console.log('Typography probes',results.length);
  }finally{await b.close()}
})().catch(error=>{console.error(error);process.exitCode=1;});
