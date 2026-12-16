# 한 소절

[8장 발표](http://127.0.0.1:4322/loop/#custom/1/board) · [교정 전후](http://127.0.0.1:4322/loop-review/) · [오프라인 ZIP](http://127.0.0.1:4322/loop-offline.zip) · [정지 화면 PDF](loop.pdf) · [원고](../../examples/devday-markdown/loop/slides.md)

가상의 피아노 연습 도구를 설명하는 8장이다. 첫 질문을 던지고, 직접 만든 16초 선율을 들려주고, 두 마디를 다시 연습하게 한다. 마지막에는 건반 위에서 손을 떼지 않아도 된다는 문장으로 처음의 질문에 답한다.

[![8장 전체 보기](frames/board-1440.png)](frames/board-1440.png)

## 발표해 보기

첫 장을 열고 좌우 방향키로 넘긴다. F로 화면을 채우고 Esc로 돌아온다. 재생 버튼을 누르면 듣기가 시작된다. 발표면에 키보드 초점이 있을 때는 스페이스바도 쓸 수 있다. 다른 장으로 가면 멈춘다. ZIP은 폴더째 풀어 `index.html`을 연다. PDF는 소리가 없는 배포용이다.

| 장 | 발표할 때 할 일 |
| --- | --- |
| [01](frames/stage-1280-1.png) · [02](frames/stage-1280-2.png) | 도구명을 소개하고 두 손으로 연습하다 재생을 되돌려야 하는 상황을 읽는다. 대사는 이 예제를 위해 썼다. |
| [03](frames/stage-1280-3.png) · [04](frames/stage-1280-4.png) | 전체를 재생한다. 다음 장에서 파란 4–8초만 듣는다. 파형의 160개 선은 같은 원곡을 0.1초씩 나눈 구간별 최대 절댓값이다. |
| [05](frames/stage-1280-5.png) | 여덟 마디를 매번 끝까지 세 번 들으면 48초, 선택한 두 마디만 세 번 들으면 12초다. 재생 길이의 차이이며 연습 효과를 측정한 값은 아니다. |
| [06](frames/playing-6.png) · [07](frames/playing-7.png) | 처음에는 분당 60박으로 선율과 반주를 함께 듣는다. 다음에는 120박에서 같은 위치의 계이름을 보며 오른손을 직접 연주한다. 소리는 반주만 세 번 반복한다. |
| [08](frames/stage-1280-8.png) | 두 번째 장의 질문을 떠올리며 한 문장으로 끝낸다. |

## 무엇을 고쳤나

[기존 조사](../devday-tone-20261215/README.md)의 Keynote 21:00, 23:30, 25:50, 26:08과 Agents API 00:52를 다시 봤다. 두 검증관이 같은 원고의 대조 화면을 먼저 따로 읽었다.

- [첫 시안](compare/a-1.png)에서 세 개의 파란 막대가 이름보다 강했다. [대조안](compare/b-1.png)의 큰 흰 이름을 유지하고 마지막 장에만 작은 파형을 남겼다. 인용은 [가운데 정렬](compare/a-2.png)이 [왼쪽 정렬](compare/b-2.png)보다 질문 두 행과 가상 독백 표기를 한 덩어리로 묶었다.
- [첫 파형](compare/a-4.png)과 [대조안](compare/b-4.png)에서 16초가 세 줄로 갈라졌다. 숫자와 단위를 한 줄에 고정하고 파란 구간 양끝을 4초와 8초에 맞췄다. [비교표 제목](compare/a-5.png)의 ‘세 번’도 갈라져 제목을 줄이고 조건은 설명에 남겼다.
- [파란 음표](compare/a-6.png)는 면이 강했고 [흰 음표](compare/b-6.png)는 버튼처럼 보였다. 높이와 길이를 중립색 선으로 읽게 하고 재생 때 현재 음에만 파랑을 쓴다. 횟수·분당 박자·총시간은 버튼에 함께 적었다.

## 검수 범위

[미감과 구성 판정](reviews.md)의 승인 범위는 1280 × 720, DPR 1의 발표 화면 8장이다. [검수 입력과 화면](frames/manifest.json) 및 [별도 측정 기록](measurements.json)에 해시를 남겼다. 발표 1280·1920, 읽기 390·1440, 원고 390의 40개 상태에서 넘침과 발표 글자의 실제 행을 확인했다. 발표와 재생 중 캡처 20장의 8 × 8 단색 영역은 같은 화면의 ICC 색 견본을 기준으로 검사했다. 다른 운영체제와 현장 프로젝터, 스피커의 청감은 확인 범위 밖이다.

Ego의 음소거 재생에서 4개 WAV의 길이와 13개 시점의 표시를 대조했다. 반주에서는 다음 반복의 시작점도 포함한다. 정지 후 다시 재생하면 처음부터 나온다. 동작 줄이기 설정에서는 재생선과 음 강조를 억제한다. PDF는 내보낸 파일의 빈 글자 경계 경고를 교정한 뒤 8장 렌더가 교정 전과 같은지 대조했다.

## 다시 만들기

저장소 루트에서 실행한다. 이 예제 전용 빌드가 공통 DevDay 렌더러를 호출하고, [원곡의 음높이와 리듬](../../examples/devday-markdown/loop/score.cjs)을 사용해 듣기·따라 치기·반주 표를 재생 가능한 화면으로 확장한다. 구간과 속도 검사는 이 예제의 여덟 마디를 기준으로 한다.

```sh
node examples/devday-markdown/loop/build.cjs
node --test tests/devday-loop.test.cjs
node research/loop-20261215/verify.cjs
node scripts/design-review.cjs check --require-approved --source examples/devday-markdown/loop/slides.md --record research/loop-20261215/art-direction.json --second-record research/loop-20261215/composition.json
```

`output/wiki-order/preview/loop/index.html`이 생성된다. 재빌드 검사는 현재 파일이 관측 당시 입력·산출물과 일치하는지 확인한다. 원고나 음악을 수정할 때는 실제 화면도 다시 검토한다.
