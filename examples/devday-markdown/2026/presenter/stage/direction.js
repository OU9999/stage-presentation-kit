(() => {
  'use strict';
  // A short emphasized phrase, its particle and the predicate after it
  // form one reading unit. Leave explicit breaks and rich spans untouched.
  for (const h of document.querySelectorAll('.statement h1')) {
    const mark = h.querySelector(':scope > strong:only-child');
    if (!mark || !/\S\s+\S/.test(mark.textContent) || !/\s$/.test(mark.previousSibling?.textContent || '')) continue;
    const phrase = document.createElement('span');
    phrase.className = 'phrase';
    mark.before(phrase);
    while (phrase.nextSibling) phrase.append(phrase.nextSibling);
  }
  // Treat a sentence in the credit position as potentially essential.
  // A short attribution without sentence punctuation stays a credit.
  for (const p of document.querySelectorAll('.scene.quote > p')) {
    if (/[.!?。！？]$/.test(p.textContent.trim())) p.classList.add('instruction');
  }
  for (const quote of document.querySelectorAll('.scene.quote blockquote')) {
    const copy = quote.querySelector('p');
    if (!copy) continue;
    const lines = copy.innerHTML.split('<br>').map(line=>line.replace(/<[^>]*>/g,''));
    if (lines.length <= 2 && lines.every(line=>[...line].length<=12) &&
        /[?？]$/.test(copy.textContent.trim())) quote.classList.add('question');
    else if (!quote.nextElementSibling?.classList.contains('instruction')) quote.classList.add('excerpt');
  }
  // Tag Markdown questions before measuring both the static and guided pages.
  for (const code of document.querySelectorAll('.scene.code pre code')) {
    if (!code.children.length && /^# [^\n]*[?？]\n\n\S[\s\S]*\n\[[^\n]+\]\([^\n]+\)\s*$/.test(code.textContent)) {
      const rows = code.textContent.trimEnd().split('\n');
      const width = line => Array.from(line).reduce((em,c) => em + (c.charCodeAt(0)<128 ? .62 : 1), 0);
      if (rows.length <= 7 && Math.max(...rows.map(width)) < 25 && width(rows[0]) < 19) {
        code.closest('.scene').classList.add('note');
        // Keep the same text runs when replaying, printing or reducing motion.
        const original = code.textContent;
        const prompt = document.createElement('span');
        const syntax = document.createElement('span');
        syntax.textContent = '# ';
        syntax.className = 'syntax';
        prompt.append(syntax,rows[0].slice(2));
        const answer = document.createElement('span');
        const evidence = document.createElement('span');
        const reference = original.lastIndexOf('\n[');
        evidence.className = 'reference';
        evidence.textContent = original.slice(reference+1);
        answer.append(original.slice(rows[0].length,reference+1), evidence);
        code.replaceChildren(prompt, answer);
      }
    }
  }
})();

// The original letters stay in normal flow. A temporary outline and a sparse
// field of points follow each row's actual ink, including right-aligned runs.
window.traceTitle = (slide, animate, running) => {
  const bill = slide.querySelector('.bill');
  if (!bill || !CSS.supports('-webkit-text-stroke','1px')) return;
  const copy = bill.cloneNode(true);
  copy.setAttribute('aria-hidden','true');
  copy.dataset.trace = '';
  bill.after(copy);
  const duration = ({cut:1760,axis:3170,stage:2140})[document.body.dataset.score];
  const rows = [...bill.children];
  const start = [0,.33,.49,.68];
  const end = [.33,.66,.85,1];
  const wipe = (a,b) => ({clipPath:'inset(-4% '+(100-b)+'% -4% '+a+'%)'});
  for (const [i,row] of rows.entries()) {
    const delay = start[i]*duration, span = (end[i]-start[i])*duration;
    const box = row.getBoundingClientRect();
    if (!box.width) continue;
    const range = document.createRange();
    range.selectNodeContents(row);
    const parts = [...range.getClientRects()].filter(r => r.width);
    if (!parts.length) continue;
    const x = Math.min(...parts.map(r => (r.left-box.left)/box.width*100))-.5;
    const y = Math.max(...parts.map(r => (r.right-box.left)/box.width*100))+.5;
    const layer = copy.children[i];
    const line = document.createElement('canvas');
    line.width=1600; line.height=216;
    layer.append(line);
    const context = line.getContext('2d');
    context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--session');
    // Sample only occupied parts of the row. The seed does not depend on time.
    let seed = i+1;
    const random = () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296);
    for (let c=9;c<line.width;c+=18) {
      const pos = box.left+box.width*c/line.width;
      if (!parts.some(r=>pos>=r.left && pos<=r.right)) continue;
      for (let r=18;r<208;r+=22) if (random()<.26) {
        context.beginPath();context.arc(c,r,5+random()*4,0,2*Math.PI);context.fill();
      }
    }
    const sweep = (element, lead, tail) => animate(element,[
      {...wipe(x,x), offset:0}, {...wipe(x,y),offset:lead}, {...wipe(y,y),offset:1}
    ],span*tail,delay,'linear');
    sweep(layer,.77,.98);
    sweep(line,.78,.78);
    animate(row,[wipe(x,x),wipe(x,y)],span*.70,delay+span*.28,'linear');
  }
  Promise.allSettled(running.map(a=>a.finished)).then(()=>copy.remove());
};

// Optical corrections apply to the Latin display face only. A short line
// retains its deliberate negative space. Never stretch individual glyphs to
// justify text. A hidden board slide is measured when it becomes visible.
(() => {
  const posters = [...document.querySelectorAll('.poster .bill')].filter(bill =>
    /^[\x20-\x7e‘’“”–—…]+$/.test(bill.textContent));
  if (!posters.length) return;
  for (const bill of posters) {
    bill.classList.add('latin');
    const walker = document.createTreeWalker(bill,NodeFilter.SHOW_TEXT);
    const runs = [];
    while (walker.nextNode()) if (/[f’R]/.test(walker.currentNode.data)) runs.push(walker.currentNode);
    for (const text of runs) text.replaceWith(...text.data.split(/([f’R])/).map(chunk=>{
      if (!/^[f’R]$/.test(chunk)) return chunk;
      const glyph = document.createElement('span');
      glyph.className = chunk==='R' ? 'leg' : chunk==='f' ? 'hook' : 'apostrophe';
      if (chunk==='R') {
        const bowl = document.createElement('span');
        bowl.textContent = chunk;
        glyph.append(bowl);
      } else glyph.textContent = chunk;
      return glyph;
    }));
    for (const row of bill.children) {
      // Join across the optical spans, but never across a space or line break.
      for (const f of row.querySelectorAll('.hook')) {
        const r = document.createRange();
        r.selectNodeContents(row);
        r.setEndAfter(f);
        const next = row.textContent[r.toString().length];
        if (['t','i','l'].includes(next)) f.dataset.join = next;
      }
    }
  }
  function align() {
    for (const bill of posters) {
      if (!bill.clientWidth || bill.dataset.measured) continue;
      for (const row of bill.children) {
        const run = row.querySelector(':scope > :is(span,strong):only-child');
        if (!run || run.querySelector('em') || !/\S\s+\S/.test(run.textContent)) continue;
        const share = run.getBoundingClientRect().width / row.getBoundingClientRect().width;
        if (share > .94 && share < 1) run.classList.add('flush');
      }
      bill.dataset.measured = 'true';
    }
  }
  document.fonts.ready.then(align);
  addEventListener('hashchange',align);
})();
