// Hears a spoken digit, 0 to 9, entirely in the browser: the sound is never sent anywhere or saved.
// The recognizer is Google's TensorFlow.js "speech-commands" model (18 words, Apache License 2.0), with its weights
// packed into voice-digits.bin and the arithmetic written out here so that no library has to be loaded.
(function(root){
  var RATE = 44100, FFT = 2048, HOP = 1024, FRAMES = 43, BINS = 232, SPAN = FRAMES * HOP;
  var WORDS = ["_noise", "_unknown", "down", "eight", "five", "four", "go", "left", "nine", "no", "one", "right", "seven", "six", "stop", "three", "two", "up", "yes", "zero"];
  var DIGIT = {zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9};

  // ----- the network: four small convolutions, then two dense layers -----
  function Net(buf){
    var p = 0;
    function floats(n){ var a = new Float32Array(buf, p, n); p += 4 * n; return a; }
    function packed(n){ var r = floats(2), q = new Uint8Array(buf, p, n), a = new Float32Array(n); p += n; while (p % 4) p++; for (var i = 0; i < n; i++) a[i] = r[0] + r[1] * q[i]; return a; }
    this.conv = [[2, 8, 1, 8, 2], [2, 4, 8, 32, 2], [2, 4, 32, 32, 2], [2, 4, 32, 32, 1]].map(function(c){ return {c: c, k: floats(c[0] * c[1] * c[2] * c[3]), b: floats(c[3])}; });
    this.d1 = {i: 704, o: 2000, k: packed(704 * 2000), b: floats(2000)};
    this.d2 = {i: 2000, o: 20, k: packed(2000 * 20), b: floats(20)};
  }
  Net.prototype.run = function(x){
    var h = FRAMES, w = BINS, ch = 1;
    this.conv.forEach(function(L){
      var kh = L.c[0], kw = L.c[1], ci = L.c[2], co = L.c[3], H = h - kh + 1, W = w - kw + 1, y = new Float32Array(H * W * co), k = L.k, b = L.b;
      for (var r = 0; r < H; r++) for (var c = 0; c < W; c++){
        var o = (r * W + c) * co;
        for (var f = 0; f < co; f++) y[o + f] = b[f];
        for (var i = 0; i < kh; i++) for (var j = 0; j < kw; j++){
          var xi = ((r + i) * w + c + j) * ci, ki = (i * kw + j) * ci * co;
          for (var z = 0; z < ci; z++){ var v = x[xi + z]; if (v !== 0) for (f = 0; f < co; f++) y[o + f] += v * k[ki + z * co + f]; }
        }
        for (f = 0; f < co; f++) if (y[o + f] < 0) y[o + f] = 0;
      }
      // max pooling, 2 by 2
      var sh = L.c[4], PH = Math.floor((H - 2) / sh) + 1, PW = Math.floor((W - 2) / 2) + 1, q = new Float32Array(PH * PW * co);
      for (r = 0; r < PH; r++) for (c = 0; c < PW; c++) for (f = 0; f < co; f++){
        var a = ((r * sh) * W + c * 2) * co + f, d = a + W * co;
        q[(r * PW + c) * co + f] = Math.max(y[a], y[a + co], y[d], y[d + co]);
      }
      x = q; h = PH; w = PW; ch = co;
    });
    function dense(L, x){ var y = Float32Array.from(L.b); for (var i = 0; i < L.i; i++){ var v = x[i]; if (v !== 0) for (var j = 0, m = i * L.o; j < L.o; j++) y[j] += v * L.k[m + j]; } return y; }
    var y = dense(this.d1, x); for (var i = 0; i < y.length; i++) if (y[i] < 0) y[i] = 0;
    y = dense(this.d2, y);
    var mx = Math.max.apply(null, y), s = 0, out = Array.from(y, function(v){ var e = Math.exp(v - mx); s += e; return e; });
    return out.map(function(e){ return e / s; });
  };

  // ----- one second of sound to a spectrogram, the way the browser's own analyser does it -----
  var win = new Float32Array(FFT), cosT = new Float32Array(FFT / 2), sinT = new Float32Array(FFT / 2), rev = new Uint16Array(FFT);
  for (var i = 0; i < FFT; i++){ win[i] = 0.42 - 0.5 * Math.cos(2 * Math.PI * i / FFT) + 0.08 * Math.cos(4 * Math.PI * i / FFT); for (var b = 0, r = 0; b < 11; b++) if (i >> b & 1) r |= 1 << (10 - b); rev[i] = r; }
  for (i = 0; i < FFT / 2; i++){ cosT[i] = Math.cos(2 * Math.PI * i / FFT); sinT[i] = Math.sin(2 * Math.PI * i / FFT); }
  function spectrogram(s){
    var out = new Float32Array(FRAMES * BINS), re = new Float32Array(FFT), im = new Float32Array(FFT), sum = 0;
    for (var f = 0; f < FRAMES; f++){
      for (var i = 0; i < FFT; i++){ re[rev[i]] = (s[(f - 1) * HOP + i] || 0) * win[i]; im[i] = 0; }
      for (var n = 2; n <= FFT; n *= 2) for (var a = 0, h = n / 2, st = FFT / n; a < FFT; a += n) for (var k = 0; k < h; k++){
        var c = cosT[k * st], d = -sinT[k * st], u = a + k, v = u + h, tr = re[v] * c - im[v] * d, ti = re[v] * d + im[v] * c;
        re[v] = re[u] - tr; im[v] = im[u] - ti; re[u] += tr; im[u] += ti;
      }
      for (k = 0; k < BINS; k++) sum += out[f * BINS + k] = Math.max(-140, 20 * Math.log10(Math.hypot(re[k], im[k]) / FFT + 1e-9));
    }
    var mean = sum / out.length, sq = 0; for (i = 0; i < out.length; i++) sq += (out[i] - mean) * (out[i] - mean);
    var sd = Math.sqrt(sq / out.length) + 1e-6; for (i = 0; i < out.length; i++) out[i] = (out[i] - mean) / sd;
    return out;
  }
  // ----- finding words in live sound: when one starts, when it ends, and which digit it was -----
  // push() takes sound as it arrives; onWord gets {digit (or null), p, word, start: sample number where the word began}
  function Stream(net, rate, onWord, onStart){
    this.net = net; this.step = rate / RATE; this.pos = 0; this.last = 0;            // resampling to 44,100 a second
    this.ring = new Float32Array(RATE * 4); this.n = 0;                              // the last four seconds
    this.block = 0; this.sum = 0; this.lp = 0; this.floor = 0.002; this.hot = 0; this.quiet = 0; this.on = -1; this.peak = 0;
    this.onWord = onWord; this.onStart = onStart || function(){}; this.level = 0;
  }
  var BLOCK = 441;                                                                    // 10 milliseconds
  Stream.prototype.push = function(x){
    for (var i = 0; i < x.length; i++){
      while (this.pos <= i){ var f = this.pos - i + 1; this.add(this.last * (1 - f) + x[i] * f); this.pos += this.step; }
      this.last = x[i];
    }
    this.pos -= x.length;
  };
  Stream.prototype.add = function(v){
    this.ring[this.n++ % this.ring.length] = v;
    this.lp += (v - this.lp) * 0.02; var h = v - this.lp;                             // ignore rumble when judging loudness
    this.sum += h * h;
    if (++this.block === BLOCK){ var r = Math.sqrt(this.sum / BLOCK); this.block = 0; this.sum = 0; this.tick(r); }
  };
  Stream.prototype.tick = function(r){
    this.level = r;
    if (this.on < 0){
      var loud = r > Math.max(this.floor * 3.5, 0.004);
      this.floor = r < this.floor ? this.floor * 0.8 + r * 0.2 : Math.min(this.floor * 1.015, this.floor * 0.98 + r * 0.02 + 1e-6);
      if (this.floor < 1e-5) this.floor = 1e-5;
      if (!loud){ this.hot = 0; return; }
      if (++this.hot < 4) return;                                                     // 40 ms of sound starts a word
      this.on = this.n - this.hot * BLOCK;
      if (this.blip && this.on - this.blip.end < 0.2 * RATE) this.on = this.blip.start;   // the T of "two" can stand a little apart
      this.blip = null; this.hot = 0; this.quiet = 0; this.peak = r; this.onStart(this.on);
    } else {
      this.peak = Math.max(this.peak, r);
      if (r < Math.max(this.floor * 2.2, this.peak * 0.07)) this.quiet++; else this.quiet = 0;
      var len = (this.n - this.on) / RATE;
      if (this.quiet >= 14 || len > 1.1){                                             // 140 ms of quiet ends it
        var end = this.n - this.quiet * BLOCK, start = this.on; this.on = -1;
        if (len > 1.1) this.floor = Math.max(this.floor, r * 0.5);                    // a steady noise, not a word
        if (end - start < 0.12 * RATE){ this.blip = {start: start, end: end}; return; }        // a click or a tap
        this.onWord(this.name(start, end));
      }
    }
  };
  Stream.prototype.name = function(start, end){
    var L = this.ring.length, mid = (start + end) / 2, p = new Float64Array(WORDS.length), self = this;
    [-0.08, 0, 0.08].forEach(function(shift){
      var s = new Float32Array(SPAN), from = Math.round(mid - SPAN / 2 + shift * RATE), old = Math.max(0, start - Math.round(0.35 * RATE), self.n - L);
      var room = Math.max(1, start - old - 1500);
      for (var i = 0; i < SPAN; i++){
        var q = from + i;
        // before and after the word: the quiet just before it, so earlier sounds and the missing future don't matter
        if (q >= self.n || q < old){ var m = Math.abs(q - (q < old ? old : self.n)) % (2 * room); q = old + (m < room ? m : 2 * room - 1 - m); }   // back and forth, so there are no clicks
        s[i] = q >= 0 ? self.ring[q % L] : 0;
      }
      self.net.run(spectrogram(s)).forEach(function(v, k){ p[k] += v / 3; });
    });
    var b = 0; for (var k = 1; k < p.length; k++) if (p[k] > p[b]) b = k;
    var d = DIGIT[WORDS[b]];
    return {digit: d !== undefined && p[b] >= 0.5 ? d : null, p: p[b], word: WORDS[b], start: start};
  };
  // ----- the microphone -----
  // open({onWord, onStart, onLevel}) asks for the microphone and resolves to {stop}; words come with at = performance.now() when they began
  function open(o){
    var AC = root.AudioContext || root.webkitAudioContext, dir = o.dir || "";
    if (!AC || !root.navigator || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error("unsupported"));
    var ctx = new AC(), media = null, node = null, dead = false;
    if (ctx.state === "suspended") ctx.resume();
    function stop(){ dead = true; if (media) media.getTracks().forEach(function(t){ t.stop(); }); if (node) try { node.disconnect(); } catch(e){} if (ctx.state !== "closed") ctx.close(); }
    var mic = navigator.mediaDevices.getUserMedia({audio: {channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true}}).then(function(m){ media = m; if (dead) stop(); });
    var weights = fetch(dir + "voice-digits.bin?v=1").then(function(r){ if (!r.ok) throw new Error("weights"); return r.arrayBuffer(); });
    return Promise.all([mic, weights]).then(function(a){
      // clock: the smallest delay seen between a sample's place in the stream and its arrival
      var base = Infinity, st = new Stream(new Net(a[1]), ctx.sampleRate, function(w){ w.at = base + w.start / RATE * 1000; o.onWord(w); }, function(s){ if (o.onStart) o.onStart(base + s / RATE * 1000); });
      function take(x){ st.push(x); base = Math.min(base + 0.002, performance.now() - st.n / RATE * 1000); if (o.onLevel) o.onLevel(st.level); }
      var src = ctx.createMediaStreamSource(media), mute = ctx.createGain(); mute.gain.value = 0; mute.connect(ctx.destination);
      function old(){ node = ctx.createScriptProcessor(512, 1, 1); node.onaudioprocess = function(e){ take(e.inputBuffer.getChannelData(0)); }; src.connect(node); node.connect(mute); }
      if (!ctx.audioWorklet || !root.AudioWorkletNode){ old(); return; }
      var code = "registerProcessor('grab',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(512);this.k=0}process(i){var x=i[0][0];if(x)for(var j=0;j<x.length;j++){this.b[this.k++]=x[j];if(this.k===512){this.port.postMessage(this.b);this.b=new Float32Array(512);this.k=0}}return true}})";
      var url = URL.createObjectURL(new Blob([code], {type: "text/javascript"}));
      return ctx.audioWorklet.addModule(url).then(function(){ node = new AudioWorkletNode(ctx, "grab"); node.port.onmessage = function(e){ take(e.data); }; src.connect(node); node.connect(mute); }, old);
    }).then(function(){ return {stop: stop}; }, function(e){ stop(); throw e; });
  }
  root.VoiceDigits = {open: open, Stream: Stream, Net: Net, spectrogram: spectrogram, RATE: RATE, SPAN: SPAN, FFT: FFT, WORDS: WORDS, DIGIT: DIGIT};
})(typeof window === "undefined" ? module.exports : window);
