(() => {
  const focus = document.querySelector('.focus-mode');
  const leave = document.createElement('button');
  leave.className = 'leave';
  leave.textContent = '화면 축소';
  document.body.append(leave);
  function sync() {
    const stage = document.body.dataset.view==='stage';
    if (!stage) document.body.classList.remove('focus-view');
    leave.hidden = !document.body.classList.contains('focus-view');
    focus.hidden = !stage;
  }
  function toggle() {
    if (document.body.dataset.view!=='stage') return;
    document.body.classList.toggle('focus-view');
    sync();
  }
  focus.onclick = leave.onclick = toggle;
  addEventListener('hashchange',sync);
  addEventListener('keydown',event=>{
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key.toLowerCase()==='f' || (event.key==='Escape'&&!leave.hidden)) toggle();
  });
  sync();
  for (const button of document.querySelectorAll('.copy-prompt')) {
    const label = button.textContent;
    let timer;
    button.onclick = async () => {
      const quote = button.parentElement.querySelector('blockquote p');
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(quote.textContent);
        button.textContent = '복사했어요';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(quote);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        button.textContent = '선택된 문장을 복사하세요';
      }
      timer = setTimeout(()=>{button.textContent=label},2400);
    };
  }
})();
