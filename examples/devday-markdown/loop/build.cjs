'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parseDocument } = require('../../../lib/index.cjs');
const { build } = require('../build.cjs');
const { table } = require('../visuals.cjs');
const { bars, rate, render, wave, clip, melody, tempo } = require('./score.cjs');
const config = require('./ou.config.json');
const here = name => path.resolve(__dirname,name);
const read = name => fs.readFileSync(here(name),'utf8');

function cue(slide) {
  const node = slide.blocks[1];
  const data = node?.tag === 'table' && table(node,3);
  if (!data || !['듣기','따라 치기','반주'].includes(data.headers[0])) return;
  const [kind,speed,times] = data.headers;
  const [part,bpm,plays] = data.rows[0].pair;
  const match = /^(\d+)–(\d+)마디$/.exec(part);
  if (data.rows.length !== 1 || speed !== '빠르기' || times !== '횟수' ||
      !match || !['60 BPM','120 BPM'].includes(bpm) || !/^[1-3]회$/.test(plays)) {
    throw new Error('구간과 빠르기, 재생 횟수를 확인하세요.');
  }
  const first = +match[1], last = +match[2];
  if (first<1 || last<first || last>bars.length || (kind!=='듣기' && last-first!==1))
    throw new Error('여덟 마디 안에서 듣거나 두 마디를 연습하세요.');
  return { first,last,bpm:parseInt(bpm,10),count:parseInt(plays,10),kind };
}

function amplitude(samples, {first,last}) {
  // Equal sample windows, common peak reference, and the same axis on both slides.
  const count = 160;
  const peaks = Array.from({length:count},(_,i)=>{
    let peak = 0;
    for (let j=i*samples.length/count;j<(i+1)*samples.length/count;j++)
      peak = Math.max(peak,Math.abs(samples[j]));
    return peak;
  });
  const max = Math.max(...peaks);
  const start = (first-1)/bars.length, end = last/bars.length;
  const full = end-start === 1;
  const marks = peaks.map((peak,i)=>{
    const height = (100*peak/max).toFixed(2);
    const selected = i/count>=start && i/count<end;
    return `<i class="${selected?'in':''}" style="height:${height}%"></i>`;
  });
  const ticks = Array.from({length:5},(_,i)=> {
    const at = i/4;
    return `<span class="tick${!full&&(at===start||at===end)?' bound':''}" style="left:${100*at}%">${samples.length/rate*at}초</span>`;
  });
  return `<div class="signal ${full?'full':'cut'}" aria-hidden="true">
    ${marks.join('')}${ticks.join('')}
    <div class="span" style="left:${100*start}%;width:${100*(end-start)}%"></div>
  </div>`;
}

function roll(phrase) {
  const notes = phrase.map(n => {
    const low = n.key-60;
    return `<span data-tick="${n.tick}" data-ticks="${n.length}" style="left:${6.25*n.tick}%;width:${6.25*n.length}%;bottom:${(low-4)*9.5}%">${low>=12?'높은 ':''}${n.name}</span>`;
  });
  return `<div class="notes" aria-hidden="true">${notes.join('')}</div>`;
}

