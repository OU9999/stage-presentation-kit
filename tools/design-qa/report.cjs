'use strict';
const fs = require('node:fs');
const path = require('node:path');
const escape = (x) =>
  String(x)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
function render(report, frames) {
  const { findings, scenes, shots, states } = report;
  const data = {
    frames,
    findings,
    scenes: scenes.map((s) => ({ title: s.title, line: s.line })),
    shots: shots.map(({ image, n, width, height, mode, role }) => ({ image, n, width, height, mode, role })),
    states: states.map(({ step, n, image }) => ({ step, n, image })),
  };
  const errors = findings.filter((f) => f.severity === 'error').length,
    review = findings.filter((f) => f.severity === 'review').length;
  const incomplete = findings.length - errors - review;
  const status = incomplete ? '검사 미완료' : errors ? '수정 필요' : review ? '검토 후보' : '검사 통과';
  return (
    '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' +
    escape(scenes[0].title) +
    ' · 디자인 검사</title><style>' +
    fs.readFileSync(path.join(__dirname, 'report.css'), 'utf8') +
    '</style>' +
    '<body><main><header><b><i></i> DESIGN QA</b><span>' +
    escape(report.style) +
    '　/　' +
    escape(report.browser) +
    '</span><a href="report.json">JSON ↗</a></header>' +
    '<section class="hero"><div><small>' +
    escape(report.source) +
    '</small><h1>' +
    escape(scenes[0].title) +
    '</h1></div><div class="status' +
    (findings.length ? ' issues' : '') +
    '">' +
    status +
    '</div></section>' +
    '<p class="stats">' +
    scenes.length +
    '장　 ' +
    shots.length +
    '개 화면　 ' +
    states.length +
    '개 추가 상태　 ·　 오류 ' +
    errors +
    '　 검토 ' +
    review +
    '　 미완료 ' +
    incomplete +
    '</p>' +
    '<nav><button id="all">전체</button><button id="issues">문제만</button><select aria-label="검사한 화면" id="screen"></select>' +
    '<button id="prev" aria-label="이전">←</button><span id="pos"></span><button id="next" aria-label="다음">→</button></nav>' +
    '<article><div><div id="display"></div><div id="phases"></div><div id="neighbors"></div></div><aside id="detail"></aside></article>' +
    '<details><summary>규칙별 검사 내역</summary><div class="table"><table><thead><tr><th>규칙</th><th>판정 수</th><th>통과</th><th>오류</th><th>검토</th><th>미완료</th><th>비대상 화면</th></tr></thead><tbody>' +
    Object.entries(report.counts)
      .map(
        ([id, c]) =>
          '<tr><td>' +
          escape(id) +
          '</td>' +
          Object.values(c)
            .map((v) => '<td>' + v + '</td>')
            .join('') +
          '</tr>',
      )
      .join('') +
    '</tbody></table></div></details><footer>실제 화면의 자동 검사 결과입니다. 시각 승인과 별도로 관리합니다.</footer></main>' +
    '<script>(' +
    viewer.toString() +
    ')(' +
    JSON.stringify(data).replaceAll('<', '\\u003c') +
    ')</script></body></html>'
  );
}
function viewer(data) {
  const $ = (id) => document.getElementById(id);
  function tag(kind, text, parent, cls) {
    const el = document.createElement(kind);
    el.textContent = text;
    el.className = cls || '';
    parent.append(el);
    return el;
  }
  const button = (label, parent, fn) => {
    const b = tag('button', label, parent);
    b.onclick = fn;
    return b;
  };
  const url = (f) => data.frames + '/' + f.image.name;
  const names = {
    base: '완성',
    enter: '진입',
    middle: '중간',
    end: '전환 끝',
    axes: '축',
    before: '이전 값',
    both: '두 계열',
    reduced: '동작 줄이기',
  };
  const name = (step) =>
    names[step] || (step.startsWith('intro-') ? '도입 ' + (Number(step.slice(6)) + 1) : step);
  let issueOnly = data.findings.length > 0,
    idx = 0,
    step = 'base';
  const options = data.shots.filter((s) => s.n === 1);
  for (const s of options)
    $('screen').add(
      new Option((s.mode === 'stage' ? '발표' : '읽기') + '  ' + s.width + ' × ' + s.height, s.width),
    );
  const match = (s, f) => s.n === f.n && s.width === f.width && s.mode === f.mode;
  const list = () => (issueOnly ? data.findings : data.scenes);
  function jump(i) {
    idx = i;
    step = issueOnly ? list()[i].step : 'base';
    draw();
  }
  function select(n, w) {
    issueOnly = false;
    $('screen').value = w;
    jump(n - 1);
  }
  function draw() {
    const chosen = issueOnly ? list()[idx] : null;
    const n = chosen ? chosen.n : idx + 1;
    const s = data.shots.find((v) => v.n === n && v.width === (chosen?.width || +$('screen').value));
    $('screen').value = s.width;
    const scene = data.scenes[n - 1],
      current = data.findings.filter((f) => match(s, f));
    const extras = data.states.filter((f) => f.n === n && s.width === options[0].width);
    const shown = extras.find((f) => f.step === step) || s;
    $('issues').disabled = !data.findings.length;
    for (const id of ['all', 'issues'])
      $(id).setAttribute('aria-pressed', String((id === 'issues') === issueOnly));
    $('prev').disabled = idx === 0;
    $('next').disabled = idx + 1 === list().length;
    $('pos').textContent = idx + 1 + ' / ' + list().length;
    for (const id of ['detail', 'phases', 'display', 'neighbors']) $(id).replaceChildren();
    const d = $('detail');
    tag('small', n + '장　/　원고 ' + scene.line + '행　/　' + s.role, d);
    tag('h2', scene.title, d);
    const link = tag('a', '', $('display'));
    link.href = url(shown);
    link.target = '_blank';
    const img = tag('img', '', link);
    img.src = link.href;
    img.alt = scene.title;
    if (!current.length) tag('p', '이 화면에서 감지한 문제가 없습니다.', d);
    for (const f of current) {
      const card = tag('div', '', d, f === chosen ? 'selected' : '');
      button(f.id + ' · ' + name(f.step), card, () => {
        issueOnly = true;
        jump(data.findings.indexOf(f));
      });
      tag('h3', f.message, card);
      const value = (x) =>
        Array.isArray(x) ? x.join(' · ') : typeof x === 'object' ? JSON.stringify(x) : String(x);
      tag('p', '실측　' + value(f.actual), card);
      tag('p', '기준　' + value(f.expected) + (f.unit ? ' (' + f.unit + ')' : ''), card);
      if (f.related) button('비교할 ' + f.related + '장', card, () => select(f.related, s.width));
      if ((!chosen || chosen === f) && (f.step === step || f.step === 'print')) {
        const [x, y, r, b] = f.box,
          mark = tag('i', '', link);
        const height = shown.image.height || s.height;
        mark.style.cssText =
          'left:' +
          (100 * x) / s.width +
          '%;top:' +
          (100 * y) / height +
          '%;width:' +
          (100 * (r - x)) / s.width +
          '%;height:' +
          (100 * (b - y)) / height +
          '%';
      }
    }
    if (extras.length)
      for (const f of [{ step: 'base' }, ...extras]) {
        const b = button(name(f.step), $('phases'), () => {
          step = f.step;
          draw();
        });
        b.setAttribute('aria-pressed', String(f.step === step));
      }
    if (data.scenes.length > 1)
      for (const f of data.shots.filter((f) => f.width === s.width && Math.abs(f.n - n) <= 1)) {
        const b = button(f.n + '장 ' + data.scenes[f.n - 1].title, $('neighbors'), () =>
          select(f.n, s.width),
        );
        const img = new Image();
        img.src = url(f);
        img.alt = '';
        b.prepend(img);
      }
    const open = tag('a', '원본 PNG ↗', d);
    open.href = url(shown);
    open.target = '_blank';
  }
  $('all').onclick = () => select(issueOnly ? list()[idx].n : idx + 1, +$('screen').value);
  $('issues').onclick = () => {
    issueOnly = true;
    jump(0);
  };
  $('screen').onchange = () => select(issueOnly ? list()[idx].n : idx + 1, +$('screen').value);
  $('prev').onclick = () => jump(idx - 1);
  $('next').onclick = () => jump(idx + 1);
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'SELECT') return;
    if (e.key === 'ArrowLeft') $('prev').click();
    if (e.key === 'ArrowRight') $('next').click();
  });
  jump(0);
}
module.exports = { render };
