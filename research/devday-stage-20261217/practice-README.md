# LLM Wiki 실기와 원고 대조

발표자 역할을 맡은 제작 QA가 16장 원고, 20개 정지 지점과 질문 뒤 복귀를 확인했다. 이 검사는 시각 승인을 부여하지 않는다. 실제 발표자와 청중은 참여하지 않았고 기억 효과·물리 키보드·터치 패널·프로젝터 지연은 미측정이다.

## 실측 방식

[실기 검사](practice.cjs)와 [브라우저 관측 코드](practice-observe.js)는 단일 HTML을 오프라인 Chromium에서 직접 연다. 외부 요청·페이지 오류를 따로 수집하고 하나라도 있으면 실패한다. 실행 중 모델 호출은 없다. 1280×720, DPR 1에서 F로 화면을 채우고 [발화 간격](../devday-2026-rehearsal-20261217/cues.json)에 맞춰 방향키를 19번 누른다. 108초 동안 브라우저 애니메이션을 강제 정지하거나 시간축을 바꾸지 않는다. 30fps로 동작을 분해한 리허설 영상은 같은 20개 정지 지점의 화면 해시로 대조한다.

- 입력 시각은 브라우저의 keydown 타임스탬프다. first는 목표 장과 단계가 반영된 첫 requestAnimationFrame 콜백, mid는 남은 동작 시간의 절반을 지난 첫 콜백이다. 동작이 없는 컷은 다음 콜백에서 측정한다. rest는 다음 입력 약 400ms 전이다. 첫 장은 약 3.6초 시점이다. DOM 위치와 표시 값, 애니메이션 시간은 각 시점에 읽고 정착 화면은 PNG로 수집한다. 세 표본 사이의 모든 프레임에 대한 무결성을 보증하지 않는다.
- 입력 지연은 keydown부터 first까지의 시간이다. 화면에 빛이 들어오기까지의 지연은 알 수 없다. 프레임 간격은 rAF의 연속한 시각 차이다. 중앙 간격의 1.5배를 넘긴 구간마다 간격 비율을 반올림하고 1을 빼서 건너뛴 콜백 수를 추정한다. 레코딩 및 같은 기기의 다른 작업이 영향을 줄 수 있다. 이 수치로 표시 장치의 물리적 누락 프레임 수나 성능 향상을 단정할 수 없다.
- 20개 정착 화면을 저장한 뒤 역순 19회, 멈춤·전체 내용·읽기·원고·전체 보기·새로고침·단계 선택·장 건너뛰기·마우스·오프닝 중단·재시작·질문 전후 차트 재방문·인쇄 복귀 등을 합쳐 48회 대조한다. returns의 settledMs는 Playwright 조작을 시작해서 상태와 동작 종료를 확인하기까지의 소요 시간이다. shift-back-mid-chart는 차트를 다시 연 뒤 90ms 대기 후 Shift와 오른쪽 화살표로 돌아온 경우다. 역방향 이동으로 차트가 바로 완성 상태일 수 있다.
- 8장 둘째 관계를 조작 없이 2.4초 더 둔 뒤 복귀를 시험한다. 13장에서는 답을 공개하기 전과 후를 나눠 12장으로 돌아간다. 방향키 연속 입력은 실제 브라우저 키 전송과 한 태스크 안에서 보낸 합성 이벤트를 별개로 기록한다. 터치는 844×390에서 600ms와 250ms 대기를 두고 같은 좌표를 네 번 탭한다. 실제 입력 간격은 touch.events에 남긴다.
- 인쇄는 PDF 16쪽과 전체 장면, 두 장의 미공개 텍스트 포함 여부를 검사한다. 동작 줄이기에서는 시작부터 16개 완성 상태가 보이며 정착 화면과 픽셀 단위로 대조한다. 인쇄물 타이포와 페이지 경계의 미감은 별도로 판정해야 한다.

## 원문과 관계

[원고](../../examples/devday-markdown/llm-wiki/slides.md) 바이트와 16개 원고 다운로드, 장별 Markdown, 읽기 화면의 공백을 제외한 텍스트를 대조한다. 8·14장 Excalidraw 다운로드는 형식과 비어 있지 않은 장면을 확인하고 해시를 남긴다. [예제 팩](../../talks/llm-wiki/assets/expanded-study.txt)의 목적과 맥락 메모, 가상 모임 조건과 15분 시간 배분을 확인한다.

