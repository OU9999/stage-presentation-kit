(() => {
  'use strict';
  const plan = JSON.parse(document.getElementById('presentation-plan').textContent);
  const score = document.body.dataset.score;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const print = matchMedia('print');
  const back = document.querySelector('.prev');
  const next = document.querySelector('.next');
  const controls = document.createElement('div');
  controls.className = 'cue-nav';
  controls.innerHTML = '<button class="cue-mode" title="A · 단계별 진행 전환">단계별</button>' +
    '<button class="cue-replay" title="R · 이 장 처음부터">다시 보기</button>' +
    '<span class="cue-count" role="status" aria-live="polite"></span>';
  document.querySelector('.pagination').before(controls);
  const toggle = controls.querySelector('.cue-mode');
  const restart = controls.querySelector('.cue-replay');
  const status = controls.querySelector('.cue-count');
  const opening = () => document.querySelector('.opening:not([hidden])');
  const stage = () => document.body.dataset.view === 'stage';
  const enabled = () => stage() && !print.matches && !reduce.matches && !!Element.prototype.animate;
  let slide, role, returnTo, detour, groups = [], index = 0, guided = true, running = [];
  let inspected = -1;
  const positions = new Map();
  const stageNumber = () => Number(slide?.dataset.number);
  // Apply the new URL and the active scene in the same task. A native
  // location.hash assignment updates the URL before the old scene unmounts.
  function moveTo(dest) {
    const oldURL = location.href;
    const hash = '#' + [slide.dataset.deck,dest,'stage','columns'].join('/');
    history.pushState(null, '', hash);
    dispatchEvent(new HashChangeEvent('hashchange',{oldURL,newURL:location.href}));
  }
  const allIn = selector => [...slide.querySelectorAll('.scene ' + selector)];
  const animate = (node, frames, duration, delay = 0, easing = 'cubic-bezier(.2,.65,.28,1)') => {
    running.push(node.animate(frames, { duration, delay, easing, fill:'backwards' }));
  };
  const fade = (node, delay = 0) => animate(node, [{opacity:0}, {opacity:1}], 265, delay);
  function stop() {
    for (const animation of running) animation.cancel();
    inspected = -1;
    if (slide) for (const node of allIn('[data-inspect]')) node.removeAttribute('data-inspect');
    slide?.querySelectorAll('[data-trace]').forEach(el => el.remove());
    slide?.querySelector('.scene')?.style.removeProperty('will-change');
    running = [];
  }
  function clear() {
    stop();
    if (slide) {
      for (const el of allIn('[data-pending]')) el.removeAttribute('data-pending');
      for (const el of allIn('[data-unaccented]')) el.removeAttribute('data-unaccented');
      for (const el of allIn('[data-current]')) el.removeAttribute('data-current');
      const code = slide.querySelector('.scene code[data-question]');
      if (code) {
        if (!code.closest('.note')) code.textContent = code.textContent;
        code.removeAttribute('data-question');
      }
    }
  }
  // The drawing has its own paint order. Narrate the rows in the author's order.
  function relations() {
    const nodes = allIn('g[data-node-id]');
    const edges = allIn('path[data-edge-id]');
    const rows = Array.from(slide.querySelectorAll('.reading table:last-of-type tbody tr'));
    if (rows.length !== edges.length || !edges.length) return [];
    const byName = new Map(nodes.map(node => [
      node.querySelector('text[data-observe-id$="-name"]')?.textContent.trim(), node
    ]));
    const seen = new Set();
    const result = [];
    for (const row of rows) {
      const ends = row.cells[0].textContent.split('↔').map(s => byName.get(s.trim()));
      if (ends.length !== 2 || !ends.every(Boolean)) return [];
      const ids = ends.map(n => n.dataset.nodeId);
      const line = edges.find(e => ids.includes(e.dataset.from) && ids.includes(e.dataset.to));
      const label = line?.nextElementSibling;
      if (!label || seen.has(line) || label.textContent.trim() !== row.cells[1]?.textContent.trim()) return [];
      seen.add(line);
      const marks = [line, label];
      result.push({ nodes:marks, highlight:[...ends, ...marks], play() {
        for (const el of marks) fade(el);
        if (score) {
          for (const end of ends) {
            const dot = end.querySelector('ellipse');
            if (dot) animate(dot, [{strokeWidth:2}, {strokeWidth:6}, {strokeWidth:2}], 480);
          }
        }
        // On the last beat the diagram resolves to its original line weights.
        if (index === result.length - 1) {
          const hold = !score ? 900 : score === 'axis' ? 2900 : 3550;
          animate(line, [{strokeWidth:4,stroke:'white'}, {strokeWidth:4,stroke:'white', offset:.83},
            {strokeWidth:getComputedStyle(line).strokeWidth,stroke:getComputedStyle(line).stroke}], hold, 0, 'linear');
          const captions = ends.map(n => n.querySelector('text[data-observe-id$="-caption"]'));
          for (const text of [label, ...captions.filter(Boolean)]) {
            animate(text, [{fill:'white'}, {fill:'white', offset:.83}, {fill:getComputedStyle(text).fill}], hold, 0, 'linear');
          }
        }
      }});
    }
    return result;
  }
  // Only a Markdown question with an answer and a cited source can pause.
  function question() {
    const code = slide.querySelector('.scene pre code');
    if (!code || (code.children.length && !code.closest('.note'))) return [];
    const match = code.textContent.match(/^(# [^\n]*[?？])(\n\n\S[\s\S]*\n\[[^\n]+\]\([^\n]+\)\s*)$/);
    if (!match || Array.from(match[1]).length > 27 ||
        Array.from(slide.querySelector('.scene h1').textContent).length > 27) return [];
    if (!code.children.length) {
      const prompt = document.createElement('span');
      const answer = document.createElement('span');
      const syntax = document.createElement('span');
      syntax.className = 'syntax';
      syntax.textContent = '# ';
      prompt.append(syntax, match[1].slice(2));
      answer.textContent = match[2];
      code.replaceChildren(prompt, answer);
    }
    code.setAttribute('data-question', '');
    const note = slide.querySelector('.scene header p');
    const answer = code.lastElementChild;
    const nodes = [answer,note].filter(Boolean);
    return [{nodes:[]}, {nodes, play() {
      if (!score || score === 'stage') return;
      fade(answer);
      if (note) fade(note, 180);
    }}];
  }
  // Each group owns only the new marks. Previous geometry stays in place.
  function compose() {
    const group = nodes => ({ nodes, play: () => nodes.forEach((node, i) => fade(node, i * 38)) });
    switch (role) {
      case 'matrix':
        if (score) {
          const column = allIn('tr > :nth-child(3)');
          return [{nodes:[]}, {nodes:column, play() {
            // Collapsed borders are painted by the table, outside the cell's
            // opacity layer. Give the rule the same clock as the header.
            const head = column[0];
            if (head) animate(head,[{borderBottomColor:'transparent'},
              {borderBottomColor:getComputedStyle(head).borderBottomColor}],265);
            for (const cell of column) fade(cell);
          }}];
        }
        return [group([]), group(allIn('tr > :nth-child(3)'))];
      case 'comparison':
      case 'duo':
        return allIn('section').map(node => group([node]));
      case 'graph': {
        const labels = allIn('text[data-observe-id^="link-name-"]');
        return allIn('path[data-edge-id]').map((path, i) => {
          const label = labels[i];
          return { nodes:[path, label], play() {
            // Expand in both directions. These are undirected relationships.
            const len = path.getTotalLength();
            animate(path, [
              {strokeDasharray:'0 ' + len, strokeDashoffset:-len/2},
              {strokeDasharray:len + ' 0', strokeDashoffset:0},
            ], 420);
            fade(label, 180);
          }};
        });
      }
      case 'process': {
        const edges = allIn('path[data-edge-id]');
        return allIn('[data-node-id]').map((node, i) => {
          const edge = edges.find(e => e.dataset.to === node.dataset.nodeId);
          return { nodes:edge ? [edge, node] : [node], play() {
            if (edge) {
              // Clip the arrowhead together with the line, including its separate SVG subpaths.
              animate(edge, [
                {clipPath:'inset(-30% 100% -30% -1%) fill-box'},
                {clipPath:'inset(-30% -1% -30% -1%) fill-box'}
              ], 320, 0, 'ease-in-out');
            }
            fade(node, edge ? 160 : 0);
          }};
        });
      }
      case 'magnitude': {
        const bars = allIn('.plot .bar');
        const focus = bars.find(bar => bar.classList.contains('focus') && !bar.classList.contains('zero'));
        const result = [group([]), { nodes:bars, play() {
          bars.forEach(bar => {
            // A common clock preserves the ratios even between frames.
            animate(bar, [
              {clipPath:'inset(100% -100% -100vh)'},
              {clipPath:'inset(0% -100% -100vh)'}
            ], 380, 0, 'cubic-bezier(.25,.1,.25,1)');
            fade(bar.querySelector('.value'), 380);
          });
        }}];
        if (focus) result.push({ nodes:[], focus, play(old) {
          const now = getComputedStyle(focus);
          animate(focus, [old, {boxShadow:now.boxShadow, backgroundColor:now.backgroundColor}], 330);
        }});
        return result;
      }
      default: return [];
    }
  }
  function entrance() {
    if (score && role === 'poster') {
      window.traceTitle(slide, animate, running);
      return;
    }
    if (!plan.entrance.includes(role)) return;
    if (role === 'poster') allIn('.bill > div').forEach((el,i) => fade(el, i*95));
    if (role === 'topics') allIn('li').forEach((el,i) => fade(el, 60 + i*140));
    // The values are real from the first frame. Only contrast changes.
    if (role === 'magnitude') for (const bar of allIn('.bar.focus')) {
      if (score && score !== 'cut') {
        animate(bar, [{backgroundColor:'var(--panel)'}, {backgroundColor:getComputedStyle(bar).backgroundColor}], 340, 110);
        continue;
      }
      animate(bar, [{boxShadow:'inset 0 0 0 .23cqw var(--series)',backgroundColor:'var(--series)'},
        {boxShadow:getComputedStyle(bar).boxShadow,backgroundColor:getComputedStyle(bar).backgroundColor}], 520);
    }
    if (role === 'comparison') for (const phrase of allIn('section:last-child strong')) {
      animate(phrase, [{color:'white'}, {color:getComputedStyle(phrase).color}], 350, 85);
    }
    if (role === 'process') for (const item of allIn(':is(path[data-edge-id],text[data-observe-id^="detail-"])')) {
      fade(item, 145);
    }
    if (role === 'statement') {
      if (score && slide.querySelector('.crowd') !== document.querySelector('.statement .crowd')) return;
      // A single blink, confined to the eyes of one peripheral face.
      const closed = 'path("M-14 0H14M0 0V0")';
      if (!CSS.supports('d', closed)) return;
      for (const eye of allIn('.crowd .face[data-eyes="plus"] g path')) {
        const open = 'path("' + eye.getAttribute('d') + '")';
        animate(eye, [{d:open}, {d:closed, offset:.40}, {d:closed, offset:.60}, {d:open}],
          260, 600, 'ease-in-out');
      }
    }
  }
  function update() {
    controls.hidden = !enabled();
    toggle.textContent = guided ? '단계별' : '한 번에';
    toggle.setAttribute('aria-pressed', String(guided));
    restart.hidden = !guided || (!groups.length && !plan.entrance.includes(role) && !(score && role === 'poster'));
    status.textContent = groups.length > 1 ? index + 1 + ' / ' + groups.length + ' 단계' : '';
    status.title = canInspect() ? '관계 이름을 누르거나 [ ] 키로 다시 짚기 · Esc로 돌아가기' :
      '숫자 키로 단계 선택 · Shift + 좌우 화살표로 장 이동';
    back.setAttribute('aria-label', index > 0 ? '이전 단계' : '이전 장');
    next.setAttribute('aria-label', index < groups.length - 1 ? '다음 단계' : '다음 장');
    if (!stage()) return;
    back.disabled = !slide.previousElementSibling && index === 0;
    next.disabled = !slide.nextElementSibling && index >= groups.length-1;
  }
  // Inspect a visible relationship without consuming a cue. All three
  // documents and the original stroke endpoints stay where they were.
  function canInspect() {
    return score && enabled() && guided && role === 'graph' && !!groups[index]?.highlight;
  }
  function inspect(i) {
    const target = inspected === i ? -1 : i;
    stop();
    inspected = target;
    const group = groups[target];
    if (group) for (const node of group.highlight) node.dataset.inspect = '';
    update();
  }
  function present(at, animated) {
    stop();
    index = at;
    if (groups.length) {
      positions.set(stageNumber(), index);
      if (history.state?.cue?.n !== stageNumber() || history.state.cue.index !== index)
        history.replaceState({...history.state, cue:{n:stageNumber(), index}}, '');
    }
    const highlight = index < groups.length - 1 ? groups[index]?.highlight : null;
    for (const el of allIn('[data-current]')) el.removeAttribute('data-current');
    if (highlight) for (const el of highlight) el.setAttribute('data-current', '');
    let old;
    for (const [i, group] of groups.entries()) {
      for (const node of group.nodes) node.toggleAttribute('data-pending', i > index);
      if (group.focus) {
        const style = getComputedStyle(group.focus);
        old = {boxShadow:style.boxShadow, backgroundColor:style.backgroundColor};
        group.focus.toggleAttribute('data-unaccented', i > index);
      }
    }
    if (animated) {
      if (index === 0) entrance();
      groups[index]?.play?.(old);
    }
    // Repaint the whole scene at rest, avoiding antialiasing seams at
    // the boundary of a moving stroke and its stationary neighbour.
    if (running.length || (!animated && groups.length)) {
      const scene = slide.querySelector('.scene');
      const batch = running;
      scene.style.willChange = 'opacity';
      const finished = running.length ? Promise.allSettled(batch.map(a => a.finished)) :
        new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      finished.then(() => {
        if (batch === running) scene.style.removeProperty('will-change');
      });
    }
    update();
  }
  function mount(completed = false, resume = false) {
    clear();
    slide = document.querySelector('article:not([hidden])');
    role = slide?.querySelector('.short-bill') ? 'poster' : slide?.dataset.kind;
    index = 0;
    groups = [];
    if (enabled() && guided) {
      if (plan.advance.includes(role)) groups = compose();
      if (plan.explain.includes(role)) groups = role === 'graph' ? relations() : question();
      const last = Math.max(0, groups.length - 1);
      const saved = history.state?.cue;
      const previous = saved?.n === stageNumber() ? saved.index : positions.get(stageNumber());
      const restore = resume && Number.isInteger(previous) && previous >= 0 && previous <= last;
      present(restore ? previous : completed ? last : 0, !completed && !restore);
    } else update();
  }
  function reset() {
    clear();
    groups = [];
    index = 0;
    update();
  }
  toggle.onclick = () => {
    guided = !guided;
    mount(false, true);
  };
  restart.onclick = () => mount();
  // Keep ordinary navigation, hash links, source and gallery owned by the base player.
  for (const [button, direction] of [[back,-1], [next,1]]) {
    button.addEventListener('click', event => {
      if (!enabled() || !guided) return;
      const target = index + direction;
      if (target >= 0 && target < groups.length) {
        event.stopImmediatePropagation();
        present(target, direction > 0);
      } else {
        event.stopImmediatePropagation();
        const dest = stageNumber() + direction;
        if (direction < 0) returnTo = dest;
        moveTo(dest);
      }
    }, true);
  }
  addEventListener('keydown', event => {
    if (!stage() || event.altKey || event.ctrlKey || event.metaKey || event.isComposing ||
        event.target.closest?.('textarea,input,select,[contenteditable]')) return;
    const key = event.key.toLowerCase();
    if (canInspect() && !opening() && (key === '[' || key === ']' || (key === 'escape' && inspected >= 0))) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) {
        const at = inspected === -1 ? index : inspected;
        inspect(key === 'escape' ? -1 : (at + (key === '[' ? index : 1)) % (index + 1));
      }
      return;
    }
    if (key === 'escape' && (opening() || slide?.querySelector('[data-trace]'))) {
      event.preventDefault();
      event.stopImmediatePropagation();
      opening()?.click();
      stop();
      return;
    }
    if (enabled() && guided && !opening() && /^[1-9]$/.test(key) && Number(key) <= groups.length) {
      event.preventDefault();
      if (!event.repeat) present(Number(key)-1, false);
      return;
    }
    const direction = {arrowright:1, arrowleft:-1, pagedown:1, pageup:-1, ' ':event.shiftKey ? -1 : 1}[key];
    if (!direction && key !== 'r' && key !== 'a') return;
    if (key === ' ' && event.target.closest?.('button:focus-visible,a')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    if (opening()) { opening().click(); return; }
    if (direction && event.shiftKey && key.startsWith('arrow')) {
      // A detour for a question bypasses builds and remembers the point of return.
      const dest = stageNumber() + direction;
      if (dest > 0 && dest <= document.querySelectorAll('article').length) {
        if (groups.length && detour !== dest) detour = stageNumber();
        returnTo = dest;
        moveTo(dest);
      }
    } else if (direction) (direction > 0 ? next : back).click();
    else if (enabled() && key === 'a') toggle.click();
    else if (enabled() && guided && key === 'r') mount();
  }, true);
  const canvasClick = event => stage() && event.target.closest('.stage') && !event.target.closest('button,a');
  const main = document.querySelector('main');
  main.addEventListener('mousedown', event => {
    if (event.shiftKey && canvasClick(event)) event.preventDefault();
  });
  main.addEventListener('click', event => {
    if (!canvasClick(event) || !getSelection().isCollapsed ||
        (event.detail > 1 && event.pointerType !== 'touch' && !event.sourceCapabilities?.firesTouchEvents)) return;
    if (!event.shiftKey && canInspect() && !opening()) {
      const label = event.target.closest('text');
      const i = label ? groups.findIndex(group => group.nodes.includes(label)) : -1;
      if (i >= 0 && i <= index) { inspect(i); return; }
    }
    (event.shiftKey ? back : next).click();
  });
  addEventListener('hashchange', event => {
    const target = document.querySelector('article:not([hidden])');
    const number = Number(target?.dataset.number);
    // Board mode displays all articles. The URI retains the actual slide.
    const [,previous,view] = new URL(event.oldURL).hash.split('/');
    const resume = !!history.state?.cue || detour === number || (returnTo === number && positions.has(number)) ||
      (view !== 'stage' && Number(previous) === number);
    mount(stage() && number === returnTo && number < stageNumber(), resume);
    if (stage() && (detour === number || Math.abs(detour - number) > 1)) detour = undefined;
    returnTo = undefined;
  });
  reduce.addEventListener('change', () => mount(true));
  print.addEventListener('change', () => mount(true, true));
  addEventListener('beforeprint', reset);
  addEventListener('afterprint', () => mount(true, true));
  mount(false, true);
})();
