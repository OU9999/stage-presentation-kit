# 2026년 DevDay와 한국어 발표 대조

[목표](../../docs/devday-2026-goal.md) · [발표면과 표정 원본](../devday-characters-20261216/README.md) · [측정 기준](../devday-tone-20261215/README.md) · [작성법](../../examples/devday-markdown/2026/README.md)

## 어느 순간에 제작자가 달라 보였나

[11차 혼합 영상](blind/mix11/reel.mp4)은 15.5초입니다. 두 순서 각각에서 일곱 표정과 같은 문구의 영어 표지 두 장을 봅니다. 원본은 OpenAI의 2026년 Codex, Agents API, GPT-Live 세션에서 발췌했습니다. 도입 7컷은 표본 시점에서 잘라 재구성했습니다. 원본 영상 전체의 연속 움직임은 검증하지 않았습니다.

**두 검증관 모두 시간순으로 본 18컷에서 출처가 바뀐 10곳 중 한 곳도 지목하지 않았습니다.** [정답](blind/mix11-key.json)을 보면 U와 V 모두 1→2, 2→3, 4→5, 7→8, 8→9에서 출처가 바뀝니다. 첫 순서를 마치고 다시 시작하는 7.75초는 집계에서 뺐습니다. 미감 검증관은 V8 한 컷에서 s와 붙임표 사이가 좁아 보인다고 했습니다. 다음 장에서 같은 단서는 나타나지 않았습니다.

정지 대조에서는 미감 검증관이 9쌍 중 9쌍, 구성 검증관이 6쌍의 제작본을 맞혔습니다. 둘 다 표지 두 쌍을 맞혔습니다. 영문 h의 어깨, G의 오른쪽 모서리, 행 시작점과 눈 끝의 미세한 차이가 남았습니다. 미감 검증관은 일부를 3배로 확대했습니다. 정지 화면을 대조하면 두 출처를 구별할 수 있습니다.

**판정 기준**은 첫 관찰에서 출처가 바뀐 컷을 지목하고 모양·배치·전환으로 설명할 수 있는가였습니다. 미감과 구성 검증관은 서로의 기록과 정답을 보기 전에 디코딩한 U 구간을 시간순으로 살피고, V 구간을 따로 보았습니다. 이후 정지 화면을 나란히 놓고 각 쌍에서 제작본 하나를 골랐습니다.

검토자는 AI 에이전트입니다. 여러 번 노출된 같은 문구·표정의 기억과 압축 이력이 선택에 영향을 줄 수 있습니다. 영문 표지에서 같은 단어가 다시 나오는 경우가 특히 그렇습니다. 관객 대상 실험이나 공식 서체와의 동일성 검증은 하지 않았습니다. 한국어 본편과 차트·도식은 역할과 흐름을 대조했고 출처 식별 점수에서 제외했습니다.

