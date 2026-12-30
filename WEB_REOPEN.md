# 웹 서비스 켜기와 끄기

2026-12-28 JB 님 요청으로, 관리자가 언제든 웹을 켜고 끌 수 있게 했다. 파일을 다시 올릴 필요가 없다.

## 켜고 끄는 법
`admin.html` 에 Google 관리자 계정으로 로그인하고 관리자 창 맨 위 "웹 서비스" 의 켜기/끄기를 누른다. 새로 여는 사람에게는 바로, 쓰던 사람에게는 화면으로 돌아올 때 적용된다. 서버도 최대 5초 안에 웹 회원의 요청을 막거나 연다.
- 꺼도 그대로인 것: 앱, 앱의 카카오·네이버 로그인 연결, `privacy.html`, `terms.html`, `refund.html`, `admin.html`
- "전체 접속금지" 는 앱까지 막는 다른 스위치다. 웹만 닫을 때 쓰지 않는다.

## 구조
- `index.html`: 서버 `getWebStatus` 를 묻는다. 켜져 있으면 `web.html` 을 첫 주소에 띄우고, 꺼져 있거나 확인하지 못하면 중지 안내를 보여 준다. 앱 로그인이 이 주소를 거치므로 `js/app-login.js` 줄은 지우지 않는다.
- `web.html`: 웹 앱. 카카오·네이버에 등록된 주소가 첫 주소(`/`)뿐이라 직접 열면 첫 주소로 보낸다.
- `js/web-switch.js`: 관리자 화면의 스위치. 서버 `adminSetWebService` 가 관리자인지 확인한다.
- 서버 `webState.js`: 상태는 Firestore `admin/webService`. 문서가 없거나 읽지 못하면 꺼짐이다. 앱 요청에는 Origin 이 없어서 웹 회원만 막힌다.

## 사진 스캔
브라우저 안에서만 읽는다(`js/scan-local.js`, `js/scan-worker.js`, `js/golf_web.wasm`). 사진은 어디로도 보내지 않고, 서버 `useScan` 으로 횟수만 센다. 점수와 파만 읽는다. 예전 서버 스캔(`analyzeScorecard`, Gemini)은 켜도 멈춘 채다.
`golf_web.wasm` 은 앱의 golf-core 를 `cargo build --release --target wasm32-unknown-unknown` 으로 만든 것이다. 소스는 JB PC 의 `C:\JB_MIR\data\golf_webscan\web`.

## 웹 결제
켜도 막혀 있다. 열려면 서버 `webService.js` 의 `STOPPED` 를 쓰는 `webBillingSubscribe` 의 멈춤을 풀고, `web.html` 의 결제 숨김 style 과 `paywallWebClosed` 문구를 빼고, 포트원 SDK 를 다시 넣는다.

이 저장소 main 에 올릴 때 커밋 메시지에 `[skip ci]` 를 넣는다(옛 앱 빌드 방지).

## 앱 설치 안내 페이지 (/app)

포스터의 QR 이 `https://golfscore.skyjang.com/app` 을 쓴다. 주소를 바꾸거나 지우지 않는다. 웹 켜기/끄기와 상관없이 늘 열린다.
스토어에서 앱을 실제로 받을 수 있게 되면 `app/index.html` 의 `LIVE` 에서 `ios` 와 `android` 를 하나씩 `true` 로 바꾸고 `[skip ci]` 를 넣어 올린다.
