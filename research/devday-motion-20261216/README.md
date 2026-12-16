# DevDay 2026에서 설명이 진행되는 방식

[LLM Wiki 시연 영상](demo.mp4) · [같은 원고의 완성 화면](../../examples/devday-markdown/llm-wiki/review/stage.png) · [측정 기록](report.json)

## 관측과 설계

[행사 프로그램](https://openai.com/devday/2026/)과 저장소의 [키노트 관측](../devday-tone-20261215/README.md), [세션 관측](../devday-characters-20261216/README.md)을 바탕으로 같은 장면의 시간 차이를 비교했다.

- [키노트 26분 20초](https://www.youtube.com/watch?v=Fls_onRviPM&t=1580s)와 23초에는 제목, 축, 범례가 보인다. 25·28·30·32초에는 회색 계열과 범위가 있다. [35초](https://www.youtube.com/watch?v=Fls_onRviPM&t=1595s)에는 기존 계열을 남겨 두고 파란 계열과 오른쪽 수치를 더한다. 축을 한 번 읽은 관객이 새 값에 집중할 수 있다.
- [Codex 19분 58초](https://www.youtube.com/watch?v=XkKdbPhIvbY&t=1198s), [20분](https://www.youtube.com/watch?v=XkKdbPhIvbY&t=1200s), [20분 7초](https://www.youtube.com/watch?v=XkKdbPhIvbY&t=1207s)의 문구는 같다. 오른쪽 아래 초록 얼굴의 눈은 십자, 가로선, 동그라미로 달라진다.
- 이 표본으로 발표자가 실제 누른 키나 자동 재생 여부, 정확한 효과 길이는 판별할 수 없다. LLM Wiki에서는 정보가 늘어나는 순간을 발표자가 정한다. 짧은 입장과 한 번의 눈 깜빡임은 자동으로 실행한다.

## 같은 원고에 적용한 선택

[16장 원고](../../examples/devday-markdown/llm-wiki/slides.md)와 자료, 마지막 화면의 색과 기하를 유지했다. [설정 파일](../../examples/devday-markdown/llm-wiki/motion.json)에서 원고 역할을 고르면 [발표용 빌더](../../examples/devday-markdown/2026/presenter/build.cjs)가 동작을 포함한다. 장 번호는 이 원고를 검증하는 데만 사용한다.

| 장 | 처음 보이는 것 | 다음 입력으로 나타나는 것 |
| --- | --- | --- |
| 5 | 기준과 RAG | 같은 행에 LLM Wiki 열 |
| 8 | 고정된 문서 세 개와 ‘개념의 근거’ | ‘선택 기준’, 이어서 ‘읽을 메모’. 방향이 없는 선은 중앙에서 양쪽으로 그린다 |
| 10 | 처음의 미정인 조건 | 변경된 대상과 활동 시간 |
| 12 | 시간 축과 네 활동 이름 | 네 막대와 수치, 이어서 가장 긴 ‘근거 찾기’의 보라색 테두리 |
| 14 | 고르기 | 화살표와 연결하기, 이어서 화살표와 확인하기 |

1장 표지와 6장 목록에는 짧은 시차를 둔다. 2·16장의 초록 얼굴은 눈만 한 번 감는다. 8장에서는 먼저 보인 문서 위치가 유지된다. 12장의 활동 이름은 막대의 출발선 아래에 고정한다. 14장의 화살표는 읽는 방향을 따른다. 입력이 없으면 다음 단계로 넘어가지 않는다.

## 검증 재현

저장소 루트에서 [검사기 설치](../../docs/design-qa.md) 후 실행한다. 영상 생성에만 FFmpeg가 필요하다.

```sh
src=examples/devday-markdown/llm-wiki/slides.md
node scripts/design-qa.cjs --style devday-2026 --source "$src" --out output/wiki-interaction/base --strict
node research/devday-motion-20261216/verify.cjs
node research/devday-motion-20261216/demo.cjs
```

첫 명령은 공통 빌더의 현재 원고를 새로 측정한다. 두 번째 명령은 그 기록과 현재 입력의 일치를 검사하고 단계별 버전을 빌드한다. 외부 네트워크를 차단한 Chromium에서 단일 HTML을 열고 조작한다. 결과는 `output/wiki-order/preview/llm-wiki-live/`의 `deck.html`, `qa/index.html`, `qa/report.json`에 남는다. 세 번째 명령은 브라우저에서 효과의 실제 시간을 30fps로 샘플링해 `demo.mp4`를 만든다. 설명을 기다리는 간격은 시연용으로 설정했다.

DESIGN 050aca03, Chromium 160.0.8195.19, DPR 1 기준으로 제작자가 점검했다. 원고와 코드, HTML의 SHA-256은 [측정 기록](report.json)에 남겼다. 독립 시각 승인 범위는 없다. 물리 발표 리모컨과 프로젝터는 검사하지 않았다.

- 발표 1280×720·1920×1080과 읽기 390×844·1440×1000에서 완성 화면 64개가 원본 PNG와 일치했다. 두 발표 크기에서 각각 24상태를 순서대로 지나고 23회씩 되돌렸다. 다섯 장의 단계별 화면 26개와 중간 프레임 10개를 저장했다.
- 초기에는 5장 빈 열 위에 강조선이 남았고, 14장 선이 화면 너비를 기준으로 그려졌다. 숨긴 셀의 테두리를 감추고 화살표 자체를 기준으로 바꿨다. 12장은 네 막대에 같은 진행률을 적용해 움직이는 도중에도 2·4·5·4의 비를 유지한다. SVG 가장자리의 부분 갱신 흔적은 동작이 끝날 때 장면 전체를 다시 그려 해결했다.
- 1280×720에서 동작 줄이기 16장 모두 완성 화면과 일치했다. 읽기·원고·전체·인쇄 전환 시 미공개 요소가 풀리는지 확인했다. 클릭과 Shift 클릭, 단축키, 오프닝 중단, 빠른 입력과 단계 재시작을 점검했다. 390×844·667×375·820×510에서 8장 진행 막대가 화면 안에 들어오는지 확인했다.
