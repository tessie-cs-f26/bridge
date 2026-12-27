// Solves deals in the background for Bid with a Partner. In: {id, deals: ["N:... ... ... ..."]}. Out, one per deal: {id, i, t} where
// t[strain][seat] is the number of tricks (strains: spades, hearts, diamonds, clubs, notrump; seats: N, E, S, W), or {id, error}
importScripts("dds.js");
var ready = Module().then(function(m){ m.ccall("SetMaxThreads", null, ["number"], [0]); return m; }), latest = 0;
function solve(m, pbn){
  var a = m._malloc(80), r = m._malloc(80), t = [];
  m.stringToUTF8(pbn, a, 80);
  var ok = m.ccall("CalcDDtablePBN", "number", ["number", "number"], [a, r]);
  for (var s = 0; s < 5; s++){ t.push([]); for (var h = 0; h < 4; h++) t[s].push(m.getValue(r + 4 * (4 * s + h), "i32")); }
  m._free(a); m._free(r);
  if (ok !== 1) throw new Error("solver code " + ok);
  return t;
}
onmessage = function(e){
  var job = e.data; latest = job.id;
  ready.then(function(m){
    var i = 0;
    (function step(){
      if (job.id !== latest || i >= job.deals.length) return;
      try { postMessage({id: job.id, i: i, t: solve(m, job.deals[i])}); } catch(x){ postMessage({id: job.id, error: String(x && x.message || x)}); return; }
      i++; setTimeout(step, 0);                                      // a newer hand cancels this one
    })();
  }).catch(function(x){ postMessage({id: job.id, error: String(x && x.message || x)}); });
};
