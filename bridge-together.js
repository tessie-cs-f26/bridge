// Bid with a Partner: two devices, one auction. The player who starts the table (South) runs the game and sends the other
// player (North) only what they may see. Cards are 0-51: suit = c / 13 (0 spades, 1 hearts, 2 diamonds, 3 clubs), rank = c % 13 (0 ace ... 12 two).
var Core = (function(){
  "use strict";
  var LAYOUTS = 25, SEATS = "NESW", RANK = "AKQJT98765432", STR = "CDHSN";       // strains from low to high
  function shuffle(a){ for (var i = a.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function hcp(h){ return h.reduce(function(n, c){ return n + Math.max(0, 4 - c % 13); }, 0); }
  function sort(h){ return h.slice().sort(function(a, b){ return a - b; }); }
  function suits(h){ return [0, 1, 2, 3].map(function(s){ return sort(h).filter(function(c){ return Math.floor(c / 13) === s; }); }); }
  // Split the opponents' 26 cards: no 7-card suit, then keep those shapes and move the cards within each suit until the HCP are within 2
  function splitEW(cards){
    for (var k = 0; k < 400; k++){
      var c = shuffle(cards.slice()), e = suits(c.slice(0, 13)).map(function(x){ return x.length; }), all = suits(c);
      if (e.some(function(n, s){ return n > 6 || all[s].length - n > 6; })) continue;
      for (var j = 0; j < 60; j++){
        var E = [], W = [];
        all.forEach(function(x, s){ var y = shuffle(x.slice()); E = E.concat(y.slice(0, e[s])); W = W.concat(y.slice(e[s])); });
        if (Math.abs(hcp(E) - hcp(W)) <= 2) return {E: sort(E), W: sort(W)};
      }
    }
    return null;
  }
  // hands for N and S, plus LAYOUTS ways to deal the other cards (the first is the real one)
  function deal(n){
    for (;;){
      var d = []; for (var i = 0; i < 52; i++) d.push(i); shuffle(d);
      var N = sort(d.slice(0, 13)), S = sort(d.slice(13, 26)), rest = d.slice(26);
      if (hcp(N) + hcp(S) < 22) continue;
      var ew = []; for (var k = 0; k < (n || LAYOUTS); k++){ var x = splitEW(rest); if (!x) break; ew.push(x); }
      if (ew.length === (n || LAYOUTS)) return {N: N, S: S, ew: ew};
    }
  }
  // competitive mode: any deal where our side has at least 17 HCP. The opponents keep the cards they were dealt
  function dealComp(){
    for (;;){
      var d = []; for (var i = 0; i < 52; i++) d.push(i); shuffle(d);
      var o = {N: sort(d.slice(0, 13)), S: sort(d.slice(13, 26)), ew: [{E: sort(d.slice(26, 39)), W: sort(d.slice(39))}]};
      if (hcp(o.N) + hcp(o.S) >= 17) return o;
    }
  }
  function pbn(d, k){ return "N:" + [d.N, d.ew[k].E, d.S, d.ew[k].W].map(function(h){ return suits(h).map(function(x){ return x.map(function(c){ return RANK[c % 13]; }).join(""); }).join("."); }).join(" "); }

  // calls: "P" or level + strain letter, like "3N"
  function val(b){ return b === "P" ? -1 : (b.charCodeAt(0) - 49) * 5 + STR.indexOf(b.charAt(1)); }
  function valid(b){ return b === "P" || /^[1-7][CDHSN]$/.test(b); }
  function other(s){ return s === "N" ? "S" : "N"; }
  function last(a){ for (var i = a.length - 1; i >= 0; i--) if (a[i] !== "P") return a[i]; return null; }
  function legal(a, b){ return valid(b) && !done(a) && (b === "P" || !last(a) || val(b) > val(last(a))); }
  // over when someone passes, except that a pass by the dealer gives partner a chance to open
  function done(a){ return a.length > 1 && a[a.length - 1] === "P"; }
  function turn(dealer, a){ return done(a) ? null : a.length % 2 ? other(dealer) : dealer; }
  // where a seat's last call is in the auction, or -1
  // deal n (from 1): the vulnerability goes None, N/S, E/W, Both. The players take turns dealing, and the turns swap every four deals,
  // so each player deals at every vulnerability
  var VULS = [[false, false], [true, false], [false, true], [true, true]];
  function setup(n, first){ var i = n - 1; return {vul: VULS[i % 4], dealer: (i + Math.floor(i / 4)) % 2 ? other(first) : first}; }
  function lastBy(dealer, a, seat){ for (var i = a.length - 1; i >= 0; i--) if ((i % 2 ? other(dealer) : dealer) === seat) return i; return -1; }
  // two players with one name become Name-N and Name-S
  function labels(n){ return n.N && n.S && n.N.toLowerCase() === n.S.toLowerCase() ? {N: n.N + "-N", S: n.S + "-S"} : {N: n.N, S: n.S}; }
  function contract(dealer, a){
    var b = last(a); if (!b) return null;
    for (var k = 0; k < a.length; k++) if (a[k] !== "P" && a[k].charAt(1) === b.charAt(1)) break;     // declarer is the partner who named the strain first
    return {level: +b.charAt(0), strain: b.charAt(1), by: k % 2 ? other(dealer) : dealer};
  }

  function points(level, strain, tricks, vul){
    var over = tricks - 6 - level;
    if (over < 0) return over * (vul ? 100 : 50);
    var each = strain === "C" || strain === "D" ? 20 : 30, base = level * each + (strain === "N" ? 10 : 0);
    return base + over * each + (base >= 100 ? (vul ? 500 : 300) : 50) + (level === 6 ? (vul ? 750 : 500) : level === 7 ? (vul ? 1500 : 1000) : 0);
  }
  // the same with a double (dbl 1) or a redouble (2)
  function pointsX(level, strain, tricks, vul, dbl){
    if (!dbl) return points(level, strain, tricks, vul);
    var o = tricks - 6 - level, d = -o;
    if (o < 0) return -dbl * (vul ? 200 + 300 * (d - 1) : d === 1 ? 100 : d === 2 ? 300 : 500 + 300 * (d - 3));
    var base = (level * (strain === "C" || strain === "D" ? 20 : 30) + (strain === "N" ? 10 : 0)) * 2 * dbl;
    return base + (base >= 100 ? (vul ? 500 : 300) : 50) + 50 * dbl + o * 100 * dbl * (vul ? 2 : 1) + (level === 6 ? (vul ? 750 : 500) : level === 7 ? (vul ? 1500 : 1000) : 0);
  }
  // competitive mode: the final contract can be either side's. tricks[k] is declarer's tricks on layout k (the first is the real deal). Scores are ours
  function judgeComp(c, tricks, vul, d, full){
    var we = !c || c.by === "N" || c.by === "S", e = {N: d.ew[0].E, S: d.ew[0].W}, exp, n = hcp(d.N) + hcp(d.S);
    if (n >= 20) exp = par(d, vul[0]); else { exp = par(e, vul[1]); exp.pts = -exp.pts; }        // below 20 HCP, expect what the table gives them
    var pts = c ? tricks.map(function(t){ return (we ? 1 : -1) * pointsX(c.level, c.strain, t, vul[we ? 0 : 1], c.dbl); }) : [0];
    return {comp: true, par: exp, n: pts.length, full: full, mine: {c: c, avg: mean(pts), real: pts[0], tricks: c ? mean(tricks) : 0, first: c ? tricks[0] : 0, makes: c ? tricks.filter(function(t){ return t >= c.level + 6; }).length : 0,
      imps: mean(pts.map(function(p){ return imps(p - exp.pts); }))}};
  }
  function setupComp(n){ var i = n - 1; return {vul: VULS[i % 4], dealer: "NESW".charAt((i + Math.floor(i / 4)) % 4)}; }
  var IMP = [20, 50, 90, 130, 170, 220, 270, 320, 370, 430, 500, 600, 750, 900, 1100, 1300, 1500, 1750, 2000, 2250, 2500, 3000, 3500, 4000];
  function imps(d){ var a = Math.abs(d), n = 0; while (n < IMP.length && a >= IMP[n]) n++; return d < 0 ? -n : n; }
  // The compensation table: the score a side should expect. A row for each HCP from 20 to 33, not vulnerable then vulnerable for
  // an 8, 9 and 10+ card major fit, the same for a minor fit, then no fit. Past 33, add 100 or 150 a point
  var TABLE = [
    [30,10,90,70,120,120,-20,-40,-40,-60,-60,-70,20,-10],
    [60,30,140,130,160,240,30,0,20,-10,40,40,40,20],
    [100,100,170,200,230,310,60,50,60,70,70,100,60,50],
    [140,180,260,330,280,380,80,80,90,110,160,260,90,80],
    [190,310,330,450,370,510,160,180,170,200,260,320,160,150],
    [270,410,390,550,400,570,190,270,260,400,320,450,220,290],
    [350,500,430,630,440,640,320,440,340,500,420,560,310,480],
    [400,580,470,690,510,730,360,490,410,590,480,680,390,580],
    [420,630,540,750,640,920,390,580,470,680,590,870,420,600],
    [450,660,600,860,720,1050,420,640,530,770,670,1000,440,630],
    [550,770,730,1050,920,1320,490,740,670,990,850,1250,470,660],
    [620,900,890,1280,1020,1470,560,840,820,1210,950,1400,510,710],
    [770,1120,970,1400,1070,1550,710,1060,900,1330,1000,1480,640,900],
    [910,1310,1010,1460,1110,1610,840,1240,940,1390,1040,1540,820,1170]];
  function par(d, vul){
    var p = hcp(d.N) + hcp(d.S), n = suits(d.N), s = suits(d.S), len = [0, 1, 2, 3].map(function(i){ return n[i].length + s[i].length; }), row = TABLE[Math.max(0, Math.min(13, p - 20))], v = vul ? 1 : 0, best = null;
    [[Math.max(len[0], len[1]), 0, "major"], [Math.max(len[2], len[3]), 6, "minor"]].forEach(function(f){      // with both kinds of fit, the one that expects more
      if (f[0] < 8) return;
      var x = row[f[1] + 2 * (Math.min(f[0], 10) - 8) + v]; if (!best || x > best.pts) best = {pts: x, len: f[0], kind: f[2]};
    });
    best = best || {pts: row[12 + v], len: 0, kind: ""};
    best.pts += Math.max(0, p - 33) * (vul ? 150 : 100); best.hcp = p; best.vul = !!vul;
    return best;
  }
  function mean(a){ return a.reduce(function(x, y){ return x + y; }, 0) / a.length; }
  // tables: one per layout, t[strain S H D C N][seat N E S W]
  // d: the deal. Nobody stops at the 1-level with a fit in real play, so a suit with 8+ cards between the hands is compared at 2 or higher,
  // as long as both partners have 5+ HCP
  function judge(c, tables, vul, d){
    var sN = suits(d.N), sS = suits(d.S), both5 = hcp(d.N) >= 5 && hcp(d.S) >= 5;
    function tooLow(x){ var i = "SHDC".indexOf(x.strain); return x.level === 1 && i >= 0 && both5 && sN[i].length + sS[i].length >= 8; }
    function row(x){
      if (!x) return {c: null, pts: tables.map(function(){ return 0; }), avg: 0, makes: 0, tricks: 0};
      var tr = tables.map(function(t){ return t["SHDCN".indexOf(x.strain)][SEATS.indexOf(x.by)]; }), pts = tr.map(function(n){ return points(x.level, x.strain, n, vul); });
      return {c: x, pts: pts, avg: mean(pts), tricks: mean(tr), first: tr[0], makes: tr.filter(function(n){ return n >= x.level + 6; }).length};
    }
    var mine = row(c), best = mine, gain = 0;
    [null].concat([1, 2, 3, 4, 5, 6, 7].reduce(function(l, lv){ STR.split("").forEach(function(s){ ["N", "S"].forEach(function(by){ l.push({level: lv, strain: s, by: by}); }); }); return l; }, [])).forEach(function(x){
      if (x && tooLow(x)) return;
      var r = row(x), g = mean(r.pts.map(function(p, i){ return imps(p - mine.pts[i]); }));
      if (g > gain + 1e-9 || (best !== mine && g > gain - 1e-9 && r.avg > best.avg + 1e-9)){ gain = g; best = r; }   // equal IMPs: the higher average score, then the lower bid
    });
    var exp = par(d, vul);
    // each layout's score against the table, in IMPs, then the average
    [mine, best].forEach(function(r){ r.real = r.pts[0]; r.imps = mean(r.pts.map(function(p){ return imps(p - exp.pts); })); });
    // when even the best contract falls short of the table, it becomes the comparison, layout by layout: finding it is worth exactly 0
    if (best.imps < 0 && mine.imps < 0){ mine.imps = -gain; best.imps = 0; exp.pts = best.avg; exp.best = true; }
    function out(r){ return {c: r.c, avg: r.avg, tricks: r.tricks, first: r.first, makes: r.makes, real: r.real, imps: r.imps}; }
    return {mine: out(mine), best: out(best), lost: gain, par: exp, n: tables.length,
      tricks: STR.split("").map(function(s){ var i = "SHDCN".indexOf(s); return {s: s, N: mean(tables.map(function(t){ return t[i][0]; })), S: mean(tables.map(function(t){ return t[i][2]; }))}; })};
  }
  return {dealComp: dealComp, pointsX: pointsX, judgeComp: judgeComp, setupComp: setupComp, shuffle: shuffle, sort: sort, setup: setup, par: par, TABLE: TABLE, lastBy: lastBy, labels: labels, LAYOUTS: LAYOUTS, deal: deal, splitEW: splitEW, pbn: pbn, hcp: hcp, suits: suits, legal: legal, done: done, turn: turn, contract: contract, points: points, imps: imps, judge: judge, other: other, val: val, last: last, STR: STR};
})();
if (typeof module !== "undefined") module.exports = Core;

if (typeof document !== "undefined") (function(){
  "use strict";
  var $ = function(id){ return document.getElementById(id); };
  var PRE = "tessie-bridge-pair-", KEY = "bridge-together";
  var role = "", code = "", myName = "", client = "", peer = null, conn = null, G = null, view = null, level = 0, workers = [], tables = [], solved = 0, lastSeen = 0, joinedOnce = false, retry = 0, matchLen = 12, matchComp = false, calcAt = 0, holdT = 0, HOLD = 4000;
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;"}[c]; }); }
  function clean(s){ return String(s || "").replace(/\s+/g, " ").trim().slice(0, 20); }
  function rnd(n){ return Math.floor(Math.random() * n); }
  function say(t, bad){ $("msg").textContent = t; $("msg").className = "msg" + (bad ? " bad" : ""); }
  function show(id){ ["login", "waiting", "game"].forEach(function(x){ $(x).hidden = x !== id; }); }
  function peerOpts(){ return Object.assign({debug: 0}, window.PAIR_PEER || {}); }

  // ----- the auction in either mode. o is the game or a view of it; in competitive mode the auction holds all four players' calls -----
  function turnOf(o){ return !o.comp ? Core.turn(o.dealer, o.auction) : Robots.over(o.auction) ? null : Robots.seatAt(o.dealer, o.auction.length); }
  function overOf(o){ return o.comp ? Robots.over(o.auction) : Core.done(o.auction); }
  function okCall(o, b){ return o.comp ? Robots.legal(o.dealer, o.auction, b) : Core.legal(o.auction, b); }
  function finalOf(o){ return o.comp ? Robots.contract(o.dealer, o.auction) : Core.contract(o.dealer, o.auction); }
  function whoCalled(o, i){ return o.comp ? Robots.seatAt(o.dealer, i) : i % 2 ? Core.other(o.dealer) : o.dealer; }
  function lastOf(o, seat){ for (var i = o.auction.length - 1; i >= 0; i--) if (whoCalled(o, i) === seat) return i; return -1; }
  function mateAfter(o, i){ var m = Core.other(whoCalled(o, i)); return lastOf(o, m) > i; }

  // ----- remember the table in this tab, so a refresh comes back to it -----
  function store(){ try { sessionStorage.setItem(KEY, JSON.stringify({role: role, code: code, name: myName, client: client, G: role === "host" ? G : null, tables: role === "host" ? tables : null})); } catch(e){} }
  function forget(){ try { sessionStorage.removeItem(KEY); } catch(e){} }

  // ----- the host runs the game -----
  function newGame(){ return {names: {S: myName, N: ""}, on: false, guest: "", n: 0, phase: "wait", comp: matchComp, len: matchLen, log: [], first: Math.random() < 0.5 ? "N" : "S", dealer: "N", auction: [], ready: {}, totals: {hands: 0, imps: 0, best: 0}}; }
  // a match is exactly 12 or 24 deals
  function newMatch(len){ G.len = len === 24 ? 24 : 12; G.n = 0; G.log = []; G.solo = G.names.N.toLowerCase() === G.names.S.toLowerCase() || G.sameDevice; G.totals = {hands: 0, imps: 0, best: 0}; G.first = Math.random() < 0.5 ? "N" : "S"; nextHand(); }
  function nextHand(){
    var d = Core.deal();
    if (!G.n) G.posted = null;
    if (!G.n) G.mid = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    G.n++; if (G.comp) d = Core.dealComp(); var s = G.comp ? Core.setupComp(G.n) : Core.setup(G.n, G.first); G.metas = []; G.dealer = s.dealer; G.vul = s.vul; G.deal = d; G.auction = []; G.ask = null; G.ready = {}; G.result = null; G.noScore = ""; G.phase = "bid";
    solve(); robots(); push();
  }
  function solve(){
    if (G.comp){ stopSolvers(); tables = []; solved = 0; if (G.phase === "calc") solveComp(); return; }
    stopSolvers(); tables = []; solved = 0; var id = G.n * 1000 + rnd(1000), all = G.deal.ew.map(function(x, k){ return Core.pbn(G.deal, k); });
    // several solvers side by side, leaving one processor core for the page; solver w takes layouts w, w + n, w + 2n...
    var small = window.matchMedia && matchMedia("(pointer: coarse)").matches;                       // phones and tablets have less memory
    var n = Math.max(1, Math.min(small ? 4 : 8, (navigator.hardwareConcurrency || 2) - 1));
    function fail(){ stopSolvers(); if (!G || G.phase === "over") return; if (!tables[0]) G.noScore = "The double dummy solver couldn’t run on " + Core.labels(G.names).S + "’s device."; tryFinish(); }
    try {
      for (var w = 0; w < n; w++) (function(w){
        var k = new Worker("dds-worker.js?v=3"); workers.push(k);
        k.onerror = fail;
        k.onmessage = function(e){
          if (e.data.id !== id || !G) return;
          if (e.data.error){ fail(); return; }
          tables[w + e.data.i * n] = e.data.t; solved++;
          if (G.phase === "calc"){ tryFinish(); if (G.phase === "calc" && solved % 5 === 0) push(); }
        };
        k.postMessage({id: id, deals: all.filter(function(x, i){ return i % n === w; })});
      })(w);
    } catch(e){ fail(); }
  }
  // East and West call until it's a player's turn
  function robots(){
    while (G.comp && !overOf(G)){
      var s = turnOf(G); if (s === "N" || s === "S") break;
      var r = Robots.bot(G.deal.ew[0][s], G.dealer, G.auction, G.metas, G.vul[1], G.vul[0]); G.auction.push(r.c); G.metas.push(r);
    }
  }
  // Competitive mode can only be solved once the bidding is over. First find other East-West hands that would have made exactly the same calls,
  // then solve the final contract on each, and every contract on the real deal
  var sampling = 0;
  function solveComp(){
    var my = ++sampling, c = finalOf(G), d = G.deal, rest = d.ew[0].E.concat(d.ew[0].W), end = Date.now() + 2500; d.ew = d.ew.slice(0, 1);
    var bots = G.auction.map(function(x, i){ return i; }).filter(function(i){ return /[EW]/.test(whoCalled(G, i)); }), hist = bots.map(function(i){ return G.auction.slice(0, i); });
    (function some(){
      if (my !== sampling || !G || G.phase !== "calc") return;
      var stop = Date.now() + 40;
      while (c && d.ew.length < Core.LAYOUTS && Date.now() < stop){
        Core.shuffle(rest); var x = {E: Core.sort(rest.slice(0, 13)), W: Core.sort(rest.slice(13))};
        if (bots.every(function(i, k){ return Robots.bot(x[whoCalled(G, i)], G.dealer, hist[k], G.metas, G.vul[1], G.vul[0]).c === G.auction[i]; })) d.ew.push(x);
      }
      if (c && d.ew.length < Core.LAYOUTS && Date.now() < end){ setTimeout(some, 0); return; }
      G.want = c ? d.ew.length : 1; tables = []; solved = 0;
      var id = G.n * 1000 + rnd(1000), one = c ? [["SHDCN".indexOf(c.strain), "NESW".indexOf(c.by)]] : [], k;
      function fail(){ stopSolvers(); if (!G || G.phase !== "calc") return; if (!tables[0]) G.noScore = "The double dummy solver couldn’t run on " + Core.labels(G.names).S + "’s device."; tryFinish(); }
      try { k = new Worker("dds-worker.js?v=3"); } catch(e){ fail(); return; }
      workers = [k]; k.onerror = fail;
      k.onmessage = function(e){ if (e.data.id !== id || !G || my !== sampling) return; if (e.data.error){ fail(); return; } tables[e.data.i] = e.data.t; solved++; tryFinish(); if (G.phase === "calc" && solved % 5 === 0) push(); };
      k.postMessage({id: id, deals: d.ew.map(function(y, n){ return Core.pbn(d, n); }), want: d.ew.map(function(y, n){ return n ? one : "all"; })});
      push();
    })();
  }
  function stopSolvers(){ sampling++; workers.forEach(function(w){ w.terminate(); }); workers = []; }
  function hostCall(seat, b, n, len){
    if (!G || G.phase !== "bid" || n !== G.n || len !== G.auction.length || !G.on || turnOf(G) !== seat || !okCall(G, b)) return;
    G.auction.push(b); G.metas.push(null); G.ask = null; robots();
    if (overOf(G)){ G.phase = "calc"; calcAt = Date.now(); if (G.comp) solve(); tryFinish(); }
    push();
  }
  // the hands stay hidden for a few seconds after the last pass, so that pass can still be undone
  function tryFinish(){
    if (!G || G.phase !== "calc") return;
    var t = Date.now() - calcAt;
    if (t < HOLD){ clearTimeout(holdT); holdT = setTimeout(tryFinish, HOLD - t + 20); return; }
    // on a slow device, settle for 10 or more after 12 seconds, or for whatever there is after 40. The real deal is always included
    if (solved >= (G.comp ? G.want || 99 : Core.LAYOUTS) || G.noScore || (!workers.length && !G.comp) || (tables[0] && ((t > 12000 && solved >= 10) || t > 40000))){ finish(); return; }
    clearTimeout(holdT); holdT = setTimeout(tryFinish, 1000);
  }
  // take back your last call: at once if partner hasn't called since, otherwise partner has to agree
  function hostUndo(seat, n, len){
    if (!G || !G.on || n !== G.n || len !== G.auction.length || (G.phase !== "bid" && G.phase !== "calc")) return;
    var i = lastOf(G, seat); if (i < 0) return;
    if (!mateAfter(G, i)) undoTo(i);
    else if (G.phase === "bid"){ G.ask = {by: seat, to: i}; push(); }
  }
  function undoTo(i){ G.auction = G.auction.slice(0, i); G.metas = G.metas.slice(0, i); if (G.comp){ stopSolvers(); tables = []; solved = 0; G.want = 0; } G.ask = null; G.phase = "bid"; push(); }
  function hostAnswer(seat, ok, n, len){
    if (!G || !G.ask || n !== G.n || len !== G.auction.length || !G.on) return;
    if (seat === G.ask.by){ if (!ok){ G.ask = null; push(); } return; }      // whoever asked can only cancel
    if (ok) undoTo(G.ask.to); else { G.ask = null; push(); }
  }
  function finish(){
    G.ask = null;
    if (tables[0]){ var fc = finalOf(G), ti = fc ? "SHDCN".indexOf(fc.strain) : 0, si = fc ? "NESW".indexOf(fc.by) : 0;
      G.result = G.comp ? Core.judgeComp(fc, tables.filter(Boolean).map(function(t){ return t[ti][si]; }), G.vul, G.deal, tables[0]) : Core.judge(fc, tables.filter(Boolean), G.vul[0], G.deal); G.noScore = "";
      G.totals.hands++; G.totals.imps += G.result.mine.imps; if (G.result.lost < 0.05) G.totals.best++; }
    var R = G.result; G.log.push({n: G.n, vul: G.vul, c: finalOf(G), imps: R ? R.mine.imps : null, best: !!R && R.lost < 0.05});
    G.phase = "over"; stopSolvers();
    push();
  }
  function hostReady(seat, n){
    if (!G || G.phase !== "over" || n !== G.n || !G.on) return;
    G.ready[seat] = true;
    if (G.ready.N && G.ready.S){ if (G.n >= G.len){ G.phase = "final"; push(); } else nextHand(); } else push();
  }
  // what one seat may see: the other hands only once the bidding is over
  function viewFor(seat){
    var v = {t: "view", seat: seat, ask: G.ask || null, names: Core.labels(G.names), on: G.on, n: G.n, phase: G.phase, dealer: G.dealer, vul: G.vul, auction: G.auction, comp: !!G.comp, says: G.comp ? G.metas.map(function(m){ return m && m.m || ""; }) : null, want: G.want || 0, ready: G.ready, totals: G.totals, len: G.len, log: G.phase === "final" ? G.log : null, mid: G.mid, solo: !!G.solo, posted: G.posted || "", progress: solved};
    if (G.deal){ v.hand = G.deal[seat]; if (G.phase === "over") v.hands = {N: G.deal.N, S: G.deal.S, E: G.deal.ew[0].E, W: G.deal.ew[0].W}; }
    v.result = G.result; v.noScore = G.noScore || "";
    return v;
  }
  function send(o){ if (conn && conn.open){ try { conn.send(o); } catch(e){} } }
  function push(){ store(); send(viewFor("N")); view = viewFor("S"); render(); }

  // Some networks (a phone on cell data, some routers) won't let two devices reach each other directly. Then the moves
  // go through a public message service (MQTT), encrypted with a key made from the table code.
  var LINES = window.PAIR_LINES || ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
  var relays = {}, lines = [], sess = 0, lineAt = 0, needRelay = false, forceRelay = /[?&]relay=1\b/.test(location.search), secrets = {};
  function secret(code){                                             // the topic to meet on, and the key
    return secrets[code] || (secrets[code] = crypto.subtle.importKey("raw", new TextEncoder().encode(PRE + code), "PBKDF2", false, ["deriveBits"]).then(function(k){
      return crypto.subtle.deriveBits({name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode("tessie-bridge"), iterations: 200000}, k, 512);
    }).then(function(b){
      var topic = "tessie-bridge/" + Array.from(new Uint8Array(b, 0, 16)).map(function(x){ return (x + 256).toString(16).slice(1); }).join("");
      return crypto.subtle.importKey("raw", b.slice(32), "AES-GCM", false, ["encrypt", "decrypt"]).then(function(key){ return {topic: topic, key: key}; });
    }));
  }
  // one connection to the message service: listens on one topic, reconnects by itself, keeps messages in order
  function Line(url, sec, topic, up, got){
    var ws = null, buf = new Uint8Array(0), ready = false, dead = false, heard = 0, out = Promise.resolve(), inn = Promise.resolve(), te = new TextEncoder();
    function str(s){ var b = te.encode(s); return [b.length >> 8, b.length & 255].concat(Array.from(b)); }
    function packet(head, parts){
      var n = parts.reduce(function(a, p){ return a + p.length; }, 0), h = [head], m = n;
      do { var x = m % 128; m = Math.floor(m / 128); h.push(m ? x | 128 : x); } while (m);
      var b = new Uint8Array(h.length + n), at = h.length; b.set(h); parts.forEach(function(p){ b.set(p, at); at += p.length; });
      if (ws && ws.readyState === 1) ws.send(b);
    }
    function handle(kind, b){
      if (kind === 2){ if (b[1]) ws.close(); else packet(0x82, [[0, 1], str(topic), [0]]); }
      else if (kind === 9){ ready = true; up(); }
      else if (kind === 3){
        var n = 2 + (b[0] << 8 | b[1]), body = b.slice(n);
        inn = inn.then(function(){ return crypto.subtle.decrypt({name: "AES-GCM", iv: body.slice(0, 12)}, sec.key, body.slice(12)); })
          .then(function(d){ if (!dead) got(JSON.parse(new TextDecoder().decode(d))); }).catch(function(){});   // anything that isn't ours is ignored
      }
    }
    function open(){
      if (dead) return;
      buf = new Uint8Array(0); heard = Date.now();
      try { ws = new WebSocket(url, "mqtt"); } catch(e){ return; }
      var w = ws; w.binaryType = "arraybuffer";
      w.onopen = function(){ packet(0x10, [str("MQTT"), [4, 2, 0, 40], str("tb" + Math.random().toString(36).slice(2, 14))]); };
      w.onmessage = function(e){
        if (w !== ws || dead) return;
        heard = Date.now();
        var d = new Uint8Array(e.data), b = new Uint8Array(buf.length + d.length); b.set(buf); b.set(d, buf.length); buf = b;
        for (;;){
          var len = 0, mul = 1, i = 1;
          for (;; i++){ if (i >= buf.length) return; len += (buf[i] & 127) * mul; mul *= 128; if (!(buf[i] & 128)) break; }
          if (buf.length < i + 1 + len) return;
          var kind = buf[0] >> 4, body = buf.slice(i + 1, i + 1 + len); buf = buf.slice(i + 1 + len);
          handle(kind, body);
        }
      };
      w.onclose = function(){ if (w === ws){ ready = false; if (!dead) setTimeout(function(){ if (!ws || ws.readyState > 1) open(); }, 2000); } };
    }
    var beat = setInterval(function(){ if (ready) packet(0xC0, []); if (ws && ws.readyState < 2 && Date.now() - heard > 45000) ws.close(); }, 15000);
    open();
    return {
      up: function(){ return ready; },
      wake: function(){ if (dead) return; var w = ws; ws = null; ready = false; if (w) try { w.close(); } catch(e){} open(); },
      send: function(to, o){
        var iv = crypto.getRandomValues(new Uint8Array(12)), text = te.encode(JSON.stringify(o));
        out = out.then(function(){ return crypto.subtle.encrypt({name: "AES-GCM", iv: iv}, sec.key, text); }).then(function(d){ if (ready) packet(0x30, [str(to), iv, new Uint8Array(d)]); }).catch(function(){});
      },
      close: function(){ dead = true; clearInterval(beat); out.then(function(){ if (ws) ws.close(); }); }
    };
  }
  function closeLines(){ sess++; lines.forEach(function(l){ l.close(); }); lines = []; relays = {}; }
  // a stand-in for a PeerJS connection
  function Relay(cid, post){
    var on = {}, r = {open: true, relay: true, heard: false,
      on: function(ev, f){ on[ev] = f; }, emit: function(ev, x){ if (on[ev]) on[ev](x); },
      send: function(o){ if (r.open) post({cid: cid, d: o}); },
      close: function(){ if (!r.open) return; r.send({t: "end"}); r.open = false; delete relays[cid]; r.emit("close"); }};
    relays[cid] = r; return r;
  }
  function incoming(r, d){ r.heard = true; if (d.t === "end"){ r.open = false; r.emit("close"); } else r.emit("data", d); }
  // the host waits on every service, since the guest is the one who finds out that the direct way is blocked
  function hostLines(){
    closeLines(); var s = sess;
    secret(code).then(function(sec){
      if (s !== sess) return;
      LINES.forEach(function(url){
        var line = Line(url, sec, sec.topic + "/h", function(){ had = true; if (!$("waiting").hidden) $("waitMsg").textContent = WAITING; if (conn && conn.relay && G && G.on) push(); }, function(m){   // a move may have been lost while the line was down
          var cid = String(m.cid), r = relays[cid]; if (!m.d) return;
          if (!r){ if (m.d.t !== "hello" || !/^[a-z0-9]{6,12}$/.test(cid)) return; r = Relay(cid, function(o){ line.send(sec.topic + "/" + cid, o); }); accept(r); }
          if (m.d.t === "end") delete relays[cid];
          incoming(r, m.d);
        });
        lines.push(line);
      });
    }).catch(function(){});
  }
  function viaRelay(){
    needRelay = true; conn = null; if (peer){ var p = peer; peer = null; p.destroy(); }
    closeLines(); var s = sess;
    secret(code).then(function(sec){
      if (s !== sess || role !== "guest") return;
      var cid = (Math.random().toString(36).slice(2) + "000000").slice(0, 10), line, r = Relay(cid, function(o){ line.send(sec.topic + "/h", o); });
      line = Line(LINES[lineAt % LINES.length], sec, sec.topic + "/" + cid, function(){ hello(r); }, function(m){ if (m.d && relays[cid]) incoming(r, m.d); });
      lines.push(line); lastSeen = Date.now(); wire(r);
      setTimeout(function(){ if (conn !== r || r.heard) return;
        if (++lineAt % LINES.length) viaRelay(); else { needRelay = false; guest(true); } }, 6000);   // no answer here: try the other service, then the direct way again
    }).catch(function(){});
  }

  function host(resume){
    role = "host"; keepOn(); show("waiting"); $("bigCode").textContent = code; $("waitMsg").textContent = "Setting up your table…";
    var tries = 0; had = !!resume; hostLines();                        // had: this table has had its code, and the partner may know it, so the code must not change
    (reopen = function open(){
      if (role !== "host" || reopen !== open) return;
      if (peer) peer.destroy();
      downAt = Date.now();
      peer = new Peer(PRE + code, peerOpts());
      peer.on("open", function(){ tries = 0; had = true; $("waitMsg").textContent = WAITING; });
      peer.on("connection", accept);
      peer.on("disconnected", function(){ var p = peer; setTimeout(function(){ if (p === peer && !p.destroyed && p.disconnected) try { p.reconnect(); } catch(e){} }, 1500); });
      peer.on("error", function(e){
        if (e.type === "unavailable-id"){                            // after a refresh, the old connection can hold the code for a while
          peer.destroy();
          if (had) return;                                           // the watchdog below tries again; the message service answers meanwhile
          code = newCode(); $("bigCode").textContent = code; store(); hostLines(); open(); return;
        }
        if (e.type === "browser-incompatible"){ reset("This browser can’t connect two players. Try Chrome or Safari.", true); return; }
        if ($("waiting").hidden) return;
        if (!lines.some(function(l){ return l.up(); })) $("waitMsg").textContent = "Can’t reach the connection service. Check your internet. Trying again…";
        if (peer.destroyed || !peer.open){ peer.destroy(); if (!had && ++tries < 40) setTimeout(function(){ if (peer && peer.destroyed) open(); }, 4000); }
      });
    })();
  }
  function accept(c){
    c.on("data", function(m){
      if (!m || !G) return;
      if (m.t === "hello"){
        if (G.on && G.guest !== m.client && conn && conn.open && Date.now() - lastSeen < 9000){ c.send({t: "full"}); setTimeout(function(){ c.close(); }, 500); return; }
        var old = conn; conn = c; if (old && old !== c) try { old.close(); } catch(e){}
        lastSeen = Date.now(); G.on = true;
        var was = G.names.N, now = clean(m.name) || "Partner";
        G.guest = String(m.client); G.names.N = now;
        // one person playing both seats sees both hands, so that match stays off the high score board
        if (now.toLowerCase() === G.names.S.toLowerCase() || (m.device && m.device === window.TRIVIA_DEVICE)) G.solo = true;
        G.sameDevice = !!m.device && m.device === window.TRIVIA_DEVICE;
        if (G.phase === "wait") nextHand(); else if (was && was.toLowerCase() !== now.toLowerCase()) newMatch(G.len); else push();   // a different partner starts the match over
        return;
      }
      if (c !== conn) return;
      lastSeen = Date.now();
      if (m.t === "call") hostCall("N", String(m.b), m.n, m.len);
      else if (m.t === "ready") hostReady("N", m.n);
      else if (m.t === "undo") hostUndo("N", m.n, m.len);
      else if (m.t === "answer") hostAnswer("N", !!m.ok, m.n, m.len);
      else if (m.t === "ping") send({t: "pong"});
      else if (m.t === "bye") lostGuest();
    });
    c.on("close", function(){ if (c === conn) lostGuest(); });
  }
  function lostGuest(){ if (!G || !G.on) return; G.on = false; conn = null; push(); }

  // ----- the guest shows what the host sends -----
  function guest(still){                                            // still: goes on with the same search
    role = "guest"; keepOn(); if (!still) clearTimeout(retry);
    if (!joinedOnce && !still) retry = setTimeout(function(){ if (role === "guest" && !joinedOnce) reset("Found no answer from table " + code + ". Check the code, that your partner still has the table open, and that you’ve both refreshed the page.", true); }, 60000);
    conn = null;
    if (needRelay || forceRelay){ viaRelay(); return; }
    closeLines(); if (peer) peer.destroy();
    var p = peer = new Peer(peerOpts());
    setTimeout(function(){ if (role === "guest" && p === peer && !(conn && conn.open)) viaRelay(); }, 6500);   // the direct way is blocked
    p.on("open", dial);
    p.on("disconnected", function(){ setTimeout(function(){ if (p === peer && !p.destroyed && p.disconnected) try { p.reconnect(); } catch(e){} }, 1500); });
    p.on("error", function(e){
      if (p !== peer) return;
      if (joinedOnce){ again(); return; }
      // the table may be on a phone that is asleep or showing another app, so keep looking for a while
      if (e.type === "peer-unavailable") { say("Can’t find table " + code + " yet. Still looking… Check the code, and ask your partner to keep the game open on their screen.", true); $("start").disabled = $("join").disabled = false; }
      viaRelay();
    });
  }
  function dial(){
    if (role !== "guest") return;
    var c = peer.connect(PRE + code, {reliable: true, serialization: "json"});
    wire(c);
    c.on("open", function(){ if (c === conn) hello(c); });
  }
  function hello(c){ lastSeen = Date.now(); c.send({t: "hello", name: myName, client: client, device: window.TRIVIA_DEVICE || ""}); }
  function wire(c){
    conn = c;
    c.on("data", function(m){
      if (c !== conn || !m) return;
      lastSeen = Date.now();
      if (m.t === "view"){ if (!joinedOnce){ joinedOnce = true; clearTimeout(retry); store(); } view = m; render(); }
      else if (m.t === "full") reset("Table " + code + " already has two players.", true);
      else if (m.t === "bye") reset((view ? view.names.S : "Your partner") + " closed the table.", false);
    });
    c.on("close", function(){ if (c === conn && role === "guest" && joinedOnce) again(); });
  }
  function again(){ if (role !== "guest") return; if (view){ view.on = false; render(); } clearTimeout(retry); retry = setTimeout(function(){ guest(); }, 2500); }

  // back from another app or a sleeping screen: phones cut the connections meanwhile, often without saying so
  var WAITING = "Waiting for your partner to join…", had = false, hidAt = 0, reopen = null, downAt = 0;
  function awake(){
    var away = hidAt ? Date.now() - hidAt : 0; hidAt = 0; keepOn();
    if (away < 4000 || !role) return;
    if (role === "guest"){ guest(); return; }
    lines.forEach(function(l){ l.wake(); });
    if (reopen && !(conn && conn.open && !conn.relay)) reopen();
  }
  document.addEventListener("visibilitychange", function(){ if (document.hidden) hidAt = Date.now(); else awake(); });
  window.addEventListener("online", function(){ if (role){ hidAt = hidAt || Date.now() - 5000; if (!document.hidden) awake(); } });
  // while a table is open, keep the screen from going to sleep
  var lock = null;
  function keepOn(){
    if (!role || lock || document.hidden || !navigator.wakeLock) return;
    lock = "asking"; navigator.wakeLock.request("screen").then(function(l){ if (!role){ l.release(); lock = null; return; } lock = l; l.addEventListener("release", function(){ if (lock === l) lock = null; }); }).catch(function(){ lock = null; });
  }

  // a quiet line means the other device is gone (asleep, closed or offline)
  var tick = 0;
  setInterval(function(){
    var far = conn && conn.relay; tick++;                            // half as many check-ins through the service
    if (role === "guest" && joinedOnce && conn && conn.open){ if (!far || tick % 2) send({t: "ping"}); if (Date.now() - lastSeen > (far ? 16000 : 10000)) { lastSeen = Date.now(); again(); } }
    if (role === "host" && reopen){ if (peer && peer.open) downAt = Date.now(); else if (Date.now() - downAt > 6000 && !(conn && conn.open && !conn.relay)) reopen(); }
    if (role === "host" && G && G.on && Date.now() - lastSeen > (far ? 18000 : 12000)) lostGuest();
  }, 3000);

  function reset(text, bad){
    role = ""; reopen = null; if (lock && lock.release) lock.release().catch(function(){}); clearTimeout(retry); closeLines(); if (peer) peer.destroy(); peer = conn = null; needRelay = false; G = view = null; tables = []; joinedOnce = false; level = 0;
    stopSolvers();
    forget(); document.title = "Bid with a Partner"; show("login"); say(text || "", bad); board.note = ""; posting = ""; loadBoard(); $("start").disabled = $("join").disabled = false;
  }
  function leave(){ send({t: "bye"}); setTimeout(function(){ reset("", false); }, 150); }

  // ----- drawing -----
  var SUIT = [["♠", "blk"], ["♥\uFE0E", "red"], ["♦\uFE0E", "org"], ["♣", "grn"]];
  function strain(s){ if (s === "N") return "NT"; var x = SUIT["SHDC".indexOf(s)]; return "<span class=\"" + x[1] + "\">" + x[0] + "</span>"; }
  function bid(b){ return b === "P" ? "Pass" : b === "X" ? "Dbl" : b === "XX" ? "Rdbl" : b.charAt(0) + strain(b.charAt(1)); }
  function con(c){ return c ? "<b>" + c.level + strain(c.strain) + (c.dbl === 1 ? " doubled" : c.dbl ? " redoubled" : "") + "</b> by " + esc(c.by === "E" ? "East" : c.by === "W" ? "West" : view.names[c.by]) : "<b>Passed out</b>"; }
  function handHTML(h, who, cls){
    return "<div class=\"hand " + (cls || "") + "\"><div class=\"who\">" + who + "</div>" + Core.suits(h).map(function(x, s){
      return "<div><span class=\"sym " + SUIT[s][1] + "\">" + SUIT[s][0] + "</span>" + (x.map(function(c){ return c % 13 === 4 ? "10" : "AKQJT98765432".charAt(c % 13); }).join(" ") || "—") + "</div>"; }).join("") + "<div class=\"hcpline\">" + Core.hcp(h) + " HCP</div></div>";
  }
  function auctionHTML(v){
    var cols = ["W", "N", "E", "S"], cells = [], start = cols.indexOf(v.dealer), t = turnOf(v), names = {W: "West", E: "East", N: v.names.N, S: v.names.S};
    for (var i = 0; i < start; i++) cells.push("<td></td>");
    v.auction.forEach(function(b, i){ if (v.comp){ cells.push("<td" + (b === "P" ? " class=\"opp\"" : "") + ">" + bid(b) + "</td>"); return; } cells.push("<td>" + bid(b) + "</td>"); cells.push("<td class=\"opp\">Pass</td>"); });
    if (t) cells.push("<td class=\"q\">?</td>");
    while (cells.length % 4) cells.push("<td></td>");
    var rows = ""; for (var r = 0; r < cells.length; r += 4) rows += "<tr>" + cells.slice(r, r + 4).join("") + "</tr>";
    return "<table class=\"auc\"><thead><tr>" + cols.map(function(c){ var vul = c === "N" || c === "S" ? v.vul[0] : v.vul[1]; return "<th scope=\"col\"" + (vul ? " class=\"vul\" title=\"Vulnerable\"" : "") + ">" + (c === v.seat ? "You" : esc(names[c])) + "</th>"; }).join("") + "</tr></thead><tbody>" + rows + "</tbody></table>" + saysHTML(v);
  }
  // what each robot call means, as you could ask at the table
  function saysHTML(v){
    if (!v.comp) return "";
    var l = []; v.auction.forEach(function(b, i){ if (b !== "P" && v.says[i]) l.push("<li>" + (whoCalled(v, i) === "E" ? "East" : "West") + "’s <b>" + bid(b) + "</b>: " + esc(v.says[i]) + "</li>"); });
    return l.length ? "<ul class=\"says\" aria-label=\"What the robots’ bids mean\">" + l.join("") + "</ul>" : "";
  }
  function signed(n){ var r = Math.round(n * 10) / 10; return (r > 0 ? "+" : r < 0 ? "−" : "") + Math.abs(r).toFixed(1); }
  function pts(n){ var r = Math.round(n); return (r > 0 ? "+" : r < 0 ? "−" : "") + Math.abs(r); }
  function compHTML(v){
    var r = v.result, m = r.mine, x = m.imps, lay = r.n + " layout" + (r.n > 1 ? "s" : ""), them = m.c && (m.c.by === "E" || m.c.by === "W"), nm = {N: v.names.N, S: v.names.S, E: "East", W: "West"};
    return "<div class=\"res\"><div class=\"imps" + (x >= 0.05 ? " good" : x <= -0.05 ? " bad" : "") + "\">" + signed(x) + " IMPs</div><p>Expected score: <b>" + pts(r.par.pts) + "</b></p>" + (m.c ? "<p class=\"small\">Averaged over " + lay + " where the opponents would bid the same way.</p>" : "") + "</div>" +
      "<table class=\"cmp\"><thead><tr><th scope=\"col\">Final contract</th><th scope=\"col\">Makes</th><th scope=\"col\">Your average score</th><th scope=\"col\">This deal</th></tr></thead><tbody><tr><td>" + (m.c ? (them ? "Theirs" : "Yours") + "<br>" : "") + con(m.c) + "</td><td>" + (m.c ? m.makes + "\u00a0of\u00a0" + r.n : "–") + "</td><td><b>" + pts(m.avg) + "</b></td><td>" + pts(m.real) + "</td></tr></tbody></table>" +
      "<table class=\"cmp\"><caption>Tricks on this deal, by declarer</caption><thead><tr><th scope=\"col\">Declarer</th>" + "SHDCN".split("").map(function(s){ return "<th scope=\"col\">" + strain(s) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      ["N", "S", "E", "W"].map(function(s){ return "<tr><td>" + esc(nm[s]) + "</td>" + "SHDCN".split("").map(function(k){ return "<td>" + r.full["SHDCN".indexOf(k)]["NESW".indexOf(s)] + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>";
  }
  function resultHTML(v){
    var r = v.result; if (!r) return "<div class=\"res\"><p>" + esc(v.noScore || "No score for this hand.") + "</p></div>";
    if (r.comp) return compHTML(v);
    var perfect = r.lost < 0.05, p = r.par, m = r.mine.imps, lay = r.n + " layout" + (r.n > 1 ? "s" : "");
    function line(name, x){ return "<tr><td>" + name + "<br>" + con(x.c) + "</td><td>" + (x.c ? x.makes + "\u00a0of\u00a0" + r.n : "–") + "</td><td>" + pts(x.avg) + "</td><td><b>" + signed(x.imps) + "</b></td><td>" + pts(x.real) + "</td></tr>"; }
    return "<div class=\"res\"><div class=\"imps" + (m >= 0.05 ? " good" : m <= -0.05 ? " bad" : "") + "\">" + signed(m) + " IMPs</div><p>Expected score: <b>" + pts(p.pts) + "</b></p><p class=\"small\">" + (p.best ? "That’s the best contract’s average, because this deal is worth less than usual. " : "") + "Averaged over " + lay + " of the opponents’ cards.</p>" +
      "<p class=\"verdict" + (perfect ? " good" : "") + "\">" + (perfect ? "You found the best contract!" : "The best contract was " + con(r.best.c) + ".") + "</p></div>" +
      "<table class=\"cmp\"><thead><tr><th scope=\"col\">Contract</th><th scope=\"col\">Makes</th><th scope=\"col\">Average score</th><th scope=\"col\">IMPs</th><th scope=\"col\">This deal</th></tr></thead><tbody>" +
      line("Yours", r.mine) + (perfect ? "" : line("Best", r.best)) + "</tbody></table>" +
      "<table class=\"cmp\"><caption>Average tricks, by declarer</caption><thead><tr><th scope=\"col\">Declarer</th>" + r.tricks.map(function(x){ return "<th scope=\"col\">" + strain(x.s) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      ["N", "S"].map(function(s){ return "<tr><td>" + esc(v.names[s]) + "</td>" + r.tricks.map(function(x){ return "<td>" + x[s].toFixed(1) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>";
  }
  var VUL = ["None", "N/S", "E/W", "Both"];
  function finalHTML(v){
    var T = v.totals, a = T.hands ? T.imps / T.hands : 0, r = T.hands ? Math.round(100 * T.best / T.hands) : 0;
    return "<div class=\"res\"><p>Final score, " + v.len + " deals</p><div class=\"imps" + (T.imps >= 0.05 ? " good" : T.imps <= -0.05 ? " bad" : "") + "\">" + signed(T.imps) + " IMPs</div><p>Average: <b>" + signed(a) + "</b> a deal" + (v.comp ? "" : " · Best contracts: <b>" + r + "%</b> (" + T.best + " of " + T.hands + ")") + "</p></div>" + boardHTML() + "<h3 class=\"sec\">Every deal</h3>" +
      "<table class=\"cmp log\"><thead><tr><th scope=\"col\">Deal</th><th scope=\"col\">Vul</th><th scope=\"col\">Contract</th><th scope=\"col\">IMPs</th></tr></thead><tbody>" +
      v.log.map(function(x){ return "<tr><td>" + x.n + "</td><td>" + VUL[(x.vul[0] ? 1 : 0) + (x.vul[1] ? 2 : 0)] + "</td><td>" + con(x.c) + (x.best ? " <span class=\"star\" title=\"Best contract\">★<span class=\"sr\"> best contract</span></span>" : "") + "</td><td><b>" + (x.imps === null ? "–" : signed(x.imps)) + "</b></td></tr>"; }).join("") + "</tbody></table>" + (v.comp ? "" : "<p class=\"small starkey\">★ = the best contract</p>") +
      "<div class=\"acts\">" + (v.seat === "S" ? [12, 24].map(function(n){ return "<button type=\"button\" class=\"primary\" data-again=\"" + n + "\"" + (v.on ? "" : " disabled") + ">Play " + n + " more</button>"; }).join("") : "<span role=\"status\">" + esc(v.names.S) + " can start another match.</span>") + "<button type=\"button\" class=\"link\" data-leave>Leave the table</button></div>";
  }
  // ----- flagging a deal: one row on the Flags tab, like the flags in the other games -----
  // what's typed is kept here, because the page is redrawn whenever the partner does something
  var flag = {n: 0, open: false, text: "", msg: "", sent: false, busy: false};
  function flagHTML(v){
    if (!URL2) return "";
    if (flag.n !== v.mid + v.n) flag = {n: v.mid + v.n, open: false, text: "", msg: "", sent: false, busy: false};
    if (!flag.open) return "<div class=\"flagrow\"><button type=\"button\" class=\"ghost sm\" data-flag>⚑ Flag this deal</button></div>";
    return "<div class=\"flagbox\"><label for=\"flagText\">What looks wrong? (optional)</label><textarea id=\"flagText\" maxlength=\"500\" placeholder=\"" + (v.comp ? "A robot’s bid, the score..." : "The score, the best contract...") + "\"" + (flag.sent ? " disabled" : "") + ">" + esc(flag.text) + "</textarea><div class=\"row3\">" +
      (flag.sent ? "" : "<button type=\"button\" class=\"primary sm\" data-sendflag" + (flag.busy ? " disabled" : "") + ">Send flag</button><button type=\"button\" class=\"link\" data-noflag>Cancel</button>") + "<span role=\"status\">" + esc(flag.msg) + "</span></div></div>";
  }
  function plainBid(b){ return b === "P" ? "Pass" : b === "X" ? "Dbl" : b === "XX" ? "Rdbl" : b.charAt(0) + (b.charAt(1) === "N" ? "NT" : "♠♥♦♣".charAt("SHDC".indexOf(b.charAt(1)))); }
  function plainCon(c){ return c ? plainBid(c.level + c.strain) + (c.dbl === 1 ? " doubled" : c.dbl ? " redoubled" : "") + " by " + {N: "North", E: "East", S: "South", W: "West"}[c.by] : "Passed out"; }
  function sendFlag(){
    var v = view; if (!v || v.phase !== "over" || flag.busy || flag.sent) return;
    var r = v.result, m = r && r.mine, S4 = ["N", "E", "S", "W"], full = v.auction.map(function(b, i){ return whoCalled(v, i) + " " + plainBid(b); });
    flag.busy = true; flag.msg = "Sending…"; render();
    ask({action: "flag", mode: v.comp ? "competitive" : "opponents pass", name: myName, device: window.TRIVIA_DEVICE || "",
      hand: S4.map(function(s){ return s + ": " + Core.suits(v.hands[s]).map(function(x, i){ return "♠♥♦♣".charAt(i) + (x.map(function(c){ return c % 13 === 4 ? "10" : "AKQJT98765432".charAt(c % 13); }).join(" ") || "none"); }).join("  "); }).join("\n"),
      hcp: S4.map(function(s){ return s + Core.hcp(v.hands[s]); }).join(" "),
      auction: "Deal " + v.n + ". Dealer " + v.dealer + ". Vul " + VUL[(v.vul[0] ? 1 : 0) + (v.vul[1] ? 2 : 0)] + ". " + (v.comp ? "" : "E and W pass. ") + full.join(", "),
      mine: plainCon(finalOf(v)) + (m ? ", " + signed(m.imps) + " IMPs" : ""), right: !r || r.comp ? "" : "Best: " + plainCon(r.best.c) + ", " + signed(r.best.imps) + " IMPs",
      why: (r ? "Expected " + pts(r.par.pts) + (m.c ? ", average " + pts(m.avg) + ", this deal " + pts(m.real) + ". Makes " + m.makes + " of " + r.n + ". " : ". ") : (v.noScore || "") + " ") + (v.comp ? v.auction.map(function(b, i){ return b !== "P" && v.says[i] ? whoCalled(v, i) + " " + plainBid(b) + " = " + v.says[i] : ""; }).filter(Boolean).join("; ") : ""),
      note: flag.text}).then(function(d){ if (!d || !d.ok) throw new Error(d && d.error || ""); flag.sent = true; flag.msg = "Sent. Thanks! Your teacher will take a look."; }).catch(function(){ flag.msg = "That didn’t send. Try again."; }).then(function(){ flag.busy = false; if (view && view.phase === "over") render(); });
  }
  document.addEventListener("input", function(e){ if (e.target.id === "flagText") flag.text = e.target.value; });
  var drawn = "";
  function render(){
    var v = view; if (!v) return;
    if (v.phase === "wait"){ show("waiting"); return; }
    show("game");
    var mate = Core.other(v.seat), t = v.phase === "bid" ? turnOf(v) : null, mine = t === v.seat && v.on, stamp = v.n + ":" + v.auction.length + ":" + v.phase;
    if (stamp !== drawn){ level = 0; }
    document.title = (mine ? "● Your bid" : "Bid with a Partner");
    var T = v.totals, h = "<div class=\"bar\"><span>Table <b>" + esc(code) + "</b> · " + (v.phase === "final" ? "Match over" : "Deal <b>" + v.n + "</b> of " + v.len) + "</span><span>" + (T.hands && v.phase !== "final" ? "Total: <b>" + signed(T.imps) + "</b> IMPs · Average: <b>" + signed(T.imps / T.hands) + "</b>" + (v.comp ? "" : " · Best contracts: <b>" + Math.round(100 * T.best / T.hands) + "%</b> (" + T.best + " of " + T.hands + ")") : "") + "</span></div>";
    if (!v.on) h += "<div class=\"banner\" role=\"alert\">" + esc(v.names[mate]) + " isn’t connected right now. The hand is saved and goes on when they’re back" + (v.seat === "S" ? ", using the code <b>" + esc(code) + "</b>" : "") + ".</div>";
    if (v.ask && v.phase === "bid"){
      var what = "<b>" + bid(v.auction[v.ask.to]) + "</b>";
      h += "<div class=\"banner ask\" role=\"alert\">" + (v.ask.by === v.seat ? "<span>Asking " + esc(v.names[mate]) + " to let you take back your " + what + "…</span><button type=\"button\" class=\"ghost\" data-ans=\"0\">Never mind</button>"
        : "<span>" + esc(v.names[mate]) + " wants to take back their " + what + ". Your bid after it goes too.</span><button type=\"button\" class=\"primary\" data-ans=\"1\"" + (v.on ? "" : " disabled") + ">Allow</button><button type=\"button\" class=\"ghost\" data-ans=\"0\"" + (v.on ? "" : " disabled") + ">No</button>") + "</div>";
    }
    var at = v.phase === "over" ? -1 : lastOf(v, v.seat), canUndo = at >= 0 && v.on && !v.ask && (v.phase === "bid" || !mateAfter(v, at));
    var undo = canUndo ? "<button type=\"button\" class=\"ghost sm\" data-undo>Undo my " + bid(v.auction[at]) + "</button>" : "";
    if (v.phase === "final"){ postMatch(v); $("game").innerHTML = h + finalHTML(v); if (stamp !== drawn) window.scrollTo(0, 0); drawn = stamp; return; }
    var vul = VUL[(v.vul[0] ? 1 : 0) + (v.vul[1] ? 2 : 0)];
    h += "<div class=\"facts\"><span>Dealer: <b>" + (v.dealer === v.seat ? "you" : esc(v.dealer === "E" ? "East" : v.dealer === "W" ? "West" : v.names[v.dealer])) + "</b></span><span>Vulnerable: <b>" + vul + "</b></span><span>Scoring: <b>IMPs</b></span></div>";
    if (v.phase === "over"){
      h += resultHTML(v);
      h += "<h3 class=\"sec\">All four hands</h3><div class=\"four\">" + ["N", "W", "E", "S"].map(function(s){ return handHTML(v.hands[s], "<b>" + (s === "E" ? "East" : s === "W" ? "West" : esc(v.names[s])) + "</b>" + (s === v.seat ? " (you)" : ""), s); }).join("") + "</div>";
      h += "<h3 class=\"sec\">The bidding</h3>" + auctionHTML(v) + flagHTML(v);
      h += "<div class=\"acts\">" + (v.ready[v.seat] ? "<span role=\"status\">Waiting for " + esc(v.names[mate]) + "…</span>" : "<button type=\"button\" class=\"primary\" data-next" + (v.on ? "" : " disabled") + ">" + (v.n >= v.len ? "See the final score" : "Next deal") + "</button>" + (v.ready[mate] ? "<span role=\"status\">" + esc(v.names[mate]) + " is ready.</span>" : ""));
    } else {
      h += "<div class=\"table2\">" + handHTML(v.hand, "<b>Your hand</b>") + auctionHTML(v) + "</div>";
      if (v.phase === "calc") h += "<p class=\"turn off\" role=\"status\">The bidding is over. Playing it out: " + v.progress + " of " + (v.comp ? v.want || Core.LAYOUTS : Core.LAYOUTS) + "…</p><div class=\"acts\">" + undo;
      else {
        h += "<p class=\"turn" + (mine ? "" : " off") + "\" role=\"status\">" + (mine ? "Your bid" : "Waiting for " + esc(v.names[t]) + " to bid…") + "</p>";
        if (t === v.seat){
          var top = v.comp ? Robots.state(v.dealer, v.auction).bid : Core.last(v.auction), low = top ? Core.val(top) : -1;
          h += "<div class=\"bidbox\"><div class=\"bb-row\" role=\"group\" aria-label=\"Level\">" + [1, 2, 3, 4, 5, 6, 7].map(function(n){ return "<button type=\"button\" class=\"bb" + (n === level ? " on" : "") + "\" data-lv=\"" + n + "\" aria-pressed=\"" + (n === level) + "\"" + (mine && Core.val(n + "N") > low ? "" : " disabled") + ">" + n + "</button>"; }).join("") +
            "</div><div class=\"bb-row\" role=\"group\" aria-label=\"Strain\">" + Core.STR.split("").map(function(s){ var x = s === "N" ? "" : SUIT["SHDC".indexOf(s)][1]; return "<button type=\"button\" class=\"bb st " + x + "\" data-st=\"" + s + "\" aria-label=\"" + {C: "clubs", D: "diamonds", H: "hearts", S: "spades", N: "notrump"}[s] + "\"" + (mine && level && Core.val(level + s) > low ? "" : " disabled") + ">" + (s === "N" ? "NT" : SUIT["SHDC".indexOf(s)][0]) + "</button>"; }).join("") +
            "</div><div class=\"bb-row\"><button type=\"button\" class=\"bb pass\" data-pass" + (mine ? "" : " disabled") + ">Pass</button>" + (v.comp ? "<button type=\"button\" class=\"bb dbl\" data-x=\"X\"" + (mine && okCall(v, "X") ? "" : " disabled") + ">Dbl</button><button type=\"button\" class=\"bb dbl\" data-x=\"XX\"" + (mine && okCall(v, "XX") ? "" : " disabled") + ">Rdbl</button>" : "") + "</div></div>";
        }
        h += "<div class=\"acts\">" + undo;
      }
    }
    h += "<button type=\"button\" class=\"link\" data-leave>Leave the table</button></div>";
    var ft = document.activeElement && document.activeElement.id === "flagText" ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
    var f = document.activeElement, keep = f && $("game").contains(f) ? ["data-lv", "data-st"].map(function(a){ return f.hasAttribute(a) ? "[" + a + "=\"" + f.getAttribute(a) + "\"]" : ""; }).join("") : "";
    $("game").innerHTML = h;
    if (keep && $("game").querySelector(keep)) $("game").querySelector(keep).focus({preventScroll: true});
    if (ft && $("flagText") && !$("flagText").disabled){ $("flagText").focus({preventScroll: true}); $("flagText").setSelectionRange(ft[0], ft[1]); }
    if (stamp !== drawn && v.phase === "over") window.scrollTo(0, 0);
    drawn = stamp;
  }
  function myCall(b){
    var v = view; if (!v || v.phase !== "bid" || !v.on || turnOf(v) !== v.seat || !okCall(v, b)) return;
    level = 0;
    if (role === "host") hostCall("S", b, v.n, v.auction.length);
    else { send({t: "call", b: b, n: v.n, len: v.auction.length}); view.auction = v.auction.concat(b); if (v.says) v.says.push(""); if (overOf(view)) view.phase = "calc"; render(); }
  }
  function pickLevel(n){ var v = view; if (!v || v.phase !== "bid" || turnOf(v) !== v.seat || !v.on) return; if (okCall(v, n + "N")){ level = n; render(); } }
  function ready(){ var v = view; if (!v || v.phase !== "over" || v.ready[v.seat] || !v.on) return; if (role === "host") hostReady("S", v.n); else { send({t: "ready", n: v.n}); v.ready[v.seat] = true; render(); } }
  function undoMine(){ var v = view; if (!v || !v.on || v.ask) return; if (role === "host") hostUndo("S", v.n, v.auction.length); else send({t: "undo", n: v.n, len: v.auction.length}); }
  function answer(ok){ var v = view; if (!v || !v.ask) return; if (role === "host") hostAnswer("S", ok, v.n, v.auction.length); else send({t: "answer", ok: ok, n: v.n, len: v.auction.length}); }
  function askLeave(){ if (window.askQuit) askQuit(leave, function(){ return !!role; }); else leave(); }
  $("game").addEventListener("click", function(e){
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.lv) pickLevel(+b.dataset.lv); else if (b.dataset.st) myCall(level + b.dataset.st); else if (b.hasAttribute("data-pass")) myCall("P"); else if (b.dataset.x) myCall(b.dataset.x);
    else if (b.hasAttribute("data-post")){ posting = ""; board.note = "Posting…"; render(); }
    else if (b.dataset.again){ if (role === "host" && G && G.on && G.phase === "final") newMatch(+b.dataset.again); }
    else if (b.hasAttribute("data-flag")){ flag.open = true; render(); $("flagText").focus(); }
    else if (b.hasAttribute("data-noflag")){ flag.open = false; render(); }
    else if (b.hasAttribute("data-sendflag")) sendFlag();
    else if (b.hasAttribute("data-undo")) undoMine(); else if (b.dataset.ans) answer(b.dataset.ans === "1");
    else if (b.hasAttribute("data-next")) ready(); else if (b.hasAttribute("data-leave")) askLeave();
  });
  window.addEventListener("keydown", function(e){
    if (!view || $("game").hidden || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    var k = e.key.toUpperCase();
    if (/^[1-7]$/.test(k)) pickLevel(+k); else if (/^[CDHSN]$/.test(k) && level) myCall(level + k); else if (k === "P") myCall("P"); else if (k === "X") myCall("X"); else if (k === "R") myCall("XX"); else if (k === "U") undoMine();
  });

  // ----- the high score board: average IMPs a deal over a finished match, each pair's best -----
  // The class script keeps whole numbers from 1 up, so the average is sent as 2500 + 100 times itself (2735 is +2.35). Right and wrong hold the
  // best contracts reached and missed
  var URL2 = (typeof window.TRIVIA_SCORE_URL === "string") ? window.TRIVIA_SCORE_URL.trim() : "", board = {data: null, bad: false, note: "", teachers: false}, posting = "";
  function ask(p){
    p.sheet = "bridge"; p.game = "bid-with-partner"; p.setting = "levels-pairs:5000";
    return fetch(URL2 + "?" + Object.keys(p).map(function(k){ return k + "=" + encodeURIComponent(p[k]); }).join("&")).then(function(r){ return r.json(); });
  }
  function key(s){ return String(s).toLowerCase().replace(/ \(teacher\)$/, "").replace(/[<>&"]/g, "").replace(/\s+/g, " ").trim().slice(0, 15).trim(); }
  function two(n){ return (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(2); }
  function boardHTML(){
    if (!URL2) return "";
    var d = board.data, l = d ? (board.teachers ? d.topAll : d.top).slice(0, 10) : [], me = key(myName || $("name").value);
    return "<section class=\"hs\" aria-label=\"High scores\"><h3 class=\"sec\">🏆 High scores</h3>" + (board.note ? "<p class=\"hsnote\" role=\"status\">" + board.note + "</p>" : "") +
      (!d ? "<p class=\"hsnote\">" + (board.bad ? "The high scores didn’t load." : "Loading…") + "</p>" : !l.length ? "<p class=\"hsnote\">No scores yet. Finish a match to be the first!</p>" :
        "<table class=\"cmp\"><thead><tr><th scope=\"col\">Pair</th><th scope=\"col\">Best contracts</th><th scope=\"col\">IMPs a deal</th></tr></thead><tbody>" + l.map(function(r, i){
          var n = r.right + r.wrong, mine = me && r.name.split("+").some(function(x){ x = key(x); return x === me || x === me.split(" ")[0]; });
          return "<tr" + (mine ? " class=\"me\"" : "") + "><td>" + (i + 1) + ". " + esc(r.name) + (i ? "" : " <b class=\"champ\">Champs</b>") + "</td><td>" + (n ? Math.round(100 * r.right / n) + "%" : "–") + "</td><td><b>" + two((r.score - 2500) / 100) + "</b></td></tr>"; }).join("") + "</tbody></table>") +
      (d && d.teachers ? "<p class=\"hsnote\"><button type=\"button\" class=\"link\" data-teach>" + (board.teachers ? "Hide teacher scores" : "Show teacher scores") + "</button></p>" : "") + "</section>";
  }
  function drawBoard(){ $("startBoard").innerHTML = boardHTML(); if (view && view.phase === "final" && !$("game").hidden) render(); }
  function gotBoard(d){ if (!d || !d.ok) throw new Error(d && d.error || "no board"); var by = function(a, b){ return (b.score - a.score) || (b.t - a.t); };   // a tie goes to the most recent match
    board.data = {top: (d.top || []).sort(by), topAll: (d.topAll || d.top || []).sort(by), teachers: d.teachers || 0}; board.bad = false; }
  function loadBoard(){ if (!URL2) return; ask({action: "top"}).then(gotBoard).catch(function(){ board.bad = !board.data; }).then(drawBoard); }
  document.addEventListener("click", function(e){ if (e.target.closest && e.target.closest("[data-teach]")){ board.teachers = !board.teachers; drawBoard(); } });
  // One score for the pair, posted once a match by the host's device, which then tells the partner. The two names go in alphabetical order, so a pair
  // is the same whoever starts the table. The script allows 15 letters for a name: "name" is cut to fit, and "pair" has both full names
  function pairOf(n){ return [n.N, n.S].map(function(x){ return clean(x.replace(/\+/g, " ")).slice(0, 15).trim(); }).sort(function(a, b){ return a.toLowerCase() < b.toLowerCase() ? -1 : 1; }); }
  function shortPair(p){
    var a = p.map(function(x){ return x.split(" ")[0]; });
    while (a[0].length + a[1].length > 14){ var k = a[0].length >= a[1].length ? 0 : 1; a[k] = a[k].slice(0, -1); }
    return a.join("+");
  }
  function postMatch(v){
    var stamp = v.mid + ":" + (v.posted ? "yes" : "no");
    if (!URL2 || !v.mid || posting === stamp) return;
    posting = stamp;
    if (v.comp) board.note = "Competitive matches are in beta, so they aren’t posted.";
    else if (v.solo) board.note = "This match wasn’t posted: high scores need two different players on two devices.";
    else if (v.totals.hands !== v.len) board.note = "This match wasn’t posted, because some deals couldn’t be scored.";
    else if (v.posted) board.note = "Your score is posted" + (v.posted.best ? ". Your best together is still " + two((v.posted.best - 2500) / 100) : "") + (v.posted.rank ? ". You’re #" + v.posted.rank + "." : ".");
    else { board.note = "Posting your score…"; if (role === "host") sendScore(v); }
    loadBoard();
  }
  function sendScore(v){
    var p = pairOf(v.names), score = Math.max(1, Math.min(5000, 2500 + Math.round(100 * v.totals.imps / v.len)));
    ask({action: "add", name: shortPair(p), pair: p.join(" + "), score: score, right: v.totals.best, wrong: v.len - v.totals.best}).then(function(d){
      gotBoard(d); if (!G || G.mid !== v.mid) return;
      var row = board.data.topAll.filter(function(r){ return r.id === d.id; })[0];
      G.posted = {rank: row ? 1 + board.data.topAll.indexOf(row) : d.rank || 0, best: row && row.score > score ? row.score : 0}; push();
    }).catch(function(e){ board.note = "Your score didn’t post" + (/name/.test(e.message) ? ": " + esc(e.message) : ".") + " <button type=\"button\" class=\"link\" data-post>Try again</button>"; drawBoard(); });
  }

  // ----- logging in -----
  function setLen(n){ matchLen = n === 24 ? 24 : 12; try { localStorage.setItem("bridge-together:len", matchLen); } catch(e){} document.querySelectorAll("[data-len]").forEach(function(b){ b.setAttribute("aria-pressed", String(+b.dataset.len === matchLen)); }); }
  document.querySelectorAll("[data-len]").forEach(function(b){ b.addEventListener("click", function(){ setLen(+b.dataset.len); }); });
  function setComp(on){ matchComp = !!on; document.querySelectorAll("[data-comp]").forEach(function(b){ b.setAttribute("aria-pressed", String((b.dataset.comp === "1") === matchComp)); }); $("compNote").hidden = !matchComp; }
  document.querySelectorAll("[data-comp]").forEach(function(b){ b.addEventListener("click", function(){ setComp(b.dataset.comp === "1"); }); });
  try { setLen(+localStorage.getItem("bridge-together:len")); } catch(e){ setLen(12); }
  function newCode(){ var A = "ABCDEFGHJKLMNPQRSTUVWXYZ", s = ""; for (var i = 0; i < 4; i++) s += A.charAt(rnd(A.length)); return s; }
  function login(){ myName = clean($("name").value); if (!myName){ say("Type your name first.", true); $("name").focus(); return false; } try { localStorage.setItem("trivia:name", myName); } catch(e){} client = client || Math.random().toString(36).slice(2) + Date.now().toString(36); return true; }
  $("start").addEventListener("click", function(){ if (!login()) return; say(""); code = newCode(); G = newGame(); store(); host(false); });
  $("joinForm").addEventListener("submit", function(e){
    e.preventDefault(); if (!login()) return;
    code = $("code").value.toUpperCase().replace(/[^A-Z]/g, "");
    if (code.length !== 4){ say("The table code is 4 letters.", true); $("code").focus(); return; }
    say("Joining table " + code + "…"); $("start").disabled = $("join").disabled = true; joinedOnce = needRelay = false; guest();
  });
  $("leave1").addEventListener("click", leave);
  // on a phone, the share sheet sends the link without leaving the page
  var phone = !!navigator.share && window.matchMedia && matchMedia("(pointer: coarse)").matches; if (phone) $("copy").textContent = "Share the link";
  $("copy").addEventListener("click", function(){
    var u = location.href.split(/[?#]/)[0] + "?table=" + code, b = $("copy");
    if (phone){ navigator.share({title: "Bid with a Partner", text: "Join my bridge table: " + code, url: u}).catch(function(){}); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function(){ b.textContent = "Copied"; }, function(){ window.prompt("Copy this link:", u); }).then(function(){ setTimeout(function(){ b.textContent = "Copy the link"; }, 1500); });
  });
  try { $("name").value = localStorage.getItem("trivia:name") || ""; } catch(e){}
  drawBoard(); loadBoard();
  var q = (location.search.match(/[?&]table=([A-Za-z]{4})\b/) || [])[1]; if (q) $("code").value = q.toUpperCase();
  var old = null; try { old = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch(e){}
  if (old && old.code && (!q || q.toUpperCase() === old.code)){
    code = old.code; myName = old.name; client = old.client;
    if (old.role === "host" && old.G && old.G.len){ G = old.G; G.on = false; G.metas = G.metas || G.auction.map(function(){ return null; }); host(true); if (G.phase !== "wait"){ if (G.phase === "bid" || G.phase === "calc"){ calcAt = Date.now(); solve(); tryFinish(); } push(); } }
    else if (old.role === "guest"){ joinedOnce = false; say("Going back to table " + code + "…"); $("start").disabled = $("join").disabled = true; guest(); }
  }
})();
