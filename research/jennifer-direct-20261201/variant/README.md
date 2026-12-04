# LLM Wiki · Jennifer 비교 실험

이 비교판은 [Jennifer Japan 2026 소스](https://github.com/jennifersoft/jennifer-ai-showcase/tree/8392bd99256eaf043a1e15a44cdf817c473033e8)의 덱 확장 경로를 사용합니다. 같은 커밋의 조판·공통 엔진·키보드·장 이동 버튼으로 LLM Wiki 11장을 표시합니다. 빌드한 본편과 원고의 SHA-256이 일치해야 만들 수 있습니다.

- [1장 오프닝](http://127.0.0.1:4334/slides/llm-wiki-jennifer#s1)은 제니퍼 원본 1장의 움직이는 배경과 왼쪽 정렬에 LLM Wiki의 두 행을 배치합니다.
- [4장 자료 전개](http://127.0.0.1:4334/slides/llm-wiki-jennifer#s4)는 원본 5장의 말풍선, 캡처 격자와 자동 진행을 사용합니다. 첫 원고 설명이 먼저 나타나고 네 결과물과 각 설명이 차례로 채워집니다. 오른쪽 방향키로 다음 장에 갈 수 있습니다.
- [7장 관계도](http://127.0.0.1:4334/slides/llm-wiki-jennifer#s7)는 원본 17장의 가로 구성과 하단 세 설명 카드를 사용합니다. [편집 가능한 도식](relationship.excalidraw)의 가운데에 현재 계획을 두고 화살촉 없이 세 문서를 연결합니다. 두 도식에서 라벨 9개와 문서 관계 3쌍이 일치합니다. 8장이 해당 계획의 전후를 보여 줍니다.

## 로컬 재현

저장소 루트에서 두 번째 체크아웃을 준비하고 개발 서버를 실행합니다.

```sh
git clone https://github.com/jennifersoft/jennifer-ai-showcase.git "$TMPDIR/jennifer-wiki-variant"
git -C "$TMPDIR/jennifer-wiki-variant" switch --detach 8392bd99256eaf043a1e15a44cdf817c473033e8
research/jennifer-direct-20261201/variant/serve.sh "$TMPDIR/jennifer-wiki-variant"
```

생성기는 실험 덱과 실험 자료 디렉터리를 추가하고 사용 입력의 해시를 출력합니다. 호출 때마다 추적 중인 원본 파일과 커밋을 대조합니다. 독립 비교에 사용한 원본은 포트 4333의 [제니퍼 원본 20장](http://127.0.0.1:4333/slides/japan-2026)입니다.
