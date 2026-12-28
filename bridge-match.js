// Partnership Match Game: both partners answer the same question about their agreements, privately, and score when they match.
// Two devices: the player who starts the table is the host (seat S) and keeps the game; the other (seat N) shows what the host sends.
// The connection code is the same as in bridge-together.js: a fix in one belongs in the other too.
var MatchQs = (function(){
  // a: the calls from the dealer on, ending with the call in question. c: the choices; the one that starts with "~" is the sheet's own
  // "other", which asks for a few words, and the rest get a "Something else" choice for that. n: a note on the call with a star
  var BLACK = "Regular Blackwood (aces only)", NEVER = "I’d never bid this (and hope my partner wouldn’t either)";
  var Q = [
    [1, "Doubles", "1H P 1N 2C X", ["Takeout", "Penalty"]],
    [2, "Doubles", "1D 1H 2H X", ["Lead a heart", "“They stole my bid”", "Responsive (the other two suits)"]],
    [3, "Doubles", "1S P P X 2S X", ["Penalty", "Responsive"]],
    [4, "Doubles", "1H P 2H X 3H X", ["Penalty", "Responsive"]],
    [5, "Doubles", "1D P P 1N 2C X", ["Penalty", "Takeout", "Stayman"]],
    [6, "Passes", "1D 1S 2S P 3D X XX P", ["Penalty: happy to defend 3D redoubled", "Nothing to say"]],
    [7, "Passes", "1S 3H 4S 5H P", ["Forcing (partner must act)", "Not forcing (partner may pass)", "Depends on the vulnerability"]],
    [8, "4NT bids", "1S 4H 4N", [BLACK, "Keycard in S", "Takeout", "Slam try in S, not keycard"]],
    [9, "4NT bids", "4N", [BLACK, "The minors", "A very strong balanced hand", "Asks for specific aces"]],
    [10, "4NT bids", "1D 1S 2C 4S 4N", [BLACK, "Keycard in D", "Keycard in C", "General slam try in C", "Takeout (such as 6 D and 3 C)", "To play"]],
    [11, "2NT bids", "1S 2D 2H P 2S P 2N", ["Forcing", "Not forcing"]],
    [12, "2NT bids", "1D 1S X 2S P P 2N", ["Natural, inviting 3NT", "Two or more places to play", "Lebensohl"]],
    [13, "2NT bids", "1H P P 2N", ["The minors", "Balanced, about 19 to 21", "~Other"]],
    [14, "Potpourri", "1C P 1H P 3C P 4C", ["Natural, invitational", "Natural, forcing", "Keycard in C"]],
    [15, "Potpourri", "1S 1N 2C 2D", ["Natural, to play", "Natural, forcing", "Transfer to H"]],
    [16, "Potpourri", "1S P 5D", ["Natural, to play", "Exclusion keycard", NEVER]],
    [17, "Potpourri", "1D P 1S 2H 4C", ["Natural, not forcing", "Natural, forcing", "Splinter in support of S"]],
    [18, "Potpourri", "1C P 1H 1S X* P 2D", ["Game forcing", "Not forcing", "Forcing for one round", "We don’t play this as a support double"], "3-card heart support"],
    [19, "Potpourri", "1D* 2D", ["Natural", "Michaels"], "Precision: could be a singleton"],
    [20, "Potpourri", "1H P 2C P 2S", ["A reverse, promising 17+", "No extras promised", "Some extras promised (15+?)"]],
    [21, "Potpourri", "3C 3N P 4H", ["To play", "Transfer to S", "~Something else"]],
    [22, "Doubles", "1H P 3D* X", ["Asks for a D lead", "Takeout of H", "Suggests a save in D"], "Artificial: a limit raise with 4 trumps", "You’re not vulnerable. They are."],
    [23, "Doubles", "1C 1H P 2C X", ["Lead a club", "“They stole my bid”", "Takeout of H"]],
    [24, "Doubles", "1H P 1N P 2H X", ["Penalty", "Takeout"]],
    [25, "Doubles", "1H 1N 2H P P X", ["Penalty", "Takeout"]],
    [26, "Passes", "1H P 2H X XX P", ["Penalty: wants to defend 2H redoubled", "Nothing to say"]],
    [27, "Passes", "1D X XX 2H P", ["Forcing (partner must act)", "Not forcing (partner may pass)", "Depends on the vulnerability"]],
    [28, "2NT bids", "1H 2S P P X P 2N", ["Takeout", "Natural", "Lebensohl"]],
    [29, "Potpourri", "1D* P 1S 2D", ["Natural", "Michaels"], "Precision: could be a singleton"],
    [30, "Potpourri", "1C P 1S P 2H P 4C", ["Splinter in support of H", "Natural, highly invitational", "Natural, forcing", "Keycard in C"]],
    [31, "Potpourri", "2N P 3C P 3D P 4H", ["Natural, to play", "S (delayed Texas), could be weak", "S (delayed Texas), a slam try", "~Other"]],
    [32, "Potpourri", "1S P 5C", ["Natural, to play", "Exclusion keycard", NEVER]],
    [33, "Potpourri", "1S P 2D P 2N P 3S P 3N", ["“Non-serious” slam try", "“Serious” slam try", "Natural, a suggestion to play"]],
    [34, "Potpourri", "", ["Suit preference", "Shows the J, and may want the suit continued"], "", "Signals at trick 1 against a suit contract. Partner leads the ace of a side suit, and dummy has a singleton there. Third hand plays the queen. What does it usually mean?"]
  ].map(function(q){
    var c = q[3].slice(), k = c.findIndex(function(x){ return x.charAt(0) === "~"; });
    if (k < 0){ k = c.length; c.push("Something else"); } else c[k] = c[k].slice(1);
    return {id: q[0], sec: q[1], a: q[2] ? q[2].split(" ") : [], c: c, w: k, n: q[4] || "", pre: q[5] || ""};
  });
  var SETS = {main: {name: "Main set", from: 1, to: 21}, bonus: {name: "Bonus set", from: 22, to: 34}, all: {name: "All questions", from: 1, to: 34}};
  function ids(set){ var s = SETS[set] || SETS.main; return Q.filter(function(q){ return q.id >= s.from && q.id <= s.to; }).map(function(q){ return q.id; }); }
  function get(id){ return Q[id - 1]; }
  function norm(s){ return String(s || "").toLowerCase().replace(/[^a-z0-9♠♥♦♣]+/g, " ").trim(); }
  // true, false, or null when both wrote something and only they can say whether it means the same
  function match(q, x, y){
    if (x.c !== y.c) return false;
    if (x.c !== q.w) return true;
    return norm(x.w) === norm(y.w) ? true : null;
  }
  return {Q: Q, SETS: SETS, ids: ids, get: get, match: match};
})();
if (typeof module !== "undefined") module.exports = MatchQs;

