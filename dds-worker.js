// Solves deals in the background for Bid with a Partner. In: {id, deals: ["N:... ... ... ..."]}. Out, one per deal: {id, i, t} where
// t[strain][seat] is the number of tricks (strains: spades, hearts, diamonds, clubs, notrump; seats: N, E, S, W), or {id, error}
importScripts("dds.js");
var ready = Module().then(function(m){ m.ccall("SetMaxThreads", null, ["number"], [0]); return m; }), latest = 0;
// only N and S as declarer (seats 0 and 2; E and W stay 0) unless asked: it takes about a third less time.
// The struct for SolveBoardPBN: trump, leader, 3 suits and 3 ranks of the current trick (none), then the cards; the answer's scores start at int 41
// want: "all" for every strain and declarer, or a list of [strain, seat] pairs; left out, it is every strain with N or S as declarer
function solve(m, pbn, want){
  var d = m._malloc(112), f = m._malloc(216), t = [];
  try {
    for (var i = 0; i < 8; i++) m.setValue(d + 4 * i, 0, "i32");
    m.stringToUTF8(pbn, d + 32, 80);
    for (var s = 0; s < 5; s++){
      t.push([0, 0, 0, 0]);
      for (var h = 0; h < 4; h++){
        if (want === "all" ? false : want ? !want.some(function(w){ return w[0] === s && w[1] === h; }) : h % 2) continue;
        m.setValue(d, s, "i32"); m.setValue(d + 4, (h + 1) % 4, "i32");    // the player after declarer leads
        var ok = m.ccall("SolveBoardPBN", "number", ["number", "number", "number", "number", "number", "number"], [d, -1, 1, 0, f, 0]);
        if (ok !== 1) throw new Error("solver code " + ok);
        t[s][h] = 13 - m.getValue(f + 164, "i32");
      }
    }
  } finally { m._free(d); m._free(f); }
  return t;
}
onmessage = function(e){
  var job = e.data; latest = job.id;
  ready.then(function(m){
    var i = 0;
    (function step(){
      if (job.id !== latest || i >= job.deals.length) return;
      try { postMessage({id: job.id, i: i, t: solve(m, job.deals[i], job.want && job.want[i])}); } catch(x){ postMessage({id: job.id, error: String(x && x.message || x)}); return; }
      i++; setTimeout(step, 0);                                      // a newer hand cancels this one
    })();
  }).catch(function(x){ postMessage({id: job.id, error: String(x && x.message || x)}); });
};
