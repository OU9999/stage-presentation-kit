import { references, wikiRevision, wikiScenes, roleOf, devdayFrame, jenniferFrame, previousFrame } from './references.js';

const $ = id => document.getElementById(id);
const manifestUrl = new URL('../presentations/manifest.json', location.href);
const visit = Date.now().toString(36);
const modeButtons = [...document.querySelectorAll('#modes button')];
const modes = modeButtons.map(button => button.dataset.mode);
const labels = ['전체', '일정표', '지도', '질문', '안내'];
let decks, deck, slides = [], number = 1, mode = 'devday', override, wiki = false;
let native, observer, playing = false, jenPlaying = false, selection = 0, requestSelection = 0;
let lastChoiceKey = '';

const resize = new ResizeObserver(entries => {
  for (const entry of entries) entry.target.style.setProperty('--scale', entry.contentRect.width / 1280);
});
for (const node of document.querySelectorAll('.screen')) resize.observe(node);

function option(value, text) {
  const node = new Option(text, value);
  return node;
}
function urlForSlide(index) {
  const url = new URL(deck.links.slides, manifestUrl);
  url.searchParams.set('review', visit);
  url.hash = index;
  return url;
}
function sceneName(i) {
  return wiki ? wikiScenes[i][0] : (slides[i]?.title?.replace(/\s+/g,' ').trim() || '제목 없는 장');
}
function still(target, path, caption) {
  const a = document.createElement('a'), image = new Image();
  image.src = path;
  image.alt = caption;
  a.href = path;
  a.target = '_blank';
  a.rel = 'noopener';
  a.title = caption + ' · 원본 크기로 열기';
  a.append(image);
  target.replaceChildren(a);
}
function player(target, url, title, kind) {
  const frame = document.createElement('iframe');
  frame.className = kind;
  frame.title = title;
  frame.allowFullscreen = true;
  frame.allow = 'autoplay; fullscreen; picture-in-picture';
  frame.src = url;
  target.replaceChildren(frame);
  return frame;
}
function storeView() {
  const query = new URLSearchParams({deck: deck.slug, slide: String(number), mode});
  if (override) query.set('ref', override);
  if (selection) query.set('state', String(selection));
  history.replaceState(null,'','?' + query);
}
function renderSources() {
  const role = override || (wiki ? wikiScenes[number-1][1] : roleOf(slides[number-1]));
  const [video, seconds, name, note, matchedJen] = references[role];
  const jen = !override && wiki ? wikiScenes[number-1][2] : matchedJen;
  const before = mode === 'before', showJen = ['jennifer','trio'].includes(mode);
  $('devday').hidden = before || mode === 'jennifer';
  $('jennifer').hidden = !showJen;
  $('before').hidden = !before;
  $('panes').classList.toggle('trio', mode === 'trio');
  for (const button of modeButtons) {
    button.hidden = button.dataset.mode === 'before' && !wiki;
    button.setAttribute('aria-pressed',String(button.dataset.mode === mode));
  }
  const time = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2,'0');
  $('reference').value = role;
  $('devMeta').textContent = (video === 'Fls_onRviPM' ? '키노트' : 'Codex 세션') + ' · ' + time;
  $('timeLink').href = 'https://www.youtube.com/watch?v=' + video + '&t=' + seconds + 's';
  $('devNote').textContent = note;
  $('play').setAttribute('aria-pressed',String(playing));
  $('play').textContent = playing ? '프레임 보기' : '영상 재생';
  if ($('devday').hidden) $('official').replaceChildren();
  else if (playing) player($('official'),'https://www.youtube-nocookie.com/embed/' + video + '?start=' + seconds + '&autoplay=1', 'OpenAI DevDay · ' + name, 'video');
  else still($('official'), devdayFrame(video, seconds),'OpenAI DevDay 2026 · ' + name + ' · ' + time);
  const jenUrl = 'http://127.0.0.1:4333/slides/japan-2026#s' + jen;
  $('jenLink').href = jenUrl;
  $('jenMeta').textContent = 'Japan 2026 · ' + jen + '장';
  $('jenPlay').textContent = jenPlaying ? '캡처 보기' : '발표 재생';
  $('jenPlay').setAttribute('aria-pressed',String(jenPlaying));
  if (!showJen) $('jenFrame').replaceChildren();
  else if (jenPlaying) player($('jenFrame'),jenUrl,'제니퍼 원본 발표 '+jen+'장','deck-frame');
  else still($('jenFrame'),jenniferFrame(jen, wiki && number === 10),'제니퍼 Japan 2026 · '+jen+'장');
  if (before) showBefore(selection);
  $('release').hidden = !wiki;
}
function showBefore(choice) {
  const matched = number === 4 && choice > 0;
  const state = matched ? '선택 ' + choice : '기본 화면';
  $('before').querySelector('.meta').textContent = '12월 1일 검수본 · ' + state;
  still($('previous'), previousFrame(number, choice), '교정 전 ' + number + '장 · ' + state);
}
function resetSelection() {
  const doc = native.contentDocument;
  doc.querySelector('#slideStage .is-active [data-evidence-index][aria-pressed="true"]')?.click();
}
function syncChoices(active) {
  const choices = [...active.querySelectorAll('[data-evidence-index]')];
  const chosen = choices.find(button => button.getAttribute('aria-pressed') === 'true');
  const next = chosen ? Number(chosen.dataset.evidenceIndex) + 1 : 0;
  if (selection !== next && wiki && mode === 'before') showBefore(next);
  selection = next;
  const key = [deck.slug, number, choices.length].join('/');
  if (key !== lastChoiceKey) {
    lastChoiceKey = key;
    $('choices').replaceChildren();
    if (choices.length) {
      for (let i=0; i<=choices.length; i++) {
        const button = document.createElement('button');
        button.textContent = wiki && number === 4 ? labels[i] : i ? '자료 '+i : '전체';
        button.dataset.state = i;
        button.onclick = () => {
          if (i === 0) resetSelection();
          else if (selection !== i) choices[i-1].click();
        };
        $('choices').append(button);
      }
    }
  }
  for (const button of $('choices').children) button.setAttribute('aria-pressed',String(Number(button.dataset.state) === selection));
}
function syncStage() {
  const doc = native.contentDocument;
  const active = doc?.querySelector('#slideStage .is-active');
  if (!active || !slides.length) return;
  const i = Number(active.dataset.index) + 1;
  if (i !== number) {
    number = i;
    override = null;
    playing = jenPlaying = false;
    selection = 0;
    renderSources();
  }
  $('scene').value = String(number);
  $('position').textContent = String(number).padStart(2,'0') + ' / ' + String(slides.length).padStart(2,'0');
  $('prev').disabled = number === 1;
  $('next').disabled = number === slides.length;
  $('full').href = urlForSlide(number);
  $('read').href = new URL(deck.links.read || deck.links.slides,manifestUrl).href + '#' + number;
  syncChoices(active);
  storeView();
}
function navigate(i) {
  if (i >= 1 && i <= slides.length) native.contentWindow.location.hash = String(i);
}
function loadDeck(slug, n = 1) {
  const initial = decks.find(item => item.slug === slug) || decks.find(item => item.slug === 'llm-wiki') || decks[0];
  deck = initial;
  $('deck').value = deck.slug;
  observer?.disconnect();
  slides = [];
  number = n;
  lastChoiceKey = '';
  const frame = player($('stage'), urlForSlide(n), deck.title + ' · 현재 발표','deck-frame');
  native = frame;
  frame.addEventListener('load',() => {
    if (frame !== native) return;
    const doc = frame.contentDocument;
    slides = frame.contentWindow.PRESENTATION?.slides || [];
    if (!slides.length) { $('notice').textContent = '발표를 읽을 수 없습니다. 프로젝트 빌드와 발표 주소를 확인하세요.'; return; }
    $('notice').textContent = '';
    wiki = deck.slug === 'llm-wiki' && frame.contentWindow.PRESENTATION.document?.revision === wikiRevision && slides.length === wikiScenes.length;
    if (!wiki && mode === 'before') mode = 'devday';
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL('../research/jennifer-direct-20261201/stage-framing.css',location.href).href;
    doc.head.append(css);
    $('scene').replaceChildren(...slides.map((s,i) => option(i+1,sceneName(i))));
    $('currentTitle').textContent = wiki ? 'LLM Wiki' : deck.title;
    number = Math.min(Math.max(n,1),slides.length);
    if (number !== n) navigate(number);
    playing = jenPlaying = false;
    renderSources();
    observer = new MutationObserver(syncStage);
    observer.observe(doc.querySelector('#slideStage'),{subtree:true,attributes:true,attributeFilter:['class','aria-pressed']});
    syncStage();
    if (requestSelection) {
      doc.querySelector('#slideStage .is-active [data-evidence-index="'+(requestSelection-1)+'"]')?.click();
      requestSelection = 0;
    }
  });
}
async function start() {
  const res = await fetch(manifestUrl,{cache:'no-store'});
  if (!res.ok) throw new Error('manifest');
  decks = (await res.json()).decks;
  if (!decks?.length) throw new Error('decks');
  const params = new URLSearchParams(location.search);
  mode = modes.includes(params.get('mode')) ? params.get('mode') : 'devday';
  override = Object.hasOwn(references,params.get('ref')) ? params.get('ref') : null;
  requestSelection = Math.max(0,parseInt(params.get('state'),10)||0);
  $('deck').replaceChildren(...decks.map(item => option(item.slug,item.title)));
  $('reference').replaceChildren(...Object.entries(references).map(([key,r]) => option(key,r[2])));
  $('deck').onchange = () => {override = null; loadDeck($('deck').value);};
  $('scene').onchange = () => navigate(Number($('scene').value));
  $('prev').onclick = () => navigate(number - 1);
  $('next').onclick = () => navigate(number + 1);
  $('reference').onchange = () => { override = $('reference').value; playing = false; renderSources(); storeView(); };
  $('play').onclick = () => { playing = !playing; renderSources(); };
  $('jenPlay').onclick = () => { jenPlaying = !jenPlaying; renderSources(); };
  for (const button of modeButtons) button.onclick = () => {if (!slides.length) return; mode = button.dataset.mode; playing = jenPlaying = false; renderSources(); storeView();};
  const n = parseInt(params.get('slide'),10);
  loadDeck(params.get('deck'),Number.isInteger(n) && n > 0 ? n : (!params.has('deck') || params.get('deck') === 'llm-wiki' ? 4 : 1));
}
start().catch(()=>{ $('notice').textContent = '빌드된 발표 목록을 불러올 수 없습니다. 저장소 루트에서 npm run build를 실행하세요.'; });
