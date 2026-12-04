# 현재 판 디자인 검수 기록

시각 판단의 정본은 [DESIGN.md](DESIGN.md)입니다. 이 안내는 실제 화면의 판정과 현재 입력·증거를 묶는 기록 형식과 명령을 설명합니다. 자동 검사는 파일의 실재·최신성·범위 대응을 확인하며, 실제 열람이나 디자인 판단의 옳음을 증명하지 않습니다.

## 작성과 확인

저장소 루트에서 Node.js 20 이상과 `npm ci`로 설치한 패키지를 사용합니다. `--source`와 `--record`는 저장소 상대 경로이며 발표별로 명시합니다. 새 발표를 현재 LLM Wiki 기록에 덮어쓰지 않습니다.

```sh
node scripts/design-review.cjs draft --source talks/my-topic/slides.md --record talks/my-topic/design-review.json --mode presentation-stage-only --viewport 1440x1000 --owner reviewer-name
```

이 명령은 입력 fingerprint와 원고 전체 장수에 맞는 `unreviewed` 초안만 만듭니다. `--slides 2-5` 또는 `--slides 2,4,5`로 범위를 좁히고 `--dpr 2`로 DPR을 지정할 수 있습니다. 기본 DPR은1입니다. 기존 기록은 덮어쓰지 않습니다. 승인·검토자·판정 이유를 생성하지 않습니다.