Ego에서 [비교 페이지](http://127.0.0.1:4322/lab26/)의 영상을 1배속으로 끝까지 재생했습니다. 파일은 1152×648, 60fps, 930프레임입니다. 브라우저 재생 통계에서는 934프레임 중 6프레임이 누락됐습니다. 검증관은 파일에서 직접 추출한 프레임을 시간순으로 확인했습니다. 저장본과 제공본의 SHA-256은 모두 `37ac34c399af24e3ca8cde3bc2c11dbc43cce0d2c88182f856f79d484055f02e`입니다.

| 회차 | 비교와 판정 | 후속 작업 |
| --- | --- | --- |
| [1](blind/round-1/) | [미감](review/eye-r1.md)과 [구성](review/structure-r1.md)이 큰 얼굴 7개를 모두 골랐습니다. | 원본의 1280과 1152 폭을 구별해 다시 실측했습니다. 1152 폭에서 지름을 110에서 약 97~100px로 줄였습니다. |
| [2](blind/round-2/) | [미감](review/eye-r2.md)·[구성](review/structure-r2.md) 모두 지름과 주황 표지 둘째 행 폭의 차이가 사라졌다고 판단했습니다. | 붙임표와 단어 간격, 한국어 묶음, 축과 첫 값의 접촉을 고쳤습니다. |
| [3](blind/round-3/) | [미감](review/eye-r3.md)은 9쌍을 모두 맞혔고 [구성](review/structure-r3.md)은 9쌍 모두 판별을 보류했습니다. | 흰 눈의 형태와 각도, 소문자 높이와 주변 얼굴의 잘림을 조정했습니다. |
| [4](blind/round-4/) | [미감](review/eye-r4.md)·[구성](review/structure-r4.md) 모두 강제선택 9/9였습니다. 단독 관찰 뒤에 쌍을 공개했습니다. | 대문자와 붙임표의 간격을 손보고, 서로 다른 입력을 한 영상에 인코딩했습니다. |
| [5](blind/mix/reel.mp4) | [미감](review/eye-r5.md) 9/9, [구성](review/structure-r5.md) 8/9. 흰 눈이 바뀔 때 그리는 방식이 달라 보였습니다. | 흰 눈을 평평한 끝이 있는 닫힌 면으로 그리고, 별 획과 표지의 소문자 높이를 교정했습니다. |
| [6](blind/mix6/reel.mp4) | [미감](review/eye-r6.md)과 [구성](review/structure-r6.md) 모두 이전의 흰 눈 접합부가 시간순 식별 근거에서 빠졌습니다. | [정답](blind/mix6-key.json)과 판정 근거를 함께 보존했습니다. 컷과 단독 판정, 정지 강제선택을 따로 해석합니다. |
| [7](blind/mix7/reel.mp4) | [미감](review/eye-r7.md) 4/9, [구성](review/structure-r7.md) 5/9. 두 구간 모두 눈을 뜰 때 위치가 바뀌었지만 각 구간의 두 주황 컷은 출처가 같았습니다. | 눈 끝과 T의 폭을 고친 뒤 대문자 G의 오른쪽 끝, 소문자 g와 i, 마지막 줄 첫 글자의 4px 차이가 남았습니다. [Astra 실측](review/research-r7.md) |
| [8](blind/mix8/reel.mp4) | [미감](review/eye-r8.md) 9/9, [구성](review/structure-r8.md) 6/9. 두 검증관 모두 시간순으로 지목한 경계는 없었습니다. | Pretendard의 대체 G(cv10)와 마지막 행 보정으로 끝획과 시작점 차이가 사라졌습니다. 무작위 배치 결과 마지막 두 표지가 같은 출처끼리 나와 출처가 바뀌는 별도 실험을 추가했습니다. |
| [9](blind/mix9/reel.mp4) | [미감](review/eye-r9.md) 9/9, [구성](review/structure-r9.md) 7/9. 미감 검증관은 5.35초와 13.10초에서 실제 전환 방향까지 두 번 모두 맞혔습니다. | 같은 Building과 with가 돌아올 때 보이는 i 점의 높이, g의 꼬리, t의 곡선을 표지 크기에서 교정했습니다. |
| [10](blind/mix10/reel.mp4) | [미감](review/eye-r10.md) 9/9, [구성](review/structure-r10.md) 6/9. i와 g가 눈에 띄지 않게 됐지만 미감 검증관이 V8→9를 낮은 확신으로 짚었습니다. | 큰 영문 표지에서 t의 윗끝, A·B의 폭과 d의 둥근 획을 조정했습니다. 뒤쪽 행이 1~2px 내려가는 현상도 [공통 규칙](../../examples/devday-markdown/2026/latin.css)에서 고쳤습니다. |
| [11](blind/mix11/reel.mp4) | [미감](review/eye-r11.md) 9/9, [구성](review/structure-r11.md) 6/9. 두 구간 모두 시간순으로 제작자 전환을 지목한 곳은 없습니다. | 두 검증관은 추가로 교정할 전환이 없다고 판정했습니다. 정지 대조 단서는 위에 남겼습니다. |

[6차](blind/mix6-key.json) 정지 대조에서는 미감 9/9, 구성 7/9였습니다. [7차](blind/mix7-key.json)·[8차](blind/mix8-key.json)·[9차](blind/mix9-key.json)·[10차](blind/mix10-key.json)·[11차](blind/mix11-key.json)의 순서를 별도 보존했습니다. 9차부터는 표정에서 첫 표지로, 첫 표지에서 다음 표지로 모두 실제 출처를 교차시켰습니다.

매번 표지 2쌍과 표정 7쌍을 사용했습니다. 첫 4회의 P와 F는 같은 문구와 표정, S는 무대 카메라에서 발표면만 자른 구조 참고용, K는 한국어 대안입니다. S와 K를 정답률에 넣지 않았습니다. S의 전체 원본은 [여기](../devday-characters-20261216/frames/)에 있습니다. [검토용 표지 원고](specimens/)는 한국어 배포 자료와 분리했습니다. 5차 이후 U와 V는 같은 번호끼리 한 쌍입니다. 판정 초안을 먼저 받았고 공개 후에는 각 검증관에게 교정 이유와 이견을 직접 전달했습니다. 키의 경로는 당시 입력의 이름이고 각 회차의 실제 표본은 blind 아래에 보존했습니다.

## 한국어로 옮긴 결과

| 발표 | 먼저 볼 장면 | 근거 |
| --- | --- | --- |
| [Xconverter 7장](xconverter/sequence.mp4) | [원본과 복사본](xconverter/frames/stage-1280-2.png), [복사 흐름](xconverter/frames/stage-1280-3.png), [PR과 병합](xconverter/frames/stage-1280-4.png), [작업별 복귀](xconverter/frames/stage-1280-5.png) | 2·5장의 얼굴이 A만 특별한 상태처럼 보이게 해 제거했습니다. 3·5장의 파란 기준선은 고정하고 4장의 두 단계를 위아래로 나눴습니다. [교정 전 5장](before/stage-1280-5.png) |
| [밤도서관 20장](night-library/sequence.mp4) | [세 주제](night-library/frames/stage-1280-5.png)와 [네 지점](night-library/frames/stage-1280-10.png) | 예약 1과 알림 2 사이의 배달은 초록으로 표시하고 번호를 따로 주지 않았습니다. [Astra의 대조](review/research-flow.md) |
| [아침빵집 12장](morning-bakery/sequence.mp4) | [기록](morning-bakery/frames/stage-1280-7.png), [작업](morning-bakery/frames/stage-1280-8.png) | 주문서의 초록이 집계까지 이어집니다. 작업표는 기존의 보라색을 유지했습니다. |
| [합주실 10장](rehearsal/sequence.mp4) | [취소 시각](rehearsal/frames/stage-1280-5.png), [과정](rehearsal/frames/stage-1280-6.png), [다음 행동](rehearsal/frames/stage-1280-9.png) | 공통 규칙 확정 후 작성했습니다. 기호를 새로 만들지 않고 원고에 취소 시각과 오후를 명시하고 설정으로 초록 신청과 보라 취소의 순서를 맞췄습니다. |
| [골목 영화제 7장](film-festival/sequence.mp4) | [80명](film-festival/frames/stage-1280-4.png)과 [수령처](film-festival/frames/stage-1280-5.png), [주최 측의 배정](film-festival/frames/stage-1280-6.png) | 한 사람에 한 장입니다. [처음 입력한 80장](before/film-unit/slides.md)은 지원 단위 밖이라 표로 남았습니다. 규칙을 고정한 채 관객 수 40·25·15명으로 입력했습니다. |

[6차 보류](before/round6/)에서 밤도서관 10장과 합주실 6장의 중간 사건은 번호를 빠뜨린 듯 보였습니다. 이후 번호가 있는 과정에서만 무번호 점의 지름을 92에서 40으로 줄였습니다. 중심을 고정하고 양쪽 화살표의 끝과 편집 원본의 연결 영역을 함께 옮겼습니다. 번호가 전혀 없는 빵집에서는 원의 크기를 유지했습니다. 밤도서관 19장과 아침빵집 11장에는 단독으로 보아도 실제 지시와 구별되도록 예시임을 표기했습니다.

[초기 39장 판정](before/round5/)에는 반려 기록도 있습니다. 밤도서관 13장의 검토 영상에 완성값이 약 0.33초 먼저 보였습니다. 새 영상은 60.57초 축, 61.47초 이전 값, 62.37초 두 계열 순입니다. 세 단계에서 점·축·범례의 좌표가 같았습니다. 19장은 요청을 크게 하고 보관함 이름을 한 행에 묶었습니다. 검토 MP4는 실제 브라우저 화면과 전환 표본을 FFmpeg로 순서대로 연결했고 긴 장면은 더 오래 머뭅니다. 발표 HTML은 수동 진행이며 전후 비교의 기본값은 완성 상태입니다.

[오프닝·색 검토](review/research-r2.md), [축 재검사](review/research-r3.md), [원본과 다른 점](review/research-final.md)에 원본 대조 범위를 남겼습니다. 서체는 로컬 Pretendard Variable입니다. 큰 표지와 투사용 텍스트의 색은 영상에서 관찰한 표본과 로컬 대비를 기준으로 결정했습니다. 공식 서체 파일이나 공식 디자인 시스템을 입수하지 않았습니다.

## 현재 판 검수

**한국어 5편 56장의 발표 화면 1280×720, DPR 1**에서 [미감](review/art-direction-final.json)과 [구성](review/composition-final.json) 두 독립 판정이 모두 승인입니다. 아래 `verify.cjs`를 인자 없이 실행하면 발표마다 같은 화면에 대한 두 기록을 `scripts/design-review.cjs check --require-approved`로 검사합니다. 나머지 화면 크기와 별도 표본은 시각 승인 범위에서 제외합니다.

[제작 QA](review/qa-final.md)는 원문, 가상 사례의 수치, 복사 기능과 자료를 확인했습니다. [7차](before/round7/)와 [9차](before/round9/)에는 교정 전 기록과 달라진 화면을 보존했습니다. [10차 해시](before/round10/)와 대조한 한국어 다섯 편의 내보내기 파일 45개는 11차에도 모두 동일합니다. 큰 영문 표지가 있는 원고만 마지막 서체 교정의 영향을 받았습니다.

## 처음 보는 원고에서의 확인

[밤도서관](../../examples/devday-markdown/night-library/slides.md) 20장에서 차트와 흐름을 교정한 다음, 합주실과 영화제를 비롯한 새 주제로 다시 시험했습니다. 영문 표지를 포함하는 아래 네 편은 각 7장입니다. 모두 가상 데이터로 수치, 차트, 인용, 과정과 다음 행동을 연결했습니다.

- [Garden](specimens/garden/slides.md)에서 영문 표지를 낱글자로 감쌀 때 `in the` 사이 공백이 사라졌습니다. [교정 전](before/round8/)과 대조해 한 구절 안의 공백을 유지하도록 고쳤습니다. 원고에서 ‘in the City’와 [Rain](specimens/rain/slides.md)의 ‘on Rainy Days’를 각각 한 행으로 묶었습니다.
- [Lake](specimens/lake/slides.md)는 10차 교정 후 새로 썼습니다. 환승객 45명과 노선별 10·20·15명이 맞고 승객 행동과 버스 진입을 구별할 수 있습니다.
- 11차에 [공통 규칙 여섯 파일의 해시](rules-before-transfer.sha256)를 고정하고 [Bay](specimens/bay/slides.md)를 썼습니다. [장소별 막대](bay/frames/stage-1280-5.png)의 15·25·10건은 앞 장의 50건과 맞습니다. [6장의 지도 표시](bay/frames/stage-1280-6.png)가 [7장의 작은 점](bay/frames/stage-1280-7.png)과 연결되도록 마지막 문장에 ‘지도에’를 추가했습니다. 두 검증관이 다시 본 뒤 보류를 해소했습니다. 이 원고를 위해 공통 규칙을 바꾸지 않았습니다.

## 재현과 검증

저장소 루트에서 실행합니다. 직접 보기에는 Node.js와 기존 의존성만 사용합니다.

```sh
node research/devday-2026-visual-20261216/preview.cjs
node research/devday-2026-visual-20261216/verify.cjs --technical
node research/devday-2026-visual-20261216/verify.cjs
npm test
node research/devday-characters-20261216/verify.cjs
node research/devday-style-20261215/verify.cjs
node research/loop-20261215/verify.cjs
node research/xconverter-20261216/verify.cjs
```

첫 명령은 기존 로컬 서버의 [비교 화면](http://127.0.0.1:4322/lab26/)과 한국어 발표 다섯 편, 영문 표지 표본 네 편을 만듭니다. 서버가 없는 환경에서는 `python3 -m http.server 4322 --bind 127.0.0.1 --directory output/wiki-order/preview`로 열 수 있습니다. 오프라인 파일에는 글꼴과 라이선스, Markdown, 편집용 Excalidraw와 발표 도식이 함께 들어 있습니다. 원본 영상과 검토 표본은 검수 전용입니다.

- [캡처](capture.mjs)는 Ego의 같은 작업 공간 안에서 사용했습니다. 로컬 저장소의 절대 경로와 끝 슬래시를 root, 서버 주소를 url, 소유한 작업 탭을 p, 발표 폴더 이름을 deck으로 제공해 `ego-browser nodejs`로 실행합니다. 검토 영상을 다시 만들 때는 `node research/devday-2026-visual-20261216/playback.cjs xconverter`처럼 발표 이름을 넘깁니다. 새 관측은 기존 심사 해시를 무효화합니다.
- 기술 검사는 새 임시 폴더에서 원고를 다시 빌드해 HTML·도식·글꼴·원고와 캡처 당시 해시를 대조합니다. 발표 1280×720과 1920×1080, 읽기 390×844와 1440×1000에서 본편 224개 화면과 별도 표본 112개 화면을 확인했습니다. 총 336개 화면에서 글리프 행과 경계를 확인했고 인쇄 CSS, 동작 줄이기, 전후 비교, 오프라인 첨부, 편집 도식 14개도 점검했습니다. 물리적 프로젝터와 인쇄물은 미확인입니다.
- [기능 검토](review/qa-x.md)에서 복사 버튼의 성공·거부는 모의 Clipboard API를 사용했습니다. 거부된 경우 브라우저가 선택한 실제 문자열을 확인했습니다. 운영체제의 클립보드 권한이 거부되면 사용자가 선택된 문장을 직접 복사해야 합니다.
- 원고와 공통 코드가 맞아야 검토 당시 기록을 재사용할 수 있습니다. `verify.cjs --record`는 새 판의 실제 관측과 독립 판정 파일이 모두 존재할 때 기록을 묶는 명령입니다. 기존 기록을 점검할 때는 플래그 없이 실행합니다. 이전 판에서 승인 상태를 복사하지 않습니다.
- `npm test`는 455건 모두 통과했습니다. DevDay 2026 원본 51프레임, 기존 DevDay 24장, 한 소절 8장, 이전 Xconverter 7장과 [LLM Wiki 네 가지 현재 입력 회귀](../../MARKDOWN-FIRST.md#실제-관측의-프로젝트-회귀)도 통과했습니다. 이 결과는 2026 스타일의 시각 승인과 별개입니다.

LLM Wiki는 아래처럼 로컬에 보존된 네 관측의 원래 manifest 경로를 읽어 현재 입력과 대조합니다. 관측 파일이 없으면 먼저 위 회귀 안내에 따라 수집해야 합니다.

```sh
for screen in present-1920 present-1280 read-1440 read-390; do
  folder=output/devday-studio-20261201/release3/$screen
  case "$screen" in
    present-*) kind=svg-metrics ;;
    *) kind=reading-metrics ;;
  esac
  metrics=$folder/$kind.json
  manifest=$(node -p "require('./$metrics').captureManifest.path") || exit 1
  node scripts/llm-wiki-keynote-qa.cjs --mode current --source talks/llm-wiki/slides.md \
    --manifest "$manifest" "--$kind" "$metrics" || exit 1
done
```