- 8장에서는 [세 관계](../../talks/llm-wiki/materials/keynote-notes.md#세-무방향-관계)의 문서 쌍과 관계 이름, 선 양끝의 실제 좌표, 화살촉 없음과 단계별 노출을 검사한다. 14장에서는 번호·동사·작업의 순서와 양끝을 대조한다.
- 12장의 2·4·5·4분은 가상 활동의 시간 배분이다. 세 시점에서 눈금과 막대의 실제 높이·기준선, 값과 항목, 잘라내기 유무를 확인한다.
- 13장은 답이 노출되는 시점과 근거를 포함한 전체 코드 블록을 대조한다. 마지막 행의 모임 조건은 예제 팩의 wiki/questions/ 아래에서 raw/study-retro.md를 가리키는 Markdown 예문이다. 이 경로는 다운로드 HTML의 외부 링크로 작동하지 않는다.

## 교정 전

[기준판 실측](practice-before.json) · [rAF 시각](practice-before-raf.json)

32be63f의 108.0019초 동안 관측한 rAF 콜백은 6,481회다. 1.5배를 넘는 간격은 없었다. 입력 지연 중앙값은 27.0ms, 최댓값은 30.3ms다. 20개 정지 화면이 보관본과 일치했지만 아래 문제가 있었다.

1. 답 공개 전 빠른 차트 왕복 6회 중 3회는 12장에 남았다. 답 공개 후에는 6회 중 5회가 14장으로 건너뛰었다. URL이 변한 직후 장 전환 처리가 끝나기 전에 다음 키를 받아 발생했다. 같은 태스크에서 연속한 합성 입력에서도 두 경우 모두 재현했다.
2. 8장 첫 단계에서 같은 좌표를 250ms 간격으로 탭하면 2·3번째 탭이 중복 클릭으로 무시됐다. 600ms 대기에서는 4회 모두 진행했다.
3. 오프닝 도중 Escape 한 번에 화면 채우기도 풀렸다. R과 오른쪽 화살표로 중단하면 화면 채우기가 유지됐다.
4. 별도 1차 시안 983cdf42의 13장 [답 공개 후](practice-r1-note.png)와 [동작 줄이기](practice-r1-reduced.png)를 비교했다. x 672–706, y 175–211의 207픽셀이 달랐다. 첫 행의 Markdown 기호용 span을 일반 본문과 합치자 두 해시가 같아졌다. 교정판은 정적 렌더와 진행판에서 같은 텍스트 구성을 사용한다.

앞의 세 문제는 한 검사 회차에서 총 여섯 항목을 실패시켰다. 확률적 입력 유실의 재현 빈도와 프레임 간격은 실행마다 달라질 수 있다.

## 재현

저장소 루트에서 [검사기 설치](../../docs/design-qa.md)를 마친 뒤 실행한다. 출력 폴더는 매번 새로 만든다. 기준판의 마지막 검사 명령은 관찰된 결함으로 실패한다.

```sh
d=research/devday-stage-20261217
mkdir -p output
work=$(mktemp -d output/practice.XXXXXX)
git archive 32be63f examples/devday-markdown lib assets/photos deck-model.js research/devday-graphics-20261215/silk.excalidraw | tar -xf - -C "$work"
src=examples/devday-markdown/llm-wiki/slides.md
node "$work/examples/devday-markdown/2026/presenter/build.cjs" --source "$work/$src" --motion "$work/examples/devday-markdown/llm-wiki/talk.json" --out "$work/before"
node "$d/practice.cjs" "$work/before/deck.html" "$work/before-run"
```

채택판과 [대조 실험](practice-controls.cjs)은 같은 브라우저 설정으로 전용 폴더에서 실행한다. 정상·손상·복구 상태마다 네 검사를 모두 수행한다. 한 번에 한 조건만 바꾸고 복원한 HTML은 원본 바이트와 대조한다. 검사 대상은 빠른 왕복, 터치, 오프닝 중 Escape, 13장 동작 줄이기다. 13장의 결함은 렌더러의 바뀐 글꼴·크기에서도 첫 행 텍스트 분리 차이가 검출되는지를 본다.

```sh
node examples/devday-markdown/2026/presenter/stage/build.cjs --source "$src" --out "$work/stage"
node "$d/practice.cjs" "$work/stage/deck.html" "$work/live"
node "$d/practice-controls.cjs" "$work/stage/deck.html" "$work/controls"
```
