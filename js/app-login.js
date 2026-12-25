/* ------------------------------------------------------------------ *
 * 새 iOS·Android 앱(new_golf_scorecard_*)의 카카오·네이버 로그인 연결 (2026-12-25 추가).
 *
 * 카카오·네이버에 등록된 주소가 이 웹사이트라서, 앱은 브라우저로
 *   https://golfscore.skyjang.com/?appLogin=kakao&challenge=<앱이 만든 값>
 * 을 열고, 로그인이 끝나면 이 파일이 결과를 앱 주소로 돌려보낸다.
 * 앱에는 토큰이 아니라 그 앱만 쓸 수 있는 1회용 교환권(ticket)을 넘긴다
 * (서버 functions/appLogin.js 설명 참고).
 *
 * 카카오·네이버가 state 를 그대로 돌려주므로 state 가 "app.kakao.<challenge>" 모양일 때만 움직인다.
 * 그 밖의 방문(웹 로그인, 예전 앱의 nativeLogin)에서는 아무것도 하지 않는다.
 * auth.js 보다 먼저 실행되어야 한다 -- 주소의 code / access_token 을 지워 auth.js 가
 * 이 브라우저에서 로그인해 버리지 않게 한다. index.html 의 <body> 맨 앞에서 불러온다.
 * ------------------------------------------------------------------ */
(function(){
  var APP_CALLBACK = "com.skyjang.golfscorecard://authcallback";
  var FUNCTIONS = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/";
  // auth.js 의 KAKAO_JS_KEY / NAVER_CLIENT_ID 와 같은 공개 값. 웹 로그인과 같은 키여야 회원 번호가 같다.
  var KAKAO_KEY = "e73a39b4f944bc251c449f0535d5f39b";
  var NAVER_KEY = "jdkW2uYK23DCwxrCeVWu";
  var CHALLENGE = /^[A-Za-z0-9_-]{43}$/;

  var here = window.location;
  var redirectUri = here.origin + here.pathname;
  var query = new URLSearchParams(here.search);
  // 카카오는 ?code=, 네이버는 #access_token= 으로 돌려준다 (취소는 둘 다 error=).
  var hash = new URLSearchParams((here.hash || "").replace(/^#/, ""));
  function param(name){ return query.get(name) || hash.get(name); }

  var TEXT = {
    ko: { working: "로그인하는 중이에요…", done: "로그인됐어요. 앱으로 돌아가는 중…", back: "앱으로 돌아가기",
          cancel: "로그인을 취소했어요.", fail: "로그인하지 못했어요. 앱으로 돌아가 다시 시도해 주세요." },
    en: { working: "Signing in…", done: "Signed in. Returning to the app…", back: "Return to the app",
          cancel: "Sign-in was cancelled.", fail: "Could not sign in. Return to the app and try again." },
    ja: { working: "ログイン中…", done: "ログインしました。アプリに戻ります…", back: "アプリに戻る",
          cancel: "ログインをキャンセルしました。", fail: "ログインできませんでした。アプリに戻ってもう一度お試しください。" },
    zh: { working: "正在登录…", done: "登录成功，正在返回应用…", back: "返回应用",
          cancel: "已取消登录。", fail: "登录失败，请返回应用重试。" }
  };
  var T = TEXT[(navigator.language || "ko").slice(0, 2)] || TEXT.en;
  var box = null;

  function show(message, appUrl){
    if(!box){
      box = document.createElement("div");
      box.id = "sjAppLogin";
      box.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#fff;color:#111;display:flex;" +
        "flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:24px;text-align:center;font-size:17px;";
      document.body.appendChild(box);
    }
    box.textContent = message;
    if(appUrl){
      var a = document.createElement("a");
      a.href = appUrl;
      a.textContent = T.back;
      a.style.cssText = "background:#4338ca;color:#fff;border-radius:12px;padding:14px 28px;text-decoration:none;";
      box.appendChild(a);
    }
  }

  // 브라우저가 자동 이동을 막는 경우가 있어 "앱으로 돌아가기" 버튼도 항상 함께 보여준다.
  function returnToApp(message, params){
    var url = APP_CALLBACK + "?" + new URLSearchParams(params).toString();
    show(message, url);
    here.href = url;
  }

  // 1) 앱이 처음 연 경우: 카카오·네이버 로그인 화면으로 보낸다.
  var start = query.get("appLogin");
  if(start){
    var ch = query.get("challenge") || "";
    if((start !== "kakao" && start !== "naver") || !CHALLENGE.test(ch)){
      returnToApp(T.fail, { error: "failed" });
      return;
    }
    show(T.working);
    var q = { redirect_uri: redirectUri, state: "app." + start + "." + ch };
    if(start === "kakao"){
      q.client_id = KAKAO_KEY; q.response_type = "code"; q.prompt = "select_account";
      here.replace("https://kauth.kakao.com/oauth/authorize?" + new URLSearchParams(q).toString());
    } else {
      q.client_id = NAVER_KEY; q.response_type = "token";
      here.replace("https://nid.naver.com/oauth2.0/authorize?" + new URLSearchParams(q).toString());
    }
    return;
  }

  // 2) 카카오·네이버에서 돌아온 경우
  var m = /^app\.(kakao|naver)\.([A-Za-z0-9_-]{43})$/.exec(param("state") || "");
  if(!m) return;
  var provider = m[1], challenge = m[2];
  var code = query.get("code"), accessToken = hash.get("access_token"), error = param("error");
  window.history.replaceState(null, "", here.pathname);

  var body = null;
  if(provider === "kakao" && code) body = { code: code, redirectUri: redirectUri, appChallenge: challenge };
  if(provider === "naver" && accessToken) body = { accessToken: accessToken, appChallenge: challenge };
  if(!body){
    var cancelled = error === "access_denied";
    returnToApp(cancelled ? T.cancel : T.fail, { error: cancelled ? "cancelled" : "failed" });
    return;
  }
  show(T.working);
  fetch(FUNCTIONS + provider + "Auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  }).then(function(res){ return res.json(); }).then(function(data){
    if(!data || !data.ticket) throw new Error("no ticket");
    returnToApp(T.done, { ticket: data.ticket });
  }).catch(function(){
    returnToApp(T.fail, { error: "failed" });
  });
})();
