'use strict';

// Extend the existing Markdown preview. The legacy builders remain usable as
// snapshot baselines. The new skin operates on their semantic article roles.
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { parseDocument } = require('../../../lib/index.cjs');
const { build:markdown } = require('../build.cjs');
const { escape, measured } = require('../visuals.cjs');
const { colors,face,crowd,opening } = require('./faces.cjs');
const { refine,flow,graphInks } = require('./drawing.cjs');
const read = file=>fs.readFileSync(path.join(__dirname,file),'utf8');

function paletteKey(key) {
  if (!['blue','green','orange','purple'].includes(key)) throw new Error('DevDay 주제색을 확인하세요.');
  return key;
}
const inkName = key => key==='blue'?'action':paletteKey(key);

// A tick at zero, integer units and a shared ceiling leave room for the
// tallest value. The length always represents the value on the printed axis.
function columns(article, {max,values,unit}) {
  const power=10**Math.max(0,Math.floor(Math.log10(max/4)));
  const step=[1,2,2.5,5,10].map(x=>x*power).find(x=>x>=max/4 && Number.isInteger(x));
  const rows=Math.ceil(max/step);
  const ticks=Array.from({length:rows+1},(_,i)=>
    '<span style="bottom:'+i/rows*100+'%">'+(i*step)+unit+'</span>').join('');
  let index=0;
  const html=article.replace(/--length:[\d.]+%/g,()=>'--length:'+values[index++]/(rows*step)*100+'%');
  if(index!==values.length) throw new Error('막대와 측정값의 수가 다릅니다.');
  return html.replace(/<ul class="plot"[^>]*>/,plot=>'<div class="axes"><div class="ticks" aria-hidden="true">'+ticks+'</div>'+plot)
    .replace('</ul>','</ul></div>');
}

function classify(slide) {
  const shape = slide.blocks.map(n=>n.tag).join(' ');
  if (!shape) return 'statement';
  if (shape==='p' && slide.blocks[0].children.filter(n=>n.tag==='br').length===2) return 'poster';
  if (shape==='h2') return 'speaker';
  if (shape==='ul') return 'topics';
  if (shape==='ol') return 'summary';
  if (shape==='h2 p h2 p') return 'duo';
  return null;
}

function layout(kind,content,policy) {
  const head = content.match(/^<h1>.*?<\/h1>/s)[0];
  const body = content.slice(head.length);
  if (kind==='statement') {
    const framed=policy.frame===true || (policy.frame==='highlighted' && head.includes('<strong>'));
    return (framed ? crowd(policy.cast) : '') + head;
  }
  if (kind==='speaker') return head+body;
  if (kind==='poster') {
    // The first line is the heading. Markdown hard breaks define the next
    // three rows. An italic span is the right-hand half of a row.
    const rows=[head.slice(4,-5),...body.slice(3,-4).split('<br>')];
    if(rows.length!==4) throw new Error('표지에는 제목과 본문 세 행이 필요합니다.');
    const ink=rows.some(row=>row.includes('<strong>'))?'split':'solid';
    return '<div class="bill '+ink+'">'+rows.map(row=>{
      if (/<(?:strong|em)>/.test(row) && /<(strong|em)>/g.test(row.replace(/<(strong|em)>.*?<\/\1>/g,''))) {
        throw new Error('표지의 강조는 행 안에서 닫으세요.');
      }
      // Optical corrections only at poster size. Keep the original words
      // intact in the semantic heading, reading view and source copy.
      const type=row.split(/(<[^>]*>|&(?:amp|quot|lt|gt);)/).map((s,i)=>i%2?s:
        s.replace(/[acdegijmnopqrstuvwxyzABT-]|(?<=-)\p{Lu}/gu,(glyph,offset)=>{
          const classes={'i':'dotted','j':'dotted','t':'ascender',T:'crossbar',g:'lower-loop',
            A:'apex',B:'bowls',d:'round-stem',
            '-':/\p{Lu}/u.test(s[offset-1]||'')?'hyphen caps':'hyphen'};
          return '<span class="'+(classes[glyph]||(/[gpqy]/.test(glyph)?'descender':/[a-z]/.test(glyph)?'small-letter':'after-hyphen'))+'">'+glyph+'</span>';
        })).join('');
      const split=/^[^<]+\s+<em>/.test(row);
      if(split)return '<div class="spread"><span>'+type.replace('<em>','</span><em>')+'</div>';
      // A space between two optical spans disappears as an anonymous flex
      // item. Keep a multiword run inline while preserving right alignment.
      const group=type!==row && !row.includes('<em>') && /\S\s+\S/.test(row);
      return '<div>'+(group?'<span>'+type+'</span>':type)+'</div>';
    }).join('')+'</div>';
  }
  if (kind==='topics'||kind==='summary') {
    let index=0;
    const items=body.replace(/<li>/g,()=>{
      const tone=policy.topics[index++];
      if (!tone) throw new Error('항목에 해당하는 주제색을 지정하세요.');
      return '<li style="--item:var(--'+inkName(tone)+')"><span aria-hidden="true">'+index+'</span>';
    });
    if (index<2 || index>4) throw new Error('주제는 2~4개를 지정하세요.');
    return head+items;
  }
  if(kind==='duo')return head+body.replace(/<h2>.*?<\/p>/gs,part=>'<section>'+part+'</section>');
  throw new Error('지원하지 않는 장면입니다.');
}

