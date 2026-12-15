# DevDay 2026 색과 글자 연구

[브라우저에서 직접 비교](http://127.0.0.1:4322/tone/) · [조사 당시 12장](../devday-visuals-20261215/README.md) · [픽셀 표본](samples.json) · [실제 렌더링 글꼴](fonts.json)

[후속 구현과 검증](../devday-style-20261215/README.md)에서 같은 원고의 새 화면을 볼 수 있다. 여기서 ‘현재’는 조사 당시의 개인 스타일을 가리킨다.

**현재 예제에서 가장 먼저 바꿔 볼 것은 강조색의 위치다.** 12장 중 1–10장에 모두 주황이 들어간다. 02장의 값과 막대 윗선, 03장의 끝점, 07–09장의 선택된 단계와 문서가 같은 색을 받는다. 이 선택이 반복돼 여러 장을 넘길 때마다 같은 지시가 들린다. 반면 [키노트 23분](https://www.youtube.com/watch?v=Fls_onRviPM&t=1380s)에는 여러 범주가, [23분 30초](https://www.youtube.com/watch?v=Fls_onRviPM&t=1410s)에는 한 어절이, [24분 30초](https://www.youtube.com/watch?v=Fls_onRviPM&t=1470s)에는 발표자 이름 전체가 색을 가진다.

## 1. 디지털 오프닝과 무대에서 따로 읽은 색

기준은 [2026년 9월 29일 행사](https://openai.com/index/devday-2026-recap/)와 [그해 세션 목록](https://openai.com/devday/2026/)이다. 공개된 [OpenAI 디자인 가이드](https://openai.com/brand/)에서 해당 발표의 HEX 표, 장별 글꼴과 굵기는 확인되지 않았다. 아래 표는 영상에서 측정한 RGB의 중앙값이다. 둘째·셋째 열은 공통 오프닝을 반복 관측한 값으로 독립적인 두 디자인 사례로 세지 않는다.

| 계열 | [Agents API](https://www.youtube.com/watch?v=b7l_Dhe1h8M) | [Codex](https://www.youtube.com/watch?v=XkKdbPhIvbY) | [키노트 23:00 원형 아이콘](https://www.youtube.com/watch?v=Fls_onRviPM&t=1380s) | 현재 개인 팔레트 |
| --- | --- | --- | --- | --- |
| 파랑 | `#006AFF` | `#006AFF` | `#1798EE` | `#24A8FF` |
| 초록 | `#00AB44` | `#00AB44` | `#5EB771` | 없음 |
| 주황 | `#F26D00` | `#F26D00` | `#FA7743` | `#FF7A3D` |
| 보라 | `#924EF8` | `#924EF7` | `#7A60FE` | 없음 |
| 흰색 | `#FFFFFF` | `#FFFFFF` | `#F4F1F6` | `#F6F6F4` |
| 검정 | `#000000` | `#000000` | 반사·조명으로 위치별 차이 | `#080808` |

오프닝의 [파란 원 00:01](https://www.youtube.com/watch?v=b7l_Dhe1h8M&t=1s), [주황 입자 00:04](https://www.youtube.com/watch?v=b7l_Dhe1h8M&t=4s), [행사명과 연도 00:07](https://www.youtube.com/watch?v=b7l_Dhe1h8M&t=7s)을 Codex의 [같은 1초](https://www.youtube.com/watch?v=XkKdbPhIvbY&t=1s), [4초](https://www.youtube.com/watch?v=XkKdbPhIvbY&t=4s), [7초](https://www.youtube.com/watch?v=XkKdbPhIvbY&t=7s)와 비교했다. 파랑·주황·초록은 동일했고, 보라는 B 채널이 1 차이였다. 현재 주황은 키노트 아이콘과 상당히 가깝다. 주황을 약간 조정하는 것만으로는 10장에 걸친 반복이 남는다.

같은 발표자 이름도 [측면 24:15](https://www.youtube.com/watch?v=Fls_onRviPM&t=1455s)는 `#9E67FF`, [정면 24:30](https://www.youtube.com/watch?v=Fls_onRviPM&t=1470s)은 `#8A6CFE`로 나타났다. [키노트 25:50](https://www.youtube.com/watch?v=Fls_onRviPM&t=1550s)의 선택 막대는 `#0085E7`, 다른 막대의 표본은 `#2C2E34`였다. 실제 구도와 분량을 비교할 때 측정한 막대색을 임시 대조색으로 썼다. 공식 규격이나 모든 장의 기본값으로 확정하지 않았다.

## 2. 서체에 대해 어디까지 확인할 수 있나

- **브랜드** · [OpenAI 타이포그래피 지침](https://openai.com/brand/)은 OpenAI Sans의 기하학적 구조, 둥근 곡선, Light부터 Bold까지 다섯 기본 굵기와 고정폭 숫자 기능을 소개한다.
- **행사 웹** · [2026 한국어 세션 목록](https://openai.com/devday/2026/)에서 브라우저가 실제 사용한 한글 서체는 OpenAI Sans Hangul Variable이었다. 영문에는 OpenAI Sans가 쓰였다. 세션 제목과 항목명은 Medium 500, 본문은 Regular 400, 자간은 둘 다 −0.01em이었다. 30px 제목의 −0.3px와 17px 본문의 −0.17px를 나눠 확인했다. [브라우저 관측 기록](fonts.json)에 CSS와 실제 글리프에 쓰인 폰트를 따로 남겼다.
- **현재 예제** · 같은 Mac의 [예제 02](../devday-visuals-20261215/frames/02.png)에서는 시스템 폰트를 요청해 한글 제목은 Apple SD Gothic Neo Medium, 숫자는 SF로 렌더링됐다. 제목 CSS 480, 자간 −0.045em이고 선택값은 600이다. 비교실에서는 같은 시스템 서체로 −0.045em과 −0.01em만 바꿔 자간 차이를 분리했다.
- **실제 무대** · [21분 제품명](https://www.youtube.com/watch?v=Fls_onRviPM&t=1260s)은 두꺼운 흰 제목과 작은 흰 설명, 한층 어두운 보충 행을 쓴다. [23분 30초 인용](https://www.youtube.com/watch?v=Fls_onRviPM&t=1410s)은 한 구절에만 파랑을 주고 전후 글자의 크기와 획은 비슷하게 유지한다. [Codex 20분](https://www.youtube.com/watch?v=XkKdbPhIvbY&t=1200s)은 두 번째 행 전체에 주황을 쓴다. 영상만으로 폰트 파일, 정확한 굵기와 자간, 한글 적용 방식을 특정할 수 없다.

| 역할 | 키노트 투사면 높이 약 710px | 예제 02 높이 720px |
|---|---:|---:|
| 21:00 제품명 / 설명 / 보충 | 146 / 33 / 24px | 해당 없음 |
| 25:50 제목 첫 줄 | 61px · 8.59% | 45px · 6.25% |
| 보충 문구 | 29px · 4.08% | 20px · 2.78% |
| 막대 위 수치 | 17px · 2.39% | 22px · 3.06% |
| 아래 항목명 | 17px · 2.39% | 20px · 2.78% |

차트의 제목 첫 줄과 값 높이 비율은 키노트 약 3.6배, 예제 약 2.0배다. 현 예제는 상대적으로 숫자에 무게를 더 준다. 이 값은 한글과 영문의 모양·받침·디센더·카메라에 영향을 받는다. 그대로 CSS 비율로 삼기보다 제목과 숫자 중 어느 쪽을 먼저 읽을지 정하는 근거로 쓴다.

## 3. 자료의 역할에 따른 선택

| 관측한 장면 | 어떤 형태가 먼저 보이나 | 현재 원고에서 시험할 방법 |
| --- | --- | --- |
| [키노트 25:50](https://www.youtube.com/watch?v=Fls_onRviPM&t=1550s) | 가장 낮은 막대 하나를 파랑으로 채운다. 축과 범주, 값은 밝은 중립색이다. | 02장의 36건은 가장 길다. 면 채우기와 파란 윤곽을 같은 위치에서 비교한다. |
| [20:00 다계열](https://www.youtube.com/watch?v=Fls_onRviPM&t=1200s) · [26:08 한 계열](https://www.youtube.com/watch?v=Fls_onRviPM&t=1568s) | 여러 선 옆에 계열 이름을 쓴다. 한 선일 때는 파랑 하나와 얇은 축이 남는다. | 03장의 여섯 값과 반등을 보존한다. 마지막 점은 하나의 색 안에서 크기로 구분한다. |
| [26:20](https://www.youtube.com/watch?v=Fls_onRviPM&t=1580s) → [26:25](https://www.youtube.com/watch?v=Fls_onRviPM&t=1585s) → [26:35](https://www.youtube.com/watch?v=Fls_onRviPM&t=1595s) | 축과 범례 다음에 회색 선·오차막대와 구간 표시, 마지막으로 파란 계열과 한 구간의 수치 요약이 들어온다. | 두 시점의 비교는 해당 시점의 색을 요약에서도 유지한다. 강조할 행이 있다고 세 번째 계열색을 만들지 않는다. |
| [키노트 23:00](https://www.youtube.com/watch?v=Fls_onRviPM&t=1380s) · [Agents API 00:52](https://www.youtube.com/watch?v=b7l_Dhe1h8M&t=52s) | 다섯 원과 라벨이 각각 같은 색이다. 다른 세션의 세 가지 범주는 원에만 색이 들어간다. | 구성비에 범주 식별이 필요하면 기호와 이름을 묶는다. 모든 값에 색을 반복할 필요는 없다. |
| [Codex 02:05](https://www.youtube.com/watch?v=XkKdbPhIvbY&t=125s) · [03:30](https://www.youtube.com/watch?v=XkKdbPhIvbY&t=210s) | 시간표의 구간과 이름은 색을 공유한다. 관계도는 가는 원과 작은 점, 체크, 이름의 명도로 상태를 구분한다. | 07–09장의 연결 의미와 방향을 보존하면서 겹선과 중복 강조를 줄인다. 원본의 개념상 시간 간격을 실제 기간 축에 옮기지 않는다. |
| [Agents API 06:53](https://www.youtube.com/watch?v=b7l_Dhe1h8M&t=413s) · [08:35](https://www.youtube.com/watch?v=b7l_Dhe1h8M&t=515s) · [10:40](https://www.youtube.com/watch?v=b7l_Dhe1h8M&t=640s) | 같은 위치의 장 표지가 파랑·초록·보라로 바뀐다. 장치 선화, 실행 기록, 중앙 노드는 다른 구도다. | 장이 이어지는 동안 이름과 색을 함께 유지하고, 도식은 중립 선과 소수의 색점으로 정리한다. |
| [Agents API 04:45](https://www.youtube.com/watch?v=b7l_Dhe1h8M&t=285s) · [키노트 24:00](https://www.youtube.com/watch?v=Fls_onRviPM&t=1440s) | 책임 경계는 넓은 연보라색 면, 인용은 원문 옆 밝은 확대면이다. | 유색 면적을 고정하는 규칙에는 반례가 있다. 개인 스타일의 밝은 재구성 자료 제한은 유지한다. |
| [키노트 25:00](https://www.youtube.com/watch?v=Fls_onRviPM&t=1500s) · [48:30](https://www.youtube.com/watch?v=Fls_onRviPM&t=2910s) | 문서와 결과물 네 개, 인물 사진 여섯 개가 고유색을 갖는다. 외부 간격과 정렬은 일치한다. | 12장의 사진은 원색을 유지한다. UI 캡처와 사진의 색은 그래프 팔레트를 정하는 데 쓰지 않는다. |

## 4. 이 키트에 대한 제안

**지금의 세로 막대와 Markdown 구조를 유지하고, 강조를 그리는 방법을 자료의 역할별로 선택한다.** 현재 [고정 팔레트](../../DESIGN.md#개인-발표의-고정-팔레트)는 개인 스타일에서 유지한다. 별도의 DevDay 스타일을 만들 때 원고의 `**`는 강조 대상만 정하고, 제목·비교·계열·범주·원본 자료에 따라 렌더러가 표현을 고른다.

- 01장은 흰 숫자와 크기를 우선한다. [Codex 00:55](https://www.youtube.com/watch?v=XkKdbPhIvbY&t=55s)의 다색 숫자처럼 숫자 자체가 그림인 경우도 있다.
- 02장은 파란 윤곽과 중립 수치가 첫 후보이다. 원본의 낮은 막대는 화면의 약 0.5%를 차지한다. 36건을 같은 방법으로 채우면 약 3%다. 이 수치는 원본 정면 영상의 막대 외접 사각형 약 148×44 / 투사면 약 1752×710, 예제 112×243 / 1280×720의 근사치다. 여섯 배 가까이 달라지는 색면의 영향을 보려는 계산이며 자동 전환 기준은 아니다.
- 03장은 한 색의 선과 선택점, 05장은 두 시점을 구별하는 빈 점과 찬 점을 유지한다. 10장은 구절 색과 글자 굵기를 동시에 높이지 않는 안을 먼저 비교한다. 04·06–09·11–12장은 관찰을 바탕으로 한 제안만 남겼다. 코드나 비교표에 특정 문법색이 필수라는 근거는 찾지 못했다.

## 확인 방법

[비교실](http://127.0.0.1:4322/tone/)의 세로 막대·핵심 수치·인용·추이는 [원래 Markdown](../../examples/devday-markdown/visuals/slides.md)을 기존 컴파일러로 그린다. 대조용 CSS는 해당 표본 안에서만 동작한다. 저장소 루트에서 `node research/devday-tone-20261215/build.cjs`를 실행한 후 `output/wiki-order/preview/tone/index.html`을 연다. 인접한 예제 링크는 `node examples/devday-markdown/build.cjs`로 만든 결과를 사용한다.

2026년 12월 15일 Ego에서 공식 채널·제목·video ID를 확인했다. 키노트 50개, Codex 31개, Agents API 48개 등 129개 시점으로 탐색하고 전체 보기와 개별 장면을 대조했다. 카메라 전환·동일 장면 반복·영상 오프닝을 포함한다. 고유한 슬라이드 수, 전체 영상의 빈도 통계, 전편 연속 재생을 뜻하지 않는다. 선별 장면은 해당 영상으로 바로 연결했다. 새 영상 PNG는 로컬의 `output/devday-tone`에만 둔다. 로컬 파일이 없을 때 비교실은 기존 보관 프레임 또는 공식 시점 링크를 사용한다.

- 재생 가능한 영상에서 시간 이동 후 디코딩된 프레임을 본래 픽셀 크기의 sRGB 캔버스로 읽었다. 색과 글자를 측정한 시점의 해상도·픽셀 좌표·시간·원본 해시는 [표본 파일](samples.json)에 있다. 보관된 PNG와 같은 이름의 JSON에 영상 ID와 시점이 있다.
- [분석 코드](measure.py)는 표본 안에서 3×3 이웃의 채널별 최댓값과 최솟값 차이가 모두 22 이하인 픽셀만 고른다. 유채색은 RGB 최댓값과 최솟값 차이 65 초과, 밝은 중립색은 세 채널 모두 200 초과, 어두운 면은 모두 70 미만이다. 각 채널 중앙값을 반올림했다. 이 조건은 압축 경계와 검은 그림 기호의 영향을 줄이려는 분석 선택이다.
- 글자 높이는 관심 사각형에서 임계 밝기를 넘는 픽셀이 6개 이상인 첫 행과 끝 행을 포함한 길이다. 주황 숫자는 R 채널을, 다른 예제 글자는 G 채널을 썼다. 영상 글자는 세 채널 모두 해당 임계값을 넘어야 한다. 개인 예제는 원본 PNG 안에서 두 강조색과 정확히 일치하는 픽셀도 셌다. 안티앨리어싱 픽셀 전체를 포함한 색 면적 측정은 아니다.
- 원본 시점 파일이 있는 환경에서 `python3 research/devday-tone-20261215/measure.py`로 표본 JSON을 재생성한다. Python의 NumPy와 Pillow를 사용한다. 다른 해상도의 재캡처, 영상 압축과 디코딩에 따라 값은 달라질 수 있다.
