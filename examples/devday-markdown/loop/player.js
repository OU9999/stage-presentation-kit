(() => {
  const sound = new Audio();
  sound.hidden = true;
  document.body.append(sound);
  const focus = document.querySelector('.focus-mode');
  const leave = document.createElement('button');
  leave.className = 'leave';
  leave.textContent = '화면 축소';
  document.body.append(leave);
  let playing, frame, generation = 0;
  function stop() {
    generation++;
    cancelAnimationFrame(frame);
    sound.pause();
    if (!playing) return;
    playing.classList.remove('running');
    playing.setAttribute('aria-label',playing.dataset.label);
    playing.querySelector('.action').textContent = playing.dataset.label;
    playing.parentNode.querySelector('.cursor').hidden = true;
    playing.parentNode.querySelector('.now')?.classList.remove('now');
    playing = null;
  }
  function update() {
    if (!playing || !isFinite(sound.duration)) return;
    const host = playing.parentNode;
    const phase = (sound.currentTime / sound.duration * Number(host.dataset.count)) % 1;
    const line = host.querySelector('.cursor');
    line.style.left = 100*(Number(host.dataset.start)+phase*Number(host.dataset.length))+'%';
    line.hidden = false;
    for (const note of host.querySelectorAll('[data-tick]')) {
      const start = Number(note.dataset.tick);
      note.classList.toggle('now', phase*16 >= start && phase*16 < start+Number(note.dataset.ticks));
    }
    frame = requestAnimationFrame(update);
  }
  function play(button) {
    const wasPlaying = playing === button;
    stop();
    if (wasPlaying) return;
    const token = generation;
    playing = button;
    button.classList.add('running');
    button.querySelector('.action').textContent = '정지';
    button.setAttribute('aria-label','정지');
    sound.src = button.parentNode.dataset.src;
    sound.play().then(() => {
      if (generation === token) update();
    }).catch(error => {
      if (generation !== token) return;
      stop();
      button.setAttribute('aria-label','다시 시도');
      button.querySelector('.action').textContent = '다시 시도';
    });
  }
  sound.addEventListener('ended',stop);
  document.querySelectorAll('.play').forEach(btn=>btn.addEventListener('click',() => {
    if (document.body.dataset.view !== 'board') play(btn);
  }));
  function sync() {
    const stage = document.body.dataset.view === 'stage';
    if (!stage) document.body.classList.remove('focus-view');
    leave.hidden = !document.body.classList.contains('focus-view');
    focus.hidden = !stage;
    const final = document.querySelector('article:last-child');
    final.dataset.caption = final.dataset.number.padStart(2,'0')+'　마무리';
    if (!final.hidden && document.body.dataset.view !== 'board') document.querySelector('.kind').textContent = '마무리';
    document.querySelectorAll('.stage .play').forEach(btn=>btn.disabled=!stage);
  }
  function toggle() {
    if (document.body.dataset.view !== 'stage') return;
    document.body.classList.toggle('focus-view');
    sync();
  }
  focus.onclick = leave.onclick = toggle;
  addEventListener('hashchange',()=>{stop();sync()});
  addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop()});
  addEventListener('keydown',e=>{
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || document.body.dataset.view!=='stage') return;
    if (e.key.toLowerCase()==='f' || (e.key==='Escape'&&!leave.hidden)) toggle();
    if (e.code==='Space' && !e.target.closest('button,a')) {
      const btn = document.querySelector('article:not([hidden]) .stage .play');
      if (btn) { e.preventDefault(); play(btn); }
    }
  });
  sync();
})();