function make(out=here(config.outputDir)) {
  const source = here('slides.md');
  const slides = parseDocument(read('slides.md'),{id:'custom',sourcePath:source}).slides;
  // Keep the kit's normal Markdown rendering, reading, source and navigation.
  build(out,source,config.style);
  const write = (name,bytes)=>fs.writeFileSync(path.join(out,name),bytes);
  const readBuild = () => fs.readFileSync(path.join(out,'index.html'),'utf8');
  const full = render(tempo);
  const cues = slides.map(cue);
  const [all, part, practice, backing] = cues.filter(Boolean);
  if (!backing || all.first !== 1 || all.last !== bars.length ||
      all.bpm !== tempo || part.bpm !== tempo || backing.bpm !== tempo ||
      practice.bpm !== tempo/2 || part.first !== 3 || part.last !== 4 ||
      [practice,backing].some(s => s.first!==part.first || s.last!==part.last) ||
      [all,part,practice].some(s=>s.count!==1) || backing.count!==3) {
    throw new Error('원곡과 선택한 두 마디, 연습 속도와 반복 횟수를 확인하세요.');
  }
  const total = [all,part].map(s => clip(full,s.first,s.last,backing.count).length/rate);
  let html = readBuild().replace(/<article [\s\S]*?<\/article>/g, article=>{
    const n = Number(article.match(/data-number="(\d+)"/)[1]);
    const slide = slides[n-1];
    const spec = cues[n-1];
    if (!spec) {
      if (article.includes('data-kind="magnitude"')) {
        const values = table(slide.blocks[1]).rows.map(row=>row.pair[1]);
        if (!total.every((time,i)=>values[i]===time+'초')) throw new Error('비교표와 실제 재생 길이가 다릅니다.');
      }
      if (article.includes('data-kind="cover"')) {
        const motif = '<div class="motif" aria-hidden="true">'+ '<i></i>'.repeat(7) +'</div>';
        return article.replace('<header>', '<header>'+motif);
      }
      return article;
    }
    const {first,last,bpm,count,kind} = spec;
    const listen = kind==='듣기';
    const backing = kind==='반주';
    const track = listen && bpm===tempo ? full : render(bpm,backing);
    const audio = clip(track,first,last,count);
    const filename = 'cue-'+n+'.wav';
    write(filename,wave(audio));
    const label = backing?'반주만 듣기':listen?(first===1&&last===bars.length?'전체 듣기':'구간 듣기'):'느리게 듣기';
    const phrase = melody(first,last);
    const text = phrase.map(note=>note.key>=72?'높은 '+note.name:note.name).join(' ');
    const start = listen?(first-1)/bars.length:0;
    const length = listen?(last-first+1)/bars.length:1;
    const demo = `<div class="music" data-voice="${backing?'backing':'both'}" data-src="${filename}" data-count="${count}" data-start="${start}" data-length="${length}">
        <div class="track">${listen?amplitude(track,spec):roll(phrase)}<i class="cursor" hidden></i></div>
        <button type="button" class="play" aria-label="${label}" data-label="${label}">
          <span class="symbol"></span><span class="action">${label}</span>
          <span class="time">${listen?'':bpm+' BPM · '+count+'회 · '}${audio.length/rate}초</span>
        </button>
        <span class="sr">${first}–${last}마디, ${bpm} BPM, ${count}회${listen?'':' · 오른손 '+text}</span>
      </div>`;
    const heading = article.match(/<h1>.*?<\/h1><p>.*?<\/p>/s)[0];
    return article.replace('data-kind="document"',`data-kind="${listen?'wave':'roll'}"`)
      .replace(/<div class="scene document">[\s\S]*?<\/div><\/div>/, () =>
        `<div class="scene audio"><header>${heading}</header>${demo}</div></div>`)
      .replace('</table></div>', () => `</table>${listen?'':'<p>오른손　'+text+'</p>'}${demo}</div>`);
  });
  html = html.replace('Markdown 실험 · DevDay',config.title+' · DevDay')
    .replace('내 원고',config.title)
    .replace('aria-label="실험"', 'aria-label="발표 보기"')
    .replace("const labels = {", "const labels = { wave:'파형', roll:'연습',")
    .replace('<div class="pagination">','<button class="focus-mode" title="F로 전환, Esc로 복귀" hidden>화면 채우기</button><div class="pagination">')
    .replace('</style>',()=>read('player.css')+'</style>')
    .replace('</body>',()=>'<script>\n'+read('player.js')+'\n</script>\n</body>');
  if ((html.match(/class="scene audio"/g)||[]).length!==4 ||
      (html.match(/class="music"/g)||[]).length!==8 || !html.includes('class="focus-mode"'))
    throw new Error('발표 또는 읽기에 재생 구간이 빠졌습니다.');
  write('index.html',html);
}
if (require.main===module) make(process.argv[2] && path.resolve(process.argv[2]));
module.exports = {make,cue};
