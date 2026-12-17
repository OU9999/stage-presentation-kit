# 전편 다시 만들기

[판정과 한계](README.md) · [자동 검사 설치](../../docs/design-qa.md) · [기존 Markdown 문법](../../examples/devday-markdown/2026/README.md) · [시각 승인 절차](../../DESIGN-REVIEW.md)

저장소 루트에서 실행한다. 실측은 macOS, Node 24.22.1, Playwright Chromium 160.0.8195.19, DPR 1이다. 사전에 루트와 tools/design-qa 의존성, Chromium, FFmpeg와 FFprobe를 설치한다. 다른 브라우저나 폰트 래스터화 환경의 차이는 새로 관측한다. 빌드·검사에 API 키는 필요 없다.

## 처음 본 원고를 한 명령으로 검사

```sh
node research/devday-stage-20261217/show.cjs path/to/slides.md output/my-first-show
```

출력은 새 폴더를 쓴다. 같은 폴더의 devday.json은 주제색·표정·자료의 배치를, talk.json은 단계와 등장 역할을 지정한다. 둘 다 선택 사항이다. 진행 설정이 없으면 모든 내용을 펼쳐서 읽는다. [엽서 원고](card/slides.md)와 [설정](card/devday.json), [진행](card/talk.json)을 함께 복사하면 같은 방식으로 시작할 수 있다. 아래 예는 원고에서 정한 단계와 발화 시간을 넣어 30fps 무음 영상도 만든다. 숫자는 장, 단계, 대기 초 순이다.

```sh
d=research/devday-stage-20261217
node "$d/show.cjs" "$d/card/slides.md" output/postcard-demo "$d/card/cues.json"
```

deck.html은 글꼴·자료·원고를 내장한 배포 파일이다. qa/index.html은 정적 규칙 결과, show.json은 진행·역행·복귀와 최종 이미지 일치 기록이다. 생성 폴더의 custom-N.excalidraw로 도식을 편집할 수 있다. 원문에 의도한 차트 종류가 실제로 나왔는지는 show.json의 stops에 기록한 kind도 확인한다. [수량 문법](../../examples/devday-markdown/visuals.cjs)은 지원하지 않는 단위의 표를 문서로 보존한다. 디자인 승인은 새 원고로 자동 이전되지 않는다.

렌더러만 쓰는 경우에는 다음과 같다.

```sh
node examples/devday-markdown/2026/presenter/stage/build.cjs --source path/to/slides.md --out output/my-talk
```

## 현재 입력과 검토 기록 확인

```sh
d=research/devday-stage-20261217
node "$d/verify.cjs"
```

현재 146개 입력과 두 원고의 파일 목록, 초기 시험의 143개 입력, 글자 관측, 연습 기록, 대조군, 56장의 승인 근거를 확인한다. 세 발표는 임시 폴더에 새로 빌드하고 배포 HTML과 SHA-256을 대조한다. 저장된 승인 기록마다 아래와 같은 명령을 실행한다. 이전 결과를 읽는 검사이며 새로운 판정이나 실시간 관측을 생성하지 않는다.

```sh
for id in wiki-06 new-06 card-02; do
  case "$id" in
    wiki-06) src=examples/devday-markdown/llm-wiki ;;
    new-06) src="$d/new" ;;
    card-02) src="$d/card" ;;
  esac
  dir="$d/review/$id"
  node scripts/design-review.cjs check --require-approved --source "$src/slides.md" \
    --record "$dir/art.record.json" --second-record "$dir/composition.record.json"
done
```

실측과 승인 당시 QA 보고서까지 대조하려면 다음 절차로 현재 출력을 복원한다. Wiki의 QA 출력은 원래 검사기와 같은 경로를 사용한다. 기존 출력 보존이 필요하면 별도 복사본에서 실행한다. 루트 패키지와 브라우저 의존성만 설치된 별도 복사본에서 기존 output 없이 [승인 확인](checks/cold.txt)·[다시 생성](checks/cold-verify.txt)·[로컬 페이지 검증](checks/cold-portal.json)을 완료했다.

```sh
set -e
d=research/devday-stage-20261217
v=output/wiki-order/preview
src=examples/devday-markdown/llm-wiki/slides.md
node research/devday-motion-review-20261216/verify.cjs --stage
node "$d/show.cjs" "$d/new/slides.md" "$v/transfer"
node "$d/show.cjs" "$d/card/slides.md" "$v/postcard"
node "$d/review.cjs" bind wiki-06 "$src" output/wiki-interaction/stage "$v/wiki-stage/deck.html"
node "$d/review.cjs" bind new-06 "$d/new/slides.md" "$v/transfer/qa" "$v/transfer/deck.html"
node "$d/review.cjs" bind card-02 "$d/card/slides.md" "$v/postcard/qa" "$v/postcard/deck.html"
node "$d/preview.cjs"
node "$d/preview-check.cjs"
node "$d/new/qa/check.cjs" "$v/transfer" "$v/devday-stage/index.html"
node "$d/card/qa/check.cjs" "$v/postcard" "$v/devday-stage/index.html"
(cd "$v" && zip -qr DevDay-2026.zip devday-stage && unzip -tq DevDay-2026.zip)
```

