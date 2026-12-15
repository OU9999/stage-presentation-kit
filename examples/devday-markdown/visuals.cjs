'use strict';

// Only a complete, unambiguous cell can turn into a chart mark.
const plain = node => node.value ?? node.children.map(plain).join('');
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function table(node, width = 2, allowHeaderEmphasis = false) {
  const [head, body] = node.children;
  if (!body) return null;
  const cells = body.children.map(row => row.children);
  const headers = head.children[0].children;
  const content = cell => cell.children.filter(n => n.value !== '');
  const simple = cell => {
    const parts = content(cell);
    return parts.length === 1 && plain(cell).trim() && (parts[0].type === 'text'
      || (parts[0].tag === 'strong' && parts[0].children.every(n => n.type === 'text')));
  };
  const bold = cell => content(cell)[0].tag === 'strong';
  if (headers.length !== width || !headers.every(simple) || !cells.length
    || !cells.every(row => row.length === width && row.every(simple))
    || (!allowHeaderEmphasis && headers.some(bold))) return null;
  return {
    headers: headers.map(plain), headerBold: headers.map(bold),
    rows: cells.map(row => ({ pair: row.map(plain), bold: row.map(bold) }))
  };
}

function consecutive(labels, suffix) {
  const values = labels.map(label => {
    const m = /^(\d{1,4})(주|월|년)$/.exec(label);
    if (!m || m[2] !== suffix || (suffix === '월' && +m[1] > 12)) return NaN;
    return +m[1];
  });
  return values.every((value, i) => value > 0 && (!i || value === values[i-1] + 1));
}

function measured(node) {
  const parsed = table(node) ?? table(node, 3, true);
  if (!parsed) return;
  const { rows, headers, headerBold } = parsed;
  const count = rows.length;
  const names = rows.map(row => row.pair[0]);
  const chosen = rows.findIndex(row => row.bold.some(Boolean));
  if (count > 8 || new Set(names).size !== count || headers.some(h => h.length > 12)
    || [...rows.flatMap(row => row.bold), ...headerBold].filter(Boolean).length > 1) return;
  if (headers.length === 3 && headers[0] === '기준') {
    if (count <= 5 && !headerBold[0] && chosen < 0 && rows.every(row => row.pair.every(s => s.length <= 15))) {
      return { kind: 'matrix', column: headerBold.indexOf(true) };
    }
    return;
  }
  if (headerBold.some(Boolean)) return;
  const key = headers.join('|');
  if (key === '단계|작업' || key === '시점|이정표') {
    if (count < 3 || count > 4 || rows.some(row => row.pair.some(s => s.length > 7))) return;
    if (headers[0] === '시점' && !consecutive(names, names[0].at(-1))) return;
    return { kind: headers[0] === '단계' ? 'process' : 'timeline', rows, chosen };
  }
  const measures = rows.flatMap(row => row.pair.slice(1)).map(s => /^(0|[1-9]\d{0,3})(%|초|분|건|명|회|개|ms|배|일)$/.exec(s));
  if (measures.some(m => !m || m[2] !== measures[0][2] || (m[2] === '%' && +m[1] > 100))) return;
  const unit = measures[0][2];
  const values = measures.map(m => +m[1]);
  const max = Math.max(...values);
  const spec = { names, unit, values, max, chosen, headers };
  if (key === '지표|값' && count === 1 && names[0].length <= 18) return { ...spec, kind: 'metric' };
  if (names.some(n => n.length > 9) || !max || count < 2) return;
  if (headers.length === 3) {
    if (key !== '항목|이전|이후' || count > 4 || rows.some(r => r.bold[1])) return;
    // Touching endpoints would imply a tie. Leave close pairs in the source table.
    if (rows.some((_, i) => Math.abs(values[i*2] - values[i*2+1]) / max < .08)) return;
    return { ...spec, kind: 'paired' };
  }
  if (headers[1] === '구성비') {
    if (unit === '%' && count <= 4 && values.reduce((a,b) => a+b,0) === 100
      && values.every((n,i) => n >= 14 && names[i].length <= 6)) return { ...spec, kind: 'share' };
    return;
  }
  const suffix = new Map([['주차','주'],['월','월'],['연도','년']]).get(headers[0]);
  if (suffix && count >= 3 && consecutive(names, suffix)) return { ...spec, kind:'trend' };
  if (headers[0] === '항목' && headers[1] !== '배정 시간' && count <= 4
    && values.every(n => n === 0 || n/max >= .08)) {
    return { ...spec, kind: 'magnitude', bars: names.map((label,i) =>
      ({ label, amount:values[i], unit, focus:i === chosen })) };
  }
}

function drawData(spec, heading, note) {
  const { kind, names, unit, values, max, chosen, headers } = spec;
  const label = i => escape(names[i]);
  const focus = i => i === chosen ? ' selected' : '';
  const value = i => values[i] + unit;
  const top = `<header>${heading}${note}</header>`;
  if (kind === 'metric') {
    return `<div class="figure${focus(0)}">${values[0]}<small>${unit}</small></div>
      <header>${heading}<div class="measure">${label(0)}</div>${note}</header>`;
  }
  if (kind === 'share') {
    const segments = names.map((_,i) => `<li class="piece${focus(i)}" style="width:${values[i]}%">
      <b>${value(i)}</b><span>${label(i)}</span></li>`);
    return top + `<ul aria-label="${escape(headers[0])} 구성비">${segments.join('')}</ul>`;
  }
  if (kind === 'trend') {
    const xs = values.map((_,i) => i * 1000 / (values.length - 1));
    const ys = values.map(n => 240 * (1 - n / max));
    const points = xs.map((x,i) => x + ',' + ys[i]).join(' ');
    const ticks = names.map((_,i) => `<li class="sample${focus(i)}" style="left:${xs[i]/10}%;--y:${ys[i]/2.4}%">
      <span>${label(i)}</span><b>${value(i)}</b></li>`);
    return top + `<div class="series"><svg aria-hidden="true" viewBox="0 0 1000 240" preserveAspectRatio="none">
      <polyline points="${points}" fill="none" stroke="var(--link)" stroke-width="3.5" stroke-linejoin="round"/>
      </svg><ol aria-label="${escape(headers.join('별 '))}">${ticks.join('')}</ol></div>`;
  }
  if (kind === 'paired') {
    const lines = names.map((_,i) => {
      const ends = [values[i*2],values[i*2+1]].map(n=>100*n/max);
      const dots = ends.map((x,j) => `<span class="point ${j ? 'after' : 'before'} ${x < ends[1-j] ? 'low' : 'high'}"
        style="left:${x}%"><b>${value(i*2+j)}</b></span>`);
      return `<li class="pair-row${focus(i)}">${label(i)}
        <div class="rail"><i style="left:${Math.min(...ends)}%;width:${Math.abs(ends[1]-ends[0])}%"></i>${dots.join('')}</div></li>`;
    });
    return top + `<div class="key"><span class="before">이전</span><span class="after">이후</span></div><ul>${lines.join('')}</ul>`;
  }
  throw new Error('알 수 없는 시각자료 ' + kind);
}

module.exports = { table, plain, escape, measured, drawData };
