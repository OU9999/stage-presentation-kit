# Xconverter 작업 안내

[개정판 HTML](Xconverter.html) · [PDF](Xconverter.pdf) · [초판과 개정판 비교](compare.html#5) · [발표 원고](../../examples/devday-markdown/xconverter/slides.md) · [받은 글](original.md)

HTML 한 파일에 7장과 글꼴, 읽기 화면, 복사할 요청문과 편집용 원본이 들어 있다. 화살표로 이동하고 F로 화면을 채운다. Esc로 돌아온다. 6·7장의 ‘AI 요청문 복사’는 인용문만 복사한다. 브라우저가 복사를 막으면 선택된 문장을 직접 복사할 수 있다.

[![개정판 7장](board.png)](Xconverter.pdf)

## 색을 도입하는 순서

[무대 장면 연구](../devday-tone-20261215/README.md)의 Keynote 21분, 23분, 23분 30초와 Agents API 52초, Codex 3분 30초를 참고했다. 이 발표에서는 파랑·주황·보라·초록 순으로 의미를 소개한다. 사용 순서는 이 발표에서 원본과 복사본, 요청과 완료를 설명하는 순서를 따른다. OpenAI의 공식 배색 규격으로 확인된 것은 없다.

| 장 | 처음 볼 대상 | 색이 필요한 곳 |
| --- | --- | --- |
| [1](frames/stage-1280-1.png) | 그대로 두세요 | 흰 글자의 크기로 강조 |
| [2](frames/stage-1280-2.png) | 팀 원본과 내 복사본 | 파란 문서와 주황 복사 기호 |
| [3](frames/stage-1280-3.png) | 반영되지 않은 수정 | 파란 기준선에서 멀어지는 주황 점 |
| [4](frames/stage-1280-4.png) | 요청 다음 병합 | 보라 1, 초록 2 |
| [5](frames/stage-1280-5.png) | A가 반영된 뒤 B의 출발점 | A의 보라 PR선이 초록 병합점에 닿고 주황 B 시작선이 이어진다. 뒤 반복은 선·글자를 중립색으로 낮춘다. |
| [6](frames/stage-1280-6.png) | 출발할 팀 원본 | 파란 ‘최신 origin/develop’ 한 구절 |
| [7](frames/stage-1280-7.png) | PR 뒤에 할 일 | 보라 ‘PR을 올린 뒤’와 흰 글씨 ‘같은 브랜치’ |

[색상 선택 코드](../../examples/devday-markdown/color-roles.cjs)는 [역할 선언](../../examples/devday-markdown/xconverter/roles.json) 순으로 역할에 색을 고정한다. 제목이나 열을 옮겨도 같은 대상을 가리키는 명칭과 도형은 같은 색을 받는다. 중복·미등록 표기와 서로 다른 집합의 용어를 거부한다. 새 표기를 쓸 때는 해당 역할의 labels에 추가한다. 원고의 인용문 안에서는 강조한 구절 한 곳이 역할을 결정한다. 문장에 실제로 보이는 색과 개행은 발표면에 맞추고 복사 때는 각 개행을 한 칸으로 보존한다. 이 선택 방식은 Xconverter에 적용했다. 기존 다른 예제의 색상 규칙은 바꾸지 않았다.

## 두 차례의 반려와 교정

- 같은 원고를 [중앙 표지](compare/a-1.png)와 [좌측 표지](compare/b-1.png), [색면과 흰 이름](compare/a-2.png)과 [유색 선과 이름](compare/b-2.png)으로 비교했다. 검증관 둘 다 무채색 첫 지시 다음에 원형 기호로 범주를 소개하는 쪽을 골랐다.
- [4장 기호](compare/b-4.png)는 두 단계가 선택지처럼 보였다. [5장의 같은 비중](compare/a-5.png)은 반복이 강했고 [첫 PR 강조](compare/b-5.png)는 A의 병합에서 시선이 멈췄다. [번호로 변경](compare/c-4.png)하고 [B 출발선까지 연결](compare/c-5.png)했다. 갱신 안내는 제목 가까이에 한 번만 놓았다.
- 두 번째 검토에서 [2장](compare/c-2.png)과 [4장](compare/c-4.png)의 원 중심이 각각 y=365와 345였다. 최종판에서 y=355로 맞췄다. [6장](compare/c-6.png)은 ‘이번 작업용’을 브랜치와 한 줄로 묶고 요청문 크기를 약 5% 줄였다. 두 지시에서 복사 버튼이 같은 위치다. 3장 파란 선 끝도 마지막 버전 점의 중심에 맞췄다.

## 검증과 재현

[독립 판정](reviews.md)의 승인 범위는 [개정판 1280 × 720, DPR 1의 7장](frames/manifest.json)이다. [초판 기록](first/reviews.md)은 이전 입력과 경로를 담은 보관본이다. [기술 측정](measurements.json)은 발표 1280·1920, 읽기 390·1440, 원고 390의 35개 상태, 역할색의 정확한 RGB 픽셀 수와 기호 중심, 글자 행을 담았다. 혼합 크기 제목은 높이 구간이 겹치는 글자를 한 행으로 묶었다. 발표 7장은 로컬 파일로 연 HTML과 웹 화면의 PNG가 일치했다. 클립보드 쓰기는 모의 호출과 권한 거절 때의 선택문을 원문과 대조했다. 16:9 PDF는 글꼴 경계 좌표를 정리하기 전후 7쪽의 800px 렌더와 추출문을 비교했다. 현장 투사나 다른 운영체제의 결과는 검수 밖이다.

[기존 방식](drawings/branches-3.excalidraw)과 [새 방식](drawings/branches-5.excalidraw)은 원고의 설명용 예시다. 두 표를 고치면 다음 빌드에서 작업 폴더의 도식이 다시 생성된다. 독립 편집본은 출력 폴더 밖에 보관한다.

```sh
node examples/devday-markdown/xconverter/build.cjs
node --test tests/devday-xconverter.test.cjs
node research/xconverter-20261216/verify.cjs
node scripts/design-review.cjs check --require-approved --source examples/devday-markdown/xconverter/slides.md --record research/xconverter-20261216/art-direction.json --second-record research/xconverter-20261216/composition.json
```

저장소 루트에서 빌드하면 `output/wiki-order/preview/xconverter/`에 일반용 index.html과 단독 배포용 Xconverter.html이 생긴다. PDF는 배경 그래픽을 포함해 발표 화면에서 인쇄한다. 원고·표기·스타일을 고쳤을 때는 화면과 판정을 다시 수집한다.
