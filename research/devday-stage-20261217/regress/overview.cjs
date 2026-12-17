'use strict';
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
module.exports = ({totals:t,renderer,decks,trials}) => {
  const list = decks.map(d => `<tr><th><a href="decks/${d.id}/index.html">${d.id}</a></th>
    <td>${d.slides}</td><td>${d.screens}</td><td>${d.states}</td><td>${d.print.stages}</td>
    <td>${d.findings.length}</td></tr>`).join('');
  const controls = trials.map(c => {
    const cells = c.results.map((r,i) => `<td><a href="controls/${c.group}/${c.id}/${r.name}/index.html">${['정상','손상','복구'][i]} ↗</a></td>`).join('');
    return `<tr><th>${c.id} <small>${c.group} · ${c.role} · ${c.step}</small></th>${cells}
      <td class="${c.pass?'pass':'fail'}">${c.pass?'검출 및 복구':'검토 필요'}</td></tr>`;
  }).join('');
  return `<!doctype html><html lang="ko"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DevDay 2026 발표 화면 점검</title>
<style>
:root{color-scheme:dark;font:17px/1.6 system-ui;background:#000;color:white}
body{max-width:60rem;margin:6vw auto;padding:0 4vw 8vw;word-break:keep-all}
h1{font-size:clamp(2rem,6vw,4rem);line-height:1.14;letter-spacing:-.045em;margin:.55em 0}
h2{font-size:1.6rem;margin:2.6em 0 .2em;letter-spacing:-.025em}
a{color:inherit;text-underline-offset:.26em;text-decoration-color:#555}
a:hover,a:focus,.pass{color:#5eb771}.fail{color:#ff793c}
small,p{color:#acacb1}small{display:block}p{max-width:44rem}
div{overflow:auto}table{width:100%;border-collapse:collapse;white-space:nowrap;text-align:right}
td,th{padding:.75em .5em;border-bottom:1px solid #303033;font-weight:450;font-variant-numeric:tabular-nums}
th:first-child{text-align:left;padding-left:0}thead{color:#acacb1}code{overflow-wrap:anywhere}
</style><body><main><small>DevDay 2026　/　오프라인 기술 검사</small>
<h1>${t.slides}장, 기본 화면 ${t.screens}개</h1>
<p>발표 1280 × 720과 1920 × 1080, 읽기 390 × 844와 1440 × 1000을 DPR 1에서 검사했습니다.
기본 화면과 추가 상태에서 ${t.findings}건이 보고됐습니다. 독립 시각 승인은 별도로 확인하세요.</p>
<a href="summary.json">실측 기록 ↗</a>　<a href="inputs.sha256">입력 해시 ↗</a>
<h2>원고별 관측</h2><p>추가 상태 ${t.states}개에는 전환과 동작 줄이기가 포함됩니다. 인쇄 열은 인쇄 CSS에서 표시된 장수입니다.</p>
<div><table><thead><tr><th>원고</th><th>장</th><th>기본 화면</th><th>추가 상태</th><th>인쇄</th><th>발견</th></tr></thead>
<tbody>${list}</tbody></table></div>
<h2>지정 결함 ${t.hits} / ${t.controls}건 검출</h2>
<p>정상 오탐 ${t.normalAlerts}건, 복구 후 오탐 ${t.repairedAlerts}건입니다. 대상 장면의 PNG가 실제로 바뀌었는지와 복구 후 일치하는지도 검사했습니다.</p>
<div><table><thead><tr><th>판정 항목</th><th colspan="3">상태별 보고서</th><th>결과</th></tr></thead>
<tbody>${controls}</tbody></table></div><p>빌드 <code>${escape(renderer)}</code></p></main></body></html>\n`;
};
