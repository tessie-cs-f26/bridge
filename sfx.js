// Sound effects for the bridge games: a short ding when you're right, a "bzzt" when you're wrong,
// a softer buzz for "not quite" (part credit, or a right bid when there was a better one),
// a little tune each time your streak reaches a multiple of 5, a melody at 25, a longer one at 50,
// and an arcade-style power-down when a streak of 10 or more ends.
// A small speaker button (bottom right) mutes them; the choice is remembered on this device for every bridge game.
(function(){
  var KEY = "bridge:mute", ctx = null, muted = false;
  try { muted = localStorage.getItem(KEY) === "1"; } catch(e){}
  function ac(){
    if (!ctx){ var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); loadBuzz(); }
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
  // wrong: a "bzzt", Buzzer 4 by floraphonic (Pixabay Content License), trimmed and made quieter for these games
  var buzz = null, buzzing = null, BUZZ = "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ng5K4nouJkxJdXUiSYumTIdDshk14qojL69OZZatW9tWZZ79qt5QVGozyTrCKkxBTUUzLjEwMKqqqqqq//tkxOcDkEDdKC3hjcGmGqTJp625qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqAgQiFrw6E11gBKYRg9GUAriROWHBQKqSfTgxWHWRDoA4UkgjCSJxGAFGkbA2Q1C5mjS0rKz1qVxykPSsrMWF0J6ORSNjFx51clWdtUMjWiQzk1GDEXdBEJNFQFVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//tkxN6DzZCpFg1hi8mblmCBp7IgVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//tkxMADy2yi4Cywb4AAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV";
  function loadBuzz(){
    try {
      var s = atob(BUZZ), d = new Uint8Array(s.length);
      for (var i = 0; i < s.length; i++) d[i] = s.charCodeAt(i);
      return ctx.decodeAudioData(d.buffer, function(x){ buzz = x; }, function(){});
    } catch(e){}
  }
  function wrong(){
    if (muted) return;
    var a = ac(); if (!a) return;
    if (!buzz) return almost();   // not ready yet, or the browser can't decode it
    var s = a.createBufferSource(), g = a.createGain();
    g.gain.value = 0.154; s.buffer = buzz; s.connect(g); g.connect(a.destination);
    if (buzzing) try { buzzing.stop(); } catch(e){}
    buzzing = s; s.start();
  }
  // unlock audio on the first tap or key (browsers block sound until the page is touched)
  function unlock(){ if (!muted) ac(); window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); }
  window.addEventListener("pointerdown", unlock); window.addEventListener("keydown", unlock);

  var btn = null;
  function paint(){ if (!btn) return; btn.textContent = muted ? "🔇" : "🔊"; btn.setAttribute("aria-label", muted ? "Sound off. Turn sound on" : "Sound on. Turn sound off"); btn.setAttribute("aria-pressed", muted ? "true" : "false"); }
  function addButton(){
    btn = document.createElement("button");
    btn.type = "button"; btn.className = "sfx-toggle"; btn.title = "Sound on or off";
    btn.style.cssText = "position:absolute;right:12px;top:4px;z-index:50;width:40px;height:40px;border-radius:50%;border:1.5px solid var(--line,#ccc);background:var(--field,#fff);font-size:18px;line-height:1;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.15)";
    btn.addEventListener("click", function(e){
      muted = !muted; try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch(err){}
      paint(); if (!muted) right(); btn.blur();
    });
    document.body.appendChild(btn); paint();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addButton); else addButton();
  window.Sfx = { play: play, right: right, tune: tune, gold: gold, cherry: cherry, lost: lost, wrong: wrong, almost: almost };
})();
