# 발표에서 무엇을 보여 줄까

[12장 원고](../../examples/devday-markdown/visuals/slides.md) · [복사와 빌드 방법](../../examples/devday-markdown/README.md) · [검토한 입력과 화면](review.json)

가상의 팀 문서 검색 실험을 한 주제로 잡았다. 100개 질문 중 84개에서 첫 결과가 정답이었다는 설명을 먼저 읽고, 그 84건이 어디서 왔는지 다음 장에서 비교한다. 이어지는 일정·문서 관계·인터뷰·코드는 같은 작업을 다른 관점에서 설명하는 예시다. 각 장을 따로 꺼내 쓸 수 있다.

![같은 원고에 쓰인 12가지 시각자료의 전체 보기](frames/board.png)

## 어떤 표현이 반복됐나

2026년 12월 15일에 공개 PDF 세 벌을 내려받아 전체 페이지를 순서대로 렌더링했다. 표지·부록·끝장도 세고, 동일한 도식의 단계별 변형은 PDF 페이지마다 한 번씩 셌다. 한 페이지에는 가장 큰 읽기 과제 하나만 부여했다. 숫자와 사진이 함께 있어도 행을 따라 사양을 대조하면 표, 그래프와 설명이 나란히 있으면 추이를 읽는 장으로 분류했다. 쪽수는 파일 첫 장부터 센 값이다.

