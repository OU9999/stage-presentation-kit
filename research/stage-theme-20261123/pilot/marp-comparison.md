# 동일 원고의 Marp 발표 시안

2026-11-23 · 기준 `a8a54c0` · Marp CLI 4.5.1 / 번들 Marp Core 4.4.0

[발표 HTML](../../../output/theme-pilot/marp/index.html) · [인쇄 PDF](../../../output/theme-pilot/marp/slides.pdf) · [테마 CSS](marp.css) · [공통 원고](input/slides.md)

Marp는 원고 밖의 CSS 파일 하나로 일곱 장의 조판을 바꾼다. 1600×900 검정 캔버스에 제목·인용·표·코드·이미지 같은 Markdown의 의미 구조를 사용했다. 단일 주장과 인용은 중앙에, 목록·표·코드·질문은 왼쪽에 배치했다. 파일 경로로 테마를 선택하는 흐름은 Stage에도 적용할 수 있다. [Marp CLI 릴리스](https://github.com/marp-team/marp-cli/releases/tag/v4.5.1) · [테마 선택](https://github.com/marp-team/marp-cli#theme) · [Marpit의 조판 범위](https://github.com/marp-team/marpit/blob/main/docs/theme-css.md)

## 재실행

저장소 루트에서 실행한다. `npm view @marp-team/marp-cli dist-tags.latest`로 확인한 공개 버전은 4.5.1이다. 설치와 설정은 임시 디렉터리에 둔다. PDF 렌더에는 호환 브라우저가 필요하며, 실험은 macOS의 Chrome 155에서 실행했다. [CLI 설정](https://github.com/marp-team/marp-cli#configuration-file) · [PDF 변환](https://github.com/marp-team/marp-cli#convert-to-pdf---pdf-)

```sh
pilot=research/stage-theme-20261123/pilot
marp_out=output/theme-pilot/marp
marp_prefix=$(mktemp -d)
npm install --prefix "$marp_prefix" --no-audit --no-fund @marp-team/marp-cli@4.5.1
marp="$marp_prefix/node_modules/.bin/marp"
cat > "$marp_prefix/pilot.yml" <<'YAML'
lang: ko-KR
options:
  markdown:
    breaks: false
YAML
mkdir -p "$marp_out/assets"
cp "$pilot/input/assets/scene.jpg" "$marp_out/assets/scene.jpg"
"$marp" --config "$marp_prefix/pilot.yml" --theme "$pilot/marp.css" \
  --bespoke.transition=false "$pilot/input/slides.md" -o "$marp_out/index.html"
"$marp" --config "$marp_prefix/pilot.yml" --theme "$pilot/marp.css" \
  --allow-local-files --pdf --pdf-outlines "$pilot/input/slides.md" -o "$marp_out/slides.pdf"
```

## 실제 출력

검수 근거는 생성 HTML의 일곱 `section`, [1280×720 발표 캡처](../../../output/theme-pilot/index.html), Chrome으로 출력한 일곱 PDF 페이지다. PDF 텍스트의 좌표와 링크 주석, 이미지 스트림을 대조했다. 아래 글자 크기는 1600×900 캔버스 기준이며 1280×720 발표 화면의 비율은 0.8이다.

| 장 | 구조와 화면에서 확인한 내용 |
| --- | --- |
| 1 선언 | 제목 113px, 보충문 38px의 중앙 구도다. 강조 어구는 밝기와 굵기로 본문에 남았다. |
| 2 사진 | 59px 제목 아래에 원본 1600×1067 JPEG의 비율과 색을 살려 사진을 온전히 배치했다. Marp의 크레딧은 `img`의 `title` 속성에 남고 마우스로 확인할 수 있다. 대체 텍스트는 `alt`에 남는다. Stage는 `figcaption`에 크레딧을 표시하므로 발표에서도 출처를 함께 읽을 수 있다. |
| 3 목록 | 항목 세 개와 첫 항목의 강한 강조를 그대로 렌더했다. 47px 목록과 중립 마커로 항목 안의 굵은 어구가 먼저 읽힌다. |
| 4 표 | 열 머리 3개, 데이터 2행, 가상 기록 표시가 입력 순서대로 남았다. 34px 표의 열린 행 기준선과 굵은 열 머리를 사용했다. |
| 5 인용 | 인용과 출처 문단이 각각 남았다. 실제 PDF에서 ‘기억이 흐려져도, 우리가 본’과 ‘장면은 다시 읽을 수 있다.’ 두 행에 자동 배치됐다. |
| 6 코드 | 두 줄의 명령과 아래 설명이 남았다. 38px 모노스페이스와 내용 폭에 맞춘 어두운 면으로 명령이 한 자료로 읽힌다. |
| 7 질문과 링크 | 질문의 강조와 본문 38px 실행 요청이 모두 남았다. 링크 텍스트는 밑줄로 보이며 PDF 7쪽 링크 주석도 CommonMark를 가리킨다. 제목이 실제 질문보다 먼저 읽히는 위계는 개인 Stage 시안에도 남아 있다. |

**줄바꿈과 언어.** 별도 설정 없이 실행한 HTML에서는 환경의 `lang="C"`가 출력되고 5장 인용의 보통 줄바꿈이 `<br>`가 된다. 외부 설정으로 문서와 일곱 장의 `lang`을 `ko-KR`로 지정하고 `breaks: false`를 적용했다. 최종 HTML의 5장에는 `<br>`가 없고 보통 줄바꿈이 공백으로 흐른다. 임시 원고에서 줄끝 두 공백과 역슬래시는 각각 `<br>`으로 유지됨을 확인했다. [CLI 설정](https://github.com/marp-team/marp-cli#configuration-file) · [Stage 개행 계약](../../../MARKDOWN-FIRST.md#개행본문-역할과-공통-안내)

**출력 모드.** Chrome에서 `P`로 연 발표자 창에 5장의 현재 인용과 `5 / 7`이 표시되고 `O`로 전체 보기 프레임이 열리는 것을 확인했다. 390×844 viewport에서 무대는 390×219.375로 축소되고 가로 넘침은 없었다. 이 폭에서는 표 글자가 약 8.3px로 표시된다. Marp의 보기 모드는 무대 비율을 유지한다. Stage의 별도 읽기 화면은 같은 내용의 문서 배치를 제공한다. [Bespoke 기능](https://github.com/marp-team/marp-cli#bespoke-template-default)

**인쇄.** CLI PDF는 7쪽, 1200×675.12pt였다. 2쪽에서 추출한 JPEG는 원본과 바이트가 같았다. 본문 텍스트의 좌표는 페이지 안에 들어왔고 7쪽 링크는 PDF 주석으로 남았다. 브라우저 자체의 인쇄 대화상자와 다른 운영체제의 조판은 미확인이다.

**수용 범위.** 공통 일곱 장에서 문구·강조·표·사진·링크를 읽을 수 있다. 별도 반례는 한 장에 목록 30개를 넣었다. PDF 1쪽에서 행 식별자 10–20만 추출됐으며 고정 무대 상하에서 나머지가 잘렸다. 이 시안의 제목·사진용 CSS는 DOM 요소를 보고 역할을 고른다. 인라인 이미지 앞뒤에 텍스트가 있는 문단도 사진 배치를 받을 수 있다. 장별 역할과 넘침을 진단하는 Stage 조판이나 읽기 출력의 전문 접근에는 별도 구현이 필요하다. 본 시안은 조판 비교 범위이며 시각 승인 범위는 없다.

## 확인한 입력과 결과의 SHA-256

| 경로 | SHA-256 |
| --- | --- |
| `DESIGN.md` | `0a9a91d39c1b362221208f8817a51abab3c0c563a7f90474fb430542adb644f0` |
| `pilot/input/slides.md` | `9bd6c32b91807ba3a1b97059397587c801c3ed7f6bf0827d1d148cdffb2c308b` |
| `pilot/input/assets/scene.jpg`와 출력 JPEG | `478e6580030c72daa71161597b460144f6f34e8a2266f7396fc47c301e12e9ac` |
| `pilot/marp.css` | `1de5e8aa1715e9a9339839acfe5f780ac46be5415968f129df8a33858cf89b90` |
| `output/theme-pilot/marp/index.html` | `8d21980ef381f4819225a0573411be988ceb1c5850fad8a0076d6d27442e8ec0` |
| `output/theme-pilot/marp/slides.pdf` | `17b5e8740a2c471feb3719b0fba3284e9de162cbbe2fb4433d76f3add21084c2` |
