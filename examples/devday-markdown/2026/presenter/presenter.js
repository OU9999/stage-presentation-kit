(() => {
  'use strict';
  const plan = JSON.parse(document.getElementById('presentation-plan').textContent);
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
  let slide, role, returnTo, groups = [], index = 0, guided = true, running = [];
  const allIn = selector => [...slide.querySelectorAll('.scene ' + selector)];
  const animate = (node, frames, duration, delay = 0, easing = 'cubic-bezier(.2,.65,.28,1)') => {
    running.push(node.animate(frames, { duration, delay, easing, fill:'backwards' }));
  };
  const fade = (node, delay = 0) => animate(node, [{opacity:0}, {opacity:1}], 265, delay);
  function stop() {
    for (const animation of running) animation.cancel();
    slide?.querySelector('.scene')?.style.removeProperty('will-change');
    running = [];
  }
  function clear() {
    stop();
    if (slide) {
      for (const el of allIn('[data-pending]')) el.removeAttribute('data-pending');
      for (const el of allIn('[data-unaccented]')) el.removeAttribute('data-unaccented');
    }
  }
  // Each group owns only the new marks. Previous geometry stays in place.
  function compose() {
    const group = nodes => ({ nodes, play: () => nodes.forEach((node, i) => fade(node, i * 38)) });
    switch (role) {
      case 'matrix':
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
    if (!plan.entrance.includes(role)) return;
    if (role === 'poster') allIn('.bill > div').forEach((el,i) => fade(el, i*95));
    if (role === 'topics') allIn('li').forEach((el,i) => fade(el, 60 + i*140));
    if (role === 'statement') {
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
    restart.hidden = !guided || (!groups.length && !plan.entrance.includes(role));
    status.textContent = groups.length > 1 ? index + 1 + ' / ' + groups.length + ' 단계' : '';
    if (!stage()) return;
    back.disabled = !slide.previousElementSibling && index === 0;
    next.disabled = !slide.nextElementSibling && index >= groups.length-1;
  }
  function present(at, animated) {
    const rewind = at < index;
    stop();
    index = at;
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
      groups[index]?.play(old);
    }
    // Repaint the whole scene at rest, avoiding antialiasing seams at
    // the boundary of a moving stroke and its stationary neighbour.
    if (running.length || rewind) {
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
  function mount(completed = false) {
    clear();
    slide = document.querySelector('article:not([hidden])');
    role = slide?.dataset.kind;
    index = 0;
    groups = [];
    if (enabled() && guided) {
      if (plan.advance.includes(role)) groups = compose();
      present(completed ? Math.max(0, groups.length - 1) : 0, !completed);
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
    mount();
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
      } else if (direction < 0) returnTo = Number(slide.dataset.number) - 1;
    }, true);
  }
  addEventListener('keydown', event => {
    if (!stage() || event.altKey || event.ctrlKey || event.metaKey || event.isComposing ||
        event.target.closest?.('textarea,input,select,[contenteditable]')) return;
    const key = event.key.toLowerCase();
    const direction = {arrowright:1, arrowleft:-1, pagedown:1, pageup:-1, ' ':event.shiftKey ? -1 : 1}[key];
    if (!direction && key !== 'r' && key !== 'a') return;
    if (key === ' ' && event.target.closest?.('button:focus-visible,a')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    if (opening()) { opening().click(); return; }
    if (direction) (direction > 0 ? next : back).click();
    else if (enabled() && key === 'a') toggle.click();
    else if (enabled() && guided && key === 'r') mount();
  }, true);
  const canvasClick = event => stage() && event.target.closest('.stage') && !event.target.closest('button,a');
  const main = document.querySelector('main');
  main.addEventListener('mousedown', event => {
    if (event.shiftKey && canvasClick(event)) event.preventDefault();
  });
  main.addEventListener('click', event => {
    if (!canvasClick(event) || !getSelection().isCollapsed || event.detail > 1) return;
    (event.shiftKey ? back : next).click();
  });
  addEventListener('hashchange', () => {
    const target = document.querySelector('article:not([hidden])');
    mount(stage() && Number(target?.dataset.number) === returnTo);
    returnTo = undefined;
  });
  reduce.addEventListener('change', () => mount(true));
  print.addEventListener('change', () => mount(true));
  addEventListener('beforeprint', reset);
  addEventListener('afterprint', () => mount(true));
  mount();
})();
