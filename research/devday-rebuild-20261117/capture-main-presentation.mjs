// Execute with ego-browser nodejs. The request selects one frozen round/viewport.
const fs = await import('node:fs/promises');
const crypto = await import('node:crypto');
const { createRequire } = await import('node:module');
const root = '/Users/ou9999-wdl/Documents/devday-presentation-kit';
const base = root + '/research/devday-rebuild-20261117';
const request = JSON.parse(await fs.readFile(base+'/main-capture-request.json','utf8'));
const require = createRequire(root + '/package.json');
const { collectInputs } = require(root + '/scripts/design-review.cjs');
const { captureSlide } = await import(root + '/research/reusable-layouts-20261028/evidence/browser-helpers.mjs');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const snapshot = async () => ({ ...collectInputs({ repoRoot: root, source: 'talks/llm-wiki/slides.md' }).inputs,
  'talks/llm-wiki/qa/keynote-current.json':sha(await fs.readFile(root+'/talks/llm-wiki/qa/keynote-current.json')),
  'talks/llm-wiki/qa/keynote-coverage.json':sha(await fs.readFile(root+'/talks/llm-wiki/qa/keynote-coverage.json')),
  'DESIGN.md': sha(await fs.readFile(root + '/DESIGN.md')),
  'AGENTS.md': sha(await fs.readFile(root + '/AGENTS.md')) });
