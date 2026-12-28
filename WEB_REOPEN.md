# 웹 버전 중지와 다시 열기

2026-12-28 JB 님 요청으로 웹 버전을 중지했다. 앱만 쓴다. 회원과 라운드 데이터는 지우지 않았다.

## 지금 상태
- `index.html`: 중지 안내(4개 언어). 앱의 카카오·네이버 로그인(`js/app-login.js`)이 이 주소를 거치므로 그 줄은 지우지 않는다.
- `_index_web.html`: 웹 앱 원본. 저장소에만 있고 게시되지 않는다.
- `admin.html`: 관리자 화면(회원, 쿠폰, 이벤트). Google 관리자 계정으로만 쓸 수 있다.
- `privacy.html`, `terms.html`, `refund.html`: 그대로 둔다. 스토어와 앱이 쓴다.
- `_config.yml`: 예전 `_bkup` 페이지가 게시되지 않게 한다.
- 서버: `server/functions/webService.js` 의 `WEB_OPEN = false` 가 웹 스캔(Gemini)과 웹 새 결제를 막는다.

## 다시 열기
1. `_index_web.html` 을 `index.html` 로 덮어쓴다. 2026-12-28 새 요금제(ProMax 포함)까지 들어간 화면이다. 요금과 문구가 앱과 같은지 다시 확인한다.
2. 서버 `webService.js` 를 `WEB_OPEN = true` 로 바꾸고 `analyzeScorecard`, `webBillingSubscribe` 두 함수만 배포한다.
3. 이 저장소 main 에 올릴 때 커밋 메시지에 `[skip ci]` 를 넣는다(옛 앱 빌드 방지).
