// "Are you sure?" before Esc cancels a round. Shared by the games in this repo.
//   askQuit(quit, playing)   quit runs if they choose Quit; playing() says whether the round is still going.
// The clock keeps running while the popup is up. If the round ends on its own, the popup closes.
(function(){
  var open = null;
  function solid(el){ var c = getComputedStyle(el).backgroundColor; return /^rgba\(.*, 0\)$|^transparent$/.test(c) ? "" : c; }
  function close(){
    if (!open) return;
    var o = open; open = null;
    clearInterval(o.timer); o.back.remove();
    window.removeEventListener("keydown", o.keys, true);
    if (o.focus && o.focus !== document.body && document.contains(o.focus)) o.focus.focus({preventScroll: true});
  }
  window.askQuit = function(quit, playing){
    if (open) return;
    var bg = solid(document.body) || solid(document.documentElement) || "#fff", ink = getComputedStyle(document.body).color;
    var back = document.createElement("div");
    back.className = "aq-back";
    back.style.cssText = "position:fixed; inset:0; z-index:100; background:rgba(10,15,40,.6); display:flex; align-items:center; justify-content:center; padding:16px";
    var btn = "font:inherit; font-weight:700; font-size:1rem; line-height:1.2; border-radius:999px; padding:.7rem 1.4rem; cursor:pointer; touch-action:manipulation; ";
    back.innerHTML = "<div role=\"alertdialog\" aria-modal=\"true\" aria-labelledby=\"aqT\" aria-describedby=\"aqP\" style=\"box-sizing:border-box; width:100%; max-width:24rem; border-radius:16px; padding:1.3rem 1.2rem; text-align:center; box-shadow:0 12px 40px rgba(0,0,0,.4)\">" +
      "<h3 id=\"aqT\" style=\"margin:0 0 .4rem; font-size:1.3rem; color:inherit\">Are you sure?</h3><p id=\"aqP\" style=\"margin:0 0 1.1rem; font-size:1rem; line-height:1.45; color:inherit\">This will end your round and take you back to the start.</p>" +
      "<div style=\"display:flex; flex-wrap:wrap; gap:.7rem; justify-content:center\"><button type=\"button\" class=\"aq-keep\" style=\"" + btn + "color:#fff; background:#2d5bb9; border:2px solid #2d5bb9\">Keep playing</button>" +
      "<button type=\"button\" class=\"aq-quit\" style=\"" + btn + "color:#fff; background:#b3261e; border:2px solid #b3261e\">Quit</button></div></div>";
    back.firstChild.style.background = bg; back.firstChild.style.color = ink;
    var keep = back.querySelector(".aq-keep"), out = back.querySelector(".aq-quit");
    function doQuit(){ close(); quit(); }
    keep.addEventListener("click", close);
    out.addEventListener("click", doQuit);
    // while it's up, no key reaches the game: Esc keeps playing, Enter or Space presses the chosen button, Tab or arrows switch
    function keys(e){
      e.stopImmediatePropagation();
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.key === "Escape") close();
      else if (e.key === "Enter" || e.key === " "){ if (document.activeElement === out) doQuit(); else close(); }
      else if (e.key === "Tab" || /^Arrow/.test(e.key)) (document.activeElement === out ? keep : out).focus();
    }
    open = {back: back, keys: keys, focus: document.activeElement, timer: setInterval(function(){ if (!playing()) close(); }, 150)};
    window.addEventListener("keydown", keys, true);
    document.body.appendChild(back);
    keep.focus({preventScroll: true});
  };
})();
