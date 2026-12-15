'use strict';
// Assemble a local research viewer. Keep new recording samples out of the published decks.
const fs = require('node:fs');
const path = require('node:path');
const samples = require('./samples.json');
const { compile } = require('../../examples/devday-markdown/build.cjs');
const { PERSONAL_PALETTE } = require('../../lib/personal-palette.cjs');
const here = name => path.join(__dirname, name);
const example = name => fs.readFileSync(here('../../examples/devday-markdown/' + name), 'utf8');
const out = here('../../output/wiki-order/preview/tone');
fs.mkdirSync(out, { recursive:true });
const existing = {
  k1200:'devday/keynote-20m00', k1260:'devday/keynote-21m00', k1380:'devday/keynote-23m00',
  k1410:'color-devday/keynote-23m30', k1440:'devday/keynote-24m00', k1455:'color-devday/keynote-24m15',
  k1470:'color-devday/keynote-24m30', k1500:'color-devday/keynote-25m00', k1550:'color-devday/keynote-25m50',
  k2910:'color-devday/keynote-48m30-playing', c210:'devday/codex-03m30', c1200:'color-devday/codex-20m00'
};
const scenes = {};
for (const key of 'k1200 k1260 k1380 k1410 k1440 k1455 k1470 k1500 k1550 k1568 k1580 k1585 k1595 k2910 c1 c4 c7 c55 c125 c210 c1200 a1 a4 a7 a52 a196 a285 a413 a515 a640'.split(' ')) {
  const id = samples.videos[key[0]], time = Number(key.slice(1));
  const name = { k:'Keynote', c:'Codex', a:'Agents API' }[key[0]];
  const stamp = [Math.floor(time/60),time%60].map(t=>String(t).padStart(2,'0')).join(':');
  const raw = here('../../output/devday-tone/' + id + '-' + time + '.png');
  const src = fs.existsSync(raw) ? raw : here('../evidence/' + existing[key] + '.png');
  const img = fs.existsSync(src) ? key + '.png' : null;
  if (img) fs.copyFileSync(src, path.join(out, img));
  scenes[key] = { label:name+' · '+stamp, url:'https://www.youtube.com/watch?v='+id+'&t='+time+'s', img };
}
const slides = example('visuals/slides.md').split('\n---\n');
// Render the original input directly. Only the isolated specimen gets experimental styles.
const gallery = [2,1,10,3].map(n=>compile(slides[n-1].trim(), 'research', undefined, 'personal').split('<div class="reading">')[0]
  .replace(' hidden>', ' data-chart="columns">') + '</article>');
const colors = Object.entries(PERSONAL_PALETTE).map(([name, value]) => '--'+name+':'+value).join(';');
const style = ':host{'+colors+';display:block} .frame{font:15px/1.5 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}'
  + example('preview.css') + example('visuals.css') + 'article{width:100%}';
const payload = JSON.stringify({samples, scenes, gallery, style}).replaceAll('<','\\u003c');
fs.writeFileSync(path.join(out,'index.html'),fs.readFileSync(here('viewer.html'),'utf8')
  .replace('/*DATA*/null', () => payload));
for (const name of ['samples.json','fonts.json']) fs.copyFileSync(here(name),path.join(out,name));
console.log('DevDay study', Object.values(scenes).filter(s=>s.img).length, 'local frames in', out);