| 발표 원본 | 그래프 | 표 | 사진·제품 화면 | 구조·순서·범주 | 문장·길잡이 | 합계 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Meta 분기 실적](https://s21.q4cdn.com/399680738/files/doc_financials/2024/q4/Earnings-Presentation-Q4-2024.pdf) | 10 | 3 | 0 | 0 | 5 | 18 |
| [AWS re:Invent 기술 세션](https://reinvent.awsevents.com/content/dam/reinvent/2024/slides/svs/SVS317_Understanding-serverless-resilience-Patterns-and-best-practices.pdf) | 0 | 0 | 3 | 11 | 9 | 23 |
| [Tesla 분기·연간 업데이트](https://digitalassets.tesla.com/tesla-contents/image/upload/IR/TSLA-Q4-2024-Update.pdf) | 6 | 12 | 9 | 0 | 9 | 36 |
| 합계 | 16 | 15 | 12 | 11 | 23 | 77 |

실적 자료 두 벌과 기술 발표 한 편으로 한정한 관찰이다. 한 회사에서 특정 양식을 반복하면 합계에 그대로 반영된다. 따라서 이 순서로 모든 발표의 사용 빈도를 추정할 수 없다. 표본에서 자주 보인 표와 그래프, 기술 발표에 유용한 구조·일정, 실제 목소리와 자료를 보여 주는 장을 함께 골랐다. 인용과 코드 등은 이 키트의 쓰임을 위해 추가했다.

### 각 자료에 붙인 분류와 적용

- **Meta**는 [누적 막대 2·3·5쪽](https://s21.q4cdn.com/399680738/files/doc_financials/2024/q4/Earnings-Presentation-Q4-2024.pdf#page=2), [일반 막대 7–11쪽](https://s21.q4cdn.com/399680738/files/doc_financials/2024/q4/Earnings-Presentation-Q4-2024.pdf#page=7), [나란히 놓인 그래프 12–13쪽](https://s21.q4cdn.com/399680738/files/doc_financials/2024/q4/Earnings-Presentation-Q4-2024.pdf#page=12)에서 같은 축으로 반복 비교하게 한다. 4·6·15쪽은 표, 1·14·16–18쪽은 문장과 표지다. 비교 기준과 단위는 가까이 두되, 배정 시간처럼 합계가 의미 있는 경우만 자동 합산한다.
- **AWS**는 [구조도 4·6–9쪽](https://reinvent.awsevents.com/content/dam/reinvent/2024/slides/svs/SVS317_Understanding-serverless-resilience-Patterns-and-best-practices.pdf#page=6), [일정 11–13쪽](https://reinvent.awsevents.com/content/dam/reinvent/2024/slides/svs/SVS317_Understanding-serverless-resilience-Patterns-and-best-practices.pdf#page=11), 범주 15·19·22쪽, [제품 화면 16·17·20쪽](https://reinvent.awsevents.com/content/dam/reinvent/2024/slides/svs/SVS317_Understanding-serverless-resilience-Patterns-and-best-practices.pdf#page=16)을 쓴다. 1–3·5·10·14·18·21·23쪽은 표지와 안내다. 일정에서 단계 위치를 고정하고 준비 상태를 표시하는 지점만 옮긴다. 우리 일정에도 같은 간격의 시점을 고정하고 원고가 선택한 한 곳만 둘렀다. 링크의 파일명에는 SVS317이 있지만 [실제 표지 2쪽](https://reinvent.awsevents.com/content/dam/reinvent/2024/slides/svs/SVS317_Understanding-serverless-resilience-Patterns-and-best-practices.pdf#page=2)의 세션 코드는 SVS313이다.
- **Tesla**는 [4·5·7·8·15·18·29–34쪽 표](https://digitalassets.tesla.com/tesla-contents/image/upload/IR/TSLA-Q4-2024-Update.pdf#page=18)와 [16·17·19–25쪽 사진](https://digitalassets.tesla.com/tesla-contents/image/upload/IR/TSLA-Q4-2024-Update.pdf#page=19)의 역할을 나눈다. 9–11쪽은 글을 곁들인 추이, 14쪽은 막대, 26·27쪽은 여러 그래프다. 1–3·6·12·13·28·35·36쪽은 표지와 본문이다. 사양을 찾을 때는 행의 기준이 먼저 보이게 하고, 사진을 보여 줄 때는 피사체가 크게 남도록 했다.

## DevDay에서 가져온 구성 원리

[공식 영상에서 관찰한 12개 장면](../devday-fidelity-20261116/evidence/README.md)은 형태 비교에만 사용했다. 영상의 시점 표본은 위 페이지 수에서 제외했다. 발표장 화면의 원근이나 방송 색으로 실제 폰트와 색상 값을 추정하지 않았다.

- [키노트 25분 50초](https://www.youtube.com/watch?v=Fls_onRviPM&t=1550s)에서 비교축 하나와 선택한 막대가 먼저 읽힌다. 세로 막대는 어두운 면과 얇은 윗선을 공유한다. 주황색은 선택한 값과 윗변에 모았다.
- [키노트 24분](https://www.youtube.com/watch?v=Fls_onRviPM&t=1440s)에서 인용과 그 출처가 한 장에 남는다. [25분](https://www.youtube.com/watch?v=Fls_onRviPM&t=1500s)과 [48분 30초](https://www.youtube.com/watch?v=Fls_onRviPM&t=2910s)에서는 짧은 문장 옆에 각 자료의 형태가 남는다. 코드의 들여쓰기, 인용의 의도 개행, 사진의 원래 색과 구도를 보존했다.
- [Codex 세션 3분 30초](https://www.youtube.com/watch?v=XkKdbPhIvbY&t=210s)의 열린 공간과 가까운 이름을 참고했다. 관계도에서는 문서명 옆에 설명이 붙고, 두 문서를 잇는 선 옆에만 관계명이 붙는다.

검정 바탕, 제목의 시작점, 단위와 값 사이의 간격, 주황색 선택과 파란색 연결은 [프로젝트의 고정 팔레트](../../DESIGN.md#개인-발표의-고정-팔레트)를 따른다. 원본 기업의 자산과 수치는 예제에 포함하지 않았다.

## 12가지 중에서 고르는 법

[ONS의 차트 선택 안내](https://service-manual.ons.gov.uk/data-visualisation/chart-types/choosing-a-chart-type)와 [Apple의 차트 설계 강연](https://developer.apple.com/videos/play/wwdc2022/110340/)을 참고해 먼저 청중이 비교할 대상을 정했다. 길이로 크기를 나타내는 막대는 [ONS의 축 안내](https://service-manual.ons.gov.uk/data-visualisation/guidance/axes-and-gridlines)에 따라 0에서 출발한다. 전후 차이에는 같은 축 위 두 점을 썼다. [Heer와 Bostock의 지각 실험](https://hci.stanford.edu/publications/2010/crowd-perception/heer-chi2010.pdf#page=3)에서 위치를 비교하는 과제가 길이를 비교하는 과제보다 정확했던 결과를 참고했다. 이 표본으로 우리 발표의 전달력을 직접 측정한 것은 아니다.

| 청중의 질문 | 실제 발표 화면 | 선택 이유와 오독을 막는 장치 |
| --- | --- | --- |
| 한 숫자만 기억한다면? | [01 핵심 수치](frames/01.png) | 84% 아래에 무엇을 센 비율인지, 질문이 몇 개인지 둔다. |
| 어느 항목이 더 큰가? | [02 세로 막대](frames/02.png) | 36·24·16·8건을 공통 바닥에서 비교한다. 항목명과 값을 같은 열에 둔다. |
| 시간에 따라 어떻게 달라졌나? | [03 추이](frames/03.png) | 38초에서 39초로 늘어난 구간까지 직선으로 잇는다. 빠진 주를 보간하지 않는다. |
| 전체 중 각 부분이 얼마인가? | [04 구성비](frames/04.png) | 하나의 가로축을 46·32·22%로 나눈다. 100%가 되는 자료만 그린다. |
| 같은 항목의 두 시점은 어떻게 다른가? | [05 전후 비교](frames/05.png) | 이전은 빈 점, 이후는 찬 점이다. 선택한 회의록과 16초만 주황색이다. |
| 두 방법을 같은 기준으로 살피려면? | [06 비교표](frames/06.png) | 세로 격자 없이 한 행에서 두 답을 찾는다. 강조한 열의 제목에만 선을 긋는다. |
| 언제 어떤 일이 있는가? | [07 일정](frames/07.png) · [편집본](drawings/visuals-7.excalidraw) | 달과 사건을 같은 점 위아래에 둔다. 일정에는 진행 화살표가 없다. |
| 무엇을 어떤 순서로 하는가? | [08 과정](frames/08.png) · [편집본](drawings/visuals-8.excalidraw) | 번호와 화살표가 순서를 정한다. 화살촉은 다음 원의 경계에 닿는다. |
| 서로 어떤 이유로 연결되는가? | [09 관계도](frames/09.png) · [편집본](drawings/visuals-9.excalidraw) | 세 쌍의 무방향 관계를 보존한다. 실선 위와 좌우에 각 연결 의미를 적는다. |
| 어떤 말을 그대로 기억하면 되는가? | [10 인용](frames/10.png) | 강조 구절을 한 줄에 두고 가상 인터뷰 예문임을 명시한다. |
| 실제로 어떤 동작을 하는가? | [11 코드](frames/11.png) | 제목·출처를 뽑는 함수의 들여쓰기와 줄 순서를 보존한다. |
| 어떤 상황을 떠올리면 되는가? | [12 사진](frames/12.png) | [기존 예시 사진](../../assets/CREDITS.md)을 자르지 않고 사용했다. 사진 속 인물을 인터뷰 참여자로 제시하지 않는다. |

지리·분포·상관관계, 복수 시계열, 제품 화면 확대는 이 12종의 지원 범위에서 제외했다. 관측 지점·분포 원자료·실제 화면처럼 각 관계에 맞는 입력과 별도 구도 검토가 필요하다. 표본 PDF는 원본 링크와 [내용 해시](review.json)로 식별한다.

## 이번 판을 확인한 범위

Ego에서 다시 빌드한 전체 보기와 발표 크기, [휴대폰 비교표](frames/06-read-390.png), [관계도를 만드는 원고](frames/09-source-390.png)를 대조했다. 미감 검토와 구성 검토에서 숫자 8과 4 사이를 넓히고, 전후 비교의 이후 점을 같은 파랑으로 맞췄다. 관계 설명은 처음부터 보이게 하고 인용은 강조 구절 앞에서 줄을 바꿨다. 제작 검수에서 3장의 제목을 중립적으로 바꾸고 9장에 예시임을 명시한 뒤 새 화면을 대조했다.

[기록](review.json)은 이 독립 예제의 입력과 관측을 연결한다. 실물 프로젝터, 다른 운영체제의 글꼴과 임의의 긴 원고는 확인 범위 밖이다. 기존 LLM Wiki 본편의 시각 승인 상태는 그대로다.
