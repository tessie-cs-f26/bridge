// Sound effects for the bridge games: a short ding when you're right, a buzz when you're wrong.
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
  function wrong(){ if (muted) return; tone(140, 0, 0.32, "sawtooth", 0.09); tone(146, 0, 0.32, "square", 0.05); }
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
  window.Sfx = { play: function(ok){ ok ? right() : wrong(); }, right: right, wrong: wrong };
})();
