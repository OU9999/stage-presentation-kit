'use strict';

// This local comparison uses the existing study frames, never copies conference
// footage into a deck, and can fall back to the source video links.
const fs = require('node:fs');
const path = require('node:path');
const { videos } = require('../devday-tone-20261215/samples.json');
const here = name => path.resolve(__dirname, name);
const out = here('../../output/wiki-order/preview/proof');
fs.mkdirSync(out,{recursive:true});
const copy = (file, name) => fs.copyFileSync(file,path.join(out,name));
for (const file of fs.readdirSync(here('frames'))) {
  if (file.endsWith('.png')) copy(here('frames/'+file),file);
}
const refs = {};
const scenes = require('./scenes.json').map(([id,title,ref,note,reason]) => {
  const [deck, no] = id.split('-');
  const old = deck === 'visuals' ? here('../devday-visuals-20261215/frames/'+no.padStart(2,'0')+'.png')
    : here('../../output/wiki-order/visuals-qa/'+id+'-stage-1280.png');
  if (fs.existsSync(old)) copy(old,'old-'+id+'.png');
  for (const key of [ref,'k1580','k1585']) {
    const t = Number(key.slice(1));
    const name = {k:'Keynote',a:'Agents API',c:'Codex'}[key[0]];
    refs[key] = {label:name+' · '+[Math.floor(t/60), t%60].map(n=>String(n).padStart(2,'0')).join(':'),
      src:fs.existsSync(path.join(out,'../tone/'+key+'.png')) ? '../tone/'+key+'.png' : '',
      href:'https://www.youtube.com/watch?v='+videos[key[0]]+'&t='+t+'s'};
  }
  return {id,deck,no,title,ref,note,reason,old:fs.existsSync(old),first:fs.existsSync(here('frames/r1-'+id+'.png'))};
});
const html = fs.readFileSync(here('viewer.html'),'utf8')
  .replace('/*report*/',()=>JSON.stringify({scenes,refs}).replaceAll('<','\\u003c'));
fs.writeFileSync(path.join(out,'index.html'),html);
console.log(scenes.length,'scenes in',out);
