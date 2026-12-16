'use strict';
// Keys are stable diagnostic IDs. Each test records its observed and expected
// values. The registry also describes the domain when there is no target.
const registry = {};
function group(scope, requires, items) {
  for (const [id, [unit, message, severity = 'error']] of Object.entries(items)) {
    registry[id] = { scope, requires, unit, message, severity };
  }
}
group('all', 'source, DOM, Range, PNG', {
  'source.role': ['역할', '원고 구조에 맞는 장면이 맞는지 확인하세요.', 'incomplete'],
  'source.measure': ['관측', '대상 요소나 글자 관측이 누락됐습니다.', 'incomplete'],
  'type.content': ['원문', '본문이 빠졌습니다. 원고와 화면의 문장 순서를 대조하세요.'],
  'type.size': ['px 이상', '본문을 키우고 긴 설명을 별도 장으로 나누세요.'],
  'type.break': ['px 이상', '지정한 줄바꿈이 실제 행에 반영되도록 하세요.'],
  'type.copy': ['복사 문장', '읽기 화면의 요청문에서 줄바꿈을 공백 하나로 유지하세요.'],
  'type.ink': ['실제 글자', '글자가 보이지 않습니다. 겹치는 요소와 잘림, 색 대비를 확인하세요.'],
  'type.width': ['px 이하', '가로로 넘친 문단이나 표를 화면 폭 안에 배치하세요.'],
  'type.clip': ['px', '화면 밖으로 나간 글자의 길이나 여백을 조정하세요.'],
  'color.palette': ['색', '직접 만든 요소의 색을 스타일 팔레트에 맞추세요.'],
});
group('stage', 'roles, source, glyph ink, computed style', {
  'type.space': ['px 이상', '영문 단어 사이 공백을 유지하세요. 단어를 한 구절로 묶어 보세요.'],
  'type.rows': ['행', '표지의 네 행을 원고 순서로 유지하세요.'],
  'layout.overlap': ['', '글자가 겹칩니다. 제목과 문단 사이 간격을 넓히세요.'],
  'layout.align': ['px 이하', '제목의 중심을 발표면의 정렬축에 맞추세요.'],
  'layout.lead': ['배 이상', '핵심 수치나 행동이 제목보다 작아졌습니다. 위계를 조정하세요.'],
  'layout.space': ['화면 폭 비율 이하', '제목이 양끝에 가깝습니다. 의도한 구도인지 확인하세요.', 'review'],
  'color.count': ['개', '원고의 주제 수와 실제 표시 수를 맞추세요.'],
  'color.topic': ['색', '주제 번호가 가리키는 색을 소개·요약·도식에 유지하세요.'],
  'color.accent': ['색', '선언한 강조색과 실제 문장의 색을 맞추세요.'],
  'face.count': ['개', '주변 얼굴의 등장 조건과 개수를 확인하세요.'],
  'face.cast': ['색과 표정', '얼굴의 색과 눈 모양을 각각 확인하세요.'],
  'face.cover': ['px 이상', '얼굴과 문장이 겹치지 않게 배치하세요.'],
  'face.anchor': ['px 이하', '되돌아온 주변 얼굴의 위치와 크기를 유지하세요.'],
});
group('stage · chart', 'source table, screen coordinates, axes', {
  'chart.value': ['값과 단위', '화면에 표시된 수치와 단위를 원고의 표와 맞추세요.'],
  'chart.labels': ['항목', '항목의 이름과 순서를 원고와 맞추세요.'],
  'chart.axis': ['축', '축 이름과 단위를 확인하세요.'],
  'chart.scale': ['px', '원고 값과 눈금에 맞게 길이 또는 좌표를 조정하세요.'],
  'chart.gap': ['px 이상', '축과 첫 값 또는 눈금 사이를 넓히세요.'],
});
group('stage · drawing', 'editable source, rendered SVG, transformed endpoints', {
  'graph.structure': ['노드·연결 수', '표에 선언된 노드 또는 연결이 누락됐습니다.'],
  'graph.export': ['파일', '편집 원본에서 SVG를 다시 만들고 실제 삽입본과 대조하세요.'],
  'graph.contact': ['px 이하', '화살표 양끝이 연결된 노드에 닿도록 옮기세요.'],
  'graph.node': ['접점', '연결 지점을 보이게 하세요.'],
  'graph.label': ['라벨', '노드에 해당하는 이름과 설명을 원고에서 다시 확인하세요.'],
  'graph.attach': ['px 이하', '라벨을 해당 노드 가까이 정렬하세요.'],
  'graph.order': ['번호', '선언한 주제 번호와 실제 단계를 맞추세요.'],
  'graph.event': ['지름 비율 미만', '번호가 없는 중간 사건을 단계보다 작게 표시하세요.'],
});
group('stage · motion', 'key events, timeline, visibility, print media', {
  'motion.reduced': ['내용과 동작', '동작 줄이기에서도 모든 내용이 즉시 보이게 하세요.'],
  'motion.anchor': ['px 이하', '단계 전환에서 기존 좌표가 움직입니다. 기준선을 고정하세요.'],
  'motion.phase': ['표시 순서', '축, 이전 값, 두 계열 순으로 공개되는지 확인하세요.'],
  'motion.intro': ['시간·색·눈', '오프닝의 색, 눈, 크기와 유지 시간을 확인하세요.'],
  'motion.print': ['장수와 버튼 수', '인쇄 CSS에서 모든 장과 조작 버튼 숨김을 확인하세요.'],
});
module.exports = { registry };
