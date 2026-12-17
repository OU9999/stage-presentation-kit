'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('../../tools/design-qa/node_modules/playwright-core');
const {make} = require('../../examples/devday-markdown/2026/presenter/stage/build.cjs');
const {hash,digest} = require('../../tools/design-qa/source.cjs');
const out = process.argv[2];
const reports = [];
async function inspect(p) {
  return p.evaluate(()=>{
    const title=document.querySelector('article:not([hidden]) .statement h1');
    const strong=title.querySelector('strong');
    const letters=document.createTreeWalker(title,4),lines={};
    while(letters.nextNode()){
      const t=letters.currentNode;
      for(let i=0;i<t.length;i++){
        const range=document.createRange();
        range.setStart(t,i);range.setEnd(t,i+1);
        const box=range.getBoundingClientRect(), y=Math.round(box.top);
        if(box.width>0)lines[y]=(lines[y]||'')+t.data[i];
      }
    }
    const edge=strong.getBoundingClientRect();
    const broken=[...strong.getClientRects()].filter(r=>r.width>0).length>1;
    return {broken,text:title.textContent,lines:Object.values(lines).map(x=>x.trim()),
      wraps:!!title.querySelector('.phrase'),left:edge.left,right:edge.right};
  });
}
async function main(){
  fs.mkdirSync(out);
  const b=await chromium.launch();
  try{
    const p=await b.newPage({offline:true,viewport:{width:1280,height:720}});
    // The third and fourth cases protect a deliberate line and a long phrase.
    for(const [id,md] of [
      ['market',fs.readFileSync(path.join(__dirname,'new/slides.md'),'utf8').split('\n---\n').at(-1).trim()],
      ['other','# 올해는 **어떤 계절**이 올까요?'],
      ['break','내일은 **어떤**\\\n**계절**이 올까요?\n================='],
      ['long','# 내일은 **해가 뜨기 직전의 바닷가**에 갈까요?']
    ]){
      const file=path.join(out,id+'.md'),dir=path.join(out,id);
      fs.writeFileSync(file,md+'\n'); make(dir,file,{accent:'blue',frame:'highlighted'});
      const html=path.join(dir,'deck.html');
      for(const width of [1280,1920]){
        await p.setViewportSize({width,height:width*9/16});
        await p.goto(pathToFileURL(html).href+'#custom/1/stage');
        await p.keyboard.press('f');await p.evaluate(async()=>await document.fonts.ready);
        const normal=await inspect(p);
        assert(normal.left>=0&&normal.right<=width);
        if(id==='break')assert(!normal.wraps&&normal.lines.length===2);
        if(id==='long')assert(normal.wraps&&normal.lines.length>=2);
        if(['market','other'].includes(id)){
          assert(!normal.broken&&normal.lines.length===2);
          const first=hash(await p.screenshot());
          const tag=await p.addStyleTag({content:'.statement h1 .phrase {display:contents!important}'});
          const fault=await inspect(p);
          assert.equal(normal.text,fault.text); assert(fault.broken);
          await tag.evaluate(t=>t.remove());
          const repair=await inspect(p);
          assert.deepEqual(repair,normal);assert.equal(hash(await p.screenshot()),first);
          reports.push({id,width,normal,fault,repair});
        }else reports.push({id,width,normal});
        await p.goto('about:blank');
      }
    }
    console.log(JSON.stringify({script:digest(__filename),browser:b.version(),reports},null,2));
  }finally{await b.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
