// Installed by the offline QA runner only. The deck owns its clock and every event handler.
(() => {
  const ticks = [], inputs = [];
  const active = () => document.querySelector('article:not([hidden])');
  const round = n => Math.round(n * 100) / 100;
  const read = e => e.textContent.trim();
  const box = e => {
    const r = e.getBoundingClientRect();
    return [r.x,r.y,r.width,r.height].map(round);
  };
  const visible = e => e.checkVisibility({visibilityProperty:true, opacityProperty:true});
  const show = e => visible(e) ? round(+getComputedStyle(e).opacity) : 0;
  function state() {
    const step = document.querySelector('.cue-count')?.textContent;
    return [Number(active().dataset.number), step ? parseInt(step) : 1];
  }

  // Test the actual path geometry after all transforms. Check the first subpath only
  // for process arrows, which also contain a separate arrowhead.
  function edge(path) {
    const {from,to} = path.dataset;
    const label = path.nextElementSibling?.matches('text') ? path.nextElementSibling : null;
    const coords = path.getAttribute('d').trim().split(/(?=M)/);
    const segment = coords.length > 1 ? path.cloneNode(false) : path;
    if (path !== segment) segment.setAttribute('d',coords[0]);
    const distance = (id,length) => {
      const pt = segment.getPointAtLength(length).matrixTransform(path.getScreenCTM());
      const node = path.ownerSVGElement.querySelector('g[data-node-id="'+id+'"] ellipse');
      const {x,y,width,height} = node.getBoundingClientRect();
      return round(Math.max(0,Math.hypot(pt.x - (x+width/2),pt.y - (y+height/2)) - width/2));
    };
    return {from,to,line:show(path),name:label && read(label),label:label && show(label),
      pieces:coords.length,dash:getComputedStyle(path).strokeDasharray,
      markers:[getComputedStyle(path).markerStart,getComputedStyle(path).markerEnd],
      gaps:[distance(from,0),distance(to,segment.getTotalLength())]};
  }

  function sample() {
    const scene = active().querySelector('.scene');
    const all = s => [...scene.querySelectorAll(s)];
    const primary = scene.querySelector('.bill,h1');
    const point = {time:round(performance.now()),state:state(),stage:box(scene),
      title:primary && box(primary),text:scene.innerText.replace(/\s+/g,' ').trim(),
      effects:document.getAnimations().map(a => [a.effect.target.nodeName,round(a.currentTime),a.effect.getComputedTiming().endTime])};
    if (scene.querySelector('.bar')) {
      point.ticks = all('.ticks span').map(e => [read(e),box(e)]);
      point.bars = all('.bar').map(e => {
        const label = e.querySelector('.label'), value = e.querySelector('.value');
        return {name:read(label),value:read(value),bar:box(e),number:box(value),label:box(label),
          visible:[e,label,value].every(visible),clip:getComputedStyle(e).clipPath,fill:getComputedStyle(e).backgroundColor};
      });
    }
    if (scene.querySelector('[data-edge-id]')) {
      point.edges = all('path[data-edge-id]').map(edge);
      point.nodes = all('g[data-node-id]').map(g => [g.dataset.nodeId,box(g.querySelector('ellipse')),
        ...[...g.querySelectorAll('text')].map(t=>[read(t),show(t)])]);
    }
    if (scene.querySelector('code')) {
      const code = scene.querySelector('code');
      point.code = [read(code),box(code),...Array.from(code.children,e=>[show(e),box(e)])];
    }
    if (scene.querySelector('table')) point.table = all('th,td').map(e=>[read(e),box(e),show(e)]);
    if (scene.querySelector('.bill')) point.poster = all('.bill > div').map(e=>[box(e),getComputedStyle(e).clipPath]);
    if (scene.querySelector('.crowd')) point.eyes = all('.face[data-eyes=plus] g path').map(p=>getComputedStyle(p).d);
    point.groups = all('p,blockquote,li,section').map(e=>[box(e),show(e)]);
    return point;
  }

  let recording = false, pending = null;
  addEventListener('keydown', e => {
    if (!recording || e.repeat || !e.isTrusted || !['f','ArrowRight'].includes(e.key)) return;
    pending = {key:e.key,event:round(e.timeStamp),listener:round(performance.now()),before:state()};
    inputs.push(pending);
  },true);
  function tick(t) {
    if (!recording) return;
    ticks.push(round(t));
    if (pending) {
      const same = state().join() === pending.before.join();
      if (pending.key === 'f' ? document.body.classList.contains('focus-view') : !same) {
        const now = performance.now();
        pending.toFrameMs = round(now - pending.event);
        pending.first = sample();
        const effects = pending.first.effects;
        const end = Math.max(0,...effects.map(([,now,end])=>end-now));
        // Track the half-way point of an actual running effect, including its delay.
        // For an instantaneous cut record the next frame explicitly.
        pending.sampleAt = now + end/2;
        pending.sampleKind = end ? 'in-flight' : 'cut';
        const item = pending;
        pending = null;
        function observe() {
          if (performance.now() < item.sampleAt) return requestAnimationFrame(observe);
          item.mid = sample();
        }
        requestAnimationFrame(observe);
      }
    }
    requestAnimationFrame(tick);
  }
  window.practice = {
    begin() { recording = true; requestAnimationFrame(tick); },
    settle() { inputs.at(-1).rest = sample(); },
    finish() { recording = false; return {ticks,inputs,stop:round(performance.now())}; },
    sample, state
  };
})();
