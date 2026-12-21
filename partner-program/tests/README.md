# 파트너 데모 화면 검사

`demo/index.html`을 가짜 저장소와 함께 브라우저로 띄워 화면을 직접 눌러 보는 검사입니다. 실제 게시본이나 실제 저장소는 건드리지 않습니다.

## 준비

디자인 시스템 번들, 글꼴, React는 용량이 커서 저장소에 넣지 않았습니다. 아래 파일을 `tests/.site/`에 넣어야 검사가 돌아갑니다(이 폴더는 git에서 제외됩니다).

| 넣을 곳 | 어디서 받나 |
|---|---|
| `tests/.site/components/bundle.css`, `bundle.js` | [타임리 AI 디자인 시스템](https://claude.ai/artifact/TKYtZQh25DEXJooEKNHjji) 아티팩트의 `project/components/` |
| `tests/.site/fonts/Pretendard-*.woff2` (4개) | 같은 아티팩트의 `project/fonts/` |
| `tests/.site/cdn/react.production.min.js`, `react-dom.production.min.js` | `https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js`, `…/react-dom/18.3.1/umd/react-dom.production.min.js` |

- Claude 세션에서는 Artifact 도구의 읽기(`action: "read"`, `paths`)로 디자인 시스템 파일을 받을 수 있습니다.
- 글꼴이 없어도 검사는 돌지만, 배지 그림의 글자 폭이 달라질 수 있습니다.
- Node와 Playwright(Chromium 포함)가 필요합니다. `playwright`가 프로젝트에 없으면 전역 설치본을 찾아 씁니다.
- Node를 따로 설치하지 않은 PC에서는 Python용 Playwright에 딸린 `node.exe`(`site-packages/playwright/driver/`)로도 돌릴 수 있습니다. 같은 폴더의 `package`가 Playwright 본체라서, `npm root -g`가 그 위 폴더를 가리키게 해 주면 됩니다(`playwright`라는 이름으로 `package`를 연결).

## 돌리기

```bash
node partner-program/tests/run.mjs          # 전부
node partner-program/tests/run.mjs quote    # 이름에 quote가 들어간 파일만
```

실패가 있으면 종료 코드가 1입니다.

## 구성

| 파일 | 내용 |
|---|---|
| `mock.js` | 가짜 `window.claude`(저장소, 사용자, 파일 저장). 화면을 열 때마다 새로 만들어지고, 승인된 파트너이면서 관리자인 계정 하나(한빛아이티, Registered)로 시작합니다. 저장 내용은 `window.__store`, 저장한 파일은 `window.__saved`로 봅니다. |
| `lib.mjs` | 화면 띄우기(`open`), 자주 쓰는 누르기 도우미, 결과 모으기(`suite`, `check`) |
| `run.mjs` | `*.test.mjs`를 차례로 돌리고 결과를 요약 |
| `quote.test.mjs` | 견적서: 할인율 직접 입력(선불 PoC, 일반 라우터), 후불 라우터 청구 조건과 본사 승인 항목, 금액 추산, 발행 요청 → 승인 → 재발행 → 반려 → 철회, 관리자 발행본 최신 버전 집계 |
| `void.test.mjs` | 발행본 무효 처리: 필수 입력과 확인 팝업, 결정 기록, 목록·견적서·파일의 무효 표시, 건수와 금액 합계, 파트너 화면. `SHOT=파일.png`를 주면 무효 견적서 화면을 찍어 둡니다 |
| `settle.test.mjs` | 정산: Timely AI는 분할 수금 뒤 잔금이 들어오면 수수료 한 번 지급(최종 금액과 그 구간), 지급 뒤 환불의 회수(일부·전액), 감액. Timely Router는 수수료와 정산이 없는 것, 예전 기록의 읽기 전용 표시, 분기별 실 이용금액 기록(고를 수 있는 분기, 산정 근거 필수, 저장 모양과 분기 말일 기준일, 2개 분기 합계, 딜 표·딜 창, 판매 실적 반영). 예전 기록. Router 검사는 오늘 날짜를 그대로 쓰므로 2026년 3분기가 끝난 뒤라야 통과합니다. 저장소에 고객사와 딜을 미리 넣고 시작합니다(`open(hash, { seed })`). `SHOT=파일.png`를 주면 정산 상자를 찍습니다 |
| `bizno.test.mjs` | 고객사 식별번호: 딜 등록·고객사 추가의 필수 입력과 사업자등록번호 검증식, 고객사별로 묶어 보기, 번호 없는 예전 딜에 채우기. `SHOT=파일.png`를 주면 딜 화면을 찍습니다 |
| `product.test.mjs` | 두 제품을 함께 계약한 고객사의 정산(Timely AI만 정산, 예전 Router 정산 기록은 읽기 전용), 등급 보너스 대상(예전 Router 수금 제외, 분기별 Router 실 이용금액 포함), Router 분기 이용금액 기록 무효(그해 등급 보너스를 기안했으면 막고, 기안이 철회되면 허용), 정산 기록 무효(사유 필수, `voided`와 결정 기록, 다시 기록, 지급 → 수금 순서), 파트너 화면. `SHOT=파일.png`를 주면 파트너 카드를 찍습니다 |
| `live.test.mjs` | 게시본에 쌓여 있던 고객사 기록 두 건(2026-12-11에 읽음, 식별번호·계약금액이 없는 예전 모양)을 같은 모양으로 넣어 새 화면이 오류 없이 뜨는지 봅니다 |
| `tracks.test.mjs` | 딜 기능 네 가지: 딜 폼의 재판매 예외·대학교 특별 조건 요청, 직판 겹침 90일 기준(승인 막기, 반려, 결정 기록), 재판매·대학교 판단, 수수료 지급액 기본값과 재판매 고객사의 0원 정산, KT 별도 트랙. 포털과 관리자 화면을 한 저장소에서 오가며 봅니다. `SHOT=파일.png`를 주면 딜 폼(`-form`), 직판 확인 창(`-direct`), 정산 상자(`-settle`)를 찍습니다 |
| `badge.test.mjs` | 공식 파트너 배지: 등급 카드, Premier 화면 효과, 포털에서 모양 고르기와 저장. 포털 파트너 정보 탭의 Timely AI 수수료율표 4구간(2026-12-21 기준) |
| `ratetable.test.mjs` | 새 요율표는 2027-01-01 계약부터: 그 전에 계약한 딜·고객사는 "협력사 계약서"로 보이고 수수료를 미리 채우지 않음, 2027-01-01 계약 딜과 계약 전 딜은 새 표, 파트너 정보 안내. 실제 시작일로 돌린다(`rateFrom: false`). 다른 검사는 시작일을 2026-01-01로 앞당겨 돈다(`lib.mjs`) |

## 다루지 않는 것

- 실제 권한 규칙(다른 사람의 데이터가 안 보이는지)은 가짜 저장소로는 확인할 수 없습니다. 게시본에서 따로 확인합니다.
- 파트너 신청, 딜 수정·철회·실주, 고객사 진행의 파트너 단계, 리베이트, 교육, 직원 화면 검사는 아직 여기에 없습니다. 다른 세션에서 만든 검사 13묶음(522개, Python)은 저장소에 올라오지 않았습니다. 2026-12-10에 Version 45와 딜 기능 네 가지에 맞춰 고쳐 모두 통과하는 것을 확인했습니다.
- 여러 사람이 동시에 처리하는 경우는 다루지 않습니다.