if (typeof document !== "undefined") (function(){
  var $ = function(id){ return document.getElementById(id); };
  var PRE = "tessie-bridge-match-", KEY = "bridge-match", TITLE = "Partnership Match Game";
  var role = "", code = "", myName = "", client = "", peer = null, conn = null, G = null, view = null, lastSeen = 0, joinedOnce = false, retry = 0, set = "main";
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;"}[c]; }); }
  function clean(s, n){ return String(s || "").replace(/\s+/g, " ").trim().slice(0, n || 20); }
  function rnd(n){ return Math.floor(Math.random() * n); }
  function say(t, bad){ $("msg").textContent = t; $("msg").className = "msg" + (bad ? " bad" : ""); }
  function show(id){ ["login", "waiting", "game"].forEach(function(x){ $(x).hidden = x !== id; }); document.body.classList.toggle("playing", id === "game"); }
  function peerOpts(){ return Object.assign({debug: 0}, window.PAIR_PEER || {}); }
  function other(s){ return s === "N" ? "S" : "N"; }

  // ----- remember the table in this tab, so a refresh comes back to it -----
  function store(){ try { sessionStorage.setItem(KEY, JSON.stringify({role: role, code: code, name: myName, client: client, G: role === "host" ? G : null})); } catch(e){} }
  function forget(){ try { sessionStorage.removeItem(KEY); } catch(e){} }

  // ----- the host runs the game -----
  // phases: wait (for the partner), ask (answering in private), show (both answers), final
  function newGame(){ return {names: {S: myName, N: ""}, on: false, guest: "", ids: MatchQs.ids(set), n: 0, phase: "wait", picks: {}, ready: {}, log: []}; }
  function newRound(ids){ G.ids = ids; G.n = 0; G.log = []; nextQ(); }
  function nextQ(){ G.n++; G.picks = {}; G.ready = {}; G.match = null; G.phase = "ask"; push(); }
  function hostPick(seat, n, p){
    if (!G || G.phase !== "ask" || n !== G.n || !G.on || !p) return;
    var q = MatchQs.get(G.ids[n - 1]), c = Math.floor(+p.c), w = clean(p.w, 80);
    if (!(c >= 0 && c < q.c.length) || (c === q.w && !w)) return;
    G.picks[seat] = {c: c, w: c === q.w ? w : ""};
    if (G.picks.N && G.picks.S){ G.phase = "show"; G.match = MatchQs.match(q, G.picks.N, G.picks.S); }
    push();
  }
  // both wrote their own answer: either partner says whether they meant the same thing
  function hostSame(n, ok){ if (!G || G.phase !== "show" || n !== G.n || G.match !== null || !G.on) return; G.match = !!ok; push(); }
  function hostReady(seat, n){
    if (!G || G.phase !== "show" || n !== G.n || !G.on || G.match === null) return;
    G.ready[seat] = true;
    if (!(G.ready.N && G.ready.S)){ push(); return; }
    G.log.push({id: G.ids[G.n - 1], N: G.picks.N, S: G.picks.S, ok: G.match});
    if (G.n >= G.ids.length){ G.phase = "final"; push(); } else nextQ();
  }
  function labels(n){ return n.N && n.N.toLowerCase() === n.S.toLowerCase() ? {S: n.S + " 1", N: n.N + " 2"} : {S: n.S, N: n.N}; }
  // a partner's answer isn't sent until both have answered
  function viewFor(seat){
    var open = G.phase === "show", v = {t: "view", seat: seat, names: labels(G.names), on: G.on, n: G.n, len: G.ids.length, id: G.ids[G.n - 1], phase: G.phase, ready: G.ready, match: open ? G.match : null,
      mine: G.picks[seat] || null, theirs: open ? G.picks[other(seat)] : null, done: !!G.picks[other(seat)], hits: G.log.filter(function(x){ return x.ok; }).length + (open && G.match ? 1 : 0), log: G.phase === "final" ? G.log : null};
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
        if (G.phase === "wait") nextQ(); else if (was && was.toLowerCase() !== now.toLowerCase()) newRound(G.ids); else push();   // a different partner starts over
        return;
      }
      if (c !== conn) return;
      lastSeen = Date.now();
      if (m.t === "pick") hostPick("N", m.n, m.p);
      else if (m.t === "same") hostSame(m.n, !!m.ok);
      else if (m.t === "ready") hostReady("N", m.n);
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
    role = ""; reopen = null; if (lock && lock.release) lock.release().catch(function(){}); clearTimeout(retry); closeLines(); if (peer) peer.destroy(); peer = conn = null; needRelay = false; G = view = null; joinedOnce = false; drawn = "";
    forget(); document.title = TITLE; show("login"); say(text || "", bad); $("start").disabled = $("join").disabled = false;
  }
  function leave(){ send({t: "bye"}); setTimeout(function(){ reset("", false); }, 150); }

  // ----- drawing -----
  var SUIT = {S: ["♠", "blk", "spades"], H: ["♥\uFE0E", "red", "hearts"], D: ["♦\uFE0E", "org", "diamonds"], C: ["♣", "grn", "clubs"]};
  function sym(s){ return "<span class=\"" + SUIT[s][1] + "\" role=\"img\" aria-label=\"" + SUIT[s][2] + "\">" + SUIT[s][0] + "</span>"; }
  // suit letters standing alone or after a number become symbols: "Keycard in S", "defend 3D redoubled"
  function txt(s){ return esc(s).replace(/(^|[ ])([1-7]?)([SHDC])(?=$|[ ,.])/g, function(m, a, n, x){ return a + n + sym(x); }); }
  function call(b){ var c = b.replace("*", ""), st = b !== c ? "<sup>*</sup>" : ""; return (c === "P" ? "Pass" : c === "X" ? "Dbl" : c === "XX" ? "Rdbl" : c.charAt(0) + (c.charAt(1) === "N" ? "NT" : sym(c.charAt(1)))) + st; }
  function auctionHTML(q){
    if (!q.a.length) return "";
    var last = q.a.length - 1, us = last % 2, cols = q.a.length === 1 ? 1 : 4;
    var h = "<table class=\"auc\"><thead><tr>";
    for (var i = 0; i < cols; i++) h += "<th scope=\"col\"" + (i % 2 === us ? " class=\"us\"" : "") + ">" + (cols === 1 ? "Opening bid" : i % 2 === us ? "Your side" : "Them") + "</th>";
    h += "</tr></thead><tbody>";
    for (var r = 0; r <= last; r += cols){
      h += "<tr>";
      for (var k = 0; k < cols; k++){ var b = q.a[r + k]; h += "<td class=\"" + (k % 2 === us ? "us" : "them") + (r + k === last ? " key" : "") + "\">" + (b ? r + k === last ? "<u>" + call(b) + "</u>?" : call(b) : "") + "</td>"; }
      h += "</tr>";
    }
    return h + "</tbody></table>" + (q.n ? "<p class=\"note\">* " + esc(q.n) + "</p>" : "");
  }
  function askLine(q){
    if (!q.a.length) return "";
    var b = q.a[q.a.length - 1];
    return b === "X" ? "What does this double mean?" : b === "P" ? "What does this pass mean?" : "What does this " + call(b) + " mean?";
  }
  function pickText(q, p){ return p.c === q.w ? "“" + esc(p.w) + "”" : txt(q.c[p.c]); }
  function letter(i){ return "ABCDEFGH".charAt(i); }
  // what's being typed is kept here, because the page is redrawn whenever the partner does something
  var typing = {key: "", open: false, text: ""}, drawn = "";
  function choicesHTML(v, q){
    var over = v.phase === "show", mate = other(v.seat);
    return "<div class=\"choices\" role=\"group\" aria-label=\"Answers\">" + q.c.map(function(c, i){
      var me = v.mine && v.mine.c === i, th = over && v.theirs.c === i, w = i === q.w;
      var tags = over && !w ? (me ? "<span class=\"tag me\">" + esc(v.names[v.seat]) + "</span>" : "") + (th ? "<span class=\"tag\">" + esc(v.names[mate]) + "</span>" : "") : "";
      var said = w && !over && me ? ": “" + esc(v.mine.w) + "”" : w && !over ? "…" : "";
      var words = w && over ? (me ? "<span class=\"wrote\">" + esc(v.names[v.seat]) + ": “" + esc(v.mine.w) + "”</span>" : "") + (th ? "<span class=\"wrote\">" + esc(v.names[mate]) + ": “" + esc(v.theirs.w) + "”</span>" : "") : "";
      return "<button type=\"button\" class=\"ch" + (me || (w && typing.open && !over) ? " on" : "") + (me && th && v.match ? " hit" : "") + (over && !me && !th ? " dim" : "") + "\" data-pick=\"" + i + "\"" + (over || !v.on ? " disabled" : "") + " aria-pressed=\"" + !!me + "\"><b>" + letter(i) + "</b><span class=\"ct\">" + txt(c) + said + words + "</span>" + tags + "</button>";
    }).join("") + "</div>";
  }
  function writeHTML(v){
    return "<form class=\"write\" id=\"writeForm\"><label for=\"own\">What does it mean to you?</label><div class=\"row3\"><input id=\"own\" maxlength=\"80\" autocomplete=\"off\" value=\"" + esc(typing.text) + "\"><button class=\"primary sm\"" + (v.on ? "" : " disabled") + ">Use this</button></div></form>";
  }
  function plainAuction(q){ return q.a.length ? q.a.map(function(b, i){ return i === q.a.length - 1 ? "<u>" + call(b) + "</u>?" : call(b); }).join(" – ") : "Partner leads an ace, dummy has a singleton, third hand plays the queen"; }
  function finalHTML(v){
    var n = v.log.length, hit = v.log.filter(function(x){ return x.ok; }).length, miss = v.log.filter(function(x){ return !x.ok; }), mate = other(v.seat);
    var h = "<div class=\"res\"><div class=\"big\">" + hit + " of " + n + "</div><p>" + (hit === n ? "You matched on every one!" : "You two matched on " + Math.round(100 * hit / n) + "%.") + "</p></div>";
    if (miss.length) h += "<h3 class=\"sec\">Talk these over</h3><ol class=\"talk\">" + miss.map(function(x){ var q = MatchQs.get(x.id);
      return "<li value=\"" + x.id + "\"><div class=\"pa\">" + plainAuction(q) + "</div>" + (q.n ? "<div class=\"note\">* " + esc(q.n) + "</div>" : "") + (q.a.length && q.pre ? "<div class=\"note\">" + esc(q.pre) + "</div>" : "") + "<div><b>" + esc(v.names[v.seat]) + ":</b> " + pickText(q, x[v.seat]) + "</div><div><b>" + esc(v.names[mate]) + ":</b> " + pickText(q, x[mate]) + "</div></li>"; }).join("") + "</ol>";
    var good = v.log.filter(function(x){ return x.ok; });
    if (good.length) h += "<details class=\"rules\"><summary>What you agree on (" + good.length + ")</summary><ol class=\"talk\">" + good.map(function(x){ var q = MatchQs.get(x.id); return "<li value=\"" + x.id + "\"><div class=\"pa\">" + plainAuction(q) + "</div><div>" + pickText(q, x[v.seat]) + "</div></li>"; }).join("") + "</ol></details>";
    h += "<div class=\"acts\">" + (v.seat === "S" ? (miss.length ? "<button type=\"button\" class=\"primary\" data-again=\"miss\"" + (v.on ? "" : " disabled") + ">Try those " + (miss.length === 1 ? "one" : miss.length) + " again</button>" : "") +
      ["main", "bonus"].map(function(s){ return "<button type=\"button\" class=\"ghost\" data-again=\"" + s + "\"" + (v.on ? "" : " disabled") + ">" + MatchQs.SETS[s].name + "</button>"; }).join("") : "<span>" + esc(v.names.S) + " can start another round.</span>");
    return h;
  }
  function render(){
    var v = view; if (!v) return;
    if (v.phase === "wait"){ show("waiting"); return; }
    show("game");
    var mate = other(v.seat), q = MatchQs.get(v.id), key = v.id + ":" + v.n, stamp = key + v.phase, fin = v.phase === "final";
    if (typing.key !== key) typing = {key: key, open: false, text: ""};
    if (v.phase !== "ask") typing.open = false;
    document.title = (v.phase === "ask" && !v.mine && v.on ? "● Your answer" : TITLE);
    var h = "<div class=\"bar\"><span>Table <b>" + esc(code) + "</b> · " + (fin ? "Finished" : "Question <b>" + v.n + "</b> of " + v.len) + "</span>" + (fin ? "" : "<span>Matches: <b>" + v.hits + "</b></span>") + "</div>";
    if (!v.on) h += "<div class=\"banner\" role=\"alert\">" + esc(v.names[mate]) + " isn’t connected right now. Your place is saved and the game goes on when they’re back" + (v.seat === "S" ? ", using the code <b>" + esc(code) + "</b>" : "") + ".</div>";
    if (fin) h += finalHTML(v);
    else {
      h += "<h2 class=\"qsec\">" + esc(q.sec) + "</h2>" + (q.pre ? "<p class=\"pre\">" + esc(q.pre) + "</p>" : "") + auctionHTML(q) + (q.a.length ? "<p class=\"askl\">" + askLine(q) + "</p>" : "");
      if (v.phase === "show"){
        h += "<div class=\"verdict " + (v.match === null ? "" : v.match ? "good" : "bad") + "\" role=\"status\">" + (v.match === null ? "You both wrote your own answer. Do they mean the same thing?" : v.match ? "✓ You match!" : "✗ You don’t match. Talk it over!") + "</div>";
      }
      h += choicesHTML(v, q);
      if (v.phase === "ask"){
        if (typing.open) h += writeHTML(v);
        h += "<p class=\"turn off\" role=\"status\">" + (v.mine ? "Locked in. Waiting for " + esc(v.names[mate]) + "… You can change it until they answer." : v.done ? esc(v.names[mate]) + " has answered. Your turn!" : "Pick what you think " + esc(v.names[mate]) + " will pick too.") + "</p><div class=\"acts\">";
      } else {
        h += "<div class=\"acts\">" + (v.match === null ? "<button type=\"button\" class=\"primary\" data-same=\"1\"" + (v.on ? "" : " disabled") + ">Yes, a match</button><button type=\"button\" class=\"ghost\" data-same=\"0\"" + (v.on ? "" : " disabled") + ">No</button>"
          : v.ready[v.seat] ? "<span role=\"status\">Waiting for " + esc(v.names[mate]) + "…</span>" : "<button type=\"button\" class=\"primary\" data-next" + (v.on ? "" : " disabled") + ">" + (v.n >= v.len ? "See how you did" : "Next question") + "</button>" + (v.ready[mate] ? "<span role=\"status\">" + esc(v.names[mate]) + " is ready.</span>" : ""));
      }
    }
    h += "<button type=\"button\" class=\"link\" data-leave>Leave the table</button></div>";
    var ae = document.activeElement, sel = ae && ae.id === "own" ? [ae.selectionStart, ae.selectionEnd] : null, was = ae && $("game").contains(ae) && ae.dataset.pick;
    $("game").innerHTML = h;
    if (sel && $("own")){ $("own").focus({preventScroll: true}); $("own").setSelectionRange(sel[0], sel[1]); }
    else if (was && v.phase === "ask" && stamp === drawn){ var bt = $("game").querySelector("[data-pick=\"" + was + "\"]"); if (bt) bt.focus({preventScroll: true}); }
    if (stamp !== drawn && v.phase !== "show") window.scrollTo(0, 0);
    drawn = stamp;
  }
  function pick(i, w){
    var v = view; if (!v || v.phase !== "ask" || !v.on) return;
    var q = MatchQs.get(v.id); if (!(i >= 0 && i < q.c.length)) return;
    if (i === q.w && !w){ typing.open = true; if (v.mine && v.mine.c === q.w && !typing.text) typing.text = v.mine.w; render(); $("own").focus(); return; }
    typing.open = false;
    var p = {c: i, w: w || ""};
    if (role === "host") hostPick("S", v.n, p); else { send({t: "pick", n: v.n, p: p}); v.mine = p; render(); }
  }
  function same(ok){ var v = view; if (!v || v.phase !== "show" || v.match !== null || !v.on) return; if (role === "host") hostSame(v.n, ok); else send({t: "same", n: v.n, ok: ok}); }
  function ready(){ var v = view; if (!v || v.phase !== "show" || v.match === null || v.ready[v.seat] || !v.on) return; if (role === "host") hostReady("S", v.n); else { send({t: "ready", n: v.n}); v.ready[v.seat] = true; render(); } }
  function askLeave(){ if (window.askQuit) askQuit(leave, function(){ return !!role; }); else leave(); }
  $("game").addEventListener("click", function(e){
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.pick) pick(+b.dataset.pick); else if (b.dataset.same) same(b.dataset.same === "1");
    else if (b.dataset.again){ if (role === "host" && G && G.on && G.phase === "final") newRound(b.dataset.again === "miss" ? G.log.filter(function(x){ return !x.ok; }).map(function(x){ return x.id; }) : MatchQs.ids(b.dataset.again)); }
    else if (b.hasAttribute("data-next")) ready(); else if (b.hasAttribute("data-leave")) askLeave();
  });
  $("game").addEventListener("input", function(e){ if (e.target.id === "own") typing.text = e.target.value; });
  $("game").addEventListener("submit", function(e){ e.preventDefault(); var w = clean(typing.text, 80); if (w && view) pick(MatchQs.get(view.id).w, w); else if ($("own")) $("own").focus(); });
  window.addEventListener("keydown", function(e){
    if (!view || $("game").hidden || e.ctrlKey || e.metaKey || e.altKey || e.repeat || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    var k = e.key.toUpperCase();
    if (/^[A-H]$/.test(k)){ var had = typing.open; pick("ABCDEFGH".indexOf(k)); if (typing.open && !had) e.preventDefault(); }   // don't type the letter in the box it opens
    else if (/^[1-8]$/.test(k)){ pick(+k - 1); if (typing.open) e.preventDefault(); }
    else if (k === "ENTER" && e.target.tagName !== "BUTTON" && e.target.tagName !== "A" && e.target.tagName !== "SUMMARY") ready();
  });

  // ----- logging in -----
  function setSet(s){ set = MatchQs.SETS[s] ? s : "main"; document.querySelectorAll("[data-set]").forEach(function(b){ b.setAttribute("aria-pressed", String(b.dataset.set === set)); }); }
  document.querySelectorAll("[data-set]").forEach(function(b){ b.addEventListener("click", function(){ setSet(b.dataset.set); }); });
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
    if (phone){ navigator.share({title: TITLE, text: "Join my Match Game table: " + code, url: u}).catch(function(){}); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function(){ b.textContent = "Copied"; }, function(){ window.prompt("Copy this link:", u); }).then(function(){ setTimeout(function(){ b.textContent = "Copy the link"; }, 1500); });
  });
  try { $("name").value = localStorage.getItem("trivia:name") || ""; } catch(e){}
  var q = (location.search.match(/[?&]table=([A-Za-z]{4})\b/) || [])[1]; if (q) $("code").value = q.toUpperCase();
  var old = null; try { old = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch(e){}
  if (old && old.code && (!q || q.toUpperCase() === old.code)){
    code = old.code; myName = old.name; client = old.client;
    if (old.role === "host" && old.G && old.G.ids){ G = old.G; G.on = false; host(true); if (G.phase !== "wait"){ push(); } }
    else if (old.role === "guest"){ joinedOnce = false; say("Going back to table " + code + "…"); $("start").disabled = $("join").disabled = true; guest(); }
  }
})();
