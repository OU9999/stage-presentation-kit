const keynote = 'Fls_onRviPM';
const codex = 'XkKdbPhIvbY';
const captures = '../research/devday-fidelity-20261116/evidence/';
const jenniferFrames = '../research/jennifer-art-audit-20261201/screens/';

// Role matches are editorial choices. The picker always allows a different frame.
export const references = {
  opening: [codex, 1200, '선언', '두 줄 문장에서 아래 구절의 색이 결론을 짚습니다.', 1],
  compare: [codex, 90, '비교', '같은 크기의 두 작업창에 서로 다른 방식의 작업을 나란히 놓습니다.', 19],
  quote: [keynote, 1440, '원문과 인용', '왼쪽에 출처를 두고 오른쪽에서 읽을 구절을 확대했습니다.', 4],
  results: [keynote, 1500, '작업 결과', '왼쪽의 짧은 주장 옆에 성격이 다른 네 작업 화면을 한눈에 놓습니다.', 5],
  name: [keynote, 1260, '이름과 정의', '큰 제품명 바로 아래에 어디에서 쓸 수 있는지를 한 줄로 붙였습니다.', 16],
  diagram: [codex, 210, '관계도', '가운데 Codex와 바깥 접점의 관계를 점과 가까운 이름으로 읽습니다.', 17],
  change: [keynote, 1550, '변화의 근거', '같은 축을 쓰는 막대 가운데 강조된 결과 하나가 먼저 보입니다.', 19],
  steps: [keynote, 1380, '범주와 행동', '한 줄 제목 아래 다섯 범주가 같은 높이와 간격을 공유합니다.', 10],
  statement: [keynote, 1230, '한 문장', '좌우가 긴 무대에 흰 문장 하나를 놓았습니다.', 20],
  collection: [keynote, 2870, '결과 회수', '서로 다른 결과물의 크기와 표면을 모아 앞선 발표를 회수합니다.', 13]
};
export const wikiRevision = '4d4ade76b7d83c0ac938bdb34f81425cb5db8b74d37d2f934790cd0fceb19c2e';
export const wikiScenes = [
  ['첫 선언','opening',1], ['한 번의 답과 다시 쓸 지식','compare',19],
  ['조건 메모와 발표자의 요지','quote',4], ['네 가지 작업 결과','results',5],
  ['이름과 정의','name',16], ['사람과 AI의 작업 기록','compare',5],
  ['세 문서의 관계','diagram',17], ['계획을 바꾼 조건','change',19],
  ['자료 두 개로 시작하기','steps',10], ['첫 요청','statement',5], ['마지막 질문','statement',20]
];
export function roleOf(slide) {
  const compose = slide.view?.compose || slide.layout;
  const variant = slide.view?.variant || slide.variant;
  if (variant === 'quote-card' || compose === 'quote') return 'quote';
  if (variant === 'comparison' || variant === 'record') return 'compare';
  if (variant === 'revision') return 'change';
  return ({ gallery:'results', mosaic:'results', results:'results', media:'diagram', editorial:'steps', closing:'statement', message:'opening' })[compose] || 'statement';
}
export function devdayFrame(id, seconds) { return captures + 'official-' + id + '-' + seconds + '.png'; }
export function jenniferFrame(n, first = false) {
  return jenniferFrames + 'art-original-' + String(n).padStart(2, '0') + (n === 5 ? (first ? '-start' : '-show-4') : '') + '.png';
}
export function previousFrame(n, selection = 0) {
  return jenniferFrames + 'wiki-' + String(n).padStart(2,'0') + (n === 4 && selection ? '-' + selection : '') + '.png';
}
