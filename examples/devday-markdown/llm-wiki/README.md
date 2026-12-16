# LLM Wiki · 읽은 자료를 다음 질문에 다시 쓰는 법

[원고](slides.md) · [스타일 설정](devday.json) · [발표 화면](review/stage.png) · [모바일 읽기](review/reading.png) · [실측 기록](review/report.json)

[기존 11장](../../../talks/llm-wiki/slides.md)의 사례를 DevDay 2026 문법으로 다시 구성했다. 가상 스터디의 첫 메모에서 출발해 입문자가 참여하는 15분 활동으로 계획을 바꾸고 근거를 따라가는 16장이다. 예제 팩의 서술은 실제 참가자나 모델의 실행 기록에 해당하지 않는다.

## 원고의 근거

- 1–5장은 [정의와 개인 맥락](../../../talks/llm-wiki/materials/keynote-notes.md#정의와-개인-맥락), [검색과 지속 문서](../../../talks/llm-wiki/materials/keynote-notes.md#검색과-지속-문서)에서 가져왔다. 3장은 [예제 팩](../../../talks/llm-wiki/assets/expanded-study.txt)의 ‘목적과 맥락’에서 선택 이유를 발췌했다.
- 6–8장은 역할을 나누고 [자료 요약과 두 문서의 관계](../../../talks/llm-wiki/materials/keynote-notes.md#세-무방향-관계)를 보여 준다. [8장 원본](custom-8.excalidraw)의 세 선은 함께 읽을 관계다.
- 9–13장은 팩의 `raw/study-retro.md`와 `wiki/syntheses/study-plan.md`의 처음·갱신, `wiki/outputs/study-session-plan.md`를 사용했다. 9장 질문과 13장 노트는 발표용으로 편집했다. 12장의 2분·4분·5분·4분은 예시 활동의 배정 시간이다. 13장 링크 표기는 팩 안의 `wiki/questions/`를 기준으로 쓴 마크다운 예문이다. [네 가지 결과물 전문](../../../talks/llm-wiki/materials/keynote-notes.md#네-가지-작업-결과)에서 지도와 질문 노트, 활동안, 모임 안내를 볼 수 있다.
- 14–16장은 [14장 원본](custom-14.excalidraw)의 세 단계, [복사할 첫 요청 전문](../../../talks/llm-wiki/materials/keynote-notes.md#시작-요청과-선택-기준)과 원본 마지막 질문을 연결한다.

## 발표자가 질문을 받으며 진행하는 시안

[22.7초 시연](../../../research/devday-motion-review-20261216/demo.mp4) · [회의와 화면 비교](../../../research/devday-motion-review-20261216/README.md) · [발표용 설정](talk.json)

```sh
node examples/devday-markdown/2026/presenter/build.cjs --source examples/devday-markdown/llm-wiki/slides.md --motion examples/devday-markdown/llm-wiki/talk.json --out output/wiki-order/preview/llm-wiki-motion
```

5장 비교표에서 한 번, 8장 관계도에서 두 번, 13장 질문에서 한 번 더 넘긴다. 숫자 키로 현재 장의 단계를 바로 선택한다. `A`를 두 번 누르면 전체 내용을 보고 설명하던 단계로 돌아온다. 13장에서는 `Shift + ←`로 12장 차트를 확인하고 `→`로 돌아온다. 질문만 보였으면 질문으로, 답을 공개했으면 완성 노트로 돌아온다. `←`만 누르면 한 단계씩 거슬러 간다.

`talk.json`의 `explain`은 관계 표와 질문 노트에만 적용한다. 관계 표는 문서 두 개와 관계명이 도식에 대응해야 한다. 질문 노트는 코드 블록 안에 물음표로 끝나는 마크다운 제목, 빈 행, 답, 마지막 행의 근거 링크가 있어야 한다. 슬라이드 제목이나 질문 행이 27자를 넘거나 형식이 맞지 않으면 완성 화면을 사용한다. `entrance`는 처음 보일 때 자동 실행하고 `advance`는 입력을 기다린다. 같은 역할을 두 목록에 중복 지정할 수 없다.

## 기존 단계별 버전

[시연 영상](../../../research/devday-motion-20261216/demo.mp4) · [동작 설정](motion.json) · [2026년 관측과 검증 방법](../../../research/devday-motion-20261216/README.md)

저장소 루트에서 다음 명령으로 발표용 `index.html`과 오프라인용 `deck.html`을 함께 만든다. 기본판과 동일한 원고를 읽고, `motion.json`의 `advance`로 발표자가 넘길 자료를, `entrance`로 짧게 등장할 자료를 고른다.

```sh
node examples/devday-markdown/2026/presenter/build.cjs --source examples/devday-markdown/llm-wiki/slides.md --out output/wiki-order/preview/llm-wiki-live
```

발표 모드에서 5·8·10·12·14장은 한 장 안에서 먼저 진행한다. 화면 클릭, →, 스페이스로 진행하고 ← 또는 Shift 클릭으로 한 단계 돌아간다. `R`은 현재 장 처음부터, `A`는 단계별과 한 번에 보기 전환, `F`는 화면 채우기, `I`는 오프닝이다. 읽기·인쇄·동작 줄이기에서는 처음부터 내용 전체가 보인다.

## 기본판 재현과 확인

[검사기 설치](../../../docs/design-qa.md) 후 저장소 루트에서 실행한다. 생성한 `deck.html`은 오프라인에서도 열 수 있다. `I`로 오프닝, `F`로 화면 채우기, 방향키로 장 이동, `Esc`로 복귀한다.

```sh
src=examples/devday-markdown/llm-wiki/slides.md
out=output/wiki-order/preview/llm-wiki-2026
node examples/devday-markdown/2026/build.cjs --source "$src" "$out"
node scripts/design-qa.cjs --source "$src" --style devday-2026 --out "$out/qa" --strict
node scripts/design-qa.cjs --source "$src" --style devday-2026 --out "$out/qa" --strict --check
```

DESIGN 050aca03, 실측 판본 `dc619543d2098e6bb24f0a17ff7157c0f7deb354a29047519d0acdd1a5a2df7c`. Chromium 160.0.8195.19에서 DPR 1, 발표 1280×720·1920×1080, 읽기 390×844·1440×1000으로 검사했다. 64개 기본 화면과 오프닝 7개, 동작 줄이기 16개에서 지적과 누락이 없었다. 생성한 단일 HTML과 편집 원본 두 개의 해시를 실측 기록과 대조했다.

제작자가 전체 보드와 개별 화면을 확인했다. 모바일 5장의 열 이름이 한 줄로 읽히도록 줄였다. 8장 아래의 계획에서 9장의 질문으로 이어지고, 12장에서는 가장 긴 5분의 보라색 막대를 13장 질문 노트로 이어 갔다. 14장의 번호와 색이 6장의 고르기·연결하기·확인하기와 맞고, 화살표 양끝은 각 원에 닿는다. 16장의 두 행은 질문의 목적어와 서술부를 나눈다. 이 기록은 제작 점검이며 독립 검증관의 시각 승인 범위는 없다.
