(function(){
  function sj(id){ return document.getElementById(id); }
  var USE_SCAN_URL = "https://asia-northeast3-skyjang-golfscore.cloudfunctions.net/useScan";

  /* 사진은 js/scan-local.js 가 기기 안에서 읽는다. 서버에는 횟수만 묻고 센다(사진은 보내지 않는다). */
  function useScan(user, commit){
    return user.getIdToken().then(function(idToken){
      return fetch(USE_SCAN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + idToken },
        body: JSON.stringify({ commit: commit })
      });
    }).then(function(res){ return res.json(); }).then(function(data){
      if(data && data.blocked && window.__sjAuth){ window.__sjAuth.handleBlocked(data.error); }
      if(data && data.quotaExceeded && window.__sjSubscription){ window.__sjSubscription.openPaywall(data.error); }
      if(data && data.error){ throw new Error(data.error); }
    });
  }

  /* 읽은 점수를 팀에 넣고, 읽지 못한 칸 수를 돌려준다. 이름은 읽지 않으므로 적어 둔 이름을 그대로 둔다. */
  function applyScan(scan, teamId){
    var idx = state.teams.findIndex(function(tm){ return tm.id === teamId; });
    if(idx === -1) return 0;
    var team = state.teams[idx], missing = 0;
    scan.players.slice(0, 4).forEach(function(p, pi){
      team.scores[pi] = [];
      team.entered[pi] = [];
      p.holeScores.forEach(function(v){ if(v === null) missing++; });
    });
    window.__golfScorecardAPI.hydrateFromOCR(scan, idx);
    team.fromScan = true; // 스캔한 팀은 저장할 때 직접 저장 횟수를 쓰지 않는다 (cloud-save.js)
    normalize();
    save();
    renderAll();
    return missing;
  }
  var lastOcrUsed = false;

  var scannedTeams = {}; // 이번에 스캔한 팀 번호 (My 고르기 목록에 쓴다)

  function teamRowHtml(team){
    var removeBtn = (state.teams.length > 1)
      ? '<button type="button" class="sj-ocr-remove-team" data-team-id="'+team.id+'" title="팀 삭제" ' +
        'style="width:32px;flex:none;border:none;border-radius:8px;background:#fee2e2;color:#b91c1c;font-size:16px;cursor:pointer;">−</button>'
      : '';
    return '<div class="sj-ocr-team-row" data-team-id="'+team.id+'" style="border:1px solid #e5e7eb;border-radius:10px;padding:8px 10px;margin-bottom:8px;">' +
      '<div style="display:flex;gap:6px;align-items:center;">' +
        '<input type="text" class="sj-ocr-team-name" data-team-id="'+team.id+'" value="'+escapeHtml(team.name)+'" ' +
          'style="flex:1;padding:7px 8px;font-size:13px;border:1px solid #ccc;border-radius:8px;box-sizing:border-box;">' +
        removeBtn +
      '</div>' +
      '<input type="file" accept="image/*" class="sj-ocr-team-file" data-team-id="'+team.id+'" style="width:100%;font-size:12px;margin-top:6px;">' +
      '<div class="sj-ocr-team-filename" data-team-id="'+team.id+'" style="font-size:11px;color:#888;margin-top:2px;"></div>' +
    '</div>';
  }

  function refreshRemoveButtonsVisibility(){
    var container = sj("sjOcrTeamList");
    if(!container) return;
    var rows = container.querySelectorAll(".sj-ocr-team-row");
    Array.prototype.forEach.call(rows, function(row){
      var existingBtn = row.querySelector(".sj-ocr-remove-team");
      if(state.teams.length <= 1){
        if(existingBtn) existingBtn.remove();
      } else if(!existingBtn){
        var id = row.dataset.teamId;
        var headerRow = row.querySelector("div");
        if(headerRow){
          headerRow.insertAdjacentHTML("beforeend",
            '<button type="button" class="sj-ocr-remove-team" data-team-id="'+id+'" title="팀 삭제" ' +
            'style="width:32px;flex:none;border:none;border-radius:8px;background:#fee2e2;color:#b91c1c;font-size:16px;cursor:pointer;">−</button>');
        }
      }
    });
  }

  /* Full re-render -- only used on modal open, when there are no
     in-progress file selections to lose. Add/remove team while the
     modal stays open instead patch the DOM directly (see below) so
     other teams' already-chosen photos aren't wiped out. */
  function renderOcrTeamList(){
    var container = sj("sjOcrTeamList");
    if(!container || typeof state === "undefined" || !state) return;
    container.innerHTML = state.teams.map(teamRowHtml).join("");
  }

  function computePlayerTotal(team, pi){
    var scores = team.scores[pi] || [];
    var total = 0, toPar = 0;
    for(var h=0; h<state.holeCount; h++){
      var rel = (typeof scores[h] === "number") ? scores[h] : 0;
      var par = (state.holes[h] && state.holes[h].par) || 4;
      total += par + rel;
      toPar += rel;
    }
    return { total: total, toPar: toPar };
  }

  function renderOcrReviewSection(){
    var section = sj("sjOcrReviewSection");
    var list = sj("sjOcrReviewList");
    if(!section || !list) return;
    var teamIds = Object.keys(scannedTeams).map(function(k){ return parseInt(k, 10); })
      .filter(function(id){ return state.teams.some(function(tm){ return tm.id === id; }); });
    if(!teamIds.length){
      section.style.display = "none";
      list.innerHTML = "";
      return;
    }
    section.style.display = "";
    list.innerHTML = teamIds.map(function(teamId){
      var team = state.teams.filter(function(tm){ return tm.id === teamId; })[0];
      if(!team) return "";
      var selfIdx = (typeof team.selfIndex === "number") ? team.selfIndex : 0;
      var rows = team.players.map(function(name, pi){
        var stat = computePlayerTotal(team, pi);
        return '<div class="sj-ocr-review-row">' +
          '<label class="sj-ocr-self-label" title="본인(My)으로 표시">' +
            '<input type="radio" name="sj-ocr-self-'+teamId+'" class="sj-ocr-self-player" data-team-id="'+teamId+'" data-player-idx="'+pi+'"'+(pi===selfIdx?' checked':'')+'>' +
            '<span>My</span>' +
          '</label>' +
          '<label class="sj-ocr-review-label">' +
            '<span>' + escapeHtml(name) + ' — ' + stat.total + ' (' + signedLabel(stat.toPar) + ')</span>' +
          '</label>' +
        '</div>';
      }).join("");
      return '<div style="margin-bottom:8px;">' +
        '<div style="font-weight:600;font-size:13px;color:#1f2b24;">' + escapeHtml(team.name) + '</div>' +
        rows +
      '</div>';
    }).join("");
  }

  /* "My" radio inside the review list -- lets the user correct which
     player is "본인" when the first-row assumption (used as the default
     both here and by hydrateFromOCR's self-first ordering) doesn't match
     reality, e.g. a companion's card got scanned instead. Persisted on
     team.selfIndex so cloud-save can tag the right player as isSelf for
     later stats aggregation. */
  function bindOcrReviewListEvents(){
    var list = sj("sjOcrReviewList");
    if(!list) return;
    list.addEventListener("change", function(e){
      var el = e.target;
      if(el.classList.contains("sj-ocr-self-player")){
        var teamId = parseInt(el.dataset.teamId, 10);
        var pi = parseInt(el.dataset.playerIdx, 10);
        var team = state.teams.filter(function(tm){ return tm.id === teamId; })[0];
        if(team){
          team.selfIndex = pi;
          if(typeof save === "function") save();
        }
      }
    });
  }

  function bindOcrTeamListEvents(){
    var container = sj("sjOcrTeamList");
    if(!container) return;

    container.addEventListener("input", function(e){
      var el = e.target;
      if(el.classList.contains("sj-ocr-team-name")){
        var id = parseInt(el.dataset.teamId, 10);
        var team = state.teams.filter(function(tm){ return tm.id === id; })[0];
        if(team){
          team.name = el.value;
          if(typeof save === "function") save();
          if(typeof renderSetup === "function") renderSetup();
        }
      }
    });

    container.addEventListener("change", function(e){
      var el = e.target;
      if(el.classList.contains("sj-ocr-team-file")){
        var id = el.dataset.teamId;
        var label = container.querySelector('.sj-ocr-team-filename[data-team-id="'+id+'"]');
        if(label){ label.textContent = (el.files && el.files[0]) ? el.files[0].name : ""; }
      }
    });

    container.addEventListener("click", function(e){
      var btn = e.target.closest(".sj-ocr-remove-team");
      if(!btn) return;
      if(state.teams.length <= 1) return;
      var id = parseInt(btn.dataset.teamId, 10);
      var idx = -1;
      for(var i=0; i<state.teams.length; i++){ if(state.teams[i].id === id){ idx = i; break; } }
      if(idx === -1) return;
      state.teams.splice(idx, 1);
      delete scannedTeams[id];
      if(typeof save === "function") save();
      if(typeof renderSetup === "function") renderSetup();
      var row = container.querySelector('.sj-ocr-team-row[data-team-id="'+id+'"]');
      if(row) row.parentNode.removeChild(row);
      refreshRemoveButtonsVisibility();
      renderOcrReviewSection();
    });
  }

  function bindOcrAddTeam(){
    var btn = sj("sjOcrAddTeamBtn");
    if(!btn) return;
    btn.addEventListener("click", function(){
      if(typeof state === "undefined" || !state) return;
      if(state.teams.length >= 20){
        if(typeof toast === "function" && typeof t === "function"){ toast(t("toastMaxTeams")); }
        return;
      }
      var n = state.teams.length + 1;
      state.teams.push({
        id: state.nextTeamId++,
        name: "Team " + n,
        players: (typeof defaultPlayers === "function") ? defaultPlayers() : ["플레이어1","플레이어2","플레이어3","플레이어4"],
        scores: [[],[],[],[]],
        entered: [[],[],[],[]],
        anonymize: [false,false,false,false],
        selfIndex: 0
      });
      if(typeof normalize === "function") normalize();
      if(typeof save === "function") save();
      if(typeof renderSetup === "function") renderSetup();
      var container = sj("sjOcrTeamList");
      if(container){
        container.insertAdjacentHTML("beforeend", teamRowHtml(state.teams[state.teams.length - 1]));
      }
      refreshRemoveButtonsVisibility();
    });
  }

  function bindAnalyze(){
    var btn = sj("sjAnalyzeBtn");
    if(!btn) return;
    btn.addEventListener("click", function(){
      var status = sj("sjOcrStatus");
      var currentUser = window.__sjAuth && window.__sjAuth.getCurrentUser();
      if(!currentUser){
        status.className = "sj-status error";
        status.textContent = "먼저 로그인해주세요.";
        return;
      }
      var container = sj("sjOcrTeamList");
      var fileInputs = container ? Array.prototype.slice.call(container.querySelectorAll(".sj-ocr-team-file")) : [];
      var jobs = fileInputs.map(function(fi){
        var file = fi.files && fi.files[0];
        var teamId = parseInt(fi.dataset.teamId, 10);
        return file ? { file: file, teamId: teamId } : null;
      }).filter(Boolean);

      if(!jobs.length){
        status.className = "sj-status error";
        status.textContent = "팀별로 사진을 최소 1장 선택해주세요.";
        return;
      }

      btn.disabled = true;
      status.className = "sj-status";
      var done = 0, missing = 0, failures = [];
      function progress(){ status.textContent = t("scanWorking", done, jobs.length); }
      progress();

      jobs.reduce(function(chain, job){
        return chain.then(function(){
          return useScan(currentUser, false).then(function(){
            return window.__sjScanLocal(job.file);
          }).then(function(scan){
            if(!scan.isScorecard) throw new Error(t("scanNotCard"));
            missing += applyScan(scan, job.teamId);
            scannedTeams[job.teamId] = true;
            lastOcrUsed = true;
            return useScan(currentUser, true).catch(function(e){ console.error("스캔 횟수 반영 실패", e); });
          }).catch(function(e){
            var teamObj = state.teams.filter(function(tm){ return tm.id === job.teamId; })[0];
            failures.push((teamObj ? teamObj.name : job.teamId) + ": " + (e && e.message ? e.message : e));
          }).then(function(){ done++; progress(); });
        });
      }, Promise.resolve()).then(function(){
        btn.disabled = false;
        renderOcrReviewSection();
        if(window.__sjSubscription){ window.__sjSubscription.refreshBanner(); }
        if(failures.length) status.className = "sj-status error";
        status.textContent = failures.length ? failures.join(" / ") : t("scanDone", missing);
      });
    });
  }

  /* 읽은 점수는 이미 화면에 들어가 있으므로 창만 닫는다. */
  function bindSkipReviewBtn(){
    var btn = sj("sjOcrSkipReviewBtn");
    if(!btn) return;
    btn.addEventListener("click", function(){
      var modal = sj("sjOcrModal");
      if(modal) modal.classList.remove("open");
    });
  }

  bindOcrTeamListEvents();
  bindOcrReviewListEvents();
  bindOcrAddTeam();
  bindAnalyze();
  bindSkipReviewBtn();

  window.__sjOcr = {
    wasLastInputFromOcr: function(){ return lastOcrUsed; },
    resetLastInputFlag: function(){ lastOcrUsed = false; },
    onOpen: function(){
      renderOcrTeamList();
      refreshRemoveButtonsVisibility();
      renderOcrReviewSection();
      if(window.__sjSubscription){ window.__sjSubscription.refreshBanner(); }
    }
  };
})();
