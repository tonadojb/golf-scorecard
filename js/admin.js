(function(){
  function sj(id){ return document.getElementById(id); }

  var LIST_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminListUsers";
  var FORCE_LOGOUT_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminForceLogout";
  var SET_BAN_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminSetBan";
  var GET_CONFIG_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminGetConfig";
  var PHOTO_CHECK_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminPhotoCheck";
  var SET_GLOBAL_BLOCK_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminSetGlobalBlock";
  var SET_VIOLATION_COUNT_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminSetViolationCount";
  var GET_USER_VIOLATIONS_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminGetUserViolations";
  var GET_VIOLATION_PHOTO_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminGetViolationPhoto";
  var DELETE_VIOLATION_PHOTO_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminDeleteViolationPhoto";
  var BUDGET_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminGetBudget";
  var BACKUP_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminBackup";
  var SUB_STATS_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminGetSubscriptionStats";
  // 2026-09-26 추가: 관리자 무료 기간 부여 + 친구추천 이벤트 관리.
  var GRANT_FREE_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminGrantFreeSubscription";
  var GET_REF_EVENT_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminGetReferralEvent";
  var SET_REF_EVENT_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminSetReferralEvent";
  // 2026-09-26 추가: 프로모션 쿠폰(관리자 발급/조회/비활성화).
  var GENERATE_COUPON_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminGenerateCoupon";
  var LIST_COUPONS_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminListCoupons";
  var SET_COUPON_ACTIVE_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminSetCouponActive";
  var BULK_COUPON_ACTION_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/adminBulkCouponAction";

  // 2026-09-21 추가: 구독 현황(요금제별 구독자 수 / 월별 결제 그래프)에 쓰는 고정
  // 팔레트 -- dataviz 스킬의 카테고리 팔레트 1~2번 슬롯을 그대로 썼다(인접 쌍
  // CVD 검증 통과된 순서라 임의로 바꾸지 말 것). 요금제 키 순서와 색이 항상
  // 고정으로 짝지어져야 어느 그래프에서도 "베이직=파랑"처럼 색이 흔들리지 않는다.
  // (2026-09-22: 한때 프로 단건결제 1/2/3개월 옵션이 있어 카테고리가 5개까지
  // 늘었었지만, 그 옵션 자체를 없애면서 베이직/프로 두 카테고리로 되돌렸다.)
  var PLAN_KEYS_ORDER = ["basic", "pro", "promax"];
  var PLAN_COLORS = { basic: "#2a78d6", pro: "#eb6834", promax: "#1baf7a" };
  var PLAN_SHORT_LABELS = { basic: "베이직", pro: "프로 월간", promax: "ProMax 월간" };
  // 2026-09-26 추가: 사용자 목록에서 유료 구독자가 어떤 경로로 그 구독을 갖게
  // 됐는지(웹 결제/iOS 결제/관리자 지급/이벤트 당첨) 바로 알 수 있게 라벨링.
  var SUB_SOURCE_LABELS = { web: "웹 결제", ios: "iOS 결제", admin_grant: "관리자 지급", event_roulette: "이벤트 당첨", coupon: "쿠폰 등록" };
  var lastSubStats = null; // { subscriberCounts, currentMRR, monthlyRevenue, planLabels } -- 연도 셀렉트 바뀔 때 재요청 없이 필터링만 새로 하려고 캐싱.
  // 2026-09-26 추가: 쿠폰 목록 체크박스 다중선택/날짜별 그룹 펼침상태를 다시
  // 불러오는 동안(re-render)에도 유지하기 위한 모듈 전역 상태.
  var lastCoupons = [];
  var couponSelected = {}; // code -> true
  var couponExpandedDates = {}; // "YYYY-MM-DD" -> true/false (없으면 첫 번째 그룹만 기본 펼침)

  // 2026-09-26(2차) 추가: 사용자 목록 검색(이름/이메일) + 로그인 방식별 필터.
  // 서버에 매번 다시 요청하지 않고, 한 번 불러온 전체 목록(lastUsers)을
  // 클라이언트에서 걸러서 보여준다 -- 검색창은 매 타이핑마다 다시 그리면
  // 포커스/커서 위치가 날아가버리므로 index.html에 고정 배치해두고, 여기서는
  // 그 값(userSearchText)과 탭 상태(userProviderFilter)만 들고 있다가 필터링
  // 결과(리스트 + 탭 카운트)만 다시 그린다.
  var lastUsers = [];
  var userSearchText = "";
  var userProviderFilter = "all"; // all | naver | kakao | google | phone | other

  function escapeHtmlLocal(s){
    return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function fmtTime(iso){
    if(!iso) return "-";
    try {
      var d = new Date(iso);
      return d.toLocaleString("ko-KR", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
    } catch(e){ return iso; }
  }

  function withIdToken(cb){
    var currentUser = window.__sjAuth && window.__sjAuth.getCurrentUser();
    if(!currentUser){ return Promise.reject(new Error("로그인이 필요합니다.")); }
    return currentUser.getIdToken().then(cb);
  }

  function authedFetch(url, idToken, body){
    var opts = { headers: { "Authorization": "Bearer " + idToken } };
    if(body){
      opts.method = "POST";
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    } else {
      opts.method = "GET";
    }
    return fetch(url, opts).then(function(res){ return res.json(); }).then(function(data){
      if(data && data.error){ throw new Error(data.error); }
      return data;
    });
  }

  function userRowHtml(u){
    var name = u.displayName || u.email || u.uid;
    var onlineDot = '<span class="sj-admin-dot ' + (u.online ? "on" : "off") + '" title="' + (u.online ? "접속중" : "오프라인") + '"></span>';
    var badge = u.isAdmin ? '<span class="sj-admin-badge admin">관리자</span>' : "";
    var bannedBadge = u.banned ? '<span class="sj-admin-badge banned">접속금지됨</span>' : "";
    // 2026-09-26 추가: 지금 유료 구독 중이면 어떤 요금제인지 이름 옆에 바로 보이게.
    var planBadge = (PLAN_SHORT_LABELS[u.plan])
      ? '<span class="sj-admin-badge plan-' + u.plan + '">' + escapeHtmlLocal(u.planLabel || PLAN_SHORT_LABELS[u.plan]) + '</span>'
      : "";
    var actions = u.isAdmin ? "" :
      '<div class="sj-admin-user-actions">' +
        '<button type="button" class="sj-admin-logout-btn" data-uid="' + escapeHtmlLocal(u.uid) + '">강제 로그아웃</button>' +
        '<button type="button" class="' + (u.banned ? "sj-admin-unban-btn" : "sj-admin-ban-btn") + '" data-uid="' + escapeHtmlLocal(u.uid) + '" data-banned="' + (u.banned ? "1" : "0") + '">' +
          (u.banned ? "접속가능으로 전환" : "접속금지") +
        '</button>' +
      '</div>';
    var loginCount = u.loginCount || 0;
    var scanCount = u.scanCount || 0;
    var saveCount = u.saveCount || 0;
    // 클릭하면 펼쳐지는 사용자별 이용 통계 -- .sj-admin-user-row.open일 때만 보임 (CSS).
    // "이용 횟수"는 실제 로그인 횟수(loginCount)를 보여준다 -- 예전엔
    // scanCount+saveCount 합계였는데, 로그인만 하고 스캔/저장은 안 한
    // 사용자가 계속 0으로 보이는 문제가 있어서 실제 로그인 횟수로 바꿨다.
    var violationCount = u.violationCount || 0;
    // 경고 누적 횟수를 관리자가 직접 조정(예: 3->1로 낮춰서 재기회 부여)할
    // 수 있는 입력창 + 저장 버튼, 그리고 그 경고를 유발한 사진들을 눌러서
    // 볼 수 있는 목록(펼치기 전까진 불러오지 않음 -- 지연 로딩).
    var violationEdit = '<div class="sj-admin-violation-edit">' +
        '<span>경고 누적</span>' +
        '<input type="number" class="sj-admin-violation-input" min="0" max="999" value="' + violationCount + '" data-uid="' + escapeHtmlLocal(u.uid) + '">' +
        '<button type="button" class="sj-admin-violation-save-btn" data-uid="' + escapeHtmlLocal(u.uid) + '">저장</button>' +
        '<button type="button" class="sj-admin-violation-photos-btn" data-uid="' + escapeHtmlLocal(u.uid) + '">위반 사진 보기</button>' +
      '</div>' +
      '<div class="sj-admin-violation-photos" data-uid="' + escapeHtmlLocal(u.uid) + '" style="display:none;"></div>';
    // 2026-09-26 추가: 결제 없이 베이직/프로를 지정 기간만큼 무료로 부여하는
    // 미니 폼. 관리자 본인 계정에는 의미가 없으므로 숨긴다.
    var grantForm = u.isAdmin ? "" : '<div class="sj-admin-grant-free">' +
        '<span>무료 기간 부여</span>' +
        '<select class="sj-admin-grant-plan" data-uid="' + escapeHtmlLocal(u.uid) + '">' +
          '<option value="basic">베이직</option>' +
          '<option value="pro">프로</option>' +
          '<option value="promax">ProMax</option>' +
        '</select>' +
        '<input type="number" class="sj-admin-grant-days" min="1" max="3650" value="30" data-uid="' + escapeHtmlLocal(u.uid) + '"> 일' +
        '<button type="button" class="sj-admin-grant-btn" data-uid="' + escapeHtmlLocal(u.uid) + '">부여</button>' +
      '</div>';
    var detail = '<div class="sj-admin-user-detail">' +
        '<div class="sj-admin-user-stats-row">' +
          '<div class="sj-admin-user-stat"><span>이용 횟수</span><b>' + loginCount + '</b></div>' +
          '<div class="sj-admin-user-stat"><span>스캔 건수</span><b>' + scanCount + '</b></div>' +
          '<div class="sj-admin-user-stat"><span>저장 건수</span><b>' + saveCount + '</b></div>' +
        '</div>' +
      grantForm +
      violationEdit +
      '</div>';
    // 2026-09-26 추가: 구독 중이면 "베이직 · 웹 결제 · 09.01. 오전 10:00 ~
    // 09.26. 오후 08:26 만료(해지예약)"처럼 어떤 경로로, 언제부터 언제까지인지
    // 한 줄로. 구독 중이 아니면 "무료"가 아니라 "비구독자"라고 명확히 보여준다
    // (2026-09-26 2차 수정: "무료"라는 표현이 쿠폰/이벤트로 무료 이용 중인
    // 사람과 헷갈린다는 피드백이 있어서, 정말 구독이 없는 사람만 이렇게 표시).
    var subMetaText = "비구독자";
    if(PLAN_SHORT_LABELS[u.plan]){
      var parts = [u.planLabel || PLAN_SHORT_LABELS[u.plan]];
      if(u.subSource && SUB_SOURCE_LABELS[u.subSource]) parts.push(SUB_SOURCE_LABELS[u.subSource]);
      var periodText = (u.subStartAt ? fmtTime(u.subStartAt) : "시작일 미상") + " ~ " +
        (u.subExpiresAt ? fmtTime(u.subExpiresAt) + " 만료" : "만료일 미상") +
        (u.subCancelAtPeriodEnd ? " (해지예약)" : "");
      parts.push(periodText);
      subMetaText = parts.join(" · ");
    }
    return '<div class="sj-admin-user-row" data-uid="' + escapeHtmlLocal(u.uid) + '">' +
      '<div class="sj-admin-user-top">' + onlineDot +
        '<span class="sj-admin-user-name">' + escapeHtmlLocal(name) + '</span>' + badge + planBadge + bannedBadge +
      '</div>' +
      '<div class="sj-admin-user-meta">' + escapeHtmlLocal(u.email || "-") + ' · ' + escapeHtmlLocal(u.provider || "-") +
        ' · 최근 접속 ' + fmtTime(u.lastSeenAt) + ' · 위반 ' + (u.violationCount || 0) + '회' +
      '</div>' +
      '<div class="sj-admin-user-meta sj-admin-user-sub-meta">구독: ' + escapeHtmlLocal(subMetaText) + '</div>' +
      detail +
      actions +
    '</div>';
  }

  function renderViolationPhotoList(panel, items){
    if(!items || !items.length){
      panel.innerHTML = '<div class="sj-admin-violation-empty">저장된 위반 사진이 없습니다.</div>';
      return;
    }
    panel.innerHTML = items.map(function(it){
      return '<div class="sj-admin-violation-photo-item" data-violation-id="' + escapeHtmlLocal(it.id) + '">' +
          '<span class="sj-admin-violation-photo-date">' + fmtTime(it.createdAt) +
            (it.violationCountAtTime ? ' · 경고 ' + it.violationCountAtTime + '회차' : '') + '</span>' +
          '<button type="button" class="sj-admin-violation-view-btn" data-violation-id="' + escapeHtmlLocal(it.id) + '">사진 보기</button>' +
          '<button type="button" class="sj-admin-violation-delete-btn" data-violation-id="' + escapeHtmlLocal(it.id) + '">삭제</button>' +
          '<div class="sj-admin-violation-photo-img" data-violation-id="' + escapeHtmlLocal(it.id) + '"></div>' +
        '</div>';
    }).join("");
  }

  function renderStatsBar(stats){
    var bar = sj("sjAdminStatsBar");
    if(!bar) return;
    if(!stats){ bar.innerHTML = ""; return; }
    bar.innerHTML =
      '<div class="sj-admin-stat-tile"><div class="sj-admin-stat-label">총 로그인 사용자</div><div class="sj-admin-stat-value">' + stats.totalUsers + '</div></div>' +
      '<div class="sj-admin-stat-tile"><div class="sj-admin-stat-label">현재 접속중</div><div class="sj-admin-stat-value">' + stats.onlineUsers + '</div></div>' +
      '<div class="sj-admin-stat-tile"><div class="sj-admin-stat-label">오프라인</div><div class="sj-admin-stat-value">' + stats.offlineUsers + '</div></div>' +
      '<div class="sj-admin-stat-tile"><div class="sj-admin-stat-label">총 스캔 건수</div><div class="sj-admin-stat-value">' + stats.totalScans + '</div></div>' +
      '<div class="sj-admin-stat-tile"><div class="sj-admin-stat-label">총 저장 건수</div><div class="sj-admin-stat-value">' + stats.totalSaves + '</div></div>';
  }

  /* 이번 달 서버 비용과 월 예산 (2026-12-28 사용자 요청). 금액은 Google 예산 알림으로 서버가 받아 둔 추정치다. */
  function money(amount, currency){
    try { return new Intl.NumberFormat("ko-KR", { style: "currency", currency: currency }).format(amount); }
    catch(e){ return amount + " " + currency; }
  }

  function renderBudget(b){
    if(!b.connected){
      return "<div>월 예산 " + escapeHtmlLocal(money(b.budget, b.currency)) + "</div><div>사용 금액은 아직 받지 못했어요. Google Cloud에서 예산을 연결하면 몇 시간 뒤 나와요.</div>";
    }
    var over = b.budget > 0 && b.cost > b.budget;
    var color = over ? "#b3261e" : "#2a78d6";
    var width = Math.min(Math.max(b.percent || 0, 0), 100);
    return '<div style="font-size:20px;font-weight:700;">' + escapeHtmlLocal(money(b.cost, b.currency)) +
        ' <span style="font-size:14px;font-weight:400;">/ 예산 ' + escapeHtmlLocal(money(b.budget, b.currency)) + '</span></div>' +
      (b.percent === null ? "" :
        '<div style="height:8px;border-radius:4px;background:#e5e7eb;margin:8px 0;overflow:hidden;"><div style="height:100%;width:' + width + '%;background:' + color + ';"></div></div>' +
        '<div' + (over ? ' style="color:#b3261e;font-weight:700;"' : "") + '>예산의 ' + Number(b.percent) + '%를 썼어요' + (over ? " (예산을 넘었어요)" : "") + '</div>') +
      '<div style="font-size:12px;color:#666;margin-top:4px;">Google이 ' + escapeHtmlLocal(fmtTime(b.updatedAt)) + '에 알려 준 금액이에요. 몇 시간 늦을 수 있어요.</div>' +
      (b.googleBudget === b.budget ? "" :
        '<div style="font-size:12px;color:#666;">Google 알림 메일은 Google Cloud에 적은 ' + escapeHtmlLocal(money(b.googleBudget, b.currency)) + ' 기준으로 와요.</div>');
  }

  /* 월 예산 바꾸기 (2026-12-29 사용자 요청). 저장하면 서버가 돌려준 값으로 다시 그린다. */
  function budgetForm(b){
    return '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:8px;">' +
      '<label for="sjAdminBudgetInput">월 예산 바꾸기</label>' +
      '<input id="sjAdminBudgetInput" type="number" min="1" max="100000000" step="1" inputmode="numeric" style="width:130px;padding:6px;" value="' + Number(b.budget) + '">' +
      '<button type="button" id="sjAdminBudgetSave" style="padding:6px 14px;">저장</button></div>' +
      '<div class="sj-status" id="sjAdminBudgetStatus"></div>';
  }

  function showBudget(b){
    sj("sjAdminBudget").innerHTML = "<b>이번 달 서버 비용</b>" + renderBudget(b) + budgetForm(b);
    sj("sjAdminBudgetSave").addEventListener("click", saveBudget);
  }

  function saveBudget(){
    var btn = sj("sjAdminBudgetSave");
    var status = sj("sjAdminBudgetStatus");
    var amount = Number(sj("sjAdminBudgetInput").value);
    if(!Number.isInteger(amount) || amount < 1 || amount > 100000000){
      status.className = "sj-status error";
      status.textContent = "1부터 100,000,000까지의 숫자로 적어 주세요.";
      return;
    }
    btn.disabled = true;
    status.className = "sj-status";
    status.textContent = "저장 중...";
    withIdToken(function(idToken){ return authedFetch(BUDGET_URL, idToken, { budget: amount }); })
      .then(function(b){ showBudget(b); sj("sjAdminBudgetStatus").textContent = "저장했어요."; })
      .catch(function(e){
        btn.disabled = false;
        status.className = "sj-status error";
        status.textContent = "저장 실패: " + (e && e.message ? e.message : e);
      });
  }

  function loadBudget(){
    var box = sj("sjAdminBudget");
    if(!box) return;
    var title = "<b>이번 달 서버 비용</b>";
    box.innerHTML = title + "<div>불러오는 중...</div>";
    withIdToken(function(idToken){ return authedFetch(BUDGET_URL, idToken, {}); })
      .then(showBudget)
      .catch(function(err){
        box.innerHTML = title + '<div class="sj-status">불러오지 못했어요: ' + escapeHtmlLocal(err && err.message ? err.message : err) + '</div>';
      });
  }

  /* 회원 자료 백업 (2026-12-29 사용자 요청). 보관 일수를 바꾸고, 지금 백업하고, 자료가 갑자기 줄었을 때 확인한다. */
  var BACKUP_REASONS = { first: "처음 백업", payment: "결제 갱신", signup: "신규 가입", withdraw: "회원 탈퇴", daily: "하루 한 번", gap: "빠진 기록 채우기", manual: "직접 실행" };

  function renderBackup(b){
    var last = b.last;
    var kb = last ? Math.max(1, Math.round(last.bytes / 1024)) : 0;
    return (last ?
        '<div style="font-size:18px;font-weight:700;">마지막 정상 백업 ' + escapeHtmlLocal(fmtTime(new Date(last.atMs).toISOString())) + '</div>' +
        '<div>회원 ' + Number(last.members) + '명, 라운드 ' + Number(last.rounds) + '개, 친구 ' + Number(last.friends) + '명, 결제 ' + Number(last.payments) + '건 · ' +
          escapeHtmlLocal(BACKUP_REASONS[last.reason] || "백업") + ' · ' + kb.toLocaleString() + 'KB</div>' :
        '<div>아직 백업이 없어요. 매시간 5분에 확인해서 만들어요.</div>') +
      '<div>보관 중인 백업 ' + Number(b.copies) + '개 · 백업에 아직 안 들어간 실시간 기록 ' + Number(b.pendingPieces) + '개</div>' +
      (b.checkedMs ? '<div style="font-size:12px;color:#666;">마지막 확인 ' + escapeHtmlLocal(fmtTime(new Date(b.checkedMs).toISOString())) + '</div>' : "") +
      (b.failure ? '<div style="color:#b3261e;font-weight:700;">최근 백업이 실패했어요. 이전 백업과 실시간 기록은 그대로 있고, 다음 시간에 다시 해요. (' + escapeHtmlLocal(b.failure) + ')</div>' : "") +
      (b.hold ? '<div style="color:#b3261e;font-weight:700;margin-top:6px;">자료가 갑자기 많이 줄어서 이전 백업을 지우지 않고 있어요. 일부러 지운 것이 맞을 때만 눌러 주세요.</div>' +
        '<button type="button" id="sjAdminBackupConfirm" style="padding:6px 14px;margin-top:4px;">일부러 지운 것이 맞아요</button>' : "") +
      '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:8px;">' +
        '<label for="sjAdminBackupDays">이전 백업과 실시간 기록 보관</label>' +
        '<input id="sjAdminBackupDays" type="number" min="0" max="' + Number(b.maxKeepDays) + '" step="1" inputmode="numeric" style="width:70px;padding:6px;" value="' + Number(b.keepDays) + '"><span>일</span>' +
        '<button type="button" id="sjAdminBackupSave" style="padding:6px 14px;">저장</button>' +
        '<button type="button" id="sjAdminBackupRun" style="padding:6px 14px;">지금 백업</button></div>' +
      '<div style="font-size:12px;color:#666;">줄이면 다음 백업이 정상으로 끝난 뒤 넘친 것을 지워요. 0일이면 가장 새 백업 하나만 남아서, 잘못 지운 자료를 되돌릴 수 없어요.</div>' +
      '<div class="sj-status" id="sjAdminBackupStatus"></div>';
  }

  function showBackup(b){
    sj("sjAdminBackup").innerHTML = "<b>회원 자료 백업</b>" + renderBackup(b);
    sj("sjAdminBackupSave").addEventListener("click", function(){
      var text = sj("sjAdminBackupDays").value.trim();
      var days = Number(text);
      if(!text || !Number.isInteger(days) || days < 0 || days > b.maxKeepDays){
        sj("sjAdminBackupStatus").className = "sj-status error";
        sj("sjAdminBackupStatus").textContent = "0부터 " + b.maxKeepDays + "까지의 숫자로 적어 주세요.";
        return;
      }
      if(days === 0 && !confirm("0일로 하면 가장 새 백업 하나만 남아요. 잘못 지운 자료를 되돌릴 수 없어요. 그래도 바꿀까요?")) return;
      sendBackup({ keepDays: days }, "저장했어요.");
    });
    sj("sjAdminBackupRun").addEventListener("click", function(){ sendBackup({ run: true }, "백업했어요. 파일을 다시 읽어 정상인 것도 확인했어요."); });
    if(sj("sjAdminBackupConfirm")) sj("sjAdminBackupConfirm").addEventListener("click", function(){
      if(confirm("다음 백업부터 이전 백업을 다시 지우기 시작해요. 계속할까요?")) sendBackup({ confirm: true }, "확인했어요.");
    });
  }

  function sendBackup(body, done){
    var status = sj("sjAdminBackupStatus");
    var buttons = sj("sjAdminBackup").querySelectorAll("button");
    buttons.forEach(function(x){ x.disabled = true; });
    status.className = "sj-status";
    status.textContent = "처리 중...";
    withIdToken(function(idToken){ return authedFetch(BACKUP_URL, idToken, body); })
      .then(function(b){ showBackup(b); sj("sjAdminBackupStatus").textContent = done; })
      .catch(function(e){
        buttons.forEach(function(x){ x.disabled = false; });
        status.className = "sj-status error";
        status.textContent = "실패: " + (e && e.message ? e.message : e);
      });
  }

  function loadBackup(){
    var box = sj("sjAdminBackup");
    if(!box) return;
    box.innerHTML = "<b>회원 자료 백업</b><div>불러오는 중...</div>";
    withIdToken(function(idToken){ return authedFetch(BACKUP_URL, idToken, {}); })
      .then(showBackup)
      .catch(function(err){
        box.innerHTML = '<b>회원 자료 백업</b><div class="sj-status">불러오지 못했어요: ' + escapeHtmlLocal(err && err.message ? err.message : err) + '</div>';
      });
  }

  function renderUserList(users){
    var container = sj("sjAdminUserList");
    if(!container) return;
    if(!users || !users.length){
      container.innerHTML = '<div class="sj-admin-empty">' +
        (lastUsers.length ? "검색/필터 조건에 맞는 사용자가 없습니다." : "로그인한 사용자가 없습니다.") +
        '</div>';
      return;
    }
    container.innerHTML = users.map(userRowHtml).join("");
  }

  // 2026-09-26(2차) 추가: naver/kakao/google(gmail)/phone 중 어디에도 정확히
  // 안 맞는 값(예: Firebase 기본 providerId "google.com", 과거 레코드의 빈 값
  // 등)도 최대한 알맞은 그룹으로 묶어서 탭 필터가 항상 의미 있게 동작하도록.
  function normalizeProvider(p){
    var s = (p || "").toLowerCase();
    if(s.indexOf("kakao") !== -1) return "kakao";
    if(s.indexOf("naver") !== -1) return "naver";
    if(s.indexOf("google") !== -1) return "google";
    if(s.indexOf("phone") !== -1) return "phone";
    return "other";
  }

  // 검색창(이름 또는 이메일 일치)과 로그인 방식 탭을 함께 적용해서 목록을
  // 다시 그린다. 탭 카운트도 매번 새로 계산해서 같이 갱신한다.
  function applyUserFilters(){
    var q = userSearchText.trim().toLowerCase();
    var filtered = lastUsers.filter(function(u){
      if(userProviderFilter !== "all" && normalizeProvider(u.provider) !== userProviderFilter) return false;
      if(!q) return true;
      var name = (u.displayName || "").toLowerCase();
      var email = (u.email || "").toLowerCase();
      return name.indexOf(q) !== -1 || email.indexOf(q) !== -1;
    });
    renderUserList(filtered);
    renderUserProviderTabs();
  }

  function renderUserProviderTabs(){
    var tabsEl = sj("sjAdminUserProviderTabs");
    if(!tabsEl) return;
    var counts = { all: lastUsers.length, naver: 0, kakao: 0, google: 0, phone: 0, other: 0 };
    lastUsers.forEach(function(u){
      var g = normalizeProvider(u.provider);
      counts[g] = (counts[g] || 0) + 1;
    });
    var tabs = [
      { key: "all", label: "전체" },
      { key: "naver", label: "네이버" },
      { key: "kakao", label: "카카오" },
      { key: "google", label: "Gmail" }
    ];
    tabsEl.innerHTML = tabs.map(function(t){
      var cnt = counts[t.key] || 0;
      return '<button type="button" class="sj-admin-user-provider-tab' + (userProviderFilter === t.key ? " active" : "") + '" data-provider="' + t.key + '">' +
        escapeHtmlLocal(t.label) + ' (' + cnt + ')</button>';
    }).join("");
  }

  // 검색 입력창은 index.html에 고정 배치돼있다(값을 입력하는 도중에 매번
  // innerHTML로 다시 그리면 포커스/커서 위치가 날아가버리기 때문에, 탭
  // 버튼들처럼 자유롭게 다시 그리면 안 되는 요소). 여기서는 딱 한 번만
  // 이벤트를 바인딩한다.
  function bindUserFilterEvents(){
    var searchInput = sj("sjAdminUserSearchInput");
    if(searchInput){
      searchInput.addEventListener("input", function(e){
        userSearchText = e.target.value || "";
        applyUserFilters();
      });
    }
    var tabsEl = sj("sjAdminUserProviderTabs");
    if(tabsEl){
      tabsEl.addEventListener("click", function(e){
        var btn = e.target.closest(".sj-admin-user-provider-tab");
        if(!btn) return;
        userProviderFilter = btn.dataset.provider;
        applyUserFilters();
      });
    }
  }

  function loadUsers(){
    var status = sj("sjAdminStatus");
    if(status){ status.className = "sj-status"; status.textContent = "불러오는 중..."; }
    return withIdToken(function(idToken){
      return authedFetch(LIST_URL, idToken);
    }).then(function(data){
      renderStatsBar(data && data.stats);
      lastUsers = (data && data.users) || [];
      applyUserFilters();
      if(status){ status.textContent = ""; }
    }).catch(function(e){
      if(status){ status.className = "sj-status error"; status.textContent = "불러오기 실패: " + (e && e.message ? e.message : e); }
    });
  }

  function loadConfig(){
    return withIdToken(function(idToken){
      return authedFetch(GET_CONFIG_URL, idToken);
    }).then(function(data){
      var toggle = sj("sjAdminGlobalBlockToggle");
      var msg = sj("sjAdminBlockMessage");
      var maxViolationsEl = sj("sjAdminMaxViolations");
      if(toggle) toggle.checked = !!(data && data.globalBlock);
      if(msg) msg.value = (data && data.blockMessage) || "";
      if(maxViolationsEl) maxViolationsEl.value = (data && data.maxViolations) || 3;
    }).catch(function(e){
      var status = sj("sjAdminGlobalStatus");
      if(status){ status.className = "sj-status error"; status.textContent = "설정 불러오기 실패: " + (e && e.message ? e.message : e); }
    });
  }

  function bindUserListEvents(){
    var container = sj("sjAdminUserList");
    if(!container) return;
    container.addEventListener("click", function(e){
      var logoutBtn = e.target.closest(".sj-admin-logout-btn");
      if(logoutBtn){
        var targetUid = logoutBtn.dataset.uid;
        logoutBtn.disabled = true;
        withIdToken(function(idToken){
          return authedFetch(FORCE_LOGOUT_URL, idToken, { uid: targetUid });
        }).then(function(){
          if(typeof toast === "function"){ toast("강제 로그아웃 처리되었습니다"); }
          // 로그아웃 직후 "접속중" 표시가 바로 갱신되도록 목록을 새로 불러온다
          // (버튼 재활성화는 이 새로고침이 끝난 뒤 이어지는 .then에서 처리됨).
          return loadUsers();
        }).catch(function(err){
          alert("실패: " + (err && err.message ? err.message : err));
        }).then(function(){ logoutBtn.disabled = false; });
        return;
      }
      var banBtn = e.target.closest(".sj-admin-ban-btn, .sj-admin-unban-btn");
      if(banBtn){
        var targetUid2 = banBtn.dataset.uid;
        var nextBanned = banBtn.dataset.banned !== "1";
        var reason = "";
        if(nextBanned){
          reason = prompt("접속금지 사유 (선택 입력, 비워도 됩니다):", "") || "";
        }
        banBtn.disabled = true;
        withIdToken(function(idToken){
          return authedFetch(SET_BAN_URL, idToken, { uid: targetUid2, banned: nextBanned, banReason: reason });
        }).then(function(){
          if(typeof toast === "function"){ toast(nextBanned ? "접속을 금지했습니다" : "접속을 허용했습니다"); }
          loadUsers();
        }).catch(function(err){
          alert("실패: " + (err && err.message ? err.message : err));
          banBtn.disabled = false;
        });
        return;
      }
      var grantBtn = e.target.closest(".sj-admin-grant-btn");
      if(grantBtn){
        var gUid = grantBtn.dataset.uid;
        var planSelect = container.querySelector('.sj-admin-grant-plan[data-uid="' + gUid + '"]');
        var daysInput = container.querySelector('.sj-admin-grant-days[data-uid="' + gUid + '"]');
        var planKey = planSelect ? planSelect.value : "basic";
        var days = daysInput ? parseInt(daysInput.value, 10) : NaN;
        if(!daysInput || isNaN(days) || days < 1 || days > 3650){
          alert("부여 기간(일)은 1~3650 사이의 숫자로 입력해주세요.");
          return;
        }
        if(!confirm(PLAN_LABELS_FOR_PRIZE[planKey] + " " + days + "일을 결제 없이 무료로 부여할까요?")) return;
        grantBtn.disabled = true;
        withIdToken(function(idToken){
          return authedFetch(GRANT_FREE_URL, idToken, { uid: gUid, planKey: planKey, days: days });
        }).then(function(){
          if(typeof toast === "function"){ toast("무료 기간을 부여했습니다"); }
        }).catch(function(err){
          alert("부여 실패: " + (err && err.message ? err.message : err));
        }).then(function(){ grantBtn.disabled = false; });
        return;
      }
      var saveViolationBtn = e.target.closest(".sj-admin-violation-save-btn");
      if(saveViolationBtn){
        var vUid = saveViolationBtn.dataset.uid;
        var vInput = container.querySelector('.sj-admin-violation-input[data-uid="' + vUid + '"]');
        var newCount = vInput ? parseInt(vInput.value, 10) : NaN;
        if(!vInput || isNaN(newCount) || newCount < 0 || newCount > 999){
          alert("경고 횟수는 0~999 사이의 숫자로 입력해주세요.");
          return;
        }
        saveViolationBtn.disabled = true;
        withIdToken(function(idToken){
          return authedFetch(SET_VIOLATION_COUNT_URL, idToken, { uid: vUid, violationCount: newCount });
        }).then(function(){
          if(typeof toast === "function"){ toast("경고 누적 횟수를 수정했습니다"); }
          // 목록을 새로고침해야 상단 메타 줄("위반 N회")에도 반영된다 -- 다른
          // 관리자 액션들과 동일하게, 새로고침되면 펼쳐진 패널은 다시 접힌다.
          return loadUsers();
        }).catch(function(err){
          alert("실패: " + (err && err.message ? err.message : err));
        }).then(function(){ saveViolationBtn.disabled = false; });
        return;
      }
      var photosBtn = e.target.closest(".sj-admin-violation-photos-btn");
      if(photosBtn){
        var pUid = photosBtn.dataset.uid;
        var panel = container.querySelector('.sj-admin-violation-photos[data-uid="' + pUid + '"]');
        if(!panel) return;
        var isHidden = !panel.style.display || panel.style.display === "none";
        if(isHidden){
          panel.style.display = "";
          photosBtn.textContent = "위반 사진 숨기기";
          if(!panel.dataset.loaded){
            panel.innerHTML = '<div class="sj-admin-violation-loading">불러오는 중...</div>';
            withIdToken(function(idToken){
              return authedFetch(GET_USER_VIOLATIONS_URL + "?uid=" + encodeURIComponent(pUid), idToken);
            }).then(function(data){
              panel.dataset.loaded = "1";
              renderViolationPhotoList(panel, (data && data.items) || []);
            }).catch(function(err){
              panel.innerHTML = '<div class="sj-admin-violation-loading">불러오기 실패: ' +
                escapeHtmlLocal(err && err.message ? err.message : err) + '</div>';
            });
          }
        } else {
          panel.style.display = "none";
          photosBtn.textContent = "위반 사진 보기";
        }
        return;
      }
      var viewBtn = e.target.closest(".sj-admin-violation-view-btn");
      if(viewBtn){
        var vid = viewBtn.dataset.violationId;
        var imgHolder = container.querySelector('.sj-admin-violation-photo-img[data-violation-id="' + vid + '"]');
        if(!imgHolder) return;
        if(imgHolder.dataset.loaded){
          var nowHidden = imgHolder.style.display === "none";
          imgHolder.style.display = nowHidden ? "" : "none";
          viewBtn.textContent = nowHidden ? "사진 숨기기" : "사진 보기";
          return;
        }
        viewBtn.disabled = true;
        withIdToken(function(idToken){
          return authedFetch(GET_VIOLATION_PHOTO_URL + "?id=" + encodeURIComponent(vid), idToken);
        }).then(function(data){
          if(data && data.imageBase64){
            var img = document.createElement("img");
            img.src = "data:" + (data.contentType || "image/jpeg") + ";base64," + data.imageBase64;
            img.className = "sj-admin-violation-photo-full";
            imgHolder.innerHTML = "";
            imgHolder.appendChild(img);
            imgHolder.dataset.loaded = "1";
            viewBtn.textContent = "사진 숨기기";
          }
        }).catch(function(err){
          alert("사진 불러오기 실패: " + (err && err.message ? err.message : err));
        }).then(function(){ viewBtn.disabled = false; });
        return;
      }
      var deleteBtn = e.target.closest(".sj-admin-violation-delete-btn");
      if(deleteBtn){
        var did = deleteBtn.dataset.violationId;
        if(!confirm("이 위반 사진을 삭제하시겠습니까? 삭제 후에는 복구할 수 없습니다.")) return;
        deleteBtn.disabled = true;
        withIdToken(function(idToken){
          return authedFetch(DELETE_VIOLATION_PHOTO_URL, idToken, { id: did });
        }).then(function(){
          if(typeof toast === "function"){ toast("위반 사진을 삭제했습니다"); }
          var item = container.querySelector('.sj-admin-violation-photo-item[data-violation-id="' + did + '"]');
          if(item) item.remove();
        }).catch(function(err){
          alert("삭제 실패: " + (err && err.message ? err.message : err));
          deleteBtn.disabled = false;
        });
        return;
      }
      // 상세 패널(입력창/버튼/사진목록) 안쪽 클릭은 위 버튼 처리에서 이미
      // return 했거나, 여기 걸리면 그냥 아무것도 안 하고 끝낸다 -- 이게 없으면
      // 예: 경고횟수 입력창을 클릭하는 순간 바로 아래 행-토글 로직이 실행돼서
      // 패널이 즉시 접혀버린다.
      var detailArea = e.target.closest(".sj-admin-user-detail");
      if(detailArea){ return; }
      // 사용자 행을 클릭하면(버튼이 아닌 곳) 이용횟수/스캔건수/저장건수 상세를 펼쳐서 보여준다.
      var row = e.target.closest(".sj-admin-user-row");
      if(row){ row.classList.toggle("open"); }
    });
  }

  function bindGlobalBlockSave(){
    var btn = sj("sjAdminSaveGlobalBlockBtn");
    if(!btn) return;
    btn.addEventListener("click", function(){
      var status = sj("sjAdminGlobalStatus");
      var toggle = sj("sjAdminGlobalBlockToggle");
      var msgEl = sj("sjAdminBlockMessage");
      var maxViolationsEl = sj("sjAdminMaxViolations");
      var globalBlock = !!(toggle && toggle.checked);
      var blockMessage = (msgEl && msgEl.value) ? msgEl.value.trim() : "";
      // 1~20 사이 정수만 허용 (서버에서도 다시 한 번 검증/보정함). 비어있거나
      // 범위를 벗어나면 기본값 3으로 되돌려서 사용자에게 바로 보여준다.
      var maxViolationsRaw = maxViolationsEl ? parseInt(maxViolationsEl.value, 10) : 3;
      var maxViolations = (maxViolationsRaw >= 1 && maxViolationsRaw <= 20) ? maxViolationsRaw : 3;
      if(maxViolationsEl) maxViolationsEl.value = maxViolations;
      if(globalBlock && !confirm("관리자를 제외한 모든 사용자의 접속을 즉시 차단합니다. 계속할까요?")){
        return;
      }
      btn.disabled = true;
      if(status){ status.className = "sj-status"; status.textContent = "저장 중..."; }
      withIdToken(function(idToken){
        return authedFetch(SET_GLOBAL_BLOCK_URL, idToken, { globalBlock: globalBlock, blockMessage: blockMessage, maxViolations: maxViolations });
      }).then(function(){
        if(status){ status.textContent = "저장되었습니다" + (globalBlock ? " (관리자 제외 전원 강제 로그아웃 처리됨)" : ""); }
        if(typeof toast === "function"){ toast("설정이 저장되었습니다"); }
      }).catch(function(e){
        if(status){ status.className = "sj-status error"; status.textContent = "저장 실패: " + (e && e.message ? e.message : e); }
      }).then(function(){ btn.disabled = false; });
    });
  }

  /* 외부 AI 사진 확인 켜고 끄기 (2026-12-28). enabled 를 빼고 부르면 지금 값만 읽는다.
     화면은 서버가 돌려준 값으로만 바꿔서, 저장에 실패하면 원래 상태로 돌아간다. */
  function photoCheck(enabled){
    var toggle = sj("sjAdminPhotoCheckToggle");
    var status = sj("sjAdminPhotoCheckStatus");
    if(!toggle) return;
    var saving = enabled !== undefined;
    toggle.disabled = true;
    if(status){ status.className = "sj-status"; status.textContent = saving ? "저장 중..." : ""; }
    return withIdToken(function(idToken){
      return authedFetch(PHOTO_CHECK_URL, idToken, saving ? { enabled: enabled } : {});
    }).then(function(data){
      toggle.checked = data.enabled === true;
      toggle.disabled = false;
      if(status && saving) status.textContent = data.enabled ? "켰어요. 바로 적용돼요." : "껐어요. 바로 적용돼요.";
    }).catch(function(e){
      if(saving){ toggle.checked = !enabled; toggle.disabled = false; }
      if(status){ status.className = "sj-status error"; status.textContent = (saving ? "저장 실패: " : "불러오기 실패: ") + (e && e.message ? e.message : e); }
    });
  }

  function bindPhotoCheck(){
    var toggle = sj("sjAdminPhotoCheckToggle");
    if(toggle) toggle.addEventListener("change", function(){
      if(toggle.checked && !confirm("켜기 전에 개인정보처리방침을 먼저 고쳐 올려야 해요.\n\n공개된 처리방침에 '스코어카드를 찾지 못한 사진을 서버로 보내 Google Gemini로 확인한다'는 내용이 있나요? 스토어 설명과 앱 설명서도 같이 고쳐야 해요. 아직이라면 취소해 주세요.")){
        toggle.checked = false;
        return;
      }
      photoCheck(toggle.checked);
    });
  }

  function bindRefresh(){
    var btn = sj("sjAdminRefreshBtn");
    if(!btn) return;
    btn.addEventListener("click", function(){ loadUsers(); loadSubscriptionStats(); loadBudget(); loadBackup(); });
  }

  /* ---------------- 구독 현황 (2026-09-21 추가) ----------------
     요금제별 구독자 수 막대그래프 + 연도 선택 가능한 월별 결제 합계 누적
     막대그래프. 외부 차트 라이브러리 없이 인라인 SVG로 직접 그린다 -- 이
     앱에는 이미 html2canvas 말고는 별도 시각화 라이브러리가 없어서, 이거
     하나만을 위해 새 스크립트를 추가하기보다 가볍게 직접 구현했다. */

  function fmtKRW(n){
    var v = Math.round(n || 0);
    return v.toLocaleString("ko-KR") + "원";
  }

  // 0을 포함해 4개의 "깔끔한" 눈금값을 만든다 (예: 최대값 27 -> [0,10,20,30]).
  function niceAxisMax(maxVal){
    if(!maxVal || maxVal <= 0) return 4;
    var rough = maxVal / 4;
    var mag = Math.pow(10, Math.floor(Math.log(rough) / Math.LN10));
    var norm = rough / mag;
    var step;
    if(norm <= 1) step = 1 * mag;
    else if(norm <= 2) step = 2 * mag;
    else if(norm <= 5) step = 5 * mag;
    else step = 10 * mag;
    return step * 4;
  }

  function svgEl(tag, attrs){
    var el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for(var k in attrs){ el.setAttribute(k, attrs[k]); }
    return el;
  }

  // 위쪽 두 모서리만 둥근(r=4, 스펙의 "4px rounded data-end, square at baseline")
  // 막대 path를 만든다. h가 반지름보다 작으면(막대가 아주 낮으면) 사각형으로 대체.
  function roundedTopRectPath(x, y, w, h, r){
    if(h <= 0) return "";
    var rr = Math.min(r, w / 2, h);
    if(rr <= 0.5){
      return "M" + x + "," + (y + h) + " L" + x + "," + y + " L" + (x + w) + "," + y + " L" + (x + w) + "," + (y + h) + " Z";
    }
    return "M" + x + "," + (y + h) +
      " L" + x + "," + (y + rr) +
      " Q" + x + "," + y + " " + (x + rr) + "," + y +
      " L" + (x + w - rr) + "," + y +
      " Q" + (x + w) + "," + y + " " + (x + w) + "," + (y + rr) +
      " L" + (x + w) + "," + (y + h) + " Z";
  }

  // 차트 전용 툴팁 하나를 재사용한다 (마크마다 새로 안 만듦).
  var vizTooltipEl = null;
  function getVizTooltip(){
    if(vizTooltipEl) return vizTooltipEl;
    vizTooltipEl = document.createElement("div");
    vizTooltipEl.className = "sj-viz-tooltip";
    document.body.appendChild(vizTooltipEl);
    return vizTooltipEl;
  }
  function showVizTooltip(evt, valueText, labelText){
    var tip = getVizTooltip();
    tip.innerHTML = "";
    var strong = document.createElement("span");
    strong.className = "sj-viz-tooltip-value";
    strong.textContent = valueText; // 값이 먼저, 굵게 (untrusted 텍스트라 textContent만 사용)
    var sub = document.createElement("span");
    sub.className = "sj-viz-tooltip-label";
    sub.textContent = labelText;
    tip.appendChild(strong);
    tip.appendChild(sub);
    tip.style.left = (evt.clientX + 12) + "px";
    tip.style.top = (evt.clientY + 12) + "px";
    tip.style.display = "flex";
  }
  function hideVizTooltip(){
    if(vizTooltipEl) vizTooltipEl.style.display = "none";
  }

  function renderSubStatsBar(stats){
    var bar = sj("sjAdminSubStatsBar");
    if(!bar) return;
    if(!stats){ bar.innerHTML = ""; return; }
    var totalPaid = PLAN_KEYS_ORDER.reduce(function(sum, k){ return sum + (stats.subscriberCounts[k] || 0); }, 0);
    // 2026-09-26 추가: 쿠폰 등록/관리자 지급·이벤트 당첨은 결제가 아니므로
    // "유료 구독자 수"와 절대 섞이지 않게 따로 집계해서 보여준다.
    var totalCoupon = PLAN_KEYS_ORDER.reduce(function(sum, k){ return sum + ((stats.couponCounts && stats.couponCounts[k]) || 0); }, 0);
    var totalFreeGrant = PLAN_KEYS_ORDER.reduce(function(sum, k){ return sum + ((stats.freeGrantCounts && stats.freeGrantCounts[k]) || 0); }, 0);
    bar.innerHTML =
      '<div class="sj-admin-stat-tile"><div class="sj-admin-stat-label">유료 구독자 수</div><div class="sj-admin-stat-value">' + totalPaid + '</div></div>' +
      '<div class="sj-admin-stat-tile"><div class="sj-admin-stat-label">현재 예상 월 정기 수익</div><div class="sj-admin-stat-value">' + fmtKRW(stats.currentMRR) + '</div></div>' +
      '<div class="sj-admin-stat-tile"><div class="sj-admin-stat-label">쿠폰 등록자 수</div><div class="sj-admin-stat-value">' + totalCoupon + '</div></div>' +
      '<div class="sj-admin-stat-tile"><div class="sj-admin-stat-label">이벤트/관리자 무료지급 수</div><div class="sj-admin-stat-value">' + totalFreeGrant + '</div></div>';
  }

  // 요금제별 구독자 수 -- 단일 시리즈 막대그래프(카테고리별 색만 다름, 범례는
  // 필요 없음 -- x축 라벨 자체가 정체성 채널). 값 라벨을 막대 위에 직접 표기.
  function renderPlanChart(counts){
    var host = sj("sjAdminPlanChart");
    if(!host) return;
    host.innerHTML = "";
    var width = Math.max(240, host.clientWidth || 280);
    var height = 160, padTop = 22, padBottom = 24, padSide = 12;
    var plotH = height - padTop - padBottom;
    var maxVal = niceAxisMax(Math.max.apply(null, PLAN_KEYS_ORDER.map(function(k){ return counts[k] || 0; })));
    var svg = svgEl("svg", { viewBox: "0 0 " + width + " " + height, width: "100%", height: height, role: "img", "aria-label": "요금제별 구독자 수" });

    // 눈금선(hairline) 4단
    for(var g = 0; g <= 4; g++){
      var gy = padTop + plotH - (plotH * g / 4);
      svg.appendChild(svgEl("line", { x1: padSide, x2: width - padSide, y1: gy, y2: gy, class: "sj-viz-gridline" }));
    }

    var slotW = (width - padSide * 2) / PLAN_KEYS_ORDER.length;
    var barW = Math.min(24, slotW * 0.5);
    PLAN_KEYS_ORDER.forEach(function(key, i){
      var val = counts[key] || 0;
      var cx = padSide + slotW * i + slotW / 2;
      var barH = maxVal > 0 ? (val / maxVal) * plotH : 0;
      var barY = padTop + plotH - barH;
      var path = svgEl("path", {
        d: roundedTopRectPath(cx - barW / 2, barY, barW, barH, 4),
        fill: PLAN_COLORS[key], class: "sj-viz-bar"
      });
      var hit = svgEl("rect", { x: cx - slotW / 2, y: padTop, width: slotW, height: plotH, fill: "transparent", style: "cursor:pointer;" });
      hit.addEventListener("pointermove", function(k, v){ return function(e){ showVizTooltip(e, v + "명", PLAN_SHORT_LABELS[k]); }; }(key, val));
      hit.addEventListener("pointerleave", hideVizTooltip);
      svg.appendChild(path);
      svg.appendChild(hit);
      var valueLabel = svgEl("text", { x: cx, y: barY - 6, class: "sj-viz-value-label", "text-anchor": "middle" });
      valueLabel.textContent = String(val);
      svg.appendChild(valueLabel);
      var catLabel = svgEl("text", { x: cx, y: height - 6, class: "sj-viz-axis-label", "text-anchor": "middle" });
      catLabel.textContent = PLAN_SHORT_LABELS[key];
      svg.appendChild(catLabel);
    });
    host.appendChild(svg);
  }

  function monthsForYear(monthlyRevenue, year){
    var byYm = {};
    (monthlyRevenue || []).forEach(function(m){ byYm[m.yearMonth] = m; });
    var out = [];
    for(var mo = 1; mo <= 12; mo++){
      var ym = year + "-" + String(mo).padStart(2, "0");
      out.push(byYm[ym] || { yearMonth: ym, totalKRW: 0, byPlan: {} });
    }
    return out;
  }

  function renderRevenueLegend(planLabels){
    var el = sj("sjAdminRevenueLegend");
    if(!el) return;
    el.innerHTML = "";
    PLAN_KEYS_ORDER.forEach(function(key){
      var item = document.createElement("span");
      item.className = "sj-viz-legend-item";
      var swatch = document.createElement("span");
      swatch.className = "sj-viz-legend-swatch";
      swatch.style.background = PLAN_COLORS[key];
      var label = document.createElement("span");
      label.textContent = (planLabels && planLabels[key]) || PLAN_SHORT_LABELS[key];
      item.appendChild(swatch);
      item.appendChild(label);
      el.appendChild(item);
    });
  }

  // 월별 결제 합계 -- 요금제별로 쌓은 스택 막대그래프. 세그먼트 사이 2px
  // 여백(surface gap)은 각 세그먼트를 그린 뒤 이음매에 배경색 얇은 선을
  // 덧그려서 표현한다. 맨 위 세그먼트만 위쪽이 둥글고(전체 막대 기준),
  // 바닥은 각지게 -- marks-and-anatomy 스펙 그대로.
  function renderRevenueChart(months){
    var host = sj("sjAdminRevenueChart");
    if(!host) return;
    host.innerHTML = "";
    var width = Math.max(320, host.clientWidth || 480);
    var height = 200, padTop = 28, padBottom = 22, padSide = 10;
    var plotH = height - padTop - padBottom;
    var totals = months.map(function(m){ return m.totalKRW || 0; });
    var maxVal = niceAxisMax(Math.max.apply(null, totals));
    var svg = svgEl("svg", { viewBox: "0 0 " + width + " " + height, width: "100%", height: height, role: "img", "aria-label": "월별 결제 합계" });

    for(var g = 0; g <= 4; g++){
      var gy = padTop + plotH - (plotH * g / 4);
      svg.appendChild(svgEl("line", { x1: padSide, x2: width - padSide, y1: gy, y2: gy, class: "sj-viz-gridline" }));
    }

    var slotW = (width - padSide * 2) / 12;
    var barW = Math.min(24, slotW * 0.6);
    months.forEach(function(m, i){
      var cx = padSide + slotW * i + slotW / 2;
      var total = m.totalKRW || 0;
      var stackH = maxVal > 0 ? (total / maxVal) * plotH : 0;
      var barTop = padTop + plotH - stackH;
      var clipId = "sjRevClip" + i;
      var clip = svgEl("clipPath", { id: clipId });
      clip.appendChild(svgEl("path", { d: roundedTopRectPath(cx - barW / 2, barTop, barW, stackH, 4) }));
      svg.appendChild(clip);

      var group = svgEl("g", { "clip-path": "url(#" + clipId + ")" });
      var cursorY = padTop + plotH; // 바닥부터 쌓아 올라간다
      PLAN_KEYS_ORDER.forEach(function(key){
        var amt = (m.byPlan && m.byPlan[key]) || 0;
        if(amt <= 0) return;
        var segH = (amt / maxVal) * plotH;
        var segY = cursorY - segH;
        var rect = svgEl("rect", { x: cx - barW / 2, y: segY, width: barW, height: segH, fill: PLAN_COLORS[key] });
        group.appendChild(rect);
        // 세그먼트 사이 2px 여백(다음 세그먼트와의 경계에 표면색 얇은 선).
        group.appendChild(svgEl("rect", { x: cx - barW / 2, y: segY, width: barW, height: 2, class: "sj-viz-seg-gap" }));
        cursorY = segY;
      });
      svg.appendChild(group);

      var hit = svgEl("rect", { x: cx - slotW / 2, y: padTop, width: slotW, height: plotH, fill: "transparent", style: "cursor:pointer;" });
      hit.addEventListener("pointermove", function(mm){ return function(e){
        var lines = PLAN_KEYS_ORDER.filter(function(k){ return (mm.byPlan && mm.byPlan[k]); })
          .map(function(k){ return PLAN_SHORT_LABELS[k] + " " + fmtKRW(mm.byPlan[k]); }).join(" · ");
        showVizTooltip(e, fmtKRW(mm.totalKRW || 0), lines || "결제 내역 없음");
      }; }(m));
      hit.addEventListener("pointerleave", hideVizTooltip);
      svg.appendChild(hit);

      if(total > 0){
        var valueLabel = svgEl("text", { x: cx, y: barTop - 6, class: "sj-viz-value-label", "text-anchor": "middle" });
        valueLabel.textContent = total.toLocaleString("ko-KR");
        svg.appendChild(valueLabel);
      }
      var moLabel = svgEl("text", { x: cx, y: height - 4, class: "sj-viz-axis-label", "text-anchor": "middle" });
      moLabel.textContent = (i + 1) + "월";
      svg.appendChild(moLabel);
    });
    host.appendChild(svg);
  }

  function renderRevenueTable(months, planLabels){
    var el = sj("sjAdminRevenueTable");
    if(!el) return;
    var head = "<tr><th>월</th>" + PLAN_KEYS_ORDER.map(function(k){ return "<th>" + escapeHtmlLocal((planLabels && planLabels[k]) || PLAN_SHORT_LABELS[k]) + "</th>"; }).join("") + "<th>합계</th></tr>";
    var rows = months.map(function(m, i){
      var cells = PLAN_KEYS_ORDER.map(function(k){ return "<td>" + fmtKRW((m.byPlan && m.byPlan[k]) || 0) + "</td>"; }).join("");
      return "<tr><td>" + (i + 1) + "월</td>" + cells + "<td><b>" + fmtKRW(m.totalKRW || 0) + "</b></td></tr>";
    }).join("");
    el.innerHTML = "<table>" + head + rows + "</table>";
  }

  function renderRevenueForYear(year){
    if(!lastSubStats) return;
    var months = monthsForYear(lastSubStats.monthlyRevenue, year);
    renderRevenueChart(months);
    renderRevenueLegend(lastSubStats.planLabels);
    renderRevenueTable(months, lastSubStats.planLabels);
    var yearTotal = months.reduce(function(sum, m){ return sum + (m.totalKRW || 0); }, 0);
    var totalEl = sj("sjAdminRevenueYearTotal");
    if(totalEl) totalEl.textContent = year + "년 총 결제액: " + fmtKRW(yearTotal);
  }

  function populateYearSelect(monthlyRevenue){
    var select = sj("sjAdminRevenueYearSelect");
    if(!select) return;
    var years = {};
    (monthlyRevenue || []).forEach(function(m){ years[m.yearMonth.slice(0, 4)] = true; });
    var thisYear = new Date().getFullYear();
    years[String(thisYear)] = true; // 결제 이력이 아직 없어도 올해는 항상 선택 가능하게.
    var yearList = Object.keys(years).sort().reverse();
    var prevValue = select.value;
    select.innerHTML = yearList.map(function(y){ return '<option value="' + y + '">' + y + '년</option>'; }).join("");
    select.value = yearList.indexOf(prevValue) !== -1 ? prevValue : String(thisYear);
  }

  function loadSubscriptionStats(){
    return withIdToken(function(idToken){
      return authedFetch(SUB_STATS_URL, idToken);
    }).then(function(data){
      lastSubStats = data;
      renderSubStatsBar(data);
      renderPlanChart(data.subscriberCounts || {});
      populateYearSelect(data.monthlyRevenue || []);
      var select = sj("sjAdminRevenueYearSelect");
      renderRevenueForYear(select ? select.value : String(new Date().getFullYear()));
    }).catch(function(e){
      var bar = sj("sjAdminSubStatsBar");
      if(bar){ bar.innerHTML = '<div class="sj-status error">구독 통계 불러오기 실패: ' + escapeHtmlLocal(e && e.message ? e.message : e) + '</div>'; }
    });
  }

  function bindRevenueControls(){
    var select = sj("sjAdminRevenueYearSelect");
    if(select){ select.addEventListener("change", function(){ renderRevenueForYear(select.value); }); }
    var toggleBtn = sj("sjAdminRevenueTableToggle");
    var tableEl = sj("sjAdminRevenueTable");
    if(toggleBtn && tableEl){
      toggleBtn.addEventListener("click", function(){
        var showing = tableEl.style.display !== "none";
        tableEl.style.display = showing ? "none" : "";
        toggleBtn.textContent = showing ? "표로 보기" : "그래프로 보기";
      });
    }
  }

  /* ---------------- 친구추천 이벤트 관리 (2026-09-26 추가) ----------------
     enabled 토글 / 기간 / 경품표(경품명·요금제·일수·확률가중치)를 한 화면에서
     관리한다. 기간을 바꾸지 않는 한(그냥 켰다 끄거나 경품표만 수정) 그동안
     쌓인 사용자별 추천/스핀 진행 상황은 서버(referral.js)가 그대로 보존한다. */

  var PLAN_LABELS_FOR_PRIZE = { basic: "베이직", pro: "프로", promax: "ProMax" };

  function prizeRowHtml(p, idx){
    p = p || {};
    var planKey = (PLAN_LABELS_FOR_PRIZE[p.planKey] || p.planKey === "none") ? p.planKey : "basic";
    var isNoWin = planKey === "none";
    return '<div class="sj-admin-prize-row" data-idx="' + idx + '">' +
      '<input type="text" class="sj-admin-prize-label" placeholder="경품명 (예: 베이직 무료 1개월)" value="' + escapeHtmlLocal(p.label || "") + '">' +
      '<select class="sj-admin-prize-plan">' +
        '<option value="basic"' + (planKey === "basic" ? " selected" : "") + '>베이직</option>' +
        '<option value="pro"' + (planKey === "pro" ? " selected" : "") + '>프로</option>' +
        '<option value="promax"' + (planKey === "promax" ? " selected" : "") + '>ProMax</option>' +
        // 2026-09-26 추가: "꽝"(당첨 없음) -- 원판에서 자리만 차지하고 당첨돼도
        // 아무 것도 지급하지 않는다. 사용자에게 확률은 전혀 보여주지 않으므로
        // 여기(관리자 화면)에서만 %가 보인다.
        '<option value="none"' + (isNoWin ? " selected" : "") + '>꽝(당첨없음)</option>' +
      '</select>' +
      '<input type="number" class="sj-admin-prize-days" min="1" max="3650" placeholder="일수" value="' + (p.days || 30) + '"' + (isNoWin ? " disabled" : "") + '> 일' +
      // 2026-09-26(3차) 추가: "꽝"은 실제 추첨 대상에서 항상 제외되도록
      // 서버(referral.js의 pickWeightedPrize)에서 걸러버리므로 확률 값
      // 자체가 무의미하다 -- 헷갈리지 않게 입력칸을 비활성화해둔다.
      '<input type="number" class="sj-admin-prize-weight" min="0.01" max="100000" step="0.01" placeholder="확률 가중치" value="' + (p.weight != null ? p.weight : 10) + '"' + (isNoWin ? ' disabled title="꽝은 실제로 당첨되지 않아 확률 값이 쓰이지 않습니다."' : "") + '> %' +
      '<button type="button" class="sj-admin-prize-remove-btn">✕</button>' +
    '</div>';
  }

  function renderPrizeRows(prizes){
    var host = sj("sjAdminRefPrizeRows");
    if(!host) return;
    // 2026-09-26(3차) 추가: 새 이벤트를 처음 만들 때 기본으로 "꽝"도 5번째
    // 칸으로 같이 보여준다(원판은 5등분되지만, 꽝은 서버에서 실제 추첨
    // 대상에서 항상 제외됨).
    var list = (prizes && prizes.length) ? prizes : [
      { label: "베이직 무료 1개월", planKey: "basic", days: 30, weight: 80 },
      { label: "베이직 무료 2개월", planKey: "basic", days: 60, weight: 10 },
      { label: "베이직 무료 3개월", planKey: "basic", days: 90, weight: 9 },
      { label: "프로 무료 3개월", planKey: "pro", days: 90, weight: 1 },
      { label: "꽝", planKey: "none", days: 0, weight: 1 }
    ];
    host.innerHTML = list.map(prizeRowHtml).join("");
  }

  function bindPrizeRowsEvents(){
    var host = sj("sjAdminRefPrizeRows");
    if(!host) return;
    host.addEventListener("click", function(e){
      var removeBtn = e.target.closest(".sj-admin-prize-remove-btn");
      if(removeBtn){
        var row = removeBtn.closest(".sj-admin-prize-row");
        if(row) row.remove();
      }
    });
    // 2026-09-26 추가: "꽝"을 고르면 일수 입력은 의미가 없으니 비활성화하고,
    // 다시 베이직/프로로 바꾸면 되살린다.
    host.addEventListener("change", function(e){
      var sel = e.target.closest(".sj-admin-prize-plan");
      if(!sel) return;
      var row = sel.closest(".sj-admin-prize-row");
      var daysInput = row && row.querySelector(".sj-admin-prize-days");
      var weightInput = row && row.querySelector(".sj-admin-prize-weight");
      var isNoWin = sel.value === "none";
      if(daysInput) daysInput.disabled = isNoWin;
      if(weightInput) weightInput.disabled = isNoWin;
    });
    var addBtn = sj("sjAdminRefAddPrizeBtn");
    if(addBtn){
      addBtn.addEventListener("click", function(){
        host.insertAdjacentHTML("beforeend", prizeRowHtml({ label: "", planKey: "basic", days: 30, weight: 10 }, host.children.length));
      });
    }
  }

  function collectPrizesFromForm(){
    var host = sj("sjAdminRefPrizeRows");
    if(!host) return [];
    return Array.prototype.map.call(host.querySelectorAll(".sj-admin-prize-row"), function(row){
      var label = row.querySelector(".sj-admin-prize-label").value.trim();
      var planKey = row.querySelector(".sj-admin-prize-plan").value;
      var isNoWin = planKey === "none";
      // "꽝"은 일수가 의미 없으므로(입력칸도 비활성화되어 있음) 항상 0으로 보낸다.
      var days = isNoWin ? 0 : parseInt(row.querySelector(".sj-admin-prize-days").value, 10);
      var weight = parseFloat(row.querySelector(".sj-admin-prize-weight").value);
      return { label: label, planKey: planKey, days: days, weight: weight };
    }).filter(function(p){
      var validPlan = !!(PLAN_LABELS_FOR_PRIZE[p.planKey] || p.planKey === "none");
      var validDays = (p.planKey === "none") ? true : (Number.isFinite(p.days) && p.days > 0);
      return p.label && validPlan && validDays && Number.isFinite(p.weight) && p.weight > 0;
    });
  }

  // datetime-local 입력칸은 "YYYY-MM-DDTHH:mm"을 로컬 시간대 기준으로 주고받는다
  // (new Date()도 이 형식을 로컬 시간으로 해석하므로 따로 시간대 변환이 필요 없다).
  function isoToLocalInputValue(iso){
    if(!iso) return "";
    var d = new Date(iso);
    if(isNaN(d.getTime())) return "";
    var pad = function(n){ return String(n).padStart(2, "0"); };
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function loadReferralEvent(){
    return withIdToken(function(idToken){
      return authedFetch(GET_REF_EVENT_URL, idToken);
    }).then(function(data){
      var enabledEl = sj("sjAdminRefEventEnabled");
      var startEl = sj("sjAdminRefEventStart");
      var endEl = sj("sjAdminRefEventEnd");
      var badgeEl = sj("sjAdminRefEventLiveBadge");
      if(enabledEl) enabledEl.checked = !!(data && data.enabled);
      if(startEl) startEl.value = isoToLocalInputValue(data && data.startAt);
      if(endEl) endEl.value = isoToLocalInputValue(data && data.endAt);
      if(badgeEl) badgeEl.textContent = (data && data.live) ? "🟢 현재 진행중" : "⚪ 진행중 아님";
      renderPrizeRows(data && data.prizes);
    }).catch(function(e){
      var status = sj("sjAdminRefStatus");
      if(status){ status.className = "sj-status error"; status.textContent = "이벤트 정보 불러오기 실패: " + (e && e.message ? e.message : e); }
    });
  }

  function bindReferralEventSave(){
    var btn = sj("sjAdminRefSaveBtn");
    if(!btn) return;
    btn.addEventListener("click", function(){
      var status = sj("sjAdminRefStatus");
      var enabledEl = sj("sjAdminRefEventEnabled");
      var startEl = sj("sjAdminRefEventStart");
      var endEl = sj("sjAdminRefEventEnd");
      var enabled = !!(enabledEl && enabledEl.checked);
      var startVal = startEl && startEl.value;
      var endVal = endEl && endEl.value;
      if(!startVal || !endVal){
        alert("시작일시와 종료일시를 모두 입력해주세요.");
        return;
      }
      var startIso = new Date(startVal).toISOString();
      var endIso = new Date(endVal).toISOString();
      if(new Date(endIso).getTime() <= new Date(startIso).getTime()){
        alert("종료일시는 시작일시보다 나중이어야 합니다.");
        return;
      }
      var prizes = collectPrizesFromForm();
      if(!prizes.length){
        alert("유효한 경품을 1개 이상 입력해주세요 (경품명/일수/확률 가중치 모두 필요).");
        return;
      }
      btn.disabled = true;
      if(status){ status.className = "sj-status"; status.textContent = "저장 중..."; }
      withIdToken(function(idToken){
        return authedFetch(SET_REF_EVENT_URL, idToken, { enabled: enabled, startAt: startIso, endAt: endIso, prizes: prizes });
      }).then(function(data){
        if(status){ status.className = "sj-status"; status.textContent = "저장되었습니다" + (data && data.live ? " (현재 진행중)" : ""); }
        if(typeof toast === "function"){ toast("친구추천 이벤트 설정이 저장되었습니다"); }
        var badgeEl = sj("sjAdminRefEventLiveBadge");
        if(badgeEl) badgeEl.textContent = (data && data.live) ? "🟢 현재 진행중" : "⚪ 진행중 아님";
      }).catch(function(e){
        if(status){ status.className = "sj-status error"; status.textContent = "저장 실패: " + (e && e.message ? e.message : e); }
      }).then(function(){ btn.disabled = false; });
    });
  }

  /* ---------------- 프로모션 쿠폰 관리 (2026-09-26 추가) ----------------
     골프채널 인플루언서 등에게 보낼 쿠폰 코드를 발급하고(수량 여러 개 한번에
     가능), 발급된 코드의 사용현황을 보고, 필요하면(유출 등) 비활성화한다. */

  // 2026-09-26 추가: 발급일(연-월-일) 단위로 그룹핑하기 위한 키. 시간대는
  // 기기 로컬 시간 기준(다른 지표 표시와 동일한 기준)이라 큰 상관은 없다.
  function couponDateKey(iso){
    if(!iso) return "날짜 미상";
    var d = new Date(iso);
    if(isNaN(d.getTime())) return "날짜 미상";
    var pad = function(n){ return String(n).padStart(2, "0"); };
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function groupCouponsByDate(coupons){
    var groups = [];
    var byKey = {};
    coupons.forEach(function(c){
      var key = couponDateKey(c.createdAt);
      if(!byKey[key]){
        byKey[key] = { date: key, items: [] };
        groups.push(byKey[key]);
      }
      byKey[key].items.push(c);
    });
    return groups;
  }

  function couponRowHtml(c){
    c = c || {};
    var planLabel = c.planLabel || PLAN_SHORT_LABELS[c.planKey] || c.planKey;
    var usesText = c.maxUses > 0 ? ((c.usedCount || 0) + "/" + c.maxUses + "명") : ((c.usedCount || 0) + "명/무제한");
    var expiresText = c.expiresAt ? ("~" + fmtTime(c.expiresAt) + "까지 등록 가능") : "등록 기한 없음";
    var checked = couponSelected[c.code] ? " checked" : "";
    return '<div class="sj-admin-coupon-row" data-code="' + escapeHtmlLocal(c.code) + '">' +
      '<div class="sj-admin-coupon-top">' +
        '<input type="checkbox" class="sj-admin-coupon-checkbox" data-code="' + escapeHtmlLocal(c.code) + '"' + checked + '>' +
        '<span class="sj-admin-coupon-code">' + escapeHtmlLocal(c.code) + '</span>' +
        '<span class="sj-admin-badge plan-' + c.planKey + '">' + escapeHtmlLocal(planLabel) + ' ' + (c.days || 0) + '일</span>' +
        (c.active === false ? '<span class="sj-admin-badge banned">비활성</span>' : "") +
      '</div>' +
      '<div class="sj-admin-user-meta">사용 ' + usesText + ' · 발급 ' + fmtTime(c.createdAt) +
        (c.note ? (' · ' + escapeHtmlLocal(c.note)) : '') + ' · ' + escapeHtmlLocal(expiresText) +
      '</div>' +
      '<div class="sj-admin-coupon-actions">' +
        '<button type="button" class="sj-admin-coupon-copy-btn" data-code="' + escapeHtmlLocal(c.code) + '">코드 복사</button>' +
        '<button type="button" class="' + (c.active === false ? "sj-admin-unban-btn" : "sj-admin-ban-btn") + ' sj-admin-coupon-toggle-btn" data-code="' + escapeHtmlLocal(c.code) + '" data-active="' + (c.active === false ? "0" : "1") + '">' +
          (c.active === false ? "다시 활성화" : "비활성화") +
        '</button>' +
      '</div>' +
    '</div>';
  }

  // 2026-09-26 추가: 발급 날짜별 그룹 헤더 -- 체크박스 하나로 "이 날짜에 발급된
  // 쿠폰 전체"를 선택할 수 있고, 옆의 버튼을 누르면 펼치기/접기가 된다.
  function couponGroupHtml(group, idx){
    var expanded = couponExpandedDates.hasOwnProperty(group.date) ? couponExpandedDates[group.date] : (idx === 0);
    var allSelected = group.items.length > 0 && group.items.every(function(c){ return !!couponSelected[c.code]; });
    return '<div class="sj-admin-coupon-group" data-date="' + escapeHtmlLocal(group.date) + '">' +
      '<div class="sj-admin-coupon-group-header">' +
        '<input type="checkbox" class="sj-admin-coupon-group-check" data-date="' + escapeHtmlLocal(group.date) + '"' + (allSelected ? " checked" : "") + '>' +
        '<button type="button" class="sj-admin-coupon-group-toggle" data-date="' + escapeHtmlLocal(group.date) + '">' +
          escapeHtmlLocal(group.date) + ' (' + group.items.length + '개) ' + (expanded ? "▾" : "▸") +
        '</button>' +
      '</div>' +
      '<div class="sj-admin-coupon-group-items" data-date="' + escapeHtmlLocal(group.date) + '"' + (expanded ? "" : ' style="display:none;"') + '>' +
        group.items.map(couponRowHtml).join("") +
      '</div>' +
    '</div>';
  }

  function renderCouponBulkBar(coupons){
    var bar = sj("sjAdminCouponBulkBar");
    if(!bar) return;
    var total = coupons.length;
    var selectedCount = coupons.filter(function(c){ return !!couponSelected[c.code]; }).length;
    var allSelected = total > 0 && selectedCount === total;
    if(!total){ bar.innerHTML = ""; return; }
    bar.innerHTML =
      '<label class="sj-admin-coupon-check-label"><input type="checkbox" id="sjAdminCouponSelectAll"' + (allSelected ? " checked" : "") + '> 전체 선택</label>' +
      '<span class="sj-admin-coupon-selected-count">' + selectedCount + '개 선택됨</span>' +
      '<button type="button" id="sjAdminCouponBulkActivateBtn" class="sj-admin-unban-btn"' + (selectedCount ? "" : " disabled") + '>선택 활성화</button>' +
      '<button type="button" id="sjAdminCouponBulkDeactivateBtn" class="sj-admin-ban-btn"' + (selectedCount ? "" : " disabled") + '>선택 비활성화</button>' +
      '<button type="button" id="sjAdminCouponBulkDeleteBtn" class="sj-admin-coupon-bulk-delete-btn"' + (selectedCount ? "" : " disabled") + '>선택 삭제</button>';
  }

  function renderCouponList(coupons){
    lastCoupons = coupons || [];
    var container = sj("sjAdminCouponList");
    if(!container) return;
    // 다시 불러온 목록에 더 이상 없는 코드(삭제됨 등)는 선택 상태에서 정리.
    var validCodes = {};
    lastCoupons.forEach(function(c){ validCodes[c.code] = true; });
    Object.keys(couponSelected).forEach(function(code){ if(!validCodes[code]) delete couponSelected[code]; });

    renderCouponBulkBar(lastCoupons);
    if(!lastCoupons.length){
      container.innerHTML = '<div class="sj-admin-empty">발급된 쿠폰이 없습니다.</div>';
      return;
    }
    var groups = groupCouponsByDate(lastCoupons);
    container.innerHTML = groups.map(couponGroupHtml).join("");
  }

  function loadCoupons(){
    var container = sj("sjAdminCouponList");
    return withIdToken(function(idToken){
      return authedFetch(LIST_COUPONS_URL, idToken);
    }).then(function(data){
      renderCouponList((data && data.coupons) || []);
    }).catch(function(e){
      if(container){ container.innerHTML = '<div class="sj-status error">쿠폰 목록 불러오기 실패: ' + escapeHtmlLocal(e && e.message ? e.message : e) + '</div>'; }
    });
  }

  function bindCouponGenerate(){
    var btn = sj("sjAdminCouponGenerateBtn");
    if(!btn) return;
    btn.addEventListener("click", function(){
      var status = sj("sjAdminCouponStatus");
      var planEl = sj("sjAdminCouponPlan");
      var daysEl = sj("sjAdminCouponDays");
      var qtyEl = sj("sjAdminCouponQty");
      var maxUsesEl = sj("sjAdminCouponMaxUses");
      var noteEl = sj("sjAdminCouponNote");
      var expiresEl = sj("sjAdminCouponExpires");
      var planKey = planEl ? planEl.value : "basic";
      var days = daysEl ? parseInt(daysEl.value, 10) : NaN;
      var quantity = qtyEl ? parseInt(qtyEl.value, 10) : NaN;
      var maxUses = maxUsesEl ? parseInt(maxUsesEl.value, 10) : NaN;
      if(!daysEl || isNaN(days) || days < 1 || days > 3650){
        alert("부여 기간(일)은 1~3650 사이의 숫자로 입력해주세요.");
        return;
      }
      if(!qtyEl || isNaN(quantity) || quantity < 1 || quantity > 50){
        alert("발급 수량은 1~50 사이의 숫자로 입력해주세요.");
        return;
      }
      if(isNaN(maxUses) || maxUses < 0){
        alert("최대 사용 인원은 0(무제한) 이상의 숫자로 입력해주세요.");
        return;
      }
      var note = noteEl ? noteEl.value.trim() : "";
      var expiresIso = (expiresEl && expiresEl.value) ? new Date(expiresEl.value).toISOString() : null;
      btn.disabled = true;
      if(status){ status.className = "sj-status"; status.textContent = "발급 중..."; }
      withIdToken(function(idToken){
        return authedFetch(GENERATE_COUPON_URL, idToken, {
          planKey: planKey, days: days, quantity: quantity, maxUses: maxUses, note: note, expiresAt: expiresIso
        });
      }).then(function(data){
        var codes = (data && data.codes) || [];
        if(status){
          status.className = "sj-status";
          status.textContent = codes.length + "개 발급 완료: " + codes.join(", ");
        }
        if(typeof toast === "function"){ toast(codes.length + "개의 쿠폰을 발급했습니다"); }
        return loadCoupons();
      }).catch(function(e){
        if(status){ status.className = "sj-status error"; status.textContent = "발급 실패: " + (e && e.message ? e.message : e); }
      }).then(function(){ btn.disabled = false; });
    });
  }

  function bindCouponListEvents(){
    var container = sj("sjAdminCouponList");
    var bulkBar = sj("sjAdminCouponBulkBar");
    if(!container) return;

    container.addEventListener("change", function(e){
      var cb = e.target.closest(".sj-admin-coupon-checkbox");
      if(cb){
        if(cb.checked) couponSelected[cb.dataset.code] = true; else delete couponSelected[cb.dataset.code];
        renderCouponList(lastCoupons);
        return;
      }
      var groupCb = e.target.closest(".sj-admin-coupon-group-check");
      if(groupCb){
        var date = groupCb.dataset.date;
        var groupItems = lastCoupons.filter(function(c){ return couponDateKey(c.createdAt) === date; });
        groupItems.forEach(function(c){
          if(groupCb.checked) couponSelected[c.code] = true; else delete couponSelected[c.code];
        });
        renderCouponList(lastCoupons);
        return;
      }
    });

    container.addEventListener("click", function(e){
      // 날짜 그룹 헤더 클릭 -- 선택이 아니라 펼치기/접기만 토글.
      var toggleGroupBtn = e.target.closest(".sj-admin-coupon-group-toggle");
      if(toggleGroupBtn){
        var gDate = toggleGroupBtn.dataset.date;
        var currentlyExpanded = couponExpandedDates.hasOwnProperty(gDate) ? couponExpandedDates[gDate] : false;
        couponExpandedDates[gDate] = !currentlyExpanded;
        renderCouponList(lastCoupons);
        return;
      }
      var copyBtn = e.target.closest(".sj-admin-coupon-copy-btn");
      if(copyBtn){
        var code = copyBtn.dataset.code;
        if(navigator.clipboard && navigator.clipboard.writeText){
          navigator.clipboard.writeText(code).then(function(){
            if(typeof toast === "function"){ toast("코드가 복사되었습니다: " + code); }
          }).catch(function(){ alert("코드: " + code); });
        } else {
          alert("코드: " + code);
        }
        return;
      }
      var toggleBtn = e.target.closest(".sj-admin-coupon-toggle-btn");
      if(toggleBtn){
        var tCode = toggleBtn.dataset.code;
        var nextActive = toggleBtn.dataset.active !== "1";
        toggleBtn.disabled = true;
        withIdToken(function(idToken){
          return authedFetch(SET_COUPON_ACTIVE_URL, idToken, { code: tCode, active: nextActive });
        }).then(function(){
          if(typeof toast === "function"){ toast(nextActive ? "쿠폰을 다시 활성화했습니다" : "쿠폰을 비활성화했습니다"); }
          return loadCoupons();
        }).catch(function(err){
          alert("실패: " + (err && err.message ? err.message : err));
          toggleBtn.disabled = false;
        });
        return;
      }
    });

    // 2026-09-26 추가: 체크박스로 고른 쿠폰들을 한 번에 삭제/비활성화/다시
    // 활성화. bulkBar는 매번 innerHTML만 새로 그려지고 이 div 자체는 그대로라
    // 이벤트 위임(delegation)이 재바인딩 없이 계속 동작한다.
    if(!bulkBar) return;
    bulkBar.addEventListener("change", function(e){
      var selAll = e.target.closest("#sjAdminCouponSelectAll");
      if(!selAll) return;
      lastCoupons.forEach(function(c){
        if(selAll.checked) couponSelected[c.code] = true; else delete couponSelected[c.code];
      });
      renderCouponList(lastCoupons);
    });
    bulkBar.addEventListener("click", function(e){
      var actBtn = e.target.closest("#sjAdminCouponBulkActivateBtn");
      var deactBtn = e.target.closest("#sjAdminCouponBulkDeactivateBtn");
      var delBtn = e.target.closest("#sjAdminCouponBulkDeleteBtn");
      if(!actBtn && !deactBtn && !delBtn) return;
      var codes = Object.keys(couponSelected);
      if(!codes.length) return;
      var action = actBtn ? "activate" : (deactBtn ? "deactivate" : "delete");
      var confirmMsg = (action === "delete")
        ? (codes.length + "개의 쿠폰을 삭제하시겠습니까? 삭제 후에는 복구할 수 없습니다 (이미 등록해서 받은 사용자 혜택에는 영향 없음).")
        : (codes.length + "개의 쿠폰을 " + (action === "activate" ? "활성화" : "비활성화") + "하시겠습니까?");
      if(!confirm(confirmMsg)) return;
      var btns = [actBtn, deactBtn, delBtn].filter(Boolean);
      btns.forEach(function(b){ b.disabled = true; });
      withIdToken(function(idToken){
        return authedFetch(BULK_COUPON_ACTION_URL, idToken, { codes: codes, action: action });
      }).then(function(){
        if(typeof toast === "function"){ toast(codes.length + "개의 쿠폰을 처리했습니다"); }
        couponSelected = {};
        return loadCoupons();
      }).catch(function(err){
        alert("실패: " + (err && err.message ? err.message : err));
        btns.forEach(function(b){ b.disabled = false; });
      });
    });
  }

  function onOpen(){
    loadBudget();
    loadBackup();
    loadConfig();
    photoCheck();
    loadUsers();
    loadSubscriptionStats();
    loadReferralEvent();
    loadCoupons();
  }

  bindUserListEvents();
  bindUserFilterEvents();
  bindGlobalBlockSave();
  bindPhotoCheck();
  bindRefresh();
  bindRevenueControls();
  bindPrizeRowsEvents();
  bindReferralEventSave();
  bindCouponGenerate();
  bindCouponListEvents();

  window.__sjAdmin = { onOpen: onOpen };
})();
