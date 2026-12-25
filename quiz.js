// Shared quiz layer for the bridge games: sets of 10 (no clock). The upper right corner shows the
// current streak, which starts at 0 each time the page opens, with the all-time personal record (saved on this
// device) in small type below it; this run's percentage is shown but never saved. Also a review card after every miss (the hand, the right answer
// and why, with a Next button), a way to flag an answer for the teacher, and a class board of best streaks.
//
// A game calls:
//   Quiz.init({game, mode, sheet})   once (mode is a function that returns the current mode)
//   Quiz.newSet()                    when a set starts
//   Quiz.answered(ok, info)          after each answer; on a miss the review card opens.
//                                    info: {q: problem HTML, given, ans (HTML, optional), why}
//                                    with info.near on a miss (part credit), it says "Not quite" instead of "Wrong"
//                                    info.worth: how much a right answer adds to the streak (default 1); info.got: parts right on a miss
//                                    with info.tip on a right answer, the card opens to show a better one (ans)
//   Quiz.endSet(els)                 on the results screen
//   Quiz.renderMine(box) / Quiz.startBoard(box)   on the start screen
(function(){
  var CAP = 50;
  var cfg = {game: "", mode: function(){ return "all"; }, sheet: "bridge"};
  var set = {right: 0, total: 0}, reached = 0, lost = 0, near = false;
  var URL = function(){ return (typeof window.TRIVIA_SCORE_URL === "string") ? window.TRIVIA_SCORE_URL.trim() : ""; };
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]; }); }
  function text(h){ var d = document.createElement("div"); d.innerHTML = String(h || ""); return (d.textContent || "").replace(/\s+/g, " ").trim(); }
  function key(){ return "bq:" + cfg.game + ":" + cfg.mode(); }
  function setting(){ return "streak-" + String(cfg.mode()).toLowerCase().replace(/[^a-z0-9-]/g, "") + ":1"; }
  // the current streak lives only as long as the page is open (one per mode); the record is saved on this device
  var live = {};
  function load(){ var now = live[key()] || 0; try { var s = JSON.parse(localStorage.getItem(key()) || "null"); if (s && typeof s === "object") return {streak: now, best: Math.min(CAP, s.best || 0), posted: s.posted || 0}; } catch(e){} return {streak: now, best: 0, posted: 0}; }
  function save(s){ live[key()] = s.streak; try { localStorage.setItem(key(), JSON.stringify({best: s.best, posted: s.posted})); } catch(e){} }
  function pct(r, t){ return t ? Math.round(100 * r / t) + "%" : "–"; }
  function name(){ try { return localStorage.getItem("trivia:name") || ""; } catch(e){ return ""; } }
  function device(){ try { return localStorage.getItem("tessie:device") || ""; } catch(e){ return ""; } }
  function call(params){
    var q = Object.keys(params).map(function(k){ return encodeURIComponent(k) + "=" + encodeURIComponent(params[k]); }).join("&");
    return fetch(URL() + "?" + q).then(function(r){ return r.json(); });
  }

  // ----- styles -----
  var css = document.createElement("style");
  css.textContent =
    ".qz-strip{display:flex; flex-wrap:wrap; justify-content:center; gap:.35rem 1.1rem; margin:.7rem 0 0; font-size:.9rem; color:var(--muted)}" +
    ".qz-strip b{color:var(--ink); font-weight:700}" +
    ".qz-silver, .qz-cur .qz-silver{color:#66758c} .qz-gold, .qz-cur .qz-gold{color:#b27a00} .qz-cherry, .qz-cur .qz-cherry{color:#c8143f} @media (prefers-color-scheme:dark){ .qz-silver, .qz-cur .qz-silver{color:#c3cede} .qz-gold, .qz-cur .qz-gold{color:#f2c230} .qz-cherry, .qz-cur .qz-cherry{color:#ff5c82} }" +
    ".qz-cur{font-size:.85rem; color:var(--muted); margin-top:.15rem} .qz-cur b{color:var(--ink); font-weight:700}" +
    ".qz-back{position:fixed; inset:0; z-index:60; background:rgba(10,15,40,.55); display:flex; align-items:center; justify-content:center; padding:12px 12px calc(20px + env(safe-area-inset-bottom, 0px))}" +
    ".qz-card{background:var(--paper,#fff); color:var(--ink,#111); border-radius:16px; max-width:40rem; width:100%; max-height:100%; display:flex; flex-direction:column; overflow:hidden; box-sizing:border-box; padding:1rem 1.1rem 1.1rem; box-shadow:0 10px 40px rgba(0,0,0,.35); border-top:6px solid var(--bad,#c33)}" +
    ".qz-body{overflow:auto; min-height:0; flex:0 1 auto; -webkit-overflow-scrolling:touch}" +
    ".qz-card h3{margin:0 0 .5rem; font-size:1.1rem; color:var(--bad,#c33)}" +
    ".qz-card.tip{border-top-color:var(--good,#185)} .qz-card.tip h3{color:var(--good,#185)}" +
    ".qz-prob{font-size:1.6rem; line-height:1.25; display:flex; flex-direction:column; align-items:center; gap:.3rem; margin:.2rem 0 .6rem}" +
    ".qz-prob .hand{font-size:1em}" +
    ".qz-ans{font-size:1.05rem; margin:.3rem 0; text-align:center}" +
    ".qz-ans s{color:var(--bad,#c33)} .qz-ans .fix, .qz-ans .ok{color:var(--good,#185); font-weight:700; margin-left:.4em}" +
    ".qz-why{font-size:.95rem; line-height:1.5; background:var(--field,#f6f6f6); border:1.5px solid var(--line,#ddd); border-radius:10px; padding:.6rem .75rem; margin:.6rem 0 0}" +
    ".qz-acts{display:flex; flex-wrap:wrap; gap:.6rem; align-items:center; justify-content:space-between; margin-top:.9rem; flex:none}" +
    ".qz-next, .qz-flag{touch-action:manipulation} .qz-next{font:inherit; font-weight:700; font-size:1.05rem; color:#fff; background:var(--rod,#36c); border:0; border-radius:999px; padding:.65rem 1.6rem; cursor:pointer}" +
    ".qz-flag{font:inherit; font-size:.88rem; color:var(--muted,#666); background:none; border:1.5px solid var(--line,#ccc); border-radius:999px; padding:.4rem .9rem; cursor:pointer}" +
    ".qz-flagbox{margin-top:.7rem; display:flex; flex-direction:column; gap:.45rem}" +
    ".qz-flagbox textarea{font:inherit; font-size:.92rem; padding:.5rem .65rem; border:1.5px solid var(--line,#ccc); border-radius:10px; background:var(--field,#fff); color:var(--ink,#111); min-height:3.6em}" +
    ".qz-flagbox .row2{display:flex; gap:.5rem; align-items:center}" +
    ".qz-flagbox .msg{font-size:.85rem; color:var(--muted,#666)}" +
    ".qz-hint{font-size:.8rem; color:var(--muted,#666)}" +
    "@media (pointer:coarse){ .qz-hint{display:none} }" +
    ".qz-sum{display:flex; flex-wrap:wrap; justify-content:center; gap:.5rem 1.4rem; margin:.6rem 0 0; font-size:1rem}" +
    ".qz-sum span{display:flex; flex-direction:column; align-items:center}" +
    ".qz-sum b{font-size:1.5rem}" +
    ".qz-sum small{color:var(--muted)}" +
    ".bb:disabled{opacity:.28; cursor:default}" +
    "#timefill{display:none}";
  document.head.appendChild(css);

  // ----- the corner (current streak, then the personal record) and the line under the counters (this run's percentage) -----
  var strip = null;
  function paint(){
    if (!cfg.game) return;
    if (!strip){
      var st = document.querySelector(".stats"); if (!st) return;
      strip = document.createElement("div"); strip.className = "qz-strip"; st.parentNode.insertBefore(strip, st.nextSibling);
    }
    var s = load();
    var big = document.getElementById("right"), lbl = document.getElementById("tried");
    // 10 in a row is silver, 25 is gold, 50 is cherry (the menu colors the game the same way)
    function medal(el, n){ el.classList.toggle("qz-silver", n >= 10 && n < 25); el.classList.toggle("qz-gold", n >= 25 && n < CAP); el.classList.toggle("qz-cherry", n >= CAP); }
    if (big){ big.textContent = s.streak; medal(big, s.streak); }
    if (lbl){
      lbl.textContent = "current streak";
      var rec = document.getElementById("qzBest");
      if (!rec){ rec = document.createElement("span"); rec.id = "qzBest"; rec.className = "qz-cur"; lbl.parentNode.insertBefore(rec, lbl.nextSibling); }
      rec.innerHTML = "personal record: <b>" + s.best + "</b>" + (s.best >= CAP ? " 🍒" : s.best >= 25 ? " ⭐" : s.best >= 10 ? " 🎁" : "");
      medal(rec.querySelector("b"), s.best);
    }
    strip.innerHTML = "<span>This run: <b>" + pct(set.right, set.total) + "</b> right (" + set.right + " of " + set.total + ")</span>";
  }

  // ----- a problem split into the columns of the teacher's Flags sheet: the hand, its HCP (left blank when two hands are shown), and the auction with the scoring and vulnerability -----
  function parts(html){
    var d = document.createElement("div"); d.innerHTML = String(html || "");
    function clean(s){ return s.replace(/\uFE0E/g, "").replace(/\s+/g, " ").trim(); }
    var hands = Array.from(d.querySelectorAll(".hand")), hcp = [], shown = hands.map(function(h){
      var line = h.querySelector(".hcpline"), suits = Array.from(h.children).filter(function(s){ return /^\s*[♠♥♦♣]/.test(s.textContent); }).map(function(s){ return clean(s.textContent).replace(/^([♠♥♦♣]) ?/, "$1"); });
      var txt = suits.join("  ") || clean(h.textContent);
      var m = line && line.textContent.match(/(\d+) HCP/), cards = suits.join(" ").replace(/[♠♥♦♣—]/g, " ").trim().split(/\s+/).filter(Boolean);
      if (m) hcp.push(m[1]); else if (suits.length === 4 && cards.length === 13) hcp.push(cards.reduce(function(n, c){ return n + ({A: 4, K: 3, Q: 2, J: 1}[c] || 0); }, 0));
      h.remove(); return txt;
    });
    var auc = Array.from(d.querySelectorAll(".rb-auction, .auction")).map(function(a){
      var heads = Array.from(a.querySelectorAll("span")).filter(function(s){ return s.parentNode === a || (s.parentNode.parentNode === a && s.parentNode.tagName === "DIV"); }).map(function(s){ return clean(s.textContent); });
      var calls = Array.from(a.querySelectorAll("b")).map(function(b, i){ var c = clean(b.textContent); return c ? (heads[i % heads.length] || "") + " " + c : ""; }).filter(Boolean).join(", ");
      a.remove(); return calls;
    });
    // "Opening 1♦ is right. Step 2: your rebid" is about the answers, not the auction
    d.querySelectorAll(".rb-step").forEach(function(x){ x.remove(); });
    // keep separate lines and table cells from running together
    d.querySelectorAll("div, p, li, tr, table").forEach(function(x){ x.insertAdjacentText("beforebegin", " · "); x.insertAdjacentText("afterend", " · "); });
    d.querySelectorAll("td, th, span").forEach(function(x){ x.insertAdjacentText("afterend", " "); });
    var rest = clean(d.textContent).replace(/ ([.,?])/g, "$1").replace(/( ·)+(?= ·)/g, "").replace(/^( ?· )+|( ·)+ ?$/g, "").trim();
    return hands.length ? {hand: shown.join("  /  "), hcp: hands.length === 1 ? hcp.join("") : "", auction: [rest].concat(auc).filter(Boolean).map(function(x){ return x.replace(/\.+$/, ""); }).join(". ").replace(/\?\. /g, "? ")} : {hand: rest, hcp: "", auction: auc.join(". ")};
  }

  // ----- the review card after a miss -----
  var open = null;
  function close(){
    if (!open) return;
    var o = open; open = null;
    o.back.remove();
    window.removeEventListener("keydown", o.keys, true);
    if (o.done) o.done();
  }
  function review(info){
    var back = document.createElement("div"); back.className = "qz-back";
    back.innerHTML = "<div class=\"qz-card" + (info.tip ? " tip" : "") + "\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Review\">" +
      "<h3>" + (info.tip ? "Right, but there’s a better bid" : info.near ? "Not quite" : "Wrong") + "</h3><div class=\"qz-body\"><div class=\"qz-prob\">" + (info.q || "") + "</div>" +
      "<div class=\"qz-ans\"></div>" + (info.why ? "<div class=\"qz-why\">" + info.why + "</div>" : "") +
      "<div class=\"qz-flagbox\" hidden><textarea maxlength=\"500\" placeholder=\"What looks wrong? (optional) Your teacher will check it.\"></textarea>" +
      "<div class=\"row2\"><button type=\"button\" class=\"qz-next qz-send\" style=\"font-size:.9rem;padding:.45rem 1.1rem\">Send to teacher</button><span class=\"msg\"></span></div></div></div>" +
      "<div class=\"qz-acts\"><button type=\"button\" class=\"qz-flag\">⚑ Flag this answer</button>" +
      "<span class=\"qz-hint\">Enter or Space for the next hand</span><button type=\"button\" class=\"qz-next\">Next →</button></div></div>";
    document.body.appendChild(back);
    var ansBox = back.querySelector(".qz-ans");
    function fillAns(){
      if (info.tip) ansBox.innerHTML = "Your answer: " + info.given + " ✓ · <span class=\"ok\">Better: " + info.ans + "</span>";
      else if (info.ans != null) ansBox.innerHTML = "Your answer: <s>" + info.given + "</s> · <span class=\"ok\">Right answer: " + info.ans + "</span>";
      else {
        // row games: copy the "your answer → right answer" line the game just drew
        // (on the miss that ends a round the board is redrawn first and nothing is marked fresh, so take the last finished row)
        var a = document.querySelector(".row.done.fresh .a") || Array.from(document.querySelectorAll(".row.done:not([aria-hidden]) .a")).pop();
        if (!a){ ansBox.innerHTML = ""; return; }
        var g = a.querySelector("s"), fx = a.querySelector(".fix");
        ansBox.innerHTML = g && fx ? "Your answer: <s>" + g.innerHTML + "</s> · <span class=\"ok\">Right answer: " + fx.innerHTML + "</span>" : "Your answer: " + a.innerHTML;
      }
    }
    setTimeout(fillAns, 0);
    var next = back.querySelector(".qz-next:not(.qz-send)"), flagBtn = back.querySelector(".qz-flag"), box = back.querySelector(".qz-flagbox");
    next.addEventListener("click", close);
    flagBtn.addEventListener("click", function(){ box.hidden = false; flagBtn.disabled = true; box.scrollIntoView({block: "nearest"}); box.querySelector("textarea").focus(); });
    back.querySelector(".qz-send").addEventListener("click", function(){
      var send = this, msg = box.querySelector(".msg");
      if (!URL()){ msg.textContent = "Flagging isn’t set up here."; return; }
      send.disabled = true; msg.textContent = "Sending…";
      var pr = parts(info.q), said = ansBox.querySelector("s"), right = ansBox.querySelector(".ok");
      var plain = function(h){ return text(h).replace(/\uFE0E/g, ""); };
      var mine = said ? plain(said.innerHTML) : info.given != null ? plain(info.given) : plain(ansBox.innerHTML).replace(/^Your answer: /, "");
      call({action: "flag", game: cfg.game, mode: cfg.mode(), name: name(), device: device(),
        problem: text(info.q).slice(0, 900), hand: pr.hand.slice(0, 500), hcp: String(pr.hcp).slice(0, 20), auction: pr.auction.slice(0, 500),
        mine: mine.slice(0, 150), right: right ? plain(right.innerHTML).replace(/^(Right answer|Better): /, "").slice(0, 150) : "", answer: text(ansBox.innerHTML).slice(0, 300), why: text(info.why).slice(0, 900),
        note: box.querySelector("textarea").value.slice(0, 500)})
        .then(function(d){ if (d && d.ok){ msg.textContent = "Sent. Thanks! Your teacher will take a look."; box.querySelector("textarea").disabled = true; } else { send.disabled = false; msg.textContent = (d && d.error) || "That didn’t send. Try again."; } })
        .catch(function(){ send.disabled = false; msg.textContent = "Couldn’t reach the server. Try again."; });
    });
    function keys(e){
      if (e.target && e.target.tagName === "TEXTAREA"){ if (e.key === "Escape"){ e.target.blur(); } e.stopPropagation(); return; }
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.key === "Enter" || e.key === " " || e.key === "Escape") close();
    }
    window.addEventListener("keydown", keys, true);
    open = {back: back, keys: keys, done: info.onNext};
    setTimeout(function(){ next.focus({preventScroll: true}); }, 0);
  }

  // ----- results screen -----
  function endSet(o){
    var s = load();
    if (o && o.best){
      o.best.className = "";
      o.best.innerHTML = "<div class=\"qz-sum\"><span><b>" + pct(set.right, set.total) + "</b><small>this run</small></span>" +
        "<span><b>" + s.best + "</b><small>personal record</small></span>" +
        "<span><b>" + s.streak + "</b><small>current streak</small></span></div>";
    }
    if (o && o.lbOver) o.lbOver.innerHTML = "";
    if (o && o.title) o.title.textContent = set.right === set.total ? "Perfect set!" : "Set done!";
    if (o && o.classBoard) classBoard(o.classBoard);
  }
  // the class board of best streaks; your best is posted automatically (with your saved name) when it improves
  function list(top, me){
    if (!top) return "<p class=\"lb-note\">Couldn’t reach the class leaderboard right now.</p>";
    if (!top.length) return "<p class=\"lb-note\">No class streaks yet.</p>";
    return "<ol>" + top.slice(0, 5).map(function(r){
      var mine = me && String(r.name).toLowerCase().replace(/\s+/g, " ").trim() === me;
      return "<li" + (mine ? " class=\"me\"" : "") + "><span class=\"lb-n\">" + esc(r.name) + "</span><span class=\"lb-s\">" + r.score + " <small>in a row</small></span></li>";
    }).join("") + "</ol>";
  }
  function meKey(){ return name().toLowerCase().replace(/\s+/g, " ").trim(); }
  function classBoard(box){
    if (!URL()){ box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = "<h3>Class longest streaks</h3><div class=\"cb-msg\"></div><div class=\"cb-list\"><p class=\"lb-note\">Loading…</p></div>";
    var s = load(), msg = box.querySelector(".cb-msg"), lst = box.querySelector(".cb-list"), n = name().trim();
    function top(){ return call({action: "top", sheet: cfg.sheet, game: cfg.game, setting: setting()}).then(function(d){ lst.innerHTML = list(d && d.ok ? d.top : null, meKey()); }, function(){ lst.innerHTML = list(null); }); }
    if (s.best > (s.posted || 0) && n){
      var b = Math.min(CAP, s.best);
      call({action: "add", sheet: cfg.sheet, game: cfg.game, setting: setting(), name: n, score: b, right: b, wrong: 0})
        .then(function(d){
          if (d && d.ok){ s.posted = s.best; save(s); msg.className = "cb-msg okm"; msg.textContent = "New longest streak posted as " + n + (d.rank > 0 ? ". You’re #" + d.rank + "." : "."); lst.innerHTML = list(d.top, meKey()); }
          else { msg.className = "cb-msg err"; msg.textContent = (d && d.error) || "Your streak couldn’t be posted."; top(); }
        }, function(){ top(); });
    } else {
      if (s.best > (s.posted || 0) && !n){ msg.className = "cb-msg"; msg.textContent = "Save your name on the bridge games page to post your longest streak."; }
      top();
    }
  }
  // the page draws its start screen once before Quiz.init, when there is no game to ask about yet; and when requests
  // overlap (a quick change of mode), only the newest one may touch the board
  var boardReq = 0;
  function startBoard(box){
    if (!box || !cfg.game) return;
    var mine = ++boardReq;
    if (!URL()){ box.hidden = true; return; }
    call({action: "top", sheet: cfg.sheet, game: cfg.game, setting: setting()}).then(function(d){
      if (mine !== boardReq) return;
      if (!d || !d.ok || !d.top){ box.hidden = true; return; }
      box.hidden = false; box.innerHTML = "<h3>Class longest streaks</h3>" + list(d.top, meKey());
    }, function(){ if (mine === boardReq) box.hidden = true; });
  }
  function renderMine(box){
    if (!box) return;
    var s = load();
    box.innerHTML = s.best ? "<h3>Your personal record on this device</h3><div class=\"qz-sum\"><span><b>" + s.best + "</b><small>in a row</small></span></div>"
      : "<p class=\"lb-note\">Sets of 10. After a miss you’ll see the right answer and why. Your longest streak is saved on this device.</p>";
    paint();
  }

  // ----- legal bids: a bid must be higher than the last one in the auction shown with the problem;
  // a double needs the last bid to be an opponent's (East or West, and not already doubled) -----
  var lastFor = null, last = null;
  function lastBid(html){
    if (html === lastFor) return last;
    lastFor = html; last = null;
    var d = document.createElement("div"); d.innerHTML = String(html || "");
    var a = d.querySelector(".rb-auction, .auction"); if (!a) return last;
    var heads = Array.from(a.querySelectorAll("span")).filter(function(s){ return s.parentNode === a; }).map(function(s){ return s.textContent.trim(); });
    Array.from(a.querySelectorAll("b")).forEach(function(b, i){
      var m = b.textContent.replace(/\uFE0E/g, "").trim().match(/^([1-7])(♣|♦|♥|♠|NT)$/);
      if (m) last = {val: value(m[0]), opp: /^(East|West)$/.test(heads.length ? heads[i % 4] : (b.parentNode.querySelector("span") || b).textContent.trim())};
    });
    return last;
  }
  function value(b){ return +b.charAt(0) * 5 + ["♣", "♦", "♥", "♠", "NT"].indexOf(b.slice(1)); }
  function legal(html, b){
    if (b === "Pass") return true;
    var l = lastBid(html);
    if (b === "X") return !!(l && l.opp);
    return !l || value(b) > l.val;
  }

  window.Quiz = {
    parts: parts,
    legal: legal,
    init: function(o){
      cfg.game = o.game; if (o.mode) cfg.mode = o.mode; if (o.sheet) cfg.sheet = o.sheet;
      // no more race or survival choice: every game is sets of 10
      document.querySelectorAll('.seg-btns[data-setting="fmt"]').forEach(function(g){ var seg = g.closest(".seg"); if (seg) seg.hidden = true; });
      paint();
    },
    newSet: function(){ set = {right: 0, total: 0}; paint(); },
    answered: function(ok, info){
      var s = load(), before = s.streak;
      // most questions are worth 1; a two-part question (info.worth 2) adds 2, and info.got says how many parts were right
      var worth = info && info.worth || 1;
      set.total += worth; set.right += ok ? worth : info && info.got || 0;
      // streaks stop at 50 (the set ends there too)
      if (ok){ s.streak = Math.min(CAP, s.streak + worth); if (s.streak > s.best) s.best = s.streak; }
      else s.streak = 0;
      // the streak just reached, for the sounds; a jump of 2 that passes a multiple of 5 (24 to 26) counts as reaching it
      var five = 5 * Math.floor(s.streak / 5);
      reached = s.streak <= before ? 0 : five > before ? five : s.streak; lost = ok ? 0 : before; near = !!(info && (info.near || info.tip));
      save(s); paint();
      if (info && (!ok || info.tip)) review(info);
    },
    reviewing: function(){ return !!open; },
    // for the sounds: the streak the last answer just reached (0 if it didn't go up), and the streak the last miss ended
    reached: function(){ return reached; },
    lost: function(){ return lost; },
    // true when the last answer was close: part credit, or right with a better bid available
    near: function(){ return near; },
    capped: function(){ return load().streak >= CAP; },
    endSet: endSet, startBoard: startBoard, renderMine: renderMine, refresh: paint
  };
})();
