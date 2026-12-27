// Robot opponents for the competitive mode of Bid with a Partner. The hand tests (openings, preempts, overcalls, doubles, first responses, Stayman and
// transfers) are ported from the teacher's sa.tcl library for the Deal program, and keep its names where possible. What that library leaves out
// (answering overcalls and doubles, later rounds, penalty doubles) follows short rules written for this game: see "generic" and "advance".
// Cards are 0-51: suit = c / 13 (0 spades, 1 hearts, 2 diamonds, 3 clubs), rank = c % 13 (0 ace ... 12 two). Calls: "P", "X", "XX", "1C" ... "7N".
var Robots = (function(){
  "use strict";
  var SEATS = "NESW", STR = "CDHSN", SU = "SHDC", NAMES = ["spades", "hearts", "diamonds", "clubs"];
  var BERRY = [10, 9, 6, 5, 4, 2, 1], TOP7Q = [3.5, 3.5, 2.5, 1.5, 1, 0.5, 0.25];

  // ----- the auction with four players -----
  function seatAt(dealer, i){ return SEATS.charAt((SEATS.indexOf(dealer) + i) % 4); }
  function isBid(c){ return /^[1-7]/.test(c); }
  function val(b){ return (b.charCodeAt(0) - 49) * 5 + STR.indexOf(b.charAt(1)); }
  function side(s){ return s === "N" || s === "S" ? 0 : 1; }
  function state(dealer, calls){                                     // the last bid, who made it, and whether it's doubled
    var r = {bid: null, by: "", dbl: 0};
    calls.forEach(function(c, i){ if (isBid(c)){ r.bid = c; r.by = seatAt(dealer, i); r.dbl = 0; } else if (c === "X") r.dbl = 1; else if (c === "XX") r.dbl = 2; });
    return r;
  }
  function over(calls){ var n = calls.length; return n >= 4 && calls.slice(-3).every(function(c){ return c === "P"; }); }
  function legal(dealer, calls, c){
    if (over(calls)) return false;
    if (c === "P") return true;
    var s = state(dealer, calls), me = seatAt(dealer, calls.length);
    if (c === "X") return !!s.bid && s.dbl === 0 && side(s.by) !== side(me);
    if (c === "XX") return !!s.bid && s.dbl === 1 && side(s.by) === side(me);
    return /^[1-7][CDHSN]$/.test(c) && (!s.bid || val(c) > val(s.bid));
  }
  function contract(dealer, calls){
    var s = state(dealer, calls); if (!s.bid) return null;
    for (var i = 0; i < calls.length; i++) if (isBid(calls[i]) && calls[i].charAt(1) === s.bid.charAt(1) && side(seatAt(dealer, i)) === side(s.by)) break;
    return {level: +s.bid.charAt(0), strain: s.bid.charAt(1), by: seatAt(dealer, i), dbl: s.dbl};
  }

  // ----- hand evaluation, from sa.tcl -----
  function look(cards){
    var h = {s: [[], [], [], []]};
    cards.forEach(function(c){ h.s[Math.floor(c / 13)].push(c % 13); });
    var L = h.len = h.s.map(function(x){ return x.length; }), srt = L.slice().sort(function(a, b){ return b - a; });
    function has(s, r){ return h.s[s].indexOf(r) >= 0; }
    function sum(s, v){ return h.s[s].reduce(function(n, r){ return n + (v[r] || 0); }, 0); }
    h.has = has;
    h.hs = L.map(function(x, s){ return sum(s, [4, 3, 2, 1]); });
    h.hcp = h.hs.reduce(function(a, b){ return a + b; }, 0);
    h.l1 = srt[0]; h.l2 = srt[1]; h.lt = srt[0] + srt[1]; h.short = srt[3];
    h.berry = function(s){ return sum(s, BERRY); }; h.top7q = function(s){ return sum(s, TOP7Q); };
    h.honors = function(s){ return h.s[s].filter(function(r){ return r < 5; }).length; };
    h.ssp = 0; h.lsp = 0; h.qt = 0; h.working = h.hcp; h.losers = 0; h.controls = 0;
    L.forEach(function(n, s){
      var A = has(s, 0), K = has(s, 1), Q = has(s, 2), J = has(s, 3), T = has(s, 4), p = h.hs[s] + (T ? 0.3 : 0);
      if (n < 3) h.ssp += p; if (n >= 5) h.lsp += p;                  // shortsuitpts, longsuitpts
      h.qt += A && K ? 2 : A && Q ? 1.5 : A ? 1 : K && Q ? 1 : K && n > 1 ? 0.5 : 0;            // quiktrix
      if (n === 1 && (K || Q || J)) h.working--;                      // workingpts
      var m = Math.min(3, n), l = m; for (var r = 0; r < m; r++) if (h.s[s].indexOf(r) >= 0) l--;
      h.losers += 2 * l; if (n >= 3 && Q && !A && !K && !J) h.losers++;                          // half-losers, as Deal counts them
      h.controls += (A ? 2 : 0) + (K ? 1 : 0);
    });
    h.dist = L.reduce(function(a, n){ return a + (n <= 2 ? 5 - 2 * n : 0); }, 0);                // distpts: 1, 3 or 5 for shortness
    h.lenp = L.reduce(function(a, n){ return a + Math.max(0, n - 4); }, 0);                      // lenpts
    h.lengthpts = h.working + h.lenp; h.dummypts = h.working + h.dist;
    h.flat = srt.join("") === "4333"; h.bal = /^(4333|4432|5332)$/.test(srt.join("")); h.semi = h.bal || (h.short >= 2 && L[0] <= 5 && L[1] <= 5 && h.l1 <= 6);
    h.unbal = h.short <= 1;
    h.lsuit = L.indexOf(h.l1);                                       // the longest suit; ties go to the higher suit
    h.open = L[0] >= 5 && L[0] === h.l1 ? 0 : L[1] >= 5 && L[1] >= L[2] && L[1] >= L[3] ? 1 : L[2] > L[3] || (L[2] === L[3] && L[2] >= 4) ? 2 : 3;     // standard_opening_suit
    h.stop = function(s){ return has(s, 0) || (has(s, 1) && L[s] >= 2) || (has(s, 2) && L[s] >= 3) || (has(s, 3) && L[s] >= 4); };
    return h;
  }
  function great(h, s){ return h.len[s] >= 5 && h.berry(s) >= 24; }
  function good(h, s){ return h.len[s] >= 5 && h.berry(s) >= 18; }
  function ok(h, s){ return h.len[s] >= 5 && h.berry(s) >= 15; }
  function eh(h, s){ return h.len[s] >= 5 && h.berry(s) >= 10; }
  function rule24(h){ return 2 * h.qt + h.hcp + h.lt >= 24; }
  function rule22(h){ return 2 * h.qt + h.hcp + h.lt >= 22; }
  function rule20(h){ return h.qt >= 2 && h.hcp + h.lt >= 20; }
  function nt(h, lo, hi){
    if (h.bal) return h.hcp >= lo && h.hcp <= hi;
    if (!h.semi || h.l1 >= 6 || h.hcp < lo || h.hcp > hi - 1) return false;
    if ((h.len[0] >= 5 || h.len[1] >= 5) && h.lt >= 9) return false;
    return h.ssp >= 5 || h.hs.every(function(x){ return x >= 1; });
  }
  function strong2c(h){ return h.hcp > 21 || (h.losers < 7 && h.hcp >= 17); }
  function weaktwo(h, third){
    if (h.hcp < 5 || rule24(h) || h.open === 3) return false;
    if (third) return h.len[0] + h.len[1] <= 9 && ((h.l1 === 6 && eh(h, h.open)) || (h.l1 === 5 && h.unbal && good(h, h.open) && h.hcp >= 8 && h.lt === 9));
    return h.len[0] !== 4 && h.len[1] !== 4 && ((h.l1 === 6 && ok(h, h.open) && h.lt <= 10) || (h.l1 === 5 && h.unbal && great(h, h.open) && h.hcp >= 8 && h.lt === 9));
  }
  function preempt(h){ return h.lt >= 9 && !rule24(h) && h.hcp <= 10 && h.qt < 2.5 && ((h.l1 === 6 && h.lt >= 10 && good(h, h.open)) || (h.l1 >= 7 && eh(h, h.open))); }
  function over1(h, vul){ return h.qt >= 0.5 && h.l1 >= 5 && h.hcp + h.lt >= (vul ? 17 : 16) && (h.lsp >= (vul ? 3 : 2) || h.hcp >= 10); }
  function over2(h){ return h.qt >= 1 && h.l1 >= 5 && h.hcp + h.lt >= 20 && (h.lsp >= 3 || h.hcp >= 14); }
  function near(a, b){ return a >= 5 && b >= 5 && Math.abs(a - b) < 2; }
  function passResp(h){ return !(h.hcp >= 6 || h.hcp + h.lenp >= 5 || h.qt >= 1); }
  // takeout double of suit t: spade_dbl, heart_dbl, diam_dbl and club_dbl
  function takeout(h, t, pts){
    var L = h.len;
    if (nt(h, 15, 18) && L[t] >= 3 && h.honors(t) >= 2) return false;
    if (h.lt >= 10) return false;
    if (h.hcp >= 18) return true;
    if (h.hs[t] >= 6 || h.l1 >= 6) return false;
    if (L[t] > 3 || [0, 1, 2, 3].some(function(s){ return s !== t && L[s] < (s === (t === 3 ? 2 : 3) ? 2 : 3); })) return false;
    if (t === 0 && L[1] >= 5 && h.hs[1] >= 5) return false;
    if (t === 1 && L[0] >= 5) return false;
    if (t >= 2 && [0, 1].some(function(m){ return L[m] >= 5 && (h.hs[m] >= 2 || (h.hs[1 - m] < 4 && L[1 - m] <= 3) || h.lt === 8); })) return false;
    return h.dist + h.working >= pts;
  }
  function negx(h, osuit, pts){
    if (h.dist + h.working < pts || h.l1 > 5 || great(h, osuit)) return false;
    var S = h.len[0], H = h.len[1];
    return osuit === 2 ? S >= 4 && H >= 4 : osuit === 1 ? S === 4 : osuit === 0 ? H === 4 || (H === 5 && h.hcp < 9) : H === 4 || S === 4 || (H === 5 && S < 5 && h.hcp < 9) || (S === 5 && h.hcp < 9);
  }
  function transfer(h){ var s = h.len[0], t = h.len[1], p = h.lengthpts; if (s < 5 && t < 5) return false; if (s === 5 && t === 5) return p >= 10; return s !== 4 && t !== 4; }
  function stayman(h){ var s = h.len[0], t = h.len[1], p = h.lengthpts; if (h.flat || (s < 4 && t < 4) || s > 6 || t > 6) return false; return p >= 9 && (s === 4 || t === 4); }

  // ----- a robot's call. metas[i] is what call i promised, for the robots' own calls: {m: meaning, lo, hi: HCP or points, len: {suit: cards}} -----
  function bot(cards, dealer, calls, metas, vulUs, vulThem){
    var h = look(cards), L = h.len, me = seatAt(dealer, calls.length), mySide = side(me), pdSeat = SEATS.charAt((SEATS.indexOf(me) + 2) % 4);
    var st = state(dealer, calls), acts = [], mine = [], pard = [], ours = [], theirs = [], theirSuits = [];
    calls.forEach(function(c, i){
      if (c === "P") return;
      var a = {i: i, seat: seatAt(dealer, i), c: c, m: metas[i] || {}}; acts.push(a);
      if (side(a.seat) !== mySide){ theirs.push(a); if (isBid(c) && c.charAt(1) !== "N"){ var t = SU.indexOf(c.charAt(1)); if (theirSuits.indexOf(t) < 0) theirSuits.push(t); } }
      else { ours.push(a); (a.seat === me ? mine : pard).push(a); }
    });
    var bids = acts.filter(function(a){ return isBid(a.c); }), rho = calls[calls.length - 1], theirBids = theirs.filter(function(a){ return isBid(a.c); });
    function call(c, m, lo, hi, len){ return {c: c, m: m, lo: lo, hi: hi, len: len || {}}; }
    var PASS = call("P", "", 0, 40);
    function low(s){ var x = s === 4 ? "N" : SU.charAt(s); for (var l = 1; l <= 7; l++) if (legal(dealer, calls, l + x)) return l; return 8; }       // cheapest legal level; s = 4 is notrump
    function at(l, s){ return l + (s === 4 ? "N" : SU.charAt(s)); }
    function can(c){ return legal(dealer, calls, c); }
    function o(s, n){ var x = {}; x[s] = n; return x; }
    function stops(){ return theirSuits.every(function(s){ return h.stop(s); }); }
    // what partner has shown so far
    var P = {lo: 0, hi: 40, len: [0, 0, 0, 0]};
    pard.forEach(function(a){ var m = a.m; if (m.lo != null){ P.lo = Math.max(P.lo, m.lo); P.hi = Math.min(P.hi, m.hi); } for (var s in m.len || {}) P.len[s] = Math.max(P.len[s], m.len[s]); });
    if (!pard.length) P.hi = 12;

    function opening(){
      var pos = calls.length + 1, s = h.open, third = pos === 3, n = NAMES[s];
      if (strong2c(h)) return call("2C", "strong: 22+ HCP, or about 9 tricks", 20, 40);
      if (nt(h, 15, 17)) return call("1N", "15 to 17, balanced", 15, 17, {0: 2, 1: 2, 2: 2, 3: 2});
      if (nt(h, 20, 21)) return call("2N", "20 or 21, balanced", 20, 21, {0: 2, 1: 2, 2: 2, 3: 2});
      if (h.hcp >= 10 && h.hcp <= 21 && (rule20(h) || h.working >= 12 || (third && rule22(h) && s < 2)))
        return call(at(1, s), s < 2 ? "opening hand, 5+ " + n : "opening hand, " + (s === 2 ? "usually 4+" : "3+") + " " + n, 11, 21, o(s, s < 2 ? 5 : s === 2 ? 4 : 3));
      if (pos === 4) return PASS;
      if (preempt(h) && h.l1 >= 7 && (!vulUs || ok(h, s))) return call(at(h.l1 >= 8 ? 4 : 3, s), "preempt, " + (h.l1 >= 8 ? "8+" : "7+") + " " + n + " and a weak hand", 4, 10, o(s, h.l1 >= 8 ? 8 : 7));
      if ((weaktwo(h, third) || (preempt(h) && s < 3)) && (!vulUs || good(h, s))) return call(at(2, s), "weak two, " + (third ? "5 or 6" : "usually 6") + " " + n, 5, 10, o(s, 6));
      return PASS;
    }

    // we haven't acted and they have opened
    function defend(){
      var b = st.bid, lv = +b.charAt(0), t = SU.indexOf(b.charAt(1)), balancing = calls.slice(-2).join() === "P,P", ls = h.lsuit, one = theirBids.length === 1;
      if (lv >= 5) return PASS;
      if (balancing && theirBids.length > 1 && (lv >= 3 || t < 0)) return PASS;
      var extra = balancing ? 3 : 0;                                  // a king lighter in the pass-out seat
      if (t < 0){                                                    // over notrump
        if (lv === 1 && one){
          if (h.hcp >= 16 && h.bal) return call("X", "penalty: 16+ HCP", 16, 22);
          if (ls < 3 && h.l1 >= 6 && ok(h, ls) && h.hcp >= 7 - extra && low(ls) === 2) return call(at(2, ls), "natural, 6+ " + NAMES[ls], 7, 14, o(ls, 6));
          if (ls < 3 && h.l1 === 5 && h.unbal && h.hcp >= 9 - extra && ok(h, ls) && low(ls) === 2) return call(at(2, ls), "natural, 5+ " + NAMES[ls], 8, 14, o(ls, 5));
        }
        return PASS;
      }
      if (one && lv === 1){
        // two-suiters: a cue-bid shows the majors (or the other major and a minor), 2NT shows the minors
        if (h.losers < 14 && h.hcp >= (vulUs ? 8 : 6) && !balancing){
          if (t >= 2 && near(L[0], L[1])) return call(at(2, t), "Michaels: 5-5 or longer in the majors", 7, 17, {0: 5, 1: 5});
          if (t < 2 && L[1 - t] >= 5 && (near(L[1 - t], L[2]) || near(L[1 - t], L[3]))) return Object.assign(call(at(2, t), "Michaels: 5+ " + NAMES[1 - t] + " and a 5-card minor", 7, 17, o(1 - t, 5)), {mich: 1});
          if (t < 2 && near(L[2], L[3])) return call("2N", "unusual: 5-5 or longer in the minors", 7, 17, {2: 5, 3: 5});
        }
        if (nt(h, balancing ? 11 : 15, balancing ? 14 : 18) && h.stop(t) && low(4) === 1) return call("1N", (balancing ? "11 to 14" : "15 to 18") + ", balanced, with their suit stopped", balancing ? 11 : 15, balancing ? 14 : 18, {0: 2, 1: 2, 2: 2, 3: 2});
        if (h.hcp >= 18) return call("X", "takeout, or any very strong hand", 13, 22);
        if (ls !== t){
          if (low(ls) === 1 && (over1(h, vulUs) || (balancing && h.l1 >= 5 && h.hcp >= 8)) && h.hcp >= 7 && h.hcp <= 17 && h.l1 < 7 && !(h.l1 === 6 && h.hcp < 10)) return call(at(1, ls), "overcall, 5+ " + NAMES[ls], 8, 17, o(ls, 5));
          if (low(ls) === 2 && over2(h) && h.hcp <= 17 && h.lt <= 10 && h.top7q(ls) >= 1 && (h.l1 >= 6 || ok(h, ls))) return call(at(2, ls), "overcall, 5+ " + NAMES[ls] + " and close to an opening hand", 11, 17, o(ls, 5));
          // the 6-card hands that are too weak for a simple overcall
          if (h.hcp >= 5 && h.hcp <= 10 && !balancing && (h.l1 >= 7 ? eh(h, ls) : h.l1 === 6 && (vulUs ? good(h, ls) : ok(h, ls)))){
            var jl = low(ls) + 1; if (h.l1 >= 7) jl = Math.max(jl, 3);
            if (jl <= 3 || h.l1 >= 7) return call(at(Math.min(jl, 3) < low(ls) ? low(ls) : Math.min(jl, 3), ls), "weak jump, " + (h.l1 >= 7 ? "7+" : "6") + " " + NAMES[ls], 5, 10, o(ls, Math.min(7, h.l1)));
          }
        }
        if (takeout(h, t, 13 - extra)) return call("X", "takeout: short " + NAMES[t] + ", support for the other suits", balancing ? 9 : 11, 22, unbid(t, 3));
        return PASS;
      }
      if (one && lv >= 2 && b !== "2C"){                              // over a weak two or a preempt
        if (nt(h, 15, 18) && h.stop(t) && low(4) === 2) return call("2N", "15 to 18, balanced, with their suit stopped", 15, 18, {0: 2, 1: 2, 2: 2, 3: 2});
        if (takeout(h, t, 12 + lv * 1 - extra) && h.hcp >= 11 - (extra ? 1 : 0)) return call("X", "takeout: short " + NAMES[t] + ", support for the other suits", 12, 22, unbid(t, 3));
        var lv2 = low(ls);
        if (ls !== t && lv2 <= 4 && (lv2 <= 3 || (ls < 2 && h.l1 >= 6)) && good(h, ls) && h.hcp >= 9 + lv2 * 1 && over2(h)) return call(at(lv2, ls), "natural, a good 5+ card suit and an opening hand", 12, 17, o(ls, h.l1 >= 6 ? 6 : 5));
        return PASS;
      }
      if (one) return h.l1 >= 6 && good(h, ls) && low(ls) <= 3 && !vulUs ? call(at(low(ls), ls), "natural, a long suit", 6, 12, o(ls, 6)) : PASS;
      // both opponents have bid
      // 1M, pass, 2M: the same two-suiters as over 1M, a level higher, so they need a little more (over 2S, showing hearts
      // forces partner to the four level, and the solver says that takes a hand with 4 1/2 losers or fewer). 2NT shows the minors; 3M shows the other major and a minor
      if (calls.length >= 3 && lv === 2 && t < 2 && rho === b && calls[calls.length - 2] === "P" && calls[calls.length - 3] === "1" + b.charAt(1) && theirBids.length === 2 && h.losers < 14){
        var more = vulUs ? 2 : 0;
        if (near(L[2], L[3]) && h.hcp >= 8 + more) return call("2N", "unusual: 5-5 or longer in the minors", 8, 17, {2: 5, 3: 5});
        if ((near(L[1 - t], L[2]) || near(L[1 - t], L[3])) && eh(h, 1 - t) && (t === 0 ? h.losers <= 9 && h.hcp >= 11 + more : h.hcp >= 9 + more))
          return Object.assign(call(at(3, t), "Michaels: 5+ " + NAMES[1 - t] + " and a 5-card minor" + (t === 0 ? ", a strong playing hand" : ""), t === 0 ? 12 : 9, 17, o(1 - t, 5)), {mich: 1});
      }
      if (lv <= 2 && theirSuits.indexOf(ls) < 0){
        var need = low(ls);
        if (need === 1 && over1(h, vulUs) && h.hcp >= 8 && ok(h, ls)) return call(at(1, ls), "overcall, 5+ " + NAMES[ls], 8, 16, o(ls, 5));
        if (need === 2 && rule24(h) && (h.l1 >= 6 ? ok(h, ls) : good(h, ls)) && h.hcp >= 10) return call(at(2, ls), "overcall, a good " + NAMES[ls] + " suit", 10, 16, o(ls, h.l1 >= 6 ? 6 : 5));
        if (need <= 2 && h.l1 >= 6 && ok(h, ls) && h.hcp >= 8 && !vulUs) return call(at(need, ls), "overcall, 6+ " + NAMES[ls], 8, 15, o(ls, 6));
      }
      var un = [0, 1, 2, 3].filter(function(s){ return theirSuits.indexOf(s) < 0; });
      if (lv <= 2 && un.length && un.length < 4 && un.every(function(s){ return L[s] >= (un.length === 2 ? 4 : 3); }) && theirSuits.every(function(s){ return L[s] <= 3; }) && h.dummypts >= (balancing ? 11 : 13) && h.hcp >= (balancing ? 8 : 10))
        return call("X", "takeout for the unbid suits", balancing ? 8 : 11, 17, un.reduce(function(x, s){ x[s] = un.length === 2 ? 4 : 3; return x; }, {}));
      return PASS;
    }
    function unbid(t, n){ var x = {}; [0, 1, 2, 3].forEach(function(s){ if (s !== t) x[s] = n; }); return x; }

    // partner opened and I haven't bid
    function respond(){
      var a = pard[0], b = a.c, lv = +b.charAt(0), s = SU.indexOf(b.charAt(1)), quiet = !theirs.length || (theirs.length === 1 && theirs[0].c === "X"), p = h.lengthpts, S = L[0], H = L[1];
      if (b === "2C" ) return quiet || rho === "P" ? can("2D") ? call("2D", "waiting, says nothing about diamonds", 0, 40) : PASS : PASS;
      if (b === "2N") return p >= 4 ? (S >= 6 ? call("4S", "to play, 6+ spades", 4, 11, {0: 6}) : H >= 6 ? call("4H", "to play, 6+ hearts", 4, 11, {1: 6}) : call("3N", "to play", 4, 11)) : PASS;
      if (lv >= 2 && s >= 0){                                        // preemptresp, plus raises on total trumps
        var fit = L[s] + P.len[s], up = low(s);
        if (s < 2 && up <= 4 && L[s] >= 2 && (h.hcp >= 15 || (L[s] >= 3 && h.dummypts >= 14))) return call(at(4, s), "to play", 11, 21, o(s, 3));
        if (s >= 2 && h.hcp >= 16 && h.semi && can("3N") && [0, 1, 2, 3].every(function(x){ return x === s || h.stop(x); })) return call("3N", "to play", 15, 21);
        if (L[s] >= 3 && up <= Math.min(4, fit - 6) && !(vulUs && h.dummypts < 7)) return call(at(Math.max(up, Math.min(fit - 6, fit >= 10 && !vulUs ? 4 : 3)), s), "raise to keep them out, not a try for game", 3, 12, o(s, 3));
        return PASS;
      }
      if (b === "1N") return null;                                   // handled by ntBids
      var dp = h.dummypts, sup = L[s];
      if (!quiet && theirBids.length){                               // they overcalled: raises, a negative double, natural bids
        var ot = theirBids[theirBids.length - 1].c, os = SU.indexOf(ot.charAt(1)), ol = +ot.charAt(0);
        if (s < 2 && sup >= 3){
          if (dp >= 13 && low(s) <= 4) return call(at(4, s), "raise to game", 11, 17, o(s, 3));
          if (dp >= 10 && low(s) <= 3) return call(at(3, s), "raise with about 10 to 12", 9, 12, o(s, 3));
          if (dp >= 6 && low(s) <= 2) return call(at(2, s), "raise, 6 to 10", 5, 10, o(s, 3));
          if (sup >= 4 && low(s) <= 3 && dp >= 6) return call(at(3, s), "raise with 4+ trumps", 5, 10, o(s, 4));
        }
        if (os >= 0 && ol <= 2 && negx(h, os, ol === 1 ? 7 : 9) && h.hcp >= 6) return call("X", "negative double: " + (os === 0 ? "4 or more hearts" : os === 1 ? "4 spades" : "at least one 4-card major") , 6, 16, os === 0 ? {1: 4} : os === 1 ? {0: 4} : os === 2 ? {0: 4, 1: 4} : {});
        var w = [0, 1].filter(function(m){ return m !== s && L[m] >= 5 && theirSuits.indexOf(m) < 0; })[0];
        if (w != null && (low(w) === 1 ? h.hcp >= 6 : low(w) === 2 && h.hcp >= 10)) return call(at(low(w), w), "natural, 5+ " + NAMES[w], low(w) === 1 ? 6 : 10, 17, o(w, 5));
        if (stops() && h.semi && h.hcp >= 7){ var nl = low(4); if (nl === 1 && h.hcp <= 10) return call("1N", "7 to 10, their suit stopped", 7, 10); if (nl <= 2 && h.hcp >= 11 && h.hcp <= 12) return call("2N", "11 or 12, their suit stopped", 11, 12); if (h.hcp >= 13 && nl <= 3) return call("3N", "to play", 13, 17); }
        if (s >= 2 && sup >= (s === 3 ? 5 : 4) && dp >= 6 && low(s) <= (dp >= 10 ? 3 : 2)) return call(at(dp >= 10 && low(s) <= 3 ? 3 : low(s), s), "raise, " + (dp >= 10 ? "10 to 12" : "6 to 10"), dp >= 10 ? 9 : 5, dp >= 10 ? 12 : 10, o(s, 4));
        return PASS;
      }
      if (s < 2){                                                    // 1 of a major
        var pre = h.hcp <= 7 && sup >= 5 && h.unbal;
        if (pre) return call(at(4, s), "raise to keep them out, 5+ trumps", 2, 8, o(s, 5));
        if (sup >= 3 && dp >= 13 && h.hcp <= 17) return call(at(4, s), "raise to game", 11, 17, o(s, 3));
        if (sup >= 4 && dp >= 11) return call(at(3, s), "limit raise, about 11 or 12", 9, 12, o(s, 4));
        if (sup >= 3 && dp >= 6 && dp <= 10) return call(at(2, s), "raise, 6 to 10", 5, 10, o(s, 3));
        if (s === 1 && S >= 4 && h.hcp + h.lenp >= 5 && !(S <= 5 && H === 3)) return call("1S", "4+ spades", 5, 17, {0: 4});
        if (p >= 13){
          var two = [1, 2, 3].filter(function(x){ return x > s && L[x] >= 5; }).sort(function(x, y){ return L[y] - L[x]; })[0]; if (two == null) two = 3;
          return call(at(2, two), "2/1: game values" + (L[two] >= 5 ? "" : ", may be short"), 12, 21, o(two, two === 3 ? 3 : 5));
        }
        if (passResp(h) && !(sup === 3 && dp > 3)) return PASS;
        return call("1N", "6 to 12, no fit yet", 5, 12);
      }
      // 1 of a minor
      if (passResp(h)) return PASS;
      if (H >= 4 && !(S > H) && !(L[2] > H && p > 12)) if (S <= H) return call("1H", "4+ hearts", 5, 17, {1: 4});
      if (S >= 4 && !(L[2] > S && p > 12)) return call("1S", "4+ spades", 5, 17, {0: 4});
      if (h.semi && h.hcp >= 13 && h.hcp <= 16) return call("3N", "13 to 16, balanced, no 4-card major", 13, 16, {0: 2, 1: 2, 2: 2, 3: 2});
      if (h.semi && h.hcp >= 11 && h.hcp <= 12) return call("2N", "11 or 12, balanced, no 4-card major", 11, 12, {0: 2, 1: 2, 2: 2, 3: 2});
      if (sup >= 5 || (s === 2 && sup >= 4)){ if (dp >= 10 && h.hcp <= 12) return call(at(3, s), "raise, about 10 to 12", 9, 12, o(s, 4)); if (h.hcp <= 9 && !h.flat) return call(at(2, s), "raise, 6 to 9", 5, 9, o(s, 4)); }
      if (s === 3 && L[2] >= 4) return call("1D", "4+ diamonds", 5, 17, {2: 4});
      if (h.hcp >= 11) return s === 2 && L[3] >= 4 ? call("2C", "4+ clubs, 11 or more", 11, 21, {3: 4}) : call("3N", "to play", 13, 17);
      return call("1N", "6 to 10, no 4-card major", 5, 10);
    }

    // our side started with 1NT (an opening or an overcall) and nobody has bid over it
    function ntBids(){
      var k = ours.map(function(a){ return a.c; }), first = ours[0]; if (k[0] !== "1N") return null;
      if (theirs.some(function(a){ return a.i > first.i; }) ) return null;
      var p = h.lengthpts, S = L[0], H = L[1], top = first.m.hi || 17, big = top <= 14 ? 13 : 10, r = k.slice(1).join(" "), M;
      if (first.seat !== me){
        if (!r){
          if (stayman(h) && p >= big - 1) return call("2C", "Stayman: asks for a 4-card major", big - 2, 20);
          if (transfer(h)){ M = S >= H ? 0 : 1; return call(M ? "2D" : "2H", "transfer: 5+ " + NAMES[M], 0, 20, o(M, 5)); }
          if (p >= big && h.hcp <= 17) return call("3N", "to play", big - 1, 17);
          if (p >= big - 1) return call("2N", "invites 3NT", big - 2, big - 1);
          return PASS;
        }
        if (/^2C 2[DHS]$/.test(r)){
          var x = SU.indexOf(r.charAt(4)); if (x < 2 && L[x] >= 4) return p >= big ? call(at(4, x), "to play", big - 1, 17, o(x, 4)) : call(at(3, x), "invites game", big - 2, big - 1, o(x, 4));
          return p >= big ? call("3N", "to play", big - 1, 17) : call("2N", "invites 3NT", big - 2, big - 1);
        }
        if (r === "2D 2H" || r === "2H 2S"){
          M = r === "2D 2H" ? 1 : 0; if (p < big - 1) return PASS;
          return p >= big ? (L[M] >= 6 ? call(at(4, M), "to play", big - 1, 17, o(M, 6)) : call("3N", "to play, or 4 of the major with a fit", big - 1, 17, o(M, 5))) : L[M] >= 6 ? call(at(3, M), "invites game", big - 2, big - 1, o(M, 6)) : call("2N", "invites game", big - 2, big - 1, o(M, 5));
        }
        return PASS;
      }
      if (r === "2C") return H >= 4 ? call("2H", "4 hearts", 0, 40, {1: 4}) : S >= 4 ? call("2S", "4 spades", 0, 40, {0: 4}) : call("2D", "no 4-card major", 0, 40);
      if (r === "2D") return call("2H", "accepts the transfer", 0, 40);
      if (r === "2H") return call("2S", "accepts the transfer", 0, 40);
      var last = k[k.length - 1], maxi = h.hcp >= top - 1; M = /^2D/.test(r) ? 1 : /^2H/.test(r) ? 0 : -1;
      if (last === "3N") return M >= 0 && L[M] >= 3 ? call(at(4, M), "to play", 0, 40, o(M, 3)) : PASS;
      if (last === "2N") return maxi ? (M >= 0 && L[M] >= 3 ? call(at(4, M), "to play", 0, 40) : call("3N", "to play", 0, 40)) : PASS;
      if (/^3[HS]$/.test(last)) return maxi ? call("4" + last.charAt(1), "to play", 0, 40) : PASS;
      return PASS;
    }
    function strongBids(){                                           // after our 2C opening
      var k = ours.map(function(a){ return a.c; }); if (k[0] !== "2C" || ours[0].i !== bids[0].i) return null;
      if (k.length === 2 && ours[0].seat === me){
        if (h.semi && h.l1 <= 5){ var c = h.hcp >= 25 ? "3N" : "2N"; if (can(c)) return call(c, h.hcp >= 25 ? "25 to 27, balanced" : "22 to 24, balanced", h.hcp >= 25 ? 25 : 22, h.hcp >= 25 ? 27 : 24, {0: 2, 1: 2, 2: 2, 3: 2}); }
        var s = h.lsuit; return low(s) <= 4 ? call(at(low(s), s), "strong, 5+ " + NAMES[s], 21, 30, o(s, 5)) : null;
      }
      if (k.length === 3 && ours[0].seat !== me){
        if (k[2] === "2N") return h.hcp >= 2 && can("3N") ? call("3N", "to play", 2, 9) : PASS;
        var t = SU.indexOf(k[2].charAt(1)); if (k[2] === "3N" || t < 0) return PASS;
        if (t < 2 && L[t] >= 3 && low(t) <= 4) return call(at(4, t), "to play", 0, 9, o(t, 3));
        if (can("3N")) return call("3N", "to play", 0, 9);
        return low(t) <= 5 ? call(at(low(t), t), "raise", 0, 9) : PASS;
      }
      if (k.length === 4 && ours[0].seat === me && k[3] === "3N" && /^2[HS]$/.test(k[2]) && L[SU.indexOf(k[2].charAt(1))] >= 6) return call("4" + k[2].charAt(1), "to play", 0, 40);
      return null;
    }

    // I opened 1 of a suit and partner answered
    function openerRebid(){
      var s = SU.indexOf(mine[0].c.charAt(1)), a = pard[pard.length - 1], b = a.c, t = SU.indexOf(b.charAt(1)), lv = +b.charAt(0), quiet = rho === "P" || rho === "X";
      if (b === "X") return answerDouble(a);
      if (b === "1N" ){
        if (!quiet) return null;
        if (h.semi && h.l1 <= 5) return h.hcp >= 18 ? call("2N", "18 or 19, balanced", 18, 19) : s < 2 && L[2] + L[3] >= 7 && h.hcp <= 17 && h.lt >= 9 ? lower() : PASS;
        if (h.l1 >= 6) return h.lengthpts >= 17 ? call(at(3, s), "a strong hand with 6+ " + NAMES[s], 16, 18, o(s, 6)) : call(at(2, s), "6+ " + NAMES[s] + ", minimum", 11, 15, o(s, 6));
        return lower();
      }
      if (t === s){                                                  // a raise
        var tp = h.working + h.lenp + (h.short <= 1 ? 1 : 0), hi = P.hi, low_ = P.lo;
        if (lv === 2){ if (s < 2){ if (tp >= 19) return call(at(4, s), "to play", 18, 21); if (tp >= 17 && low(s) <= 3) return call(at(3, s), "invites game", 16, 18); } else if (h.hcp >= 18 && h.semi && can("3N")) return call("3N", "to play", 18, 20); return quiet ? PASS : null; }
        if (lv === 3){ if (hi <= 8) return PASS; if (s < 2) return tp >= 14 ? call(at(4, s), "to play", 14, 21) : PASS; return h.hcp >= 14 && h.semi && can("3N") ? call("3N", "to play", 14, 20) : PASS; }
        return PASS;
      }
      if (b === "3N" || lv >= 4) return PASS;
      if (b === "2N") return h.lengthpts >= 14 ? (s < 2 && h.l1 >= 6 ? call(at(4, s), "to play", 13, 21) : call("3N", "to play", 13, 20)) : PASS;
      if (t < 0) return null;
      if (lv === 1){                                                 // a new suit at the 1-level: 1m1M2M, 1m1M1NT and so on
        if (!quiet) return L[t] >= 4 && low(t) <= (h.dummypts >= 16 ? 3 : 2) ? call(at(low(t), t), "raise, 4 " + NAMES[t], 11, 16, o(t, 4)) : L[t] >= 3 && low(t) <= 2 && h.unbal ? call(at(2, t), "raise", 11, 15, o(t, 3)) : null;
        if (L[t] >= 4 && t < 2) return h.dummypts >= 19 ? call(at(4, t), "raise to game, 18+", 17, 21, o(t, 4)) : h.dummypts >= 16 ? call(at(3, t), "raise, 16 to 18", 15, 18, o(t, 4)) : call(at(2, t), "raise, minimum", 11, 15, o(t, 4));
        if (h.semi && h.l1 <= 5 && h.hcp >= 18) return call("2N", "18 or 19, balanced", 18, 19, {0: 2, 1: 2, 2: 2, 3: 2});
        if (t === 2 && L[1] >= 4) return call("1H", "4 hearts", 11, 18, {1: 4});
        if (t > 0 && L[0] >= 4 && s !== 0) return call("1S", "4 spades", 11, 18, {0: 4});
        if (t < 2 && L[t] === 3 && h.unbal && h.hcp <= 15 && !(h.l1 === 6 && h.berry(h.lsuit) >= 19)) return call(at(2, t), "raise, minimum, 3 or 4 " + NAMES[t], 11, 15, o(t, 3));
        if (h.l1 >= 6 && L[s] === h.l1) return h.lengthpts >= 17 ? call(at(3, s), "a strong hand with 6+ " + NAMES[s], 16, 18, o(s, 6)) : call(at(2, s), "6+ " + NAMES[s] + ", minimum", 11, 15, o(s, 6));
        if (h.semi && h.l1 <= 5 && low(4) === 1 && h.hcp <= 14) return call("1N", "12 to 14, balanced", 11, 14, {0: 2, 1: 2, 2: 2, 3: 2});
        return lower();
      }
      // 2/1: we're going to game
      if (t === 1 && L[1] >= 3) return call("4H", "to play", 11, 17, {1: 3});
      if (s < 2 && L[s] >= 7) return call(at(4, s), "to play, a long suit", 11, 17, o(s, 7));
      if (h.l1 >= 6 && L[s] === h.l1 && low(s) <= 3) return call(at(low(s), s), "6+ " + NAMES[s], 11, 17, o(s, 6));
      if (h.semi) return h.hcp >= 17 && can("3N") ? call("3N", "extra values", 17, 19) : can("2N") ? call("2N", "balanced", 11, 16) : null;
      return lower() || null;

      // a second suit: any new suit at the 1-level or a lower one at the 2-level; a higher one at the 2-level is a reverse
      function lower(){
        var c = [0, 1, 2, 3].filter(function(x){ return x !== s && x !== t && L[x] >= 4 && theirSuits.indexOf(x) < 0; }).sort(function(x, y){ return L[y] - L[x]; });
        for (var i = 0; i < c.length; i++){ var x = c[i], l = low(x); if (l === 1 || (l === 2 && x > s) || (l === 2 && h.lengthpts >= 17)) return call(at(l, x), (l === 2 && x < s ? "a reverse, 17+, " : "") + "4+ " + NAMES[x], l === 2 && x < s ? 16 : 11, 18, o(x, 4)); if (l === 3 && x > s && h.lengthpts >= 18) return call(at(3, x), "a jump: 18+, 4+ " + NAMES[x], 17, 21, o(x, 4)); }
        if (L[s] >= 5 && low(s) <= 2) return call(at(low(s), s), "minimum, 5+ " + NAMES[s], 11, 15, o(s, 5));
        return low(4) === 1 ? call("1N", "12 to 14", 11, 14) : low(s) <= 2 ? call(at(low(s), s), "minimum", 11, 15) : s < 2 && L[3] >= 3 && low(3) === 2 ? call("2C", "3+ clubs", 11, 17, {3: 3}) : null;
      }
    }

    // partner doubled for takeout (or made a negative double)
    function answerDouble(a){
      var neg = /^negative/.test(a.m.m || ""), pen = /^penalty/.test(a.m.m || ""); if (pen) return PASS;
      var free = rho !== "P" && isBid(rho), p = h.lengthpts, t = theirSuits[theirSuits.length - 1], tb = theirBids[theirBids.length - 1].c, lv = +tb.charAt(0);
      if (rho !== "P" && rho !== "XX" && !free) free = true;
      if (t != null && !free && L[t] >= 5 && h.honors(t) >= 3 && h.hcp >= (lv === 1 ? 8 : 6)) return call("P", "", 0, 40);
      var cand = [0, 1, 2, 3].filter(function(s){ return theirSuits.indexOf(s) < 0 && (!neg || P.len[s] > 0 || L[s] >= 5 || s >= 2); });
      cand.sort(function(x, y){ var w = function(s){ return L[s] + (s < 2 && L[s] >= 4 ? 1.5 : 0) + (P.len[s] >= 4 ? 1 : 0) - low(s) * 0.4; }; return w(y) - w(x); });
      var s = cand[0], base = neg ? 11 : 0, x = p - base; if (s == null) return null;
      var l = low(s);
      if (free && x < (neg ? 0 : 6) + (l > 2 ? 3 : 0)) return PASS;
      if (stops() && t != null && h.semi && !(s < 2 && L[s] >= 4)){ var nl = low(4);
        if (x >= 12 && nl <= 3) return call("3N", "to play", 12 + base, 20); if (x >= 10 && nl <= 2) return call("2N", "10 to 12, their suit stopped", 10 + base, 12 + base); if (x >= 6 && nl === 1) return call("1N", "6 to 10, their suit stopped", 6 + base, 10 + base); }
      if (x >= 12 && s < 2 && L[s] >= 4 && l <= 4) return call(at(4, s), "to play", 11 + base, 20, o(s, 4));
      if (x >= 9 && l <= 2 && L[s] >= 4) return call(at(l + 1, s), "jump: 9 to 12, 4+ " + NAMES[s], 9 + base, 12 + base, o(s, 4));
      if (l > 4 || (free && l > 3) || (free && L[s] < 4)) return PASS;
      return call(at(l, s), free ? "natural, some values" : "answers the double, " + (neg ? "minimum" : "0 to 8"), base + (free ? 6 : 0), base + 9, o(s, Math.min(4, Math.max(3, L[s]))));
    }

    // partner overcalled, and I haven't bid
    function advance(){
      var a = pard[pard.length - 1], b = a.c;
      if (b === "X") return answerDouble(a);
      var t = SU.indexOf(b.charAt(1)), lv = +b.charAt(0), m = a.m, two = Object.keys(m.len || {}).filter(function(s){ return m.len[s] >= 5; }).map(Number);
      if (/^Michaels|^unusual/.test(m.m || "")){
        if (rho !== "P" && rho !== "X" && !two.some(function(s){ return L[s] >= 4; })) return PASS;
        var best = two.sort(function(x, y){ return L[y] - L[x] || x - y; })[0];
        if (a.m.mich && L[best] <= 1 && L[2] + L[3] >= 7 && low(3) <= 4) return Object.assign(call(at(low(3), 3), "pass or correct to your minor", 0, 10), {pc: 1});
        var v = h.dummypts, g = low(best);
        if (best < 2 && ((v >= 12 && L[best] >= 3) || (lv === 3 && v >= (L[best] >= 4 ? 9 : 11) && L[best] >= 3) || (L[best] >= 5 && !vulUs)) && g <= 4) return call(at(4, best), "to play", 0, 16, o(best, 3));
        return g <= (L[best] >= 4 || rho === "P" ? 4 : 3) ? call(at(g, best), "picks a suit", 0, 11, o(best, 2)) : PASS;
      }
      if (t < 0) return null;
      var weak = m.hi <= 10, sup = L[t], dp = h.dummypts, l = low(t);
      if (weak){ var fit = sup + P.len[t]; if (t < 2 && sup >= 2 && h.hcp >= 16 && l <= 4) return call(at(4, t), "to play", 14, 21); return sup >= 3 && l <= Math.min(fit - 6, 4) && !(vulUs && dp < 7) ? call(at(l, t), "raise to compete", 3, 12, o(t, 3)) : PASS; }
      if (sup >= 3){
        if (dp >= 14 && h.hcp >= 10 && t < 2 && l <= 4) return call(at(4, t), "to play", 11, 18, o(t, 3));
        if (dp >= 11 && l <= 3) return call(at(3, t), "raise, about 11 to 13", 9, 13, o(t, 3));
        if (sup >= 4 && !vulUs && l <= 3 && dp >= 5 && h.hcp <= 8) return call(at(3, t), "weak raise, 4+ trumps", 3, 8, o(t, 4));
        if (dp >= 7 && l <= (sup >= 4 ? 3 : 2)) return call(at(l, t), "raise, 7 to 10", 5, 10, o(t, 3));
        return PASS;
      }
      if (stops() && h.semi){ var nl = low(4); if (h.hcp >= 15 && nl <= 3) return call("3N", "to play", 14, 20); if (h.hcp >= 12 && nl <= 2) return call("2N", "12 to 14, their suit stopped", 12, 14); if (h.hcp >= 8 && h.hcp <= 11 && nl === 1) return call("1N", "8 to 11, their suit stopped", 8, 11); }
      var ls = h.lsuit; if (ls !== t && theirSuits.indexOf(ls) < 0 && good(h, ls) && h.hcp >= 9 && low(ls) <= 2) return call(at(low(ls), ls), "natural, a good " + NAMES[ls] + " suit", 9, 15, o(ls, 5));
      return PASS;
    }

    // everything later: add my points to what partner has shown, and bid to the level of our fit
    function generic(){
      if (!st.bid) return PASS;
      var oursNow = side(st.by) === mySide, lv = +st.bid.charAt(0), cur = SU.indexOf(st.bid.charAt(1)), passOut = calls.slice(-2).join() === "P,P", i, s;
      var fits = L.map(function(n, x){ return n + (P.len[x] || (pard.length ? 0 : 0)); });
      var major = fits[0] >= 8 && fits[0] >= fits[1] ? 0 : fits[1] >= 8 ? 1 : -1, minor = fits[2] >= 8 && fits[2] >= fits[3] ? 2 : fits[3] >= 8 ? 3 : -1;
      var mid = (P.lo + Math.min(P.hi, P.lo + 5)) / 2, my = h.working + (major >= 0 || minor >= 0 ? Math.max(h.lenp, h.dist * 0.6) : h.lenp * 0.7), tot = my + mid;
      // I promised a range already; don't bid the same points twice
      var myLo = 0, myHi = 40; mine.forEach(function(a){ if (a.m.lo != null){ myLo = Math.max(myLo, a.m.lo); myHi = Math.min(myHi, a.m.hi); } });
      var game = lv >= 5 || (lv === 4 && (cur === 0 || cur === 1 || cur === 4)) || st.bid === "3N";
      if (mine.length && isBid(mine[mine.length - 1].c) && mine[mine.length - 1].m.pc) return PASS;
      var pc = pard.length && pard[pard.length - 1].m.pc && oursNow; if (pc) return L[2] >= 5 && low(2) === +st.bid.charAt(0) ? call(at(low(2), 2), "corrects to diamonds", 0, 40, {2: 5}) : PASS;
      if (oursNow && /to play|raise to game/.test((pard.length && pard[pard.length - 1].m.m) || "")) return PASS;
      if (!(oursNow && game) && tot >= 25 && pard.length){
        if (major >= 0 && low(major) <= 4) return call(at(4, major), "to play", 0, 40);
        if (theirSuits.every(function(x){ return h.stop(x); }) && low(4) <= 3 && tot >= 25.5) return call("3N", "to play", 0, 40);
        if (minor >= 0 && tot >= 28 && low(minor) <= 5) return call(at(5, minor), "to play", 0, 40);
      }
      if (oursNow){
        if (game) return PASS;
        if (tot >= 23 && pard.length && mine.length < 3){
          if (major >= 0 && low(major) <= 3) return call(at(3, major), "invites game", Math.max(myLo, 10), 12, o(major, Math.min(L[major], 4)));
          if (low(4) === 2 && h.semi) return call("2N", "invites 3NT", Math.max(myLo, 10), 12);
        }
        // go back to a suit that fits better
        if (cur >= 0){
          var bestS = -1; for (s = 0; s < 4; s++) if (s !== cur && fits[s] >= 7 && fits[s] > fits[cur] && P.len[s] >= 2 && low(s) <= Math.max(2, lv) && (bestS < 0 || fits[s] > fits[bestS])) bestS = s;
          if (bestS >= 0 && fits[cur] < 7 + (lv > 2 ? 0 : 1)) return call(at(low(bestS), bestS), "prefers " + NAMES[bestS], myLo, Math.min(myHi, 12), o(bestS, 2));
          if (h.lsuit < 2 && h.l1 >= 6 && h.lsuit !== cur && fits[cur] <= 7 && low(h.lsuit) <= 2 && theirSuits.indexOf(h.lsuit) < 0) return call(at(2, h.lsuit), "to play, 6+ " + NAMES[h.lsuit], myLo, 12, o(h.lsuit, 6));
          if (fits[cur] <= 5 && h.lsuit !== cur && h.l1 >= 6 && low(h.lsuit) <= 3) return call(at(low(h.lsuit), h.lsuit), "to play, a long suit", myLo, 12, o(h.lsuit, 6));
        } else if (cur < 0 && lv === 1 && h.unbal && h.l1 >= 6 && low(h.lsuit) === 2) return call(at(2, h.lsuit), "to play, 6+ " + NAMES[h.lsuit], myLo, 12, o(h.lsuit, 6));
        return PASS;
      }
      // they have the last bid
      if (st.dbl) return PASS;
      var fs = major >= 0 ? major : minor, F = fs >= 0 ? fits[fs] : 0;
      if (fs >= 0 && pard.length){
        var up = low(fs), cap = Math.min(F - 6, 4); if (minor === fs && up === 4 && !(F >= 10)) cap = 3;
        if (up <= cap && !(game && F < 10) && !(game && vulUs) && tot >= (vulUs ? 19 : 16) + (up - 2) * 1.5) return call(at(up, fs), "competing, with a fit", myLo, Math.min(myHi, 15), o(fs, Math.min(5, L[fs])));
      }
      // penalty doubles: a trump stack, or clearly more than our share of the points
      var trick = cur >= 0 && L[cur] >= 4 && h.honors(cur) >= 3 && h.qt >= 1.5, solid = h.hcp + P.lo >= 24 && (cur < 0 || L[cur] >= 3 || lv >= 4) && h.qt >= 1.5;
      if (pard.length && (lv >= 4 || (lv === 3 && (solid || trick))) && ((trick && h.hcp + P.lo >= 15) || solid)) return call("X", "penalty", 8, 40);
      if (!pard.length && mine.length === 1 && passOut && lv <= 2){   // partner is silent: act again only with extra strength
        s = h.lsuit;
        if (mine[0].c === "X" && h.hcp >= 18 && h.l1 >= 5 && theirSuits.indexOf(s) < 0 && low(s) <= 3) return call(at(low(s), s), "a strong hand, 5+ " + NAMES[s], 17, 22, o(s, 5));
        if (isBid(mine[0].c) && cur >= 0 && L[cur] <= 2 && h.hcp >= 14) return call("X", "takeout, extra strength", 14, 21, unbid(cur, 3));
        if (h.l1 >= 6 && h.hcp >= 14 && theirSuits.indexOf(s) < 0 && low(s) <= 2) return call(at(low(s), s), "6+ " + NAMES[s] + ", extra strength", 14, 20, o(s, 6));
      }
      return PASS;
    }

    var r = null, first = bids[0];
    if (!first) r = opening();
    else if (!ours.length) r = defend();
    else {
      r = ntBids() || strongBids();
      // partner's last action was a takeout or negative double that I haven't answered
      var px = pard[pard.length - 1]; if (!r && px && px.c === "X" && (!mine.length || px.i > mine[mine.length - 1].i) && !/^penalty/.test(px.m.m || "")) r = answerDouble(px);
      if (!r && !mine.length) r = side(first.seat) === mySide ? respond() : advance();
      else if (!r && mine.length === 1 && pard.length === 1 && first.seat === me && /^1[CDHS]$/.test(first.c)) r = openerRebid();
      if (!r) r = generic();
    }
    return legal(dealer, calls, r.c) ? r : PASS;
  }
  return {seatAt: seatAt, state: state, over: over, legal: legal, contract: contract, look: look, bot: bot, isBid: isBid, side: side, val: val};
})();
if (typeof module !== "undefined") module.exports = Robots;