채택한 영상을 미리보기 폴더에 복사한다. 네트워크 없이 devday-stage/index.html을 열 수 있다. 현재 체크아웃은 [Herdr의 비교 화면](http://127.0.0.1:4322/devday-stage/)에서 볼 수 있다. 4322가 비어 있을 때만 서버를 실행한다.

```sh
python3 -m http.server 4322 --bind 127.0.0.1 --directory output/wiki-order/preview
```

## 회귀와 대조군 재관측

```sh
set -e
d=research/devday-stage-20261217
tag="replay-$(date +%s)"
root="output/stage-regress/$tag"
node "$d/regress/frozen.cjs" "$tag-old"
node "$d/regress/run.cjs" "$tag" --lock "$d/polish.sha256" --source "$d/card/slides.md"
node "$d/regress/run.cjs" "$tag" --lock "$d/polish.sha256" --source "$d/card/slides.md" --check
node "$d/regress/run.cjs" "$tag-market" --lock "$d/polish.sha256" --only new --source "$d/new/slides.md"
node "$d/regress/run.cjs" "$tag-market" --lock "$d/polish.sha256" --only new --source "$d/new/slides.md" --check
node "$d/controls.cjs" "$d/release/LLM-Wiki.html" "$root/layout-controls"
node "$d/type-controls.cjs" "$root/type"
node "$d/phrases.cjs" "$root/phrases"
node "$d/practice.cjs" "$d/release/LLM-Wiki.html" "$root/live"
node "$d/practice-controls.cjs" "$d/release/LLM-Wiki.html" "$root/input"
node "$d/source/contexts.cjs" "$tag"
node "$d/check-sources.cjs" "output/stage-source/$tag/roles"
```

과거 실험에는 Git 32be63f가 필요하다. 현행 회귀는 macOS sandbox-exec 또는 Linux unshare로 외부 통신을 차단한다. [실제 관측 요약](checks/check-release06.txt)에 있는 기본 화면과 중간 상태·동작 줄이기의 집계를 구분한다. 새 주제 평가에는 두 번째 동결 후의 엽서 수정본을 쓴다. regress/final.json은 지원 밖 단위가 일반 표로 남은 엽서 **초안**의 기록이다. [회귀 요약 정본](regress/release.json)은 수정본을 포함한다. 20장이 같으므로 합산하지 않는다.

최초 조판의 동결 목록은 freeze.sha256이다. [출처 식별](source/README.md)에 쓰인 당시 검증기는 그 버전의 두 조판 파일을 요구한다. check-sources.cjs가 [그때의 파일](notes/round-05/)과 212개 증거를 임시 폴더에 복원한 뒤 원래 검증기를 실행한다. 현재의 글자 관측과도 별도로 대조한다. 과거 입력에 현행 해시를 대신 쓰지 않는다.

## 영상과 조작 다시 보기

```sh
dir=research/devday-2026-rehearsal-20261217
node "$dir/rehearse.cjs" baseline "$tag-ref"
node "$dir/rehearse.cjs" candidate "$tag-live" stage
node "$dir/compare.cjs" "$tag-ref" "$tag-live" "$tag-pair"
node "$d/show.cjs" "$d/new/slides.md" "$root/market-film" "$d/new/cues.json"
node "$d/show.cjs" "$d/card/slides.md" "$root/card-film" "$d/card/cues.json"
```

촬영 당시의 두 시안은 [축 유지](notes/r1-axis.mp4)와 [질문 독립](notes/r1-cut.mp4)으로 보존했다. 이후 공통 코드 교정이 있었으므로 실험용 axis와 cut을 다시 생성한 영상은 과거의 검토 증거를 대체할 수 없다. [발표자 실기](practice-README.md)에서는 1배속 실제 시간을 사용한다. 녹화 때와 다르게 애니메이션 시계를 멈추지 않는다.

## 기존 제품 회귀

```sh
npm test
for name in devday-2026-visual-20261216 devday-characters-20261216 devday-style-20261215 loop-20261215 xconverter-20261216; do
  node "research/$name/verify.cjs"
done
```

[459건](checks/npm.txt) · [기존 DevDay](checks/devday.txt) · [추가 회귀](checks/other.txt) · [기존 11장 LLM Wiki의 네 범위](checks/wiki-current.json). 기존 11장에는 [기록된 현재 관측](../../MARKDOWN-FIRST.md#실제-관측의-프로젝트-회귀)이 필요하다. 발표 1920·1280, 읽기 1440·390에서 현재 원고의 유효성과 회귀를 확인했다. 기존 자료의 승인 범위에 새 자료를 더하지 않는다.
