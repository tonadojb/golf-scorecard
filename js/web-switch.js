/* 관리자 화면의 웹 서비스 켜기/끄기 (2026-12-28). 권한은 서버 adminSetWebService 가 확인한다. */
window.__sjWebSwitch = (function(){
  var BASE = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/";
  var button = document.getElementById("sjWebToggle");
  var label = document.getElementById("sjWebState");
  var status = document.getElementById("sjWebStatus");
  var open = false;

  function say(text, isError){
    status.className = isError ? "sj-status error" : "sj-status";
    status.textContent = text;
  }
  function show(value){
    open = value;
    label.textContent = open ? "켜짐" : "꺼짐";
    label.style.color = open ? "#15803d" : "#b91c1c";
    button.textContent = open ? "끄기" : "켜기";
    button.disabled = false;
  }
  function read(res){
    return res.json().then(function(data){
      if(typeof data.open !== "boolean") throw new Error(data.error || res.status);
      show(data.open);
    });
  }
  function load(){
    say("");
    return fetch(BASE + "getWebStatus").then(read).catch(function(e){
      label.textContent = "확인 못 함";
      say("상태를 불러오지 못했어요: " + e.message, true);
    });
  }
  button.addEventListener("click", function(){
    var next = !open;
    if(!confirm(next ? "웹 서비스를 켤까요? 누구나 golfscore.skyjang.com 을 쓸 수 있어요."
                     : "웹 서비스를 끌까요? 쓰던 회원에게도 중지 안내가 나와요. 앱은 그대로예요.")) return;
    button.disabled = true;
    say("바꾸는 중…");
    window.__sjAuth.getCurrentUser().getIdToken().then(function(token){
      return fetch(BASE + "adminSetWebService", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
        body: JSON.stringify({ open: next })
      });
    }).then(read).then(function(){ say(next ? "켰어요." : "껐어요."); })
      .catch(function(e){ button.disabled = false; say("바꾸지 못했어요: " + e.message, true); });
  });
  return { load: load };
})();
