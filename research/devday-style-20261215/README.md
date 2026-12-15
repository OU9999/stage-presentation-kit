# DevDay 스타일 구현과 화면 검증

[24장 비교실](http://127.0.0.1:4322/proof/#visuals-2) · [새 발표](http://127.0.0.1:4322/markdown/#visuals/1/board) · [조사와 원본 시점](../devday-tone-20261215/README.md) · [Markdown 작성법](../../examples/devday-markdown/README.md) · [검수 기록](review.json)

같은 네 원고를 두 스타일로 만들었다. 12종의 자료를 이어 볼 때 **색이 어디를 먼저 읽어야 하는지 알려 주는가**를 기준으로 삼았다. 이전에는 1–10장마다 주황이 눈에 띄었다. 새 판에서 84%는 크기로, 가장 높은 막대는 윤곽으로, 인용은 구절의 색으로 읽힌다. 장의 제목·순서·수치·개행·가상 실험 표기·사진은 그대로다.

[![12장 전체 보기](frames/board.png)](frames/board.png)

## 무대에서 옮겨 온 것

영상 색은 조명과 촬영 각도에 따라 달랐다. [두 세션의 디지털 오프닝과 무대 실측](../devday-tone-20261215/samples.json)을 출발점으로 삼아 검정 바탕과 흰 글자, 보조 글자 `#ACACB1`, 막대 `#232326`, 선 `#45454B`를 정했다. 작은 글자와 가는 선에는 밝은 파랑 `#319CFF`, 막대 채움에는 [키노트 25:50](https://www.youtube.com/watch?v=Fls_onRviPM&t=1550s) 표본 `#0085E7`을 쓴다. 초록 `#5EB771`, 주황 `#FF793C`, 보라 `#9066FF`는 범주와 문맥에 맞춰 쓴다. 색과 전환 기준은 이 키트의 설계값이다.

| 동일한 표본에서 본 차이 | 이전 | 새 판 |
| --- | --- | --- |
| 12장 중 정확한 주황 픽셀이 나타나는 장 | [01–10](../devday-visuals-20261215/frames/board.png)에서 반복 | [08 과정](frames/visuals-8.png)에서만 사용. 실제 사진은 제외 |
| [02 항목 비교](frames/visuals-2.png) 제목과 보충 문구의 실제 글자 높이 | 약 45·20px | 약 50·21px |
| 같은 장의 막대 값과 항목명 | 약 22·20px | 약 21·20px |
| 02 제목과 값의 실제 글꼴 | Apple SD Gothic Neo와 SF | Pretendard Variable 475·480 |
| [10 인용](frames/visuals-10.png) | 강조 구절에 굵기와 색이 겹침 | 본문과 강조 모두 470, 핵심 구절만 파랑 |

문자 높이는 1280 × 720에서 글자가 실제 칠해진 행을 센 근사치다. 발표 영상에서 무대의 공식 서체와 색 규격은 확인할 수 없었다. [행사 웹에서 관측한 글꼴](../devday-tone-20261215/fonts.json)과 구별해 [Pretendard 1.3.9](https://github.com/orioncactus/pretendard)를 로컬에 포함했다. 화면에서 한글과 숫자 글리프에 쓰인 폰트는 브라우저의 실제 렌더링 기록으로 확인했다.

[36건](frames/visuals-2.png)은 1280 × 720에서 파란 윤곽의 단색 픽셀 2,053개로 화면의 0.22%다. [1분](frames/launch-4.png)은 채움 4,994개로 0.54%다. 가장 긴 막대와 가장 짧은 막대의 선택을 바꿔 보며 최댓값 대비 35% 아래에서 채우기로 정했다. 0은 값 아래에 표시한다. 이 수치는 가장자리의 혼합색을 세지 않은 값이다. 영상의 막대 외접 면적과 직접 등치할 수 없다.

## 첫 판에서 재촬영까지

| 같은 원고의 대조 | 먼저 읽힌 문제와 결정 |
| --- | --- |
| [04 첫 판](frames/r1-visuals-4.png) → [현재](frames/visuals-4.png) | 46%가 두껍고 넓어서 실제 비중보다 커 보였다. 두께는 16.5px로 통일했다. DOM의 길이는 515.20·358.40·246.40px로 46·32·22에 대응한다. |
| [05 첫 판](frames/r1-visuals-5.png) → [현재](frames/visuals-5.png) | 16초의 바탕이 선택 원을 가렸다. 숫자와 원을 띄웠다. [축](frames/phase-axes.png) → [이전](frames/phase-before.png) → [이후](frames/visuals-5.png)에서 이전 좌표는 그대로다. [키노트 26:20](https://www.youtube.com/watch?v=Fls_onRviPM&t=1580s)에서 관찰한 등장 순서를 수동 버튼에 적용했다. |
| [07 첫 판](frames/r1-visuals-7.png) → [현재](frames/visuals-7.png) | 월이 먼저 강조되고 구간마다 다른 의미가 있는 것처럼 보였다. 연속된 월의 공통 축을 중립색으로 두고 원고가 선택한 사내 시험만 크게 표시한 점과 묶었다. |
| [08 첫 판](frames/r1-visuals-8.png) → [현재](frames/visuals-8.png) | 화살촉이 선택 테두리를 가로질렀다. 원을 하나만 남기고 번호와 이름을 [세 범주 장면](https://www.youtube.com/watch?v=b7l_Dhe1h8M&t=52s)처럼 배치했다. |
| [09 변경 전](../devday-visuals-20261215/frames/09.png) → [첫 판](frames/r1-visuals-9.png) → [현재](frames/visuals-9.png) | [Codex 03:30](https://www.youtube.com/watch?v=XkKdbPhIvbY&t=210s)의 가는 원과 작은 접점을 참고했다. 겹선을 걷고 좌우 관계명을 각 호 쪽으로 당겼다. 문서명과 부제, 세 무방향 관계를 보존했다. |

마지막에 [03 추이](frames/visuals-3.png)의 선과 점을 정확히 같은 파랑으로 통일하고 3주 반등과 끝점의 링을 남겼다. [가로 막대](frames/launch-rows.png)는 행 전체를 칠한 배경을 제거했다. [01 수치](frames/visuals-1.png), [06 표](frames/visuals-6.png), [11 코드](frames/visuals-11.png), [12 사진](frames/visuals-12.png)에서 숫자·열 이름·들여쓰기·사진이 각각 첫 시선을 받는다. 코드 2행의 끝에서 오른쪽 경계까지 약 121px가 남는다.

## 다른 원고와 경계 조건

| 원고 | 실제 장면 | 보존한 내용 |
| --- | --- | --- |
| 위키 스터디 | [표지](frames/study-1.png) · [관계](frames/study-2-details.png) · [비교](frames/study-3.png) · [배분](frames/study-4.png) | 현재 계획을 다음 제목으로 이어 받는다. 일정은 기존 가상 진행안의 축약 문구를 유지한다. |
| 제품 시연 | [표지](frames/launch-1.png) · [관계](frames/launch-2-details.png) · [비교](frames/launch-3.png) · [배분](frames/launch-4.png) | 강조 문서가 옮겨가도 세 관계명은 실제 양쪽 문서를 따라간다. 두 도입부와 가장 짧은 1분에 주목한다. |
| 경계 사례 | [동률](frames/limits-1.png) · [혼합 단위](frames/limits-2.png) · [미완 관계](frames/limits-3.png) · [강조 없음](frames/limits-4.png) | 두 4분의 높이는 같다. 분과 초의 합계나 세 번째 관계를 만들지 않는다. 강조 지정이 없으면 막대를 고르지 않는다. |

편집 원본은 [일정](drawings/visuals-7.excalidraw) · [과정](drawings/visuals-8.excalidraw) · [관계](drawings/visuals-9.excalidraw)다. 각 파일과 SVG는 빌드에서 같은 입력으로 다시 생성한다. DevDay의 도식 색은 별도 검사한다. 개인 스타일의 렌더러는 DevDay 도식의 색을 계속 거절한다.

## 근거와 재현

- [DESIGN](../../DESIGN.md) `050aca03`, 네 원고와 공통 렌더러·CSS·폰트·도식 입력, 두 빌드 산출물과 화면의 SHA-256을 [검수 기록](review.json)에 연결했다. [24장의 장면별 근거](scenes.json)에 참고할 장면과 선택 이유가 있다.
- Ego에서 발표 1280 × 720 및 1920 × 1080의 24장과 상세 2장씩, 읽기 1440·390px의 24장씩, 원고 390px의 24장을 확인했다. 124개 상태의 영역 초과는 0건이다. [모바일 읽기](frames/visuals-6-read-390.png)와 [원고](frames/visuals-9-source-390.png)도 확인했다.
- 발표 52장의 8 × 8 단색 영역에서 사진의 실제 배치 영역을 제외하고 팔레트 밖의 색을 찾지 못했다. 이 검사는 얇은 선과 글자 가장자리의 모든 색을 포괄하지 않는다. 원고·사진은 원본과 바이트가 같다. 비교실은 1440·390px에서 각각 56개 상태를 열었다.
- 미감과 구성 검토를 분리하고 두 차례 교정 후 변경 장면을 다시 대조했다. 제작 검수에서 의심한 코드 행 끝과 관계명은 실제 픽셀과 DOM에서 확인했다. `--source`로 같은 12장을 만들면 첫 장의 13픽셀에서 채널값 1 차이가 있고 11장은 동일했다. 개인 스타일은 이전 09장 한 픽셀에 차이가 있었고 해당 도식 두 파일은 동일했다.
- 기술 검사는 437건, 개인 팔레트 정상·금지 변형 22건을 통과했다. 기존 LLM Wiki의 발표 1920·1280과 읽기 1440·390에서 무효·회귀는 모두 0이다. 본편의 기존 `needs-changes` 판정은 유지한다. 실물 프로젝터, 다른 운영체제와 임의 길이의 원고는 확인 범위 밖이다.

저장소 루트에서 다음 명령으로 두 빌드와 기록된 증거의 해시를 대조할 수 있다.

```sh
npm run devday
npm run devday -- --style personal
node research/devday-style-20261215/verify.cjs
node research/devday-tone-20261215/build.cjs
node research/devday-style-20261215/build.cjs
```

`output/wiki-order/preview`를 로컬에서 열면 `proof/`에 비교 화면이 있다. 기존 영상 표본이 없는 환경에서는 해당 시점의 영상 링크가 남는다. 로컬 캡처와 DOM 실측이 보존된 환경에서는 `python3 research/devday-style-20261215/measure.py`로 색과 글자 높이를 재측정할 수 있다. 해시 검증은 저장한 화면이 해당 판의 증거인지 확인하며 새 화면을 촬영하지 않는다.
