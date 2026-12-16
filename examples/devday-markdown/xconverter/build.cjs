'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parseDocument } = require('../../../lib/index.cjs');
const { build } = require('../build.cjs');
const { branches, colors } = require('./branches.cjs');
const { plain } = require('../visuals.cjs');
const config = require('./ou.config.json');
const here = file => path.resolve(__dirname,file);
const read = file => fs.readFileSync(here(file),'utf8');
const types = {'p p':'welcome','h2 p h2 p':'terms','table p':'branching','blockquote p':'request'};
const copy = '<button type="button" class="copy-prompt" aria-live="polite">AI 요청문 복사</button>';

// These are document and action glyphs, separate from the editable branch diagrams.
const glyphs = {
  original:'<path d="M7 3.5h7L19.5 9v10.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-14a2 2 0 0 1 2-2ZM14 4v5h5M9 13h6m-6 4h4"/>',
  copy:'<rect x="8" y="8" width="12.5" height="13.5" rx="2.5"/><path d="M15.5 5V4.7a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v9.1a2 2 0 0 0 2 2H6"/>',
};
function glyph(name) {
  if (name==='request'||name==='merged')
    return '<i class="glyph numeral" aria-hidden="true">'+(name==='request'?'1':'2')+'</i>';
  return '<i class="glyph" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+glyphs[name]+'</svg></i>';
}

function make(out=here(config.outputDir),source=here('slides.md')) {
  source = path.resolve(source);
  const {slides} = parseDocument(read(source),{id:'custom',sourcePath:source});
  build(out,source,config.style);
  const write = (filename,data) => fs.writeFileSync(path.join(out,filename),data);
  const html = read(path.join(out,'index.html')).replace(/<article [\s\S]*?<\/article>/g,article=>{
    const n = Number(article.match(/data-number="(\d+)"/)[1]);
    const slide = slides[n-1];
    const kind = types[slide.blocks.map(x=>x.tag).join(' ')];
    if (!kind || !/class="scene (document|quote)"/.test(article)) throw new Error(n+'장 구조를 확인하세요.');
    let role = kind, caption = kind;
    let content = article.match(/<div class="reading">([\s\S]*?)<\/div>/)[1];
    if (kind==='terms') {
      const names = slide.blocks.filter(b=>b.tag==='h2').map(b=>colors.resolve(plain(b)));
      const group = [...names].sort().join(' ');
      if (group==='merged request') {
        if (names[0]!=='request') throw new Error('PR 요청 뒤에 병합을 놓으세요.');
        role += ' steps';
        caption = 'steps';
      }
      else if (group!=='copy original') throw new Error('한 쌍의 용어를 확인하세요.');
      let i=0;
      const terms = content.replace(/(<h2>.*?<\/p>)/g,part=>{
        const name = names[i++];
        return '<section data-tone="'+name+'">'+glyph(name)+part+'</section>';
      });
      article = article.replace(/(<div class="reading">).*?(<\/div>)/s,(_,a,b)=>a+terms+b);
      content = terms;
    } else if (kind==='branching') {
      const {bytes,svg,caption:diagramCaption} = branches(slide);
      caption = diagramCaption;
      const name = 'branches-'+n;
      write(name+'.excalidraw',bytes);
      write(name+'.svg',svg);
      const figure = svg.toString().replace('aria-labelledby="title desc"','aria-labelledby="'+name+'-title '+name+'-desc"')
        .replace(/id="(title|desc)"/g,'id="'+name+'-$1"');
      content = content.replace(/<table>.*?<\/table>/s,()=>figure);
      article = article.replace('원고 전체 다운로드</a>', '원고 전체 다운로드</a><a href="'+name+'.excalidraw" download>도식 원본 다운로드</a>');
    } else if (kind==='request') {
      const emphasis = slide.blocks[0].children[0].children.filter(node=>node.tag==='strong');
      if (emphasis.length!==1) throw new Error('AI 요청문에서 강조할 구절 하나를 표시하세요.');
      const tone = colors.resolve(plain(emphasis[0]));
      if (!['original','request'].includes(tone)) throw new Error('작업 시작점 또는 PR 요청을 강조하세요.');
      caption = tone==='original'?'start':'finish';
      // Keep one literal space per author break when copying or selecting.
      content = content.replace(/<blockquote>.*?<\/blockquote>/s,quote=>quote
        .replace('<blockquote>','<blockquote data-tone="'+tone+'">')
        .replaceAll('<br>',' <span class="break"></span>')+copy);
      article = article.replace(/(<div class="reading">).*?(<\/div>)/s,(_,a,b)=>a+content+b);
    }
    return article.replace(/data-kind="(document|quote)"/,'data-kind="'+caption+'"')
      .replace(/<div class="scene (?:document|quote)">[\s\S]*?<\/div><\/div>/,
        ()=>'<div class="scene '+role+'">'+content+'</div></div>');
  })
    .replace('Markdown 실험 · DevDay',config.title)
    .replace('내 원고','Xconverter')
    .replace('aria-label="실험"','aria-label="발표 보기"')
    .replace('const labels = {',"const labels = { welcome:'작업 안내',terms:'원본과 복사본',copies:'기존 방식',steps:'PR과 병합',returns:'앞으로의 방식',start:'시작 요청',finish:'마무리 요청',")
    .replace('<div class="pagination">','<button class="focus-mode" title="F로 전환, Esc로 복귀" hidden>화면 채우기</button><div class="pagination">')
    .replace('</style>',()=>colors.css+'\n'+read('guide.css')+'</style>')
    .replace('</body>',()=>'<script>\n'+read('guide.js')+'\n</script></body>');
  write('index.html',html);
  // One file for the recipient, including type, license, Markdown and editable figures.
  const standalone = html.replace('./PretendardVariable.woff2',
      'data:font/woff2;base64,'+fs.readFileSync(here('../fonts/PretendardVariable.woff2')).toString('base64'))
    .replace('</head>',()=>'<script type="text/plain" id="font-license">'+read('../fonts/OFL.txt')+'</script></head>')
    .replace(/href="(custom\.md|branches-\d+\.excalidraw)" download/g,(_,name)=>{
      const file = fs.readFileSync(path.join(out,name));
      return 'href="data:application/octet-stream;base64,'+file.toString('base64')+'" download="'+name+'"';
    });
  write('Xconverter.html',standalone);
}
if (require.main===module) make(process.argv[2] && path.resolve(process.argv[2]));
module.exports = {make};
