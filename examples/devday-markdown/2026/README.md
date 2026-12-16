# DevDay 2026 원고 작성

## 처음 시작할 때

원고 옆에 `devday.json`을 두면 같은 설정이 그 원고 전체에 적용됩니다. 파일을 생략하면 기본 Markdown 배치와 파랑으로 시작합니다. 빌더는 저장소의 Markdown 파서, 기존 시각자료 렌더러, 로컬 가변 글꼴, SVG와 CSS로 화면을 만듭니다. 생성과 재생에 모델이나 외부 글꼴 요청이 없습니다.

```sh
node examples/devday-markdown/2026/build.cjs --source examples/devday-markdown/night-library/slides.md output/library
node examples/devday-markdown/2026/build.cjs --source examples/devday-markdown/xconverter/slides.md output/guide
```

설정 경로를 지정하려면 `--plan 파일.json`을 추가합니다. 출력 폴더에서 `index.html`을 열면 됩니다. 단일 파일로 전달할 때는 일반 자료의 `deck.html`, 브랜치 안내의 `Xconverter.html`을 사용합니다. 원고 보기의 내려받기에서 Markdown과 편집할 수 있는 도식을 얻습니다. 다시 빌드하면 표를 바탕으로 도식을 새로 만들므로 내려받은 편집본은 따로 보관하세요.

발표에서 좌우 화살표로 이동합니다. F로 화면을 채우고 Esc로 돌아옵니다. 오프닝을 켠 자료는 I를 누르면 한 번 재생됩니다. 동작 줄이기에서는 바로 본문을 읽습니다. 표의 전후 비교는 완성 상태에서 시작합니다. 연습할 때 ‘축부터 보기’를 누르면 기준선, 이전 값, 두 계열 순으로 확인할 수 있습니다.

## 원고의 모양

한 장마다 H1을 하나 둡니다. 장 사이를 빈 줄과 `---`로 나눕니다. 아래는 [합주실 예시](../rehearsal/slides.md)에서 쓴 구성입니다.

```md
# 동네 합주실

*비어 있는*\
두 시간\
*찾기*

---

# 빈방을 찾는 순서

- 대기 신청
- 알림
- 입실

---

# 예약 화면 예시

예약 화면에서\
**대기 신청**을 누르세요.
```

- 표지에서는 제목이 첫 행이고 이어지는 문단의 두 개행이 나머지 세 행을 정합니다. 문단 끝의 역슬래시는 실제 줄바꿈입니다. 행 오른쪽으로 보낼 구절은 별표 하나로 감쌉니다. 강조가 있으면 그 부분에만 주제색을 씁니다. 한국어 합성어는 한 덩어리로 두세요. 짧은 행의 어절을 양끝으로 떼면 다른 뜻으로 먼저 읽힐 수 있습니다.
- H1만 두면 한 문장입니다. H1 다음 H2 하나는 이름과 역할, 두 쌍의 H2와 문단은 두 개념입니다. 짧은 문단 하나를 붙이면 제목이 중심이며 `lead`를 `body`로 선언하면 행동 문장이 중심입니다.
- 제목 아래 글머리표는 주제 소개, 번호 목록은 회고나 다음 행동입니다. 같은 순서의 2~4개 항목에 `topics`를 적용합니다.
- 수치, 시계열, 전후, 구성비, 과정과 관계는 [기존 표 문법](../visuals/slides.md)을 씁니다. 단위가 섞였거나 지원 범위를 벗어난 표는 문서로 남습니다. 숫자·단위가 보이는 막대의 길이는 0에서 시작합니다. 짧은 선택 막대는 면을 채우고 긴 막대는 윤곽을 강조합니다.
- 긴 제목을 자동으로 축소하지 않습니다. 실제 발표와 읽기에서 줄바꿈, 화면 가장자리, 소속과 다음 장의 연결을 점검하세요.

## 색과 표정

```json
{
  "accent": "green",
  "series": "purple",
  "topics": ["green", "orange", "blue"],
  "process": [1, "purple", 2, 3],
  "graph": [1, "purple", 3],
  "lead": "body",
  "frame": "highlighted",
  "opening": true
}
```

- `accent`는 제목·이름·문장의 강조에, `series`는 막대·추이·전후의 계열에 쓰입니다. 주제색은 blue, orange, green, purple 중 고릅니다. 큰 표지와 작은 글자는 각기 읽기 좋은 밝기로 나뉩니다. 색은 해당 발표 안의 선택입니다.
- `process`의 정수는 1부터 시작하는 주제 번호입니다. 위 예에서 신청 1과 알림 2 사이에는 번호 없는 작은 보라색 점이 있습니다. 번호와 색 이름을 섞어 쓰면 색 이름이나 neutral로 지정한 지점만 줄이고 화살표 끝도 옮깁니다. 전부 색 이름이면 모든 점의 크기를 유지합니다. `graph`는 왼쪽·오른쪽·아래의 순서입니다. 세 점 중 강조한 문서가 아래로 갑니다. 두 설정은 그 종류의 모든 표에 적용되므로 같은 역할과 개수를 가진 표에 사용하세요.
- `frame`은 false, true 또는 highlighted입니다. highlighted는 본문 없이 굵은 강조가 있는 H1에만 여섯 얼굴을 둡니다. `cast`에 여섯 개의 `{"tone":"green","expression":"look"}` 형식 객체를 두면 주변 얼굴의 색과 표정을 각각 고를 수 있습니다. 색은 [faces.cjs](faces.cjs)의 여섯 색, 표정은 squeeze, smile, wink, plus, stars, rest, look입니다. 공통 오프닝은 별도로 켭니다.
- `format: "branches"`는 기존 [브랜치 안내 문법](../xconverter/slides.md)과 [용어 검증](../xconverter/roles.json)을 그대로 적용하는 전용 형식입니다. `steps`는 rows 또는 columns, `prompts`는 두 요청문의 강조색입니다. [얼굴을 실험한 설정](../../../research/devday-2026-visual-20261216/specimens/face.json)의 introduce와 nodes는 각각 용어의 기호와 도식의 한 점에 표정을 붙입니다. 현행 안내에서는 복사본 하나가 특별해 보이는 문제 때문에 사용하지 않습니다.

[밤도서관](../night-library/slides.md) · [아침빵집](../morning-bakery/slides.md) · [합주실](../rehearsal/slides.md) · [골목 영화제](../film-festival/slides.md) · [검수 결과와 한계](../../../research/devday-2026-visual-20261216/README.md)