1. [DESIGN의 변경·검수 계약](DESIGN.md#변경과-현재-판-검수)에 따라 변경 영향과 보존할 의미·자료를 정합니다.
2. 필요한 실제 화면을 캡처하고 장·모드·viewport와 캡처 입력을 대응시킵니다. 현재 checker는 장별 원본 PNG와 아래 manifest 형식을 사용합니다.
3. 화면을 직접 검토한 담당자가 `reviews`에 실제 검토자·시점·구체 이유·근거와 상태를 기록합니다. 개선 필요나 미확인에는 담당·다음 행동을 남깁니다.
4. 기록을 검사하고 기술 결과와 시각 판정을 따로 보고합니다.

```sh
node scripts/design-review.cjs check --source talks/my-topic/slides.md --record talks/my-topic/design-review.json
node scripts/design-review.cjs check --require-approved --source talks/my-topic/slides.md --record talks/my-topic/art-direction.json --second-record talks/my-topic/composition.json
```

`npm run design:review -- check ...`도 같은 도구를 실행합니다. 빌드·테스트·`verify:site`와 별도 명령입니다.

발표의 시각 승인을 보고할 때는 `--require-approved`를 통과한 명시 범위만 승인으로 표현하고, 재점검·교정 명세 작업의 `needs-changes` 완료는 본편 승인과 구분한다.

| 결과 | 일반 `check` | `check --require-approved` |
| --- | --- | --- |
| 현재 근거와 모든 판정이 유효, 명시 범위 전부 승인 | 종료0 | 종료0 |
| 현재 근거와 모든 판정이 유효, 개선 필요가 있음 | 종료0, 제품 시각 승인 미완료 표시 | 종료1 |
| 미확인 범위가 있음 | 종료1, 검토 미완료 표시 | 종료1 |
| 필수 입력·증거 누락, 변조, 범위 불일치, 오래된 근거 | 종료1 | 종료1 |

저장할 판정은 `approved`·`needs-changes`·`unreviewed`입니다. `stale`은 검사 시 fingerprint 불일치로 드러나는 상태입니다. 이전 기록을 보존하고 영향 범위의 입력·캡처·판정을 갱신합니다. hash만 새 값으로 덮어써 이전 승인을 재사용하지 않습니다. 명시한 일부 장·모드의 성공을 덱 전체·다른 화면·모션의 승인으로 확대하지 않습니다.

## 기록 형식

형식 이름은 `stage-design-review-v1`이며 SHA256은 파일 바이트의 소문자 hex입니다. 실제 완성 예시는 [현재 LLM Wiki 기록](research/design-governance-20261102/engineering/llm-wiki.review.json)에 있습니다.

| 필드 | 내용 |
| --- | --- |
| `source`, `design` | `{path, sha256}`. 원고 정본은 `slides.md`, 기준은 루트 `DESIGN.md` |
| `inputs` | 도구가 수집한 필수 렌더 입력의 `{path: sha256}`. 누락·추가·변경 파일을 현재 값과 대조 |
| `scope` | `{slides, mode, viewport}` 배열. viewport는 `width`, `height`, `devicePixelRatio`. 장·모드·크기 조합 중복 금지 |
| `capture.designSha256`, `capture.inputs` | 캡처 당시 기준과 제품 입력. 현재 검토 입력과 구별 |
| `capture.manifest` | `{path, sha256}`. manifest의 `revision`, `captureMode`, `hashes['DESIGN.md']`, 장별 `observations`를 대조 |
| `capture.evidence` | `{path, sha256, slides:[장번호], mode, viewport}` 배열. 각 PNG와 manifest의 장·경로·viewport·원고 revision을 대조. stage-only PNG는 실제 stage 크기와 대조 |
| `capture.supportingEvidence` | 선택 `{path,sha256}` 배열. 선언한 전체 보드 등 보조근거의 실재·hash만 확인하며 장별 PNG의 scope 검사는 별도로 유지 |
| `reviews` | 범위마다 `{slide, mode, viewport, status}`. 확인한 판정에는 `reviewer`, `reviewedAt`, `reason`, 해당 PNG 경로의 `evidence` 배열이 필요 |
| `owner`, `nextAction` | `needs-changes`와 `unreviewed` 판정에 필수 |
| `reviewSource` | 기존 감사에서 이관할 때 선택 `{path, sha256}`. 지정하면 원문의 실재·hash도 확인 |
| `recordAuthor`, 그 밖의 설명 | 기록 작성자와 실제 검토자를 구별하는 metadata. 자동 검사로 진술의 사실성을 증명하지 않음 |

`reviewedAt`은 파싱 가능한 날짜 또는 시각입니다. 정확한 검토 시각을 모르면 확인 날짜를 쓰고 그 한계를 명시합니다. 과거 감사의 판정·이유를 옮길 때 출처와 실제 검토자를 보존하며, 기록 작성자를 새 시각 검토자로 바꾸지 않습니다.

`reason`에는 실제로 먼저 읽힌 주역과 다음 근거·관계, 남은 오독을 적습니다. 예: ‘기존 문서 이름이 요약 입구보다 먼저 읽히고 세 관계를 따라갈 수 있다. 원자료와 갱신 대상이 구별되며 자동 갱신 순서로 보이지 않는다.’ 대안을 채택했다면 [DESIGN의 시안 선택](DESIGN.md#역할에서-시안으로-연결하기)처럼 바뀐 크기·거리·표면과 선택 이유를 함께 적을 수 있습니다. ‘83항 통과’, ‘검정 배경’, ‘더 예쁨’만으로 시각 판정 이유를 대신하지 않습니다. 이는 기존 `reason`의 작성 예이며 새 필수 schema나 자동 미감 판정이 아닙니다.

manifest의 장별 관측은 0부터 시작하는 `index`, PNG `filename`, `viewport`, `revision`, `stage.width/height`를 가집니다. 현재 한 기록의 capture.manifest는 한 모드·viewport를 대응합니다. 다른 모드·viewport의 검토는 별도 기록으로 남깁니다.

현재 캡처 형식의 예시는 [before manifest](research/design-governance-20261102/evidence/before/manifest.json)이며, 캡처 자동화·브라우저 사용 자체는 이 CLI의 기능이 아닙니다.

## 입력과 캡처 이력

입력 수집은 원고, 연결된 로컬 자산·자료, config, 공통 runtime/CSS, template, 빌드 코드와 lock을 포함합니다. 참조는 빌드의 Markdown parser로 읽습니다. 보수적으로 `scripts/`와 `lib/`의 JavaScript 파일 전체를 포함하고 검수 도구 자체는 제외합니다. 새 빌드 helper나 공통 파일 변경도 다시 검토할 계기가 됩니다. 원격 자료의 내용과 외부 환경 변화는 로컬 hash로 확인하지 못합니다.

`package.json`의 운영 명령·설명 변경은 화면 입력에서 분리합니다. 대신 `package-lock.json` 바이트를 필수 입력으로 묶고, `package.json`의 dependencies·optionalDependencies·devDependencies·peerDependencies·peerDependenciesMeta·engines가 lock의 root entry와 같은지 직접 확인합니다. 의존성만 바꾸고 lock을 갱신하지 않은 상태도 실패합니다.

기존 캡처의 입력 목록을 연결하려면 `capture.inputManifest:{path,sha256}`를 지정합니다. `capture.inputs`는 그 역사 목록과 정확히 같아야 합니다. 당시 목록에 없던 필수 파일을 보강할 때는 `capture.supplemental:{revision,inputs}`를 별도로 씁니다. checker가 해당 Git revision의 실제 blob과 현재 SHA256을 대조합니다. 이는 확인 가능한 동일성 보강이며, 과거 캡처 입력을 추측하거나 목록의 hash를 바꾸는 기능이 아닙니다. 해당 Git revision이 없는 환경에서는 이 보강 검사를 통과할 수 없습니다.

DESIGN만 달라지고 제품 입력이 같다면 [DESIGN 계약](DESIGN.md#변경과-현재-판-검수)에 따른 직접 재검토를 `reReview:{reviewer,reviewedAt,reason}`로 남깁니다. 캡처 당시 기준 hash와 현재 기준 hash는 각각 보존합니다. 제품 입력이 달라지면 영향 화면을 다시 캡처합니다.

현재 예시는 [디자인 감사](research/design-governance-20261102/design/LLM_WIKI_AUDIT.md)의 정지 화면26장 판정을 이관한 기록입니다. 실제 검토자는 `/root/design_manager/audit_designer`이며 기록 작성자는 별도입니다. 일반 검사는 승인21·개선필요5(10·17·18·20·24)를 유효한 재점검으로 확인하고 승인 완료 명령은 실패합니다. [실제 명령 결과와 반례](research/design-governance-20261102/engineering/verification.json), [구현 인계](research/design-governance-20261102/engineering/ENGINEERING_HANDOFF.md)에서 검증 범위와 한계를 확인할 수 있습니다.

### 미감과 구성의 독립 판정

미감 검증관은 실제 발표 크기에서 시선이 먼저 닿는 곳을 가리키고 글자 크기·굵기·자간, 여백, 자료 표면과 색의 역할로 이유를 설명합니다. 구성 검증관은 앞 장에서 넘어올 때 눈이 머무는 위치, 현재 장의 읽는 순서, 다음 장이나 선택 상태로 옮겨갈 때 유지되는 축을 확인합니다. 출처 라벨이 시선을 빼앗거나 선이 다른 자료를 가리키는 것처럼 보이면 그 위치와 보인 결과를 기록합니다. 원문 대조·사실 확인·링크 목적지·입력 보존은 제작 QA가 담당합니다.

각 검증관은 같은 역할의 실제 발표 장면을 직접 보고, 자기 판단에 쓸 구체적인 관찰을 적습니다. 예를 들어 DevDay의 단어 하나를 크게 둔 소개와 기사를 확대한 인용은 다른 기준을 줍니다. 제니퍼 발표에서 한 위치에 대응하는 화면이 바뀌는 구간은 선택 전후를 짝으로 봅니다. 새 역할이나 사용자 재반려를 다룰 때는 그 역할에 맞게 기준 장면을 보강합니다.

준비 상태는 실제 화면으로 확인합니다. 제작 의도와 이전 점수를 가리고, 문구·팔레트를 유지한 두 시안에서 첫 시선, 눈이 멈춘 위치, 유지할 물리적 차이를 각각 적습니다. 이전 승인이나 상대방의 답을 열기 전에 초안을 저장합니다. 모든 시안이 부족하거나 개선할 필요가 없는 경우도 이유를 남길 수 있습니다. 판단 근거가 원고의 사실 확인에 머무르면 같은 역할의 비교 장면으로 돌아가 다른 시안을 판독합니다.

사용자가 반려한 장은 기준 PNG를 보존하고 같은 크기로 다시 조판합니다. 검증관 한 명이라도 중요한 미감·구성 문제를 지적하면 해당 장을 교정한 뒤 같은 실물을 둘에게 다시 전달합니다. 살려야 할 장의 집중점과 자료의 고유한 표면도 기록합니다. 최종 승인에는 각자가 본 현재 PNG와 그 화면에서 읽힌 시각적 원인이 필요합니다.

개인 발표에서는 두 기록 각각의 `visualReview`에 역할(`art-direction` 또는 `composition`), `reviewer`, 실제 비교 장면 `references`(원본 `url`, `frame`의 경로·SHA, 구체적인 `observation`), 맹검 `calibration`(서로 다른 화면의 `candidates`와 자체 판단 `finding`)을 둡니다. 각 장에는 `visualObservation`과 기존 판정 이유를 남깁니다. 해당 역할에 유효한 준비 근거는 다음 회차에 다시 연결할 수 있습니다. 도구는 역할·파일·해시·범위의 대응을 확인하며, 시각적인 설득력은 검증관이 실제 화면으로 판단합니다. 단일 기록의 일반 `check`로 과거의 판정과 근거를 열람할 수 있습니다.

```sh
node scripts/design-review.cjs check --require-approved --source talks/llm-wiki/slides.md --record research/wiki-aesthetic-20261124/art-direction.json --second-record research/wiki-aesthetic-20261124/composition.json
```

### 비교 화면을 직접 읽고 이전 지적을 다시 확인하기

미감·구성 검증관은 각자 비교 보드와 원본 발표를 열어 담당 범위의 모든 장을 실제 발표 크기로 읽습니다. 첫 시선을 기록한 뒤 앞 장에서 들어오고 다음 장으로 넘어갑니다. 선택형 자료는 기본·각 선택·해제, 순차 공개는 시작·중간·완료에서 자료와 설명이 놓인 자리를 대조합니다. 검수 중 다른 버전이 보이면 화면에 실제 로드된 원고·자산 버전을 확인하고 해당 장을 다시 캡처합니다. 이전 승인, 컨택트시트, 다른 사람이 조작한 녹화는 보조 근거로 씁니다.

- **미감**은 먼저 보인 단어·형태와 그 위치를 기록합니다. 인용에서는 원문과 요지 중 어디부터 읽혔는지, 도식에서는 각 이름이 어느 선과 만나는지, 선택에서는 어느 부분이 처음 바뀌어 보였는지를 확인합니다. 색이 허용 범위에 들어도 작은 글자·면적·거리 때문에 중요한 관계가 묻힐 수 있습니다.
- **구성**은 앞 장과 다음 장 사이에 유지되거나 사라진 대상을 지목합니다. 원본에서 같은 역할을 하는 장을 고르고 서로 다른 주제·자료 성격 때문에 직접 비교하기 어려운 부분도 적습니다. 같은 원고 시안이 있으면 원본과 별도로 대조합니다.
- 지적마다 번호를 붙이고 화면 위치, 눈으로 본 현상, 예상되는 읽기 영향, 먼저 시험할 변경, 성공 여부를 다시 볼 장면, 근거 캡처를 나눠 적습니다. 관측한 조작과 관객 반응에 대한 추정을 구별합니다. 원본보다 현재판에서 더 빨리 읽힌 점도 기록합니다. 장 수에 맞춰 결함 개수를 채울 필요는 없습니다.
- 새 발표에서도 비슷한 역할이 나오면 [실제 11장의 지적과 재검 방법](research/jennifer-art-audit-20261201/index.html)을 먼저 열어 해당 사례를 찾습니다. 예를 들어 선택 띠와 설명이 화면 양쪽에 떨어졌던 4장은 다음 자료 갤러리의 첫 선택과 마지막 선택을 재생해 볼 이유가 됩니다.

개인 발표의 이중 승인에는 각 기록의 `visualReview.walkthrough`로 그 검증관이 작성한 JSON 파일의 `{path, sha256}`을 연결합니다. 파일에는 `source`(저장소 상대 경로), `reviewer`, `scenes` 배열을 둡니다. 각 승인 범위에 대응하는 행은 `slide`, `mode`, `viewport`, `currentUrl`, `referenceUrl`(그 검증관의 references에 있는 원본 장면), `frameSha256`(현재 장별 PNG), 실제로 한 `action`과 그때 본 `observation`을 담습니다. 검증관은 클릭·키·전환 상태가 드러나는 원본 조작 내역도 자기 판정과 함께 보존합니다.

재반려가 발생한 발표는 원고 옆 `qa/visual-findings.json`에 `source`와 과거 감사의 `audits: [{path, sha256, mode, frames}]`를 누적합니다. 각 감사의 `slides[].issues[]`에는 장 안의 고유 지적 번호 `id`와 `severity`가 있습니다. 기존 지적의 원문과 이미지는 유지합니다. 두 검증관이 본 이전 PNG를 등록 항목의 `frames`에 경로별 `{slide, sha256}`으로 묶습니다. 해당 장·모드의 다음 승인에서 두 검증관 모두 각자 `reviews[].findingRechecks`에 `{auditSha256, id, outcome, observation, evidence}`를 기록합니다. `evidence`는 그 장에 등록한 현재 PNG 경로입니다. 선택·전환 지적에는 감사 등록 시 `stateRequirements`에 지적별로 다시 볼 상태 `required`와 교정 후 달라져야 할 상태 `changed`를 둡니다. 예를 들어 4장의 떨어진 선택 설명은 1~4번과 해제를 다시 보며 선택 1~4의 변화를 확인합니다. 재검자는 `findingRechecks[].states`에 상태명별 현재 PNG 경로를 쓰고, 각 파일을 `capture.supportingEvidence`에 경로·해시와 `slide, mode, viewport, state, action`으로 등록합니다. 두 판정은 같은 상태의 동일 PNG를 가리켜야 합니다. 도구는 필수 상태 누락, 기본 화면을 선택 장면으로 재사용하는 경우, 등록한 반려 당시 PNG로 교정을 주장하는 경우를 거부합니다. 다른 바이트가 실제로 더 나은 디자인인지는 두 사람이 직접 판단합니다. 핵심 관계가 끊긴 `major`와 다시 찾아 읽게 하는 `moderate`에는 교정을 확인한 `corrected`가 필요합니다. 마감 수준의 `minor`는 직접 재확인한 보존 이유와 함께 `retained`로 판정할 수도 있습니다. 각자의 실제 화면 판단이 남습니다.

### 개인 발표에서 매 작업 루프의 색 검증

작업 시작과 각 교정 뒤에 엔지니어링팀은 `node scripts/personal-palette-loop.cjs`를 실행합니다. 임시 프로젝트에서 정상 문서 SVG를 먼저 배포하고, 미지정 색, 글자색으로 채운 큰 면, OS 라이트 분기, 자작 그림의 분류 누락, 학습자료에만 삽입한 밝은 도식과 개인 CSS에 직접 넣은 미지정 색·잘못된 배경 역할을 실제 build·verify 양쪽에 넣습니다. 공통 스타일 세 곳과 실행 중 카드 배경을 지정하는 JS를 바꾼 사본에서도 같은 경로로 본문색 배경이나 미지정 색이 유입되는지 확인합니다. 잘못된 입력을 받아들이거나 기존 배포가 바뀌면 실패합니다. 개인 덱의 두 검증관 승인 명령에서도 같은 실험을 다시 실행합니다.

발표면에서 미감 검증관은 넓은 면과 색의 대비가 시선에 미친 영향을, 구성 검증관은 선택 전후에 초점과 위치가 이어지는 방식을 확인합니다. 두 사람에게 동일한 최종 PNG와 실제 조작 상태를 전달합니다. 자작 자료만 있는 발표면에서는 `python3 scripts/personal-palette-frames.py 화면.png`로 동일색 8×8 영역과 큰 면을 추가 검사할 수 있습니다(NumPy·Pillow). 이 검사는 글자의 가장자리에서 생기는 혼합색을 허용합니다. 원본 사진 속 피사체의 고유색에는 적용하지 않습니다. 현재 LLM Wiki는 본편 전체와 4장의 선택 상태를 이 검사로 대조합니다.

디스플레이 ICC 프로필이 포함된 PNG는 같은 브라우저에서 구현 팔레트 순서대로 64×64 CSS 단색 견본을 한 줄로 캡처해 `--palette-reference 견본.png`로 함께 검사할 수 있습니다. 도구는 견본과 발표 화면의 프로필, 견본의 단색과 역할별 변환값을 확인하고 실제 화면의 평면색을 해당 견본과 정확히 대조합니다. [실제 기준 견본](research/wiki-aesthetic-20261124/screens/palette-reference.png)
