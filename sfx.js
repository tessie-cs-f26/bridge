// Sound effects for the bridge games: a short ding when you're right, a buzzer when you're wrong,
// a softer buzz for "not quite" (part credit, or a right bid when there was a better one),
// a little tune each time your streak reaches a multiple of 5, a melody at 25, a longer one at 50,
// and an arcade-style power-down when a streak of 10 or more ends.
// A small speaker button (bottom right) mutes them; the choice is remembered on this device for every bridge game.
(function(){
  var KEY = "bridge:mute", ctx = null, muted = false;
  try { muted = localStorage.getItem(KEY) === "1"; } catch(e){}
  function ac(){
    if (!ctx){ var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  function tone(freq, start, len, type, vol){
    var a = ac(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + start;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(a.destination);
    o.start(t); o.stop(t + len + 0.02);
  }
  function right(){ if (muted) return; tone(880, 0, 0.18, "sine", 0.18); tone(1320, 0.09, 0.28, "sine", 0.14); }
  // C E G C climbing, then the whole chord: about a second long
  function tune(){
    if (muted) return;
    [523.25, 659.25, 783.99, 1046.5].forEach(function(f, i){ tone(f, i * 0.11, 0.24, "triangle", 0.17); });
    [783.99, 1046.5, 1318.5].forEach(function(f){ tone(f, 0.48, 0.65, "triangle", 0.1); });
  }
  // plays a melody: notes are [MIDI number or 0 for a rest, length in beats]
  function song(notes, beat, type, vol){
    var t = 0;
    notes.forEach(function(n){
      if (n[0]) [].concat(n[0]).forEach(function(m){ tone(440 * Math.pow(2, (m - 69) / 12), t, n[1] * beat * 1.15, type, vol); });
      t += n[1] * beat;
    });
  }
  // 25 in a row: about two and a half seconds
  function gold(){
    if (muted) return;
    song([[67,1],[72,1],[76,1],[79,2],[76,1],[81,2],[79,1],[83,1],[86,2],[[76,79,84],5]], 0.14, "square", 0.045);
    song([[48,3],[55,3],[53,3],[55,3],[[36,48],5]], 0.14, "triangle", 0.16);
  }
  // 50 in a row: a longer victory march with a climb at the end, about five and a half seconds
  function cherry(){
    if (muted) return;
    song([[72,1.5],[72,0.5],[79,2],[76,1],[79,1],[84,2],[81,1.5],[79,0.5],[77,2],[81,1],[84,1],[86,2],
          [79,1],[83,1],[86,1],[88,1],[91,2],[86,1],[88,1],[[79,84,88],2],[0,0.5],[[84,88,91],0.5],[[84,88,91,96],5]], 0.17, "square", 0.04);
    song([[48,2],[55,2],[52,2],[55,2],[53,2],[57,2],[53,2],[50,2],[55,2],[59,2],[55,2],[43,2],[48,3],[[36,48],5]], 0.17, "triangle", 0.15);
  }
  // a streak of 10 or more ends: an arcade-style power-down, a wobble that slides down and slows, then two thumps
  function lost(){
    if (muted) return;
    var a = ac(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain(), w = a.createOscillator(), d = a.createGain(), t = a.currentTime;
    o.type = "square"; o.frequency.setValueAtTime(740, t); o.frequency.exponentialRampToValueAtTime(85, t + 1.35);
    w.type = "triangle"; w.frequency.setValueAtTime(15, t); w.frequency.linearRampToValueAtTime(5, t + 1.35);
    d.gain.setValueAtTime(130, t); d.gain.linearRampToValueAtTime(18, t + 1.35);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.1, t + 0.02); g.gain.setValueAtTime(0.1, t + 1.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    w.connect(d); d.connect(o.frequency); o.connect(g); g.connect(a.destination);
    o.start(t); w.start(t); o.stop(t + 1.45); w.stop(t + 1.45);
    tone(98, 1.5, 0.16, "square", 0.08); tone(65, 1.72, 0.4, "square", 0.08);
  }
  // some games count the answer right after they ask for a sound, so wait for that before checking the streak
  function play(ok){
    setTimeout(function(){
      var q = window.Quiz || {}, up = q.reached ? q.reached() : 0;
      var near = q.near && q.near();
      if (!ok) return (q.lost && q.lost() >= 10) ? lost() : near ? almost() : wrong();
      if (up === 50) cherry(); else if (up === 25) gold(); else if (up && up % 5 === 0) tune(); else if (near) almost(); else right();
    }, 0);
  }
  function almost(){ if (muted) return; tone(140, 0, 0.32, "sawtooth", 0.09); tone(146, 0, 0.32, "square", 0.05); }
  // a rounded game-show "ehhh": two low notes slightly out of tune, with the sharp top filtered off
  function wrong(){
    if (muted) return;
    var a = ac(); if (!a) return;
    var t = a.currentTime, f = a.createBiquadFilter(), f2 = a.createBiquadFilter(), g = a.createGain();
    [f, f2].forEach(function(x){ x.type = "lowpass"; x.frequency.setValueAtTime(600, t); x.Q.setValueAtTime(0.7, t); });
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.13, t + 0.03);
    g.gain.setValueAtTime(0.13, t + 0.42); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.58);
    [[116, 0.6], [123, 0.6], [174, 0.25]].forEach(function(v){
      var o = a.createOscillator(), m = a.createGain();
      o.type = "sawtooth"; o.frequency.setValueAtTime(v[0], t); o.frequency.linearRampToValueAtTime(v[0] * 0.96, t + 0.58);
      m.gain.setValueAtTime(v[1], t); o.connect(m); m.connect(f); o.start(t); o.stop(t + 0.6);
    });
    f.connect(f2); f2.connect(g); g.connect(a.destination);
  }
  // unlock audio on the first tap or key (browsers block sound until the page is touched)
  function unlock(){ if (!muted) ac(); window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); }
  window.addEventListener("pointerdown", unlock); window.addEventListener("keydown", unlock);

  var btn = null;
  function paint(){ if (!btn) return; btn.textContent = muted ? "🔇" : "🔊"; btn.setAttribute("aria-label", muted ? "Sound off. Turn sound on" : "Sound on. Turn sound off"); btn.setAttribute("aria-pressed", muted ? "true" : "false"); }
  function addButton(){
    btn = document.createElement("button");
    btn.type = "button"; btn.className = "sfx-toggle"; btn.title = "Sound on or off";
    btn.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:50;width:44px;height:44px;border-radius:50%;border:1.5px solid var(--line,#ccc);background:var(--field,#fff);font-size:20px;line-height:1;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.15)";
    btn.addEventListener("click", function(e){
      muted = !muted; try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch(err){}
      paint(); if (!muted) right(); btn.blur();
    });
    document.body.appendChild(btn); paint();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addButton); else addButton();
  window.Sfx = { play: play, right: right, tune: tune, gold: gold, cherry: cherry, lost: lost, wrong: wrong, almost: almost };
})();
