const scenes = {
  map: {title:'관계도',original:17,wiki:7,
    originalCaption:'제니퍼 17장 · AI 도구, MCP, Open API가 가로로 이어집니다.',
    currentCaption:'LLM Wiki 7장 · 세 문서를 함께 읽는 관계를 삼각형으로 표시합니다.',
    variantCaption:'실험판 7장 · 같은 세 문서를 가로로 놓고 현재 계획을 가운데 둡니다.'},
  evidence: {title:'자료 전개',original:5,wiki:4,
    originalCaption:'제니퍼 5장 · 대화가 진행되면서 네 자리에 실제 QA 캡처가 채워집니다.',
    currentCaption:'LLM Wiki 4장 · 자료를 누르거나 1–4 키로 하나를 선택합니다. 0 키로 선택을 해제합니다.',
    variantCaption:'실험판 4장 · 설명 하나를 먼저 보여 주고, 네 가지 결과물을 같은 자리에 차례로 펼칩니다.'},
  opening: {title:'오프닝',original:1,wiki:1,
    originalCaption:'제니퍼 1장 · 행사 표지와 발표자 정보를 한 화면에 소개합니다.',
    currentCaption:'LLM Wiki 1장 · 첫 문장의 둘째 행을 주황으로 강조합니다.',
    variantCaption:'실험판 1장 · 같은 첫 문장을 제니퍼의 표지 조판으로 표시합니다.'}
};
const findings = {
  map:{
    original:['제니퍼 17장','중앙의 MCP는 양옆보다 넓은 면과 보라색 테두리를 받습니다. 두 연결 이름이 각각 짧은 화살표 바로 위에 있어 요청이 건너가는 순서를 따라가기 쉽습니다.'],
    variant:['같은 내용으로 바꿔 보니','현재 계획을 중앙에 두면서 어떤 자료가 계획에 닿는지 빠르게 읽힙니다. 양끝 자료 사이의 세 번째 관계는 긴 아래 선을 따라 돌아가야 하고, 하단 카드 세 개는 이미 본 연결을 다시 열거합니다.'],
    current:['현재 7장','계획 하나에만 면이 있고, 세 관계에는 방향이 없습니다. 제니퍼의 화살표를 옮기면 함께 읽는 문서가 처리 순서처럼 보입니다. 두 검증관은 라벨과 접점 사이의 거리를 먼저 줄여 볼 것을 제안했습니다.']
  },
  evidence:{
    original:['제니퍼 5장','대화가 먼저 나타나고, 그 항목을 확인한 실제 제품 캡처가 오른쪽의 같은 자리에 들어옵니다. 네 칸은 처음부터 같은 위치를 차지합니다.'],
    variant:['같은 내용으로 바꿔 보니','한 설명에서 시작해 네 자료를 차례로 보여 주는 흐름은 재현됩니다. 마지막에는 설명 네 줄과 자료 네 개가 나란히 남아 각 설명의 짝을 순서로 찾아야 합니다.'],
    current:['현재 4장','전체 자료를 처음부터 비교하고 한 항목만 선택할 수 있습니다. 선택한 자료는 오른쪽에, 설명은 왼쪽에 남습니다. 두 검증관이 가장 먼저 시험하고 싶은 변경은 그 설명을 선택 자료 가까이 두는 것입니다.']
  },
  opening:{
    original:['제니퍼 1장','왼쪽의 굵은 제목에서 소개와 발표자 정보로 내려갑니다. 배경의 움직이는 점과 연결선은 여러 장에 걸친 행사 표지의 인상을 만듭니다.'],
    variant:['같은 내용으로 바꿔 보니','두 행을 왼쪽에 모으고 두꺼운 글자와 움직이는 배경을 넣자 행사의 표지처럼 읽힙니다. 짧은 선언 주위에도 계속 움직이는 대상이 생깁니다.'],
    current:['현재 1장','가운데 두 행에서 주황색 결론으로 바로 눈이 갑니다. 미감 검증관은 이 장의 집중이 현재판에 남길 장점이라고 봤습니다.']
  }
};
const currentEntry = new URL('../../presentations/llm-wiki/', location.href);
// The local static server can reuse a cached HTML shell that names old assets.
// Start each comparison visit with a fresh entry, then retain it across scenes.
currentEntry.searchParams.set('review', Date.now().toString(36));
const bases={original:'http://127.0.0.1:4333/slides/japan-2026',variant:'http://127.0.0.1:4334/slides/llm-wiki-jennifer',current:currentEntry.href};
const labels={original:'제니퍼 원본',variant:'같은 원고 · 제니퍼 엔진',current:'현재 LLM Wiki'};
const $=x=>document.querySelector(x);
const large=$('#large');
let state,largeSide='left';

