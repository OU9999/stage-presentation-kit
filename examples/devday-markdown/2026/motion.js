(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const print = matchMedia('print');
  const opening = document.querySelector('.opening');
  const replay = document.createElement('button');
  const available = () => document.body.dataset.view === 'stage' &&
    !reduce.matches && !print.matches && typeof Element.prototype.animate === 'function';
  let running = [];
  function reset() {
    for (const a of running) a.cancel();
    running = [];
    if (opening) opening.hidden = true;
    replay.hidden = !available();
  }
  function play() {
    if (!available()) return;
    reset();
    opening.hidden = false;
    const duration = 2950;
    const frames = [...opening.children];
    // One timeline for every cut, including the brief change of gaze.
    for (const [i,frame] of frames.entries()) {
      const start = Number(frame.dataset.at) / duration;
      const end = i+1<frames.length ? Number(frames[i+1].dataset.at)/duration : 1;
      running.push(frame.animate([
        {opacity:0,offset:0},{opacity:0,offset:start},{opacity:1,offset:start},{opacity:1,offset:end},{opacity:0,offset:end},{opacity:0,offset:1}
      ],{duration,easing:'linear'}));
    }
    running[0].onfinish = event => { if (event.target===running[0]) reset(); };
  }
  if (opening) {
    replay.className = 'play-intro';
    replay.textContent = '오프닝';
    replay.title = 'I로 오프닝 재생';
    document.querySelector('.focus-mode').before(replay);
    replay.onclick = play;
    opening.onclick = reset;
  }
  addEventListener('keydown', event => {
    if (event.key==='Escape') reset();
    if (opening && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey &&
        event.key.toLowerCase()==='i') play();
  });
  addEventListener('hashchange', () => {
    reset();
    if (!available()) return;
    const slide = document.querySelector('article:not([hidden])');
    // Keep endpoints, numbers and labels in their final positions.
    const items = slide.querySelectorAll('.branching [data-edge-id],.series svg,.terms .face g,.paired .rail i');
    for (const [i,node] of items.entries()) running.push(node.animate(
      [{opacity:.3},{opacity:1}],{duration:240,delay:Math.min(i,4)*46,fill:'backwards',easing:'ease-out'}
    ));
  });
  print.addEventListener('change',reset);
  reduce.addEventListener('change',reset);
  addEventListener('beforeprint',reset);
  reset();
})();