function make(out,source,settings={}) {
  out=path.resolve(out);
  source=path.resolve(source);
  const policy={accent:'blue',series:'blue',topics:['blue','green','purple','orange'],format:'markdown',
    frame:false,opening:false,steps:'rows',...settings};
  for(const key of Object.keys(settings)){
    if(!['accent','series','topics','process','graph','format','frame','cast','opening','steps','introduce','nodes','prompts','lead'].includes(key))
      throw new Error('알 수 없는 설정 '+key);
  }
  if(![false,true,'highlighted'].includes(policy.frame)||typeof policy.opening!=='boolean') throw new Error('표정 연출 설정을 확인하세요.');
  const guide=policy.format==='branches';
  if(!guide && policy.format!=='markdown') throw new Error('지원하지 않는 Markdown 형식입니다.');
  if(policy.prompts && (!Array.isArray(policy.prompts)||policy.prompts.length!==2)) throw new Error('두 요청문의 강조색을 지정하세요.');
  if(policy.cast!==undefined) crowd(policy.cast);
  if(policy.introduce) face(policy.introduce.tone,policy.introduce.expression);
  if(policy.prompts) policy.prompts.forEach(paletteKey);
  paletteKey(policy.series);
  if(policy.nodes && Object.keys(policy.nodes).some(k=>!['copies','returns'].includes(k))) throw new Error('작업 흐름 이름을 확인하세요.');
  if(!['rows','columns'].includes(policy.steps)) throw new Error('단계 조판을 확인하세요.');
  if(policy.lead!==undefined&&!['heading','body'].includes(policy.lead))throw new Error('단문 장의 중심을 확인하세요.');
  const accent=paletteKey(policy.accent);
  if(!Array.isArray(policy.topics)||policy.topics.length>4) throw new Error('주제색은 최대 4개입니다.');
  policy.topics.forEach(paletteKey);
  const stop=item=>{
    if(Number.isInteger(item))return {number:item,ink:inkName(policy.topics[item-1])};
    return {ink:item==='neutral'?'muted':inkName(item)};
  };
  const stops=policy.process?.map(stop);
  const graph=policy.graph?.map(item=>stop(item).ink);
  const { slides }=parseDocument(fs.readFileSync(source,'utf8'),{id:'custom',sourcePath:source});
  if(guide) require('../xconverter/build.cjs').make(out,source);
  else markdown(out,source,'devday');
  const get=name=>fs.readFileSync(path.join(out,name));
  const write=(file,content)=>fs.writeFileSync(path.join(out,file),content);
  let latinPoster=false;
  const render = (article,slide) => {
    const kind=article.match(/data-kind="(\w+)"/)[1];
    const role=guide?null:classify(slide);
    if(kind==='cover' && !role && policy.lead==='body'){
      article=article.replace('data-kind="cover"','data-kind="action"')
        .replace('class="scene cover"','class="scene cover action"');
    }
    if(kind==='magnitude') article=columns(article,measured(slide.blocks[1]));
    if(kind==='magnitude'||kind==='trend') {
      const {headers,unit,max}=measured(slide.blocks[1]);
      const label='<span class="axis-name">'+escape(headers[1])+' ('+unit+')</span>';
      const bounds=kind==='trend'?'<span class="bound ceiling">'+max+'</span><span class="bound zero">0</span>':'';
      article=article.replace(/<div class="(?:axes|series)">/,div=>div+label+bounds);
    }
    if(role) {
      const content=article.match(/<div class="reading">([\s\S]*?)<\/div>/)[1];
      if(role==='poster' && /[A-Za-z]/.test(content.replace(/<[^>]*>|&\w+;/g,'')))latinPoster=true;
      const result=layout(role,content,policy);
      article=article.replace(/data-kind="\w+"/,'data-kind="'+role+'"')
        .replace(/<div class="scene [^"]+">[\s\S]*?<\/div><\/div>\s*<div class="reading">/,
          ()=>'<div class="scene '+role+'">'+result+'</div></div><div class="reading">');
    }
    if(kind==='terms' && policy.introduce) {
      const {role,tone,expression}=policy.introduce;
      const name='<section data-tone="'+role+'">';
      const at=article.indexOf(name);
      if(at<0||!/^[a-z-]+$/.test(role))throw new Error('얼굴이 가리킬 역할을 확인하세요.');
      const glyph=article.slice(at+name.length).match(/^<i class="glyph"[^>]*>.*?<\/i>/s);
      if(!glyph) throw new Error('얼굴을 배치할 기호가 없습니다.');
      article=article.slice(0,at)+name+face(tone,expression)+article.slice(at+name.length+glyph[0].length);
    }
    if(['copies','returns'].includes(kind) || (kind==='process' && stops) || (kind==='graph' && graph)) {
      const filename=article.match(/href="([^"]+)\.excalidraw"/)[1];
      const original=get(filename+'.excalidraw');
      const {bytes,svg}=kind==='process'?flow(original,stops):
        kind==='graph'?graphInks(original,graph):refine(original,policy.nodes?.[kind]);
      write(filename+'.excalidraw',bytes);
      write(filename+'.svg',svg);
      const figure=svg.toString().replace('aria-labelledby="title desc"','aria-labelledby="'+filename+'-title '+filename+'-desc"')
        .replace(/id="(title|desc)"/g,'id="'+filename+'-$1"');
      article=article.replace(/<svg [\s\S]*?<\/svg>/,()=>figure);
    }
    return article;
  };
  let cursor=0;
  let html=get('index.html').toString().replace(/<article [\s\S]*?<\/article>/g,article=>render(article,slides[cursor++]));
  if(cursor!==slides.length)throw new Error('원고와 화면의 개수가 다릅니다.');
  if(!guide) {
    html=html.replace('Markdown 실험 · DevDay',()=>escape(slides[0].title))
      .replace('내 원고','발표 자료').replace('aria-label="실험"','aria-label="발표 보기"')
      .replace('<div class="pagination">','<button class="focus-mode" title="F로 전환, Esc로 복귀" hidden>화면 채우기</button><div class="pagination">')
      .replace('</body>',()=>'<script>'+read('../xconverter/guide.js')+'</script></body>');
  }
  const style=':root{--session:'+colors[accent]+';--accent:var(--'+inkName(accent)+');--series:var(--'+inkName(policy.series)+')}' +
    ['start','finish'].map((role,i)=>policy.prompts?.[i]?
      'article[data-kind="'+role+'"] blockquote[data-tone]{--tone:var(--'+inkName(policy.prompts[i])+')}':'').join('');
  html=html.replace('<body>','<body data-edition="2026" data-steps="'+policy.steps+'">')
    .replace('const labels = {',"const labels = { poster:'세션',statement:'메시지',speaker:'소개',topics:'주제',summary:'요약',duo:'두 개념',action:'다음 행동',")
    .replace('</style>',()=>style+'\n'+read('style.css')+(latinPoster?read('latin.css'):'')+'</style>')
    .replace('</body>',()=>(policy.opening?opening():'')+'<script>'+read('motion.js')+'</script></body>');
  write('index.html',html);
  const standalone=html.replace('./PretendardVariable.woff2','data:font/woff2;base64,'+get('PretendardVariable.woff2').toString('base64'))
    .replace('</head>',()=>'<script type="text/plain" id="font-license">'+get('OFL.txt')+'</script></head>')
    .replace(/href="([\w.-]+\.(?:md|excalidraw))" download/g,(_,name)=>
      'href="data:application/octet-stream;base64,'+get(name).toString('base64')+'" download="'+name+'"')
    .replace(/src="(\.\/photos\/[\w-]+\.jpg)"/g,(_,file)=>'src="data:image/jpeg;base64,'+get(file).toString('base64')+'"');
  write(guide?'Xconverter.html':'deck.html',standalone);
}
if (require.main===module) {
  const {values,positionals}=parseArgs({allowPositionals:true,options:{source:{type:'string'},plan:{type:'string'}}});
  if (!values.source||positionals.length>1) throw new Error('사용법: --source 원고.md [--plan 설정.json] [출력폴더]');
  const file=path.resolve(values.source);
  const plan=values.plan||path.join(path.dirname(file),'devday.json');
  make(path.resolve(positionals[0]||'output/devday-2026'),file,
    values.plan||fs.existsSync(plan)?JSON.parse(fs.readFileSync(plan,'utf8')):{});
}
module.exports={make,classify};