function readState(){
  const q=new URLSearchParams(location.search);
  return {scene:Object.hasOwn(scenes,q.get('scene'))?q.get('scene'):'map',source:q.get('source')==='variant'?'variant':'original',
    view:q.get('view')==='stills'?'stills':'live',phase:q.get('phase')==='start'?'start':'end'};
}
function change(key,value){
  if(state[key]===value)return;
  const url=new URL(location.href);url.searchParams.set(key,value);history.pushState(null,'',url);render();
}
function urlFor(kind){
  const s=scenes[state.scene],n=kind==='original'?s.original:s.wiki;
  return bases[kind]+(kind==='current'?'#':'#s')+n;
}
function frameSrc(kind){
  const beginning=state.scene==='evidence' && state.phase==='start';
  return 'screens/'+kind+'-'+state.scene+(beginning?'-start':'')+'.png';
}
function caption(kind){return scenes[state.scene][kind+'Caption'];}
const sizing = new ResizeObserver(entries=>{
  for(const {target,contentRect} of entries)target.style.setProperty('--scale',contentRect.width/1280);
});
for(const box of document.querySelectorAll('.viewport'))sizing.observe(box);
function present(box,kind){
  box.replaceChildren();
  if(state.view==='stills'){
    const img=new Image();img.alt=caption(kind);img.src=frameSrc(kind);img.width=1280;img.height=720;box.append(img);return;
  }
  const frame=document.createElement('iframe');
  frame.title=labels[kind]+' · '+scenes[state.scene].title;
  frame.allowFullscreen=true;frame.src=urlFor(kind);
  if(kind==='current')frame.addEventListener('load',()=>{
    const doc=frame.contentDocument;
    if(!doc?.querySelector('#slideStage')||doc.querySelector('#compare-stage-framing'))return;
    const style=doc.createElement('link');style.id='compare-stage-framing';style.rel='stylesheet';
    style.href=new URL('stage-framing.css',location.href).href;doc.head.append(style);
  });
  box.append(frame);
  const sample=new Image();
  sample.onerror=()=>{
    if(!box.contains(frame))return;
    const still=new Image();still.src=frameSrc(kind);still.alt=caption(kind);
    const message=document.createElement('span');message.className='fallback';message.setAttribute('role','status');
    message.textContent='로컬 재생 서버에 연결할 수 없어 캡처를 표시합니다.';
    box.replaceChildren(still,message);
  };
  if(kind!=='current'){
    const path=kind==='original'?'/media/japan-2026/qa-1-stacktrace.jpg':'/media/llm-wiki-jennifer/relationship.svg';
    sample.src=new URL(path,bases[kind]).href;
  }
}
function pressed(elements,attribute,value){for(const el of elements)el.setAttribute('aria-pressed',String(el.dataset[attribute]===value));}
function renderLarge(){
  const kind=largeSide==='left'?state.source:'current';
  $('#flip-left').textContent=labels[state.source];$('#flip-left').setAttribute('aria-pressed',String(largeSide==='left'));
  $('#flip-right').setAttribute('aria-pressed',String(largeSide==='right'));
  present($('#large-viewport'),kind);$('#large-caption').textContent=caption(kind);
}
function render(){
  state=readState();
  pressed(document.querySelectorAll('[data-scene]'),'scene',state.scene);
  pressed(document.querySelectorAll('[data-phase]'),'phase',state.phase);
  $('#source').value=state.source;$('#view').value=state.view;
  for(const [id,kind] of [['left',state.source],['right','current']]){
    const article=document.getElementById(id);
    article.querySelector('h2').textContent=kind==='current' && state.view==='stills' ? 'LLM Wiki · 교정 전 캡처' : labels[kind];
    const a=article.querySelector('.open');a.href=urlFor(kind);a.setAttribute('aria-label',labels[kind]+' 단독 열기');
    article.querySelector('.caption').textContent=caption(kind);
    present(article.querySelector('.viewport'),kind);
  }
  $('#replay').hidden=state.view!=='live';$('#phases').hidden=state.view!=='stills'||state.scene!=='evidence';
  $('#note').textContent=state.view==='live'?'두 발표는 독립적으로 조작할 수 있습니다.':'두 화면 모두 1280 × 720에서 직접 캡처했습니다.';
  const findingBox=$('#findings');
  let currentFinding = findings[state.scene].current;
  if (state.view === 'stills') currentFinding = ['교정 전 LLM Wiki', currentFinding[1]];
  else if (state.scene === 'evidence') currentFinding = ['현재 4장', '개요에서 자료를 고르면 해당 문서와 발췌가 크게 열립니다. 다른 세 자료는 하단에서 선택할 수 있고 0 키로 개요가 돌아옵니다.'];
  else if (state.scene === 'map') currentFinding = ['현재 7장', '상단 문서명과 아래 계획을 가까이 옮겨 세 선의 길이를 줄였습니다. 양끝 접점은 각각 분리돼 있고 세 관계에는 방향을 두지 않습니다.'];
  const parts=[findings[state.scene][state.source],currentFinding].map(([label,detail])=>{
    const row=document.createElement('p'),lead=document.createElement('strong');
    lead.textContent=label+' · ';row.append(lead,detail);return row;
  });
  findingBox.replaceChildren(...parts);
  if(large.open)renderLarge();
}
document.querySelectorAll('[data-scene]').forEach(btn=>btn.addEventListener('click',()=>change('scene',btn.dataset.scene)));
document.querySelectorAll('[data-phase]').forEach(btn=>btn.addEventListener('click',()=>change('phase',btn.dataset.phase)));
$('#source').onchange=e=>change('source',e.target.value);$('#view').onchange=e=>change('view',e.target.value);
$('#replay').onclick=render;
$('#enlarge').onclick=()=>{largeSide='left';large.showModal();renderLarge();};
$('#close').onclick=()=>large.close();large.onclose=()=>$('#large-viewport').replaceChildren();
$('#flip-left').onclick=()=>{largeSide='left';renderLarge();};$('#flip-right').onclick=()=>{largeSide='right';renderLarge();};
$('#full-original').href=bases.original+'#s1';$('#full-current').href=bases.current+'#1';$('#full-variant').href=bases.variant+'#s1';
window.addEventListener('popstate',render);
render();