const { collectLineMetrics } = await import(base + '/line-metrics-current.mjs');
const inputs = await snapshot();
const revision = inputs['talks/llm-wiki/slides.md'];
const sourceSnapshot=base+'/'+request.round+'/source-snapshot.json';
try{
 const previous=JSON.parse(await fs.readFile(sourceSnapshot,'utf8'));
 if(previous.revision!==revision||JSON.stringify(Object.fromEntries(Object.entries(previous.inputs).map(([key,value])=>[key,value.sha256])))!==JSON.stringify(inputs))throw Error('Choose a new round for changed source inputs');
}catch(error){
 if(error.code!=='ENOENT')throw error;
 const frozen={};for(const [name,hash]of Object.entries(inputs)){
  const file=base+'/'+request.round+'/source/'+name;await fs.mkdir(file.slice(0,file.lastIndexOf('/')),{recursive:true});
  const bytes=await fs.readFile(root+'/'+name);if(sha(bytes)!==hash)throw Error('Inputs changed while freezing source');await fs.writeFile(file,bytes);
  frozen[name]={path:file.slice(root.length+1),sha256:hash};
 }
 await fs.writeFile(sourceSnapshot,JSON.stringify({revision,inputs:frozen},null,2)+'\n');
}
const captureKey = sha(JSON.stringify(inputs)).slice(0, 12);
const output = base + '/' + request.round + '/' + request.mode + '-' + request.width;
await fs.mkdir(output, { recursive: true });
const task = await taskSpace(request.taskSpaceId), page = task.page('p1');
await page.cdp('Page.addScriptToEvaluateOnNewDocument',{source: 'window.__renewalErrors=[];addEventListener("error",e=>{if(e.message)window.__renewalErrors.push(e.message)});addEventListener("unhandledrejection",e=>window.__renewalErrors.push(String(e.reason)));'});
await page.cdp('Network.enable'); await page.cdp('Network.setCacheDisabled', {cacheDisabled:true});
await page.cdp('Emulation.setDeviceMetricsOverride', { width: request.width, height: request.height, deviceScaleFactor: 1, mobile: false });
// Force a new document; hash navigation alone preserves an earlier failed resource load.
await page.goto('about:blank');
const sourceDeck = require(root+'/lib/markdown-document.cjs').parseDocument(await fs.readFile(root+'/talks/llm-wiki/slides.md','utf8'));
const descendants=node=>[node,...(node.children||[]).flatMap(descendants)];
async function observeResults(row) {
  const observe = () => page.evaluate(() => {
    const slide = document.querySelector('#slideStage .is-active');
    const stage = slide.getBoundingClientRect(), scale = stage.width / 1600;
    const box = element => {
      if (!element?.checkVisibility({checkVisibilityCSS:true,checkOpacity:true})) return null;
      const r = element.getBoundingClientRect();
      return {x:(r.x-stage.x)/scale,y:(r.y-stage.y)/scale,width:r.width/scale,height:r.height/scale};
    };
    const preview = slide.querySelector('.evidence-featured-media img');
    const excerpt = slide.querySelector('.evidence-featured-copy .evidence-detail-excerpt');
    const description = slide.querySelector('.evidence-featured-copy .evidence-detail-copy');
    const text = element => element && {text:element.textContent,box:box(element),fontSize:parseFloat(getComputedStyle(element).fontSize)};
    return {
      slots: [...slide.querySelectorAll('.results-visual > .result-item')].map(item => {
        const button = item.querySelector('.evidence-pick'), image = item.querySelector('img');
        const frame = image?.closest('.media-frame');
        const marker = frame && getComputedStyle(frame,'::after');
        return {button:box(button),pressed:button?.getAttribute('aria-pressed'),image:box(image),src:image?.getAttribute('src'),
          marker:marker && marker.content!=='none' && parseFloat(marker.borderBlockEndWidth)>0
            ? {inset:parseFloat(marker.insetInlineStart),width:parseFloat(marker.width)} : null};
      }),
      preview: box(preview) && {frame:box(preview.closest('.evidence-featured-media')),box:box(preview),
        src:preview.getAttribute('src'),naturalWidth:preview.naturalWidth,naturalHeight:preview.naturalHeight,fit:getComputedStyle(preview).objectFit},
      excerpt:text(excerpt),description:text(description),titleFont:text(slide.querySelector('.slide-title'))?.fontSize,
      focus:slide.contains(document.activeElement) ? document.activeElement.dataset.evidenceIndex ?? null : null,
    };
  });
  const waitFor = selected => page.waitForFunction(index => {
    const slide = document.querySelector('#slideStage .is-active');
    const pressed = [...slide.querySelectorAll('.evidence-pick[aria-pressed="true"]')];
    const preview = slide.querySelector('.evidence-featured-media img');
    return document.getAnimations().every(animation => animation.playState === 'finished') && (index < 0
      ? !pressed.length && !preview
      : pressed.length === 1 && Number(pressed[0].dataset.evidenceIndex) === index && preview?.complete && preview.naturalWidth > 0);
  }, selected);
  const states = [{...await observe(),action:'overview',filename:row.filename}];
  const clip = {x:row.stage.x,y:row.stage.y,width:row.stage.width,height:row.stage.height};
  for (const index of [...states[0].slots.keys(), -1]) {
    const action = index < 0 ? 'clear' : 'select-' + (index + 1);
    await page.keyboard.press(String(index + 1));
    await waitFor(index);
    const filename = row.filename.replace(/\.png$/, '-' + action + '.png');
    await page.screenshot({path:filename,clip});
    states.push({...await observe(),action,filename});
  }
  const control = index => 'css=#slideStage .is-active .evidence-pick[data-evidence-index="' + index + '"]';
  const last = states[0].slots.length - 1;
  await page.click(control(last), {label:'결과물 선택 확인'});
  await waitFor(last);
  const click = await observe();
  await page.focus(control(1));
  await page.keyboard.press('Enter');
  await waitFor(1);
  const keyboardFocus = await observe();
  await page.keyboard.press('Escape');
  await waitFor(-1);
  return {states,click,keyboardFocus};
}
const observations = [];
if (request.mode === 'present') {
  const count = collectInputs({ repoRoot: root, source: 'talks/llm-wiki/slides.md' }).slideCount;
  for (const n of (request.slides || Array.from({length:count},(_,i)=>i+1))) {
    await page.goto('about:blank');
    const row = await captureSlide(page, 'http://127.0.0.1:' + request.port + '/presentations/llm-wiki/?capture=' + captureKey + '#' + n, null);
    if (!await page.evaluate(() => Boolean(window.StageBlocks && window.STAGE_MODEL && window.StageVisual))) throw new Error('Required browser runtime did not load');
    if (row.diagnostic || row.failures.length || row.errors.length) { await fs.writeFile(output+'/failed-observation.json',JSON.stringify({inputs,observations,failed:row},null,2)+'\n'); throw new Error('Browser rendering error: '+JSON.stringify({slide:n,diagnostic:row.diagnostic,failures:row.failures,errors:row.errors})); }
    if (Number(row.index) !== n - 1) throw new Error('Wrong active slide: ' + n);
    Object.assign(row, await page.evaluate(() => ({ viewport: { width: innerWidth, height: innerHeight, devicePixelRatio },
      revision: window.PRESENTATION.document.revision, theme: document.body.dataset.theme })));
    const sourceSlide=sourceDeck.slides[n-1];
    const expectedImages=sourceSlide.layout==='blocks'?sourceSlide.blocks.flatMap(descendants).filter(node=>node.tag==='img').length:(sourceSlide.items||[]).filter(item=>item.src).length+(sourceSlide.src?1:0);
    if (row.images.length!==expectedImages) throw new Error('Source and actual DOM image inventories differ');
    if (row.images.some(img => !img.naturalWidth)) throw new Error('Image failed to decode');
    if (row.revision !== revision || row.viewport.width !== request.width || row.viewport.height !== request.height || row.viewport.devicePixelRatio !== 1 || row.theme !== 'stage') throw new Error('Stale or unexpected presentation');
    row.typography = await page.evaluate(collectLineMetrics);
    Object.assign(row, await page.evaluate(() => {
      const slide=document.querySelector('#slideStage .is-active'), r=slide.getBoundingClientRect(), scale=r.width/1600;
      const box=el=>{if(!el)return null;const b=el.getBoundingClientRect();return {x:(b.x-r.x)/scale,y:(b.y-r.y)/scale,width:b.width/scale,height:b.height/scale};};
      const body=slide.querySelector('.markdown-body');
      return {
        links: [...slide.querySelectorAll('a')].map(a => ({ text: a.textContent, href: a.getAttribute('href') })),
        sourceLabel: (()=>{const el=slide.querySelector('.stage-source-label');const lead=el?.querySelector('.stage-source-role');return el?{text:el.textContent,lead:lead?{text:lead.textContent,fontSize:parseFloat(getComputedStyle(lead).fontSize),weight:Number(getComputedStyle(lead).fontWeight),color:getComputedStyle(lead).color,contextColor:getComputedStyle(el).color}:null,rect:box(el),fontSize:parseFloat(getComputedStyle(el).fontSize),visible:el.checkVisibility({checkVisibilityCSS:true,checkOpacity:true})}:null;})(),
        bodyLogicalBox: box(body),
        quoteSurfaces: slide.dataset.variant === 'quote-card' ? Object.fromEntries(Object.entries({
          body: '.markdown-body', copy: '.md-copy', quote: '.md-copy > blockquote', media: '.md-media', image: '.md-media img'
        }).map(([part, selector]) => {
          const style = getComputedStyle(slide.querySelector(selector));
          return [part, {background: style.backgroundColor, image: style.backgroundImage,
            border: Math.max(...['Top','Right','Bottom','Left'].map(side => parseFloat(style['border'+side+'Width'])))}];
        })) : null,
        quoteCardLogicalBox: slide.dataset.variant === 'quote-card' ? box(slide.querySelector('.md-copy > blockquote')) : null,
        imageFrames: [...slide.querySelectorAll('img')].map(img => {
          const frame = img.closest('.media-frame,.md-media');
          const style = frame && getComputedStyle(frame);
          return frame ? { frameLogicalBox: box(frame), frameBorder: parseFloat(style.borderTopWidth), frameBackground: style.backgroundColor } : null;
        }),
        groupCount: Number(body?.dataset.groupCount || 0),
        groups: [...slide.querySelectorAll('.md-group')].map((group, index) => ({
          index, heading: group.querySelector('h2')?.textContent || null,
          sourceLine: group.dataset.sourceLine || null, logicalBox: box(group), firstParagraphBox: box(group.querySelector('p')),
        })),
      };
    }));
    for (const [index,img] of row.images.entries()) {
      const scale=row.stage.width/1600;
      img.logicalBox={x:(img.box.x-row.stage.x)/scale,y:(img.box.y-row.stage.y)/scale,width:img.box.width/scale,height:img.box.height/scale};
      Object.assign(img, row.imageFrames[index]);
    }
    delete row.imageFrames;
    row.filename = output + '/slide-' + String(n).padStart(2, '0') + '.png';
    await page.screenshot({ path: row.filename, clip: { x: row.stage.x, y: row.stage.y, width: row.stage.width, height: row.stage.height } });
    if (sourceSlide.layout === 'results' && sourceSlide.variant === 'unframed') row.evidenceSelection = await observeResults(row);
    observations.push(row);
    console.log({ slide: n, width: request.width, overflow: row.overflow.length });
  }
} else throw new Error('Use capture-reading.mjs for real viewport reading captures');
if (JSON.stringify(inputs) !== JSON.stringify(await snapshot())) throw new Error('Inputs changed while capturing');
await fs.writeFile(output + '/inputs.json', JSON.stringify(inputs, null, 2) + '\n');
await fs.writeFile(output + '/manifest.json', JSON.stringify({ revision,
  source:'talks/llm-wiki/slides.md', scopeSlides:observations.map(row=>Number(row.index)+1),
  captureMode: request.mode === 'present' ? 'presentation-stage-only' : 'read-slide-crop',
  hashes: inputs, observations }, null, 2) + '\n');
console.log({ complete: true, output, revision });
