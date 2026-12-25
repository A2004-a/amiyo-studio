/* Amiyo Studio - 14-sound-library.js */
/* Built-in sound effects. Everything is made on the device from the recipes below: no downloads, no licences.
   1) a finishing pass for every sound: no clicks at the ends, even loudness, real stereo and a little room around it
   2) new recipes, built with proper filters, struck-object models, plucked strings and FM
   3) a tidier panel: waveforms, drag to the timeline, and the lesser-used options folded away */
(function () {
  "use strict";
  var A = window.AMIYO_AUDIO; if (!A || !A.sfx || !A.secs) return;
  var SR = 44100, TAU = Math.PI * 2;
  function note(e) { if (window.__swl) window.__swl(e); }

  /* ---------- toolkit ---------- */
  function rnd(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function buf(sec) { return new Float32Array(Math.max(1, Math.round(sec * SR))); }
  function fill(sec, f) { var x = buf(sec); for (var i = 0; i < x.length; i++) x[i] = f(i / SR, i / x.length, i); return x; }
  function mix(dst, src, at, g) { var o = Math.round((at || 0) * SR); g = g == null ? 1 : g; for (var i = Math.max(0, -o); i < src.length && o + i < dst.length; i++) dst[o + i] += src[i] * g; return dst; }
  function noise(sec, seed) { var r = rnd(seed); return fill(sec, function () { return r() * 2 - 1; }); }
  function val(v, t, u) { return typeof v === "function" ? v(t, u) : v; }
  /* state-variable filter: steady while its frequency sweeps. mode: low, band, high */
  function filt(x, mode, f, q) {
    var a = 0, b = 0, y = new Float32Array(x.length), g = 0, k = 0, d = 0;
    for (var i = 0; i < x.length; i++) {
      if (!(i & 15)) { g = Math.tan(Math.PI * Math.min(.45, Math.max(10, val(f, i / SR, i / x.length)) / SR)); k = 1 / (val(q, i / SR, i / x.length) || .7); d = 1 / (1 + g * (g + k)); }
      var h = x[i] - b, v1 = d * (a + g * h), v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b;
      y[i] = mode === "low" ? v2 : mode === "band" ? v1 * k : x[i] - k * v1 - v2;
    }
    return y;
  }
  function osc(sec, f, shape, env) {   /* shape: sine, saw, square, tri (saw and square are band-limited) */
    var p = 0, x = buf(sec);
    for (var i = 0; i < x.length; i++) {
      var t = i / SR, u = i / x.length, dt = val(f, t, u) / SR; p += dt; p -= Math.floor(p); var v;
      if (shape === "saw") v = 2 * p - 1 - blep(p, dt); else if (shape === "square") { var q = (p + .5) % 1; v = (p < .5 ? 1 : -1) + blep(p, dt) - blep(q, dt); } else if (shape === "tri") v = 4 * Math.abs(p - .5) - 1; else v = Math.sin(TAU * p);
      x[i] = v * (env ? val(env, t, u) : 1);
    }
    return x;
  }
  function blep(p, d) { if (d <= 0) return 0; if (p < d) { p /= d; return p + p - p * p - 1; } if (p > 1 - d) { p = (p - 1) / d; return p * p + p + p + 1; } return 0; }
  function dec(k, a) { return function (t) { return Math.exp(-t * k) * (a ? Math.min(1, t / a) : 1); }; }
  function bell(p) { return function (t, u) { return Math.pow(Math.sin(Math.PI * u), p || 1); }; }
  function times(x, env) { for (var i = 0; i < x.length; i++) x[i] *= env(i / SR, i / x.length); return x; }
  /* a struck object: [frequency, level, decay per second] for each way it rings */
  function modal(sec, modes, hit) { var x = buf(sec); modes.forEach(function (m) { if (m[0] > SR * .45) return; var w = TAU * m[0] / SR, c = 2 * Math.cos(w), d = Math.exp(-m[2] / SR), y1 = 0, y2 = 0, on = Math.sin(w) * m[1]; for (var i = 0; i < x.length; i++) { var y = (i === 0 ? on : 0) + c * d * y1 - d * d * y2; y2 = y1; y1 = y; x[i] += y; } }); if (hit) mix(x, times(noise(.02, 5), dec(260)), 0, hit); return x; }
  function ratios(f, r, k, tilt) { return r.map(function (m, i) { return [f * m, Math.pow(tilt || .7, i), k * (1 + i * .45)]; }); }
  function fm(sec, f, ratio, depth, env) { var a = 0, b = 0, x = buf(sec); for (var i = 0; i < x.length; i++) { var t = i / SR, u = i / x.length, ff = val(f, t, u); a += TAU * ff * ratio / SR; b += TAU * ff / SR; x[i] = Math.sin(b + val(depth, t, u) * Math.sin(a)) * val(env, t, u); } return x; }
  function pluck(sec, f, bright, seed) { var n = Math.max(2, Math.round(SR / f)), d = filt(noise(n / SR + .001, seed || 3), "low", bright || 5000, .7), x = buf(sec), i = 0, l = 0; for (var k = 0; k < x.length; k++) { var v = d[i]; x[k] = v; var nx = (v + l) * .4985; l = v; d[i] = nx; i = (i + 1) % n; } return x; }
  function drive(x, g) { for (var i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * g); return x; }
  function sub(sec, f0, f1, k, d) { return osc(sec, function (t) { return f1 + (f0 - f1) * Math.exp(-t * k); }, "sine", dec(d, .002)); }
  function peak(x) { var m = 0; for (var i = 0; i < x.length; i++) { var v = Math.abs(x[i]); if (v > m) m = v; } return m; }
  function level(x, p) { var m = peak(x), g = m ? p / m : 0; for (var i = 0; i < x.length; i++) x[i] *= g; return x; }
  function sum(sec, parts) { var x = buf(sec); parts.forEach(function (p) { mix(x, level(p[0], 1), p[1], p[2]); }); return x; }
  function whoosh(sec, lo, hi, seed, at, q) { at = at || .5; var e = function (t, u) { var v = u < at ? u / at : (1 - u) / (1 - at); return v * v * (3 - 2 * v); }; return times(filt(noise(sec, seed), "band", function (t, u) { return lo + (hi - lo) * e(t, u); }, q || 1.1), function (t, u) { return Math.pow(e(t, u), 1.4); }); }
  function grains(sec, n, seed, make) { var x = buf(sec), r = rnd(seed); for (var k = 0; k < n; k++) { var g = make(r, k); mix(x, g[0], g[1] == null ? r() * sec : g[1], g[2]); } return x; }
  function ends(x, a, b) { var n = x.length; for (var i = 0; i < n; i++) x[i] *= Math.min(1, i / (a * SR), (n - i) / (b * SR)); return x; }
  function chip(sec, seq, step, shape, k) { var x = buf(sec); seq.forEach(function (f, i) { if (f) mix(x, osc(step * (i === seq.length - 1 ? 3 : 1.05), f, shape || "square", dec(k || 9, .002)), i * step, .5); }); return filt(x, "low", 7000, .6); }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* ---------- finishing: room, stereo, level ---------- */
  /* [reverb level, reverb seconds, stereo width] */
  var ROOM = { Cinematic: [.24, 1.5, .5], Horror: [.3, 1.8, .6], Transitions: [.1, .5, .55], Fun: [.07, .3, .25], UI: [.05, .25, .15], Foley: [.06, .25, .2], Game: [.04, .2, .2], "Sci-fi": [.16, .8, .5], Ambience: [0, 0, .8] };
  function verb(x, len, secs, right) {
    var y = new Float32Array(len), T = [1557, 1617, 1491, 1422, 1277, 1356], k, i;
    for (k = 0; k < T.length; k++) { var n = T[k] + (right ? 23 + k * 4 : 0), d = new Float32Array(n), g = Math.pow(10, -3 * n / SR / secs), p = 0, l = 0; for (i = 0; i < len; i++) { var o = d[p]; l = o * .72 + l * .28; d[p] = (i < x.length ? x[i] : 0) + l * g; y[i] += o / 6; if (++p === n) p = 0; } }
    [225, 556].forEach(function (n0) { var n = n0 + (right ? 23 : 0), d = new Float32Array(n), p = 0; for (var i = 0; i < len; i++) { var o = d[p], v = y[i] + o * .5; d[p] = v; y[i] = o - v * .5; if (++p === n) p = 0; } });
    return y;
  }
  function side(x) { [331, 887].forEach(function (n) { var d = new Float32Array(n), p = 0, y = new Float32Array(x.length); for (var i = 0; i < x.length; i++) { var o = d[p], v = x[i] + o * .6; d[p] = v; y[i] = o - v * .6; if (++p === n) p = 0; } x = y; }); return x; }
  function finish(raw, spec) {
    var wet = spec[0], tail = wet ? spec[1] : 0, n = raw.length + Math.round(tail * SR), L = new Float32Array(n), R = new Float32Array(n), i, m = 0, h = 0;
    /* a 20 Hz high-pass takes out any offset, which would click at the cut */
    var x = new Float32Array(raw.length), a = 1 - TAU * 20 / SR; for (i = 0; i < x.length; i++) { h = a * (h + raw[i] - m); m = raw[i]; x[i] = h; }
    var fin = Math.min(x.length, Math.round(.006 * SR)); for (i = 0; i < fin; i++) x[x.length - 1 - i] *= i / fin; for (i = 0; i < 24 && i < x.length; i++) x[i] *= i / 24;
    var s = side(x), w = spec[2] * .5; for (i = 0; i < x.length; i++) { L[i] = x[i] + s[i] * w; R[i] = x[i] - s[i] * w; }   /* the sides cancel in mono, so nothing goes missing on a phone speaker */
    if (wet) { var src = filt(x, "high", 180, .7), l = verb(src, n, tail, false), r = verb(src, n, tail, true), k = wet * 1.6; for (i = 0; i < n; i++) { L[i] += l[i] * k; R[i] += r[i] * k; } var f = Math.min(n, Math.round(.12 * SR)); for (i = 0; i < f; i++) { L[n - 1 - i] *= i / f; R[n - 1 - i] *= i / f; } }
    /* same loudness for every sound: loudest 0.2 s at -15 dB, but peaks never above -1 dB (a short soft clip keeps snappy sounds from ending up quiet) */
    var win = Math.min(n, Math.round(.2 * SR)), e = 0, best = 0, pk = 0; for (i = 0; i < n; i++) { e += L[i] * L[i] + R[i] * R[i]; if (i >= win) e -= L[i - win] * L[i - win] + R[i - win] * R[i - win]; if (e > best) best = e; pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); }
    var rms = Math.sqrt(best / (2 * win)) || 1, g = Math.min(.178 / rms, 1.35 / (pk || 1)); for (i = 0; i < n; i++) { L[i] = soft(L[i] * g); R[i] = soft(R[i] * g); }
    return [L, R];
  }
  function soft(v) { var a = Math.abs(v); if (a <= .7) return v; var o = .7 + .19 * Math.tanh((a - .7) / .19); return v < 0 ? -o : o; }

  /* ---------- new sounds: name, category, words people search for, seconds, recipe ---------- */
  var plate = [1, 1.47, 2.09, 2.56, 3.18, 4.05, 5.2], bar = [1, 2.76, 5.4, 8.93], glass = [1, 2.32, 4.25, 6.63, 9.38];
  function key(seed, at) { return sum(.09, [[times(filt(noise(.03, seed), "band", 2600 + seed % 7 * 180, 1.6), dec(180)), 0, .8], [modal(.08, ratios(410 + seed % 5 * 22, plate, 70)), 0, .5], [times(filt(noise(.02, seed + 9), "band", 3900, 2), dec(260)), .052, .35]]); }
  function rainBed(sec, seed, bright) { return mix(times(filt(filt(noise(sec, seed), "high", 700, .7), "low", bright, .7), function () { return .5; }), grains(sec, Math.round(sec * 260), seed + 1, function (r) { return [times(filt(noise(.012, r() * 1e6), "band", 1800 + r() * 5000, 3), dec(320)), null, .3 + r() * .9]; }), 0, .8); }
  function rumble(sec, seed, f) { return filt(filt(noise(sec, seed), "low", f || 90, .7), "low", (f || 90) * 1.5, .7); }
  var NEW = [
    /* transitions */
    ["Cinematic whoosh", "Transitions", "swoosh pass by trailer", 1.6, function () { return sum(1.6, [[whoosh(1.6, 90, 2600, 11, .55), 0, 1], [whoosh(1.6, 40, 240, 12, .55, .8), 0, .8], [whoosh(1.2, 900, 7000, 13, .6), .25, .3]]); }],
    ["Fast whoosh", "Transitions", "swoosh quick cut", .45, function () { return sum(.45, [[whoosh(.45, 300, 5200, 21, .45), 0, 1], [whoosh(.4, 120, 900, 22, .5), 0, .6]]); }],
    ["Whoosh + impact", "Transitions", "swoosh hit logo reveal", 1.9, function () { return sum(1.9, [[whoosh(.95, 120, 4200, 31, .9), 0, .8], [sub(1, 150, 42, 22, 4), .88, 1], [times(filt(noise(.7, 32), "low", function (t) { return 200 + 5000 * Math.exp(-t * 14); }, .7), dec(8)), .88, .6]]); }],
    ["Deep fly-by", "Transitions", "whoosh pass doppler", 2, function () { return sum(2, [[whoosh(2, 60, 900, 41, .5), 0, 1], [osc(2, function (t, u) { return 120 - 50 / (1 + Math.exp(-(u - .5) * 14)); }, "saw", bell(3)), 0, .25]]); }],
    ["Tape stop", "Transitions", "slow down vinyl stop music", 1.1, function () { return filt(osc(1.1, function (t, u) { return 330 * Math.pow(1 - u, 1.7) + 8; }, "saw", function (t, u) { return 1 - u * u; }), "low", function (t, u) { return 300 + 5200 * (1 - u); }, .8); }],
    ["Tape rewind", "Transitions", "vhs cassette back", 1.3, function () { return sum(1.3, [[osc(1.3, function (t, u) { return 900 + 2300 * u + 260 * Math.sin(TAU * 17 * t); }, "saw", bell(.5)), 0, .5], [filt(noise(1.3, 51), "band", function (t, u) { return 1800 + 3000 * u; }, 2), 0, .5]]); }],
    ["Reverse cymbal", "Transitions", "swell build crash backwards", 1.9, function () { return times(filt(sum(1.9, [[noise(1.9, 61), 0, .7], [modal(1.9, [[3120, 1, .1], [4470, .8, .1], [5230, .7, .1], [6890, .6, .1], [8120, .5, .1]]), 0, .25]]), "high", 2600, .7), function (t, u) { return Math.pow(u, 3.2); }); }],
    ["Paper swoosh", "Transitions", "slide sheet page", .5, function () { return times(filt(noise(.5, 71), "band", function (t, u) { return 2200 + 3600 * u; }, .9), function (t, u) { return Math.pow(Math.sin(Math.PI * u), 1.2) * (.55 + .45 * Math.abs(Math.sin(TAU * 31 * t * (1 + u)))); }); }],
    ["Digital swipe", "Transitions", "tech interface wipe", .6, function () { return sum(.6, [[fm(.6, function (t, u) { return 260 + 1900 * u * u; }, 2.01, function (t, u) { return 4 * (1 - u); }, bell(1)), 0, .7], [whoosh(.6, 1200, 7600, 81, .6), 0, .5]]); }],
    ["Film projector", "Transitions", "cinema reel old movie flicker", 3, function () { return ends(grains(3, 72, 91, function (r, k) { return [sum(.05, [[times(filt(noise(.05, 900 + k), "band", 1500 + (k % 3) * 300, 2), dec(110)), 0, 1], [modal(.05, [[210, 1, 90]]), 0, .4]]), k / 24, .8 + r() * .3]; }), .05, .3); }],
    /* cinematic */
    ["Braam", "Cinematic", "inception horn trailer low brass", 3, function () { return drive(filt(sum(3, [[osc(3, 55, "saw", dec(.8, .03)), 0, 1], [osc(3, 55.4, "saw", dec(.8, .03)), 0, 1], [osc(3, 82.6, "saw", dec(1, .05)), 0, .6], [osc(3, 27.5, "square", dec(.7, .03)), 0, .7]]), "low", function (t) { return 160 + 2100 * Math.exp(-t * 1.7) * Math.min(1, t / .08); }, 1.1), 2.2); }],
    ["Trailer hit", "Cinematic", "impact boom slam epic", 2.2, function () { return drive(sum(2.2, [[sub(2.2, 190, 36, 18, 2.6), 0, 1], [times(filt(noise(1.2, 101), "low", function (t) { return 140 + 7000 * Math.exp(-t * 16); }, .7), dec(5)), 0, .7], [modal(1.4, ratios(88, plate, 4), .5), 0, .4]]), 1.7); }],
    ["Epic boom", "Cinematic", "impact low explosion bass", 3, function () { return drive(sum(3, [[sub(3, 120, 30, 9, 1.5), 0, 1], [times(rumble(3, 111, 130), dec(1.6, .01)), 0, .8]]), 1.5); }],
    ["Tension riser", "Cinematic", "build up suspense rise", 4, function () { return times(sum(4, [[osc(4, function (t, u) { return 110 * Math.pow(6, u); }, "saw"), 0, .35], [osc(4, function (t, u) { return 111.3 * Math.pow(6.1, u); }, "saw"), 0, .35], [filt(noise(4, 121), "band", function (t, u) { return 300 * Math.pow(26, u); }, 1.4), 0, .8]]), function (t, u) { return Math.pow(u, 1.8) * (.75 + .25 * Math.sin(TAU * (2 + 12 * u * u) * t)); }); }],
    ["Endless riser", "Cinematic", "shepard build suspense rising tone", 6, function () { var x = buf(6), i, k; for (k = 0; k < 7; k++) { var p = 0; for (i = 0; i < x.length; i++) { var o = (k + i / x.length * 2) % 7; p += 40 * Math.pow(2, o) / SR; x[i] += Math.sin(TAU * p) * Math.pow(Math.sin(Math.PI * o / 7), 2); } } return ends(x, 1, .05); }],
    ["Downer", "Cinematic", "fall drop descend transition", 2.4, function () { return times(sum(2.4, [[osc(2.4, function (t, u) { return 620 * Math.pow(.06, u); }, "saw"), 0, .5], [filt(noise(2.4, 131), "band", function (t, u) { return 6000 * Math.pow(.02, u); }, 1.3), 0, .8]]), function (t, u) { return Math.min(1, t * 20) * Math.pow(1 - u, 1.1); }); }],
    ["Low piano hit", "Cinematic", "dramatic note sting", 3, function () { return sum(3, [28, 40, 47].map(function (m, i) { return [modal(3, [1, 2.001, 3.004, 4.01, 5.02, 6.04, 7.07, 8.1].map(function (r, j) { return [hz(m) * r, Math.pow(.62, j), .9 + j * .55]; }), .15), 0, [1, .8, .5][i]]; })); }],
    ["Orchestra stab", "Cinematic", "strings hit classical dramatic", 1.2, function () { return sum(1.2, [36, 43, 48, 51, 55, 60].map(function (m, i) { return [filt(osc(1.2, function (t) { return hz(m) * (1 + .004 * Math.sin(TAU * (5.2 + i * .2) * t)); }, "saw", dec(3.6, .012)), "low", function (t) { return 500 + 3800 * Math.exp(-t * 6); }, .8), i * .003, .6]; })); }],
    ["Taiko hit", "Cinematic", "drum japanese war big", 1.6, function () { return sum(1.6, [[sub(1.6, 130, 58, 26, 4.4), 0, 1], [modal(1, [[96, 1, 7], [157, .5, 10], [221, .35, 14], [340, .2, 20]]), 0, .5], [times(filt(noise(.12, 141), "band", 900, .8), dec(50)), 0, .4]]); }],
    ["Taiko roll", "Cinematic", "drums war build", 2.6, function () { var h = sum(.7, [[sub(.7, 130, 62, 26, 7), 0, 1], [times(filt(noise(.1, 151), "band", 800, .8), dec(55)), 0, .4]]), x = buf(2.6), t = 0, g = .25; while (t < 1.9) { mix(x, h, t, g); g = Math.min(1, g + .045); t += Math.max(.075, .19 - t * .07); } return mix(x, h, 1.98, 1.35); }],
    ["Trailer clock", "Cinematic", "tick tension countdown time", 4, function () { return grains(4, 8, 161, function (r, k) { return [sum(.45, [[modal(.4, ratios(k % 2 ? 1450 : 1720, bar, 26), .6), 0, 1], [sub(.4, 100, 50, 30, 12), 0, .8]]), k * .5, 1]; }); }],
    ["Metal scrape", "Cinematic", "industrial steel drag", 1.8, function () { var n = noise(1.8, 171), r = rnd(172), x = buf(1.8); [610, 947, 1433, 2210, 3170, 4480].forEach(function (f, i) { mix(x, filt(n, "band", function (t) { return f * (1 + .05 * Math.sin(TAU * (.7 + i * .3) * t)); }, 34), 0, 3); }); var g = 1; return times(x, function (t, u) { if (r() < .004) g = .35 + r() * .65; return g * Math.min(1, t * 6) * Math.pow(1 - u, .7); }); }],
    /* horror */
    ["Horror drone", "Horror", "scary dark ambient suspense", 6, function () { return ends(sum(6, [[osc(6, function (t) { return 41 + .4 * Math.sin(t); }, "saw"), 0, .3], [osc(6, 43.7, "sine"), 0, .7], [osc(6, function (t) { return 87.3 + .9 * Math.sin(TAU * .23 * t); }, "sine"), 0, .4], [filt(noise(6, 201), "band", function (t) { return 420 + 260 * Math.sin(TAU * .17 * t); }, 9), 0, .5]]), 1.2, 1.4); }],
    ["Violin shriek", "Horror", "scary psycho strings stab jump scare", 2, function () { return grains(2, 5, 211, function (r, k) { return [filt(sum(.34, [2217, 2349, 2489, 2637].map(function (f, i) { return [osc(.34, function (t) { return f * (1 + .012 * Math.sin(TAU * 7 * t) - .05 * Math.exp(-t * 60)); }, "saw", function (t, u) { return Math.min(1, t * 70) * Math.pow(1 - u, .6); }), 0, .5]; })), "band", 3300, .7), k * .36, 1]; }); }],
    ["Jump scare", "Horror", "scream shock hit scary", 1.7, function () { return drive(sum(1.7, [[osc(1.7, function (t) { return 740 + 420 * Math.exp(-t * 5) + 60 * Math.sin(TAU * 37 * t); }, "saw", dec(3, .004)), 0, .7], [osc(1.7, function (t) { return 783 + 410 * Math.exp(-t * 5); }, "saw", dec(3, .004)), 0, .6], [times(noise(1.7, 221), dec(5, .002)), 0, .7], [sub(1.7, 160, 40, 14, 2.4), 0, 1]]), 1.6); }],
    ["Creepy music box", "Horror", "scary lullaby toy bells", 5, function () { var m = [76, 83, 79, 84, 82, 75, 78, 71]; return grains(5, m.length, 231, function (r, k) { return [modal(1.7, ratios(hz(m[k]) * (1 + (r() - .5) * .012), [1, 2.01, 5.43, 8.9], 3.2, .4), .12), k * .5 + r() * .05, .9]; }); }],
    ["Ghost breath", "Horror", "whisper spooky wind", 2.6, function () { var n = noise(2.6, 241); return times(sum(2.6, [[filt(n, "band", function (t, u) { return 620 + 300 * Math.sin(Math.PI * u); }, 7), 0, 1], [filt(n, "band", function (t, u) { return 1650 + 500 * u; }, 9), 0, .6], [filt(n, "high", 5200, .7), 0, .12]]), bell(1.5)); }],
    ["Creaking door", "Horror", "squeak hinge old wood", 2.2, function () { var r = rnd(251), x = buf(2.2), t = .05; while (t < 2) { var u = t / 2.2; mix(x, modal(.06, [[430 + 380 * u, 1, 60], [980 + 700 * u, .8, 75], [1870 + 900 * u, .5, 95]]), t, .5 + r() * .5); t += (.026 - .017 * Math.sin(Math.PI * u)) * (.75 + r() * .5); } return x; }],
    ["Church bell", "Horror", "toll midnight funeral", 5, function () { return modal(5, [[110, .7, .5], [220, 1, .7], [262, .7, .9], [330, .55, 1.1], [440, .6, 1.3], [587, .3, 2], [740, .22, 2.6], [989, .15, 3.6]], .25); }],
    ["Monster growl", "Horror", "creature beast roar", 1.9, function () { return times(drive(filt(osc(1.9, function (t, u) { return 58 - 16 * u + 9 * Math.sin(TAU * 23 * t) + 6 * Math.sin(TAU * 41 * t); }, "saw"), "band", function (t, u) { return 260 + 380 * Math.sin(Math.PI * u); }, 1.6), 6), bell(.7)); }],
    /* game */
    ["Game jump", "Game", "8-bit retro platform", .3, function () { return filt(osc(.3, function (t, u) { return 190 + 560 * u; }, "square", function (t, u) { return 1 - u; }), "low", 6000, .7); }],
    ["Collect gem", "Game", "8-bit coin pickup retro", .5, function () { return chip(.5, [1319, 1760, 2637], .06, "square", 8); }],
    ["Extra life", "Game", "8-bit 1up win retro", 1, function () { return chip(1, [659, 784, 1319, 1047, 1175, 1568], .11, "square", 7); }],
    ["8-bit laser", "Game", "shoot retro pew", .28, function () { return filt(osc(.28, function (t) { return 160 + 1900 * Math.exp(-t * 15); }, "square", dec(9, .001)), "low", 7000, .7); }],
    ["8-bit explosion", "Game", "retro boom blast", .9, function () { var r = rnd(301), h = 0, c = 0; return fill(.9, function (t, u) { if (--c <= 0) { h = r() * 2 - 1; c = 3 + Math.round(u * 40); } return h * Math.pow(1 - u, 1.6); }); }],
    ["Menu select", "Game", "choose option blip retro", .22, function () { return chip(.22, [880, 1175], .06, "tri", 16); }],
    ["Player hurt", "Game", "damage hit ouch retro", .35, function () { return drive(osc(.35, function (t, u) { return 420 - 300 * u + (Math.floor(t * 60) % 2) * 90; }, "square", function (t, u) { return 1 - u; }), 1.2); }],
    ["Boss warning", "Game", "alert danger siren retro", 1.8, function () { return ends(filt(osc(1.8, function (t) { return (t % .6) < .3 ? 466 : 349; }, "square"), "low", 2600, .8), .005, .08); }],
    ["Mission complete", "Game", "victory win fanfare retro", 1.8, function () { return sum(1.8, [[chip(1.8, [523, 523, 523, 659, 784, 1047], .13), 0, 1], [chip(1.8, [262, 0, 262, 330, 392, 523], .13, "tri"), 0, .7]]); }],
    /* sci-fi */
    ["Force field", "Sci-fi", "hum shield energy electric", 3, function () { return ends(sum(3, [[osc(3, 110, "saw", function (t) { return .6 + .4 * Math.sin(TAU * 13 * t); }), 0, .4], [fm(3, 220, 1.503, function (t) { return 2 + 1.5 * Math.sin(TAU * .8 * t); }, function () { return .7; }), 0, .8]]), .3, .5); }],
    ["Scanner sweep", "Sci-fi", "scan radar tech", 1.6, function () { return sum(1.6, [[osc(1.6, function (t, u) { return 700 + 1500 * (.5 - .5 * Math.cos(TAU * u)); }, "sine", bell(.6)), 0, .8], [filt(noise(1.6, 311), "band", function (t, u) { return 1800 + 3800 * (.5 - .5 * Math.cos(TAU * u)); }, 11), 0, .5]]); }],
    ["Computer working", "Sci-fi", "data process beeps hologram", 2, function () { return grains(2, 22, 321, function (r, k) { return [osc(.05, 700 + Math.floor(r() * 9) * 230, r() < .5 ? "sine" : "tri", function (t, u) { return Math.sin(Math.PI * u); }), k * .088, .5 + r() * .5]; }); }],
    ["Portal opens", "Sci-fi", "magic gate teleport", 2.4, function () { return sum(2.4, [[fm(2.4, function (t, u) { return 70 + 260 * u * u; }, 1.414, function (t, u) { return 7 * Math.sin(Math.PI * u); }, bell(.9)), 0, .9], [whoosh(2.4, 200, 5200, 331, .7), 0, .7]]); }],
    ["Warp jump", "Sci-fi", "hyperspace spaceship speed", 2.6, function () { return sum(2.6, [[osc(1.7, function (t, u) { return 60 * Math.pow(26, u * u); }, "saw", function (t, u) { return Math.pow(u, 1.5); }), 0, .6], [whoosh(1.75, 200, 8000, 341, .96), 0, .8], [sub(.9, 210, 34, 15, 4), 1.68, 1], [times(filt(noise(.9, 342), "low", 1800, .7), dec(6)), 1.68, .5]]); }],
    ["Robot servo", "Sci-fi", "motor mechanical move", .7, function () { return filt(sum(.7, [[osc(.7, function (t, u) { return 180 + 240 * Math.min(1, u * 4) - 130 * Math.max(0, u - .8) * 5; }, "saw", bell(.35)), 0, .7], [osc(.7, function (t, u) { return 1440 + 1700 * Math.min(1, u * 4); }, "tri", bell(.35)), 0, .35]]), "band", 1500, .6); }],
    ["Energy pulse", "Sci-fi", "blast plasma shot", .8, function () { return drive(fm(.8, function (t) { return 90 + 900 * Math.exp(-t * 11); }, .5, function (t) { return 9 * Math.exp(-t * 6); }, dec(5, .002)), 1.4); }],
    ["Electric arc", "Sci-fi", "spark shock tesla buzz", 1.2, function () { var r = rnd(351), g = 0; return times(filt(sum(1.2, [[osc(1.2, 100, "saw"), 0, .6], [noise(1.2, 352), 0, .8]]), "band", 2700, .6), function (t, u) { if (r() < .0011) g = r() < .7 ? .4 + r() * .6 : 0; return g * Math.min(1, (1 - u) * 6); }); }],
    /* foley */
    ["Mechanical keyboard", "Foley", "typing keys computer office", 2.2, function () { return grains(2.2, 15, 401, function (r, k) { return [key(410 + k, 0), k * .14 + r() * .05, .6 + r() * .4]; }); }],
    ["Mouse click", "Foley", "computer button press", .14, function () { return sum(.14, [[times(filt(noise(.02, 411), "band", 3300, 1.8), dec(300)), 0, 1], [times(filt(noise(.02, 412), "band", 2500, 1.8), dec(320)), .075, .7]]); }],
    ["Light switch", "Foley", "lamp on off snap", .2, function () { return sum(.2, [[modal(.15, ratios(980, plate, 60), .9), 0, .8], [modal(.15, ratios(640, plate, 70), .7), .028, 1]]); }],
    ["Zipper", "Foley", "zip bag jacket", .75, function () { return grains(.75, 70, 421, function (r, k) { return [times(filt(noise(.01, 430 + k), "band", 2300 + 34 * k, 2.4), dec(420)), .01 + .7 * Math.pow(k / 70, .82), .6 + r() * .4]; }); }],
    ["Pen writing", "Foley", "pencil paper scribble", 2, function () { var r = rnd(441), g = 0, t = 0; return times(filt(noise(2, 442), "band", 4200, .9), function () { if (r() < .00025) t = r() < .72 ? .4 + r() * .6 : 0; g += (t - g) * .004; return g; }); }],
    ["Paper crumple", "Foley", "crush sheet ball", 1.2, function () { return grains(1.2, 95, 451, function (r) { return [times(filt(noise(.03, r() * 1e6), "band", 1500 + r() * 5000, 1.5), dec(120 + r() * 200)), 1.1 * Math.pow(r(), .85), .2 + Math.pow(r(), 3)]; }); }],
    ["Coin drop", "Foley", "money metal floor bounce", 1.4, function () { var t = 0, d = .3, x = buf(1.4), g = 1; while (t < 1.05 && d > .012) { mix(x, modal(.32, ratios(4150, [1, 1.58, 2.24, 2.9], 13), .3), t, g); t += d; d *= .66; g *= .72; } return x; }],
    ["Glass clink", "Foley", "cheers toast wine", 1.1, function () { return sum(1.1, [[modal(1.1, ratios(2250, glass, 5), .25), 0, 1], [modal(1.1, ratios(2540, glass, 5.6), .2), .012, .8]]); }],
    ["Match strike", "Foley", "fire light flame", 1.5, function () { return sum(1.5, [[times(filt(noise(.28, 461), "band", 3400, .9), bell(.6)), 0, .7], [times(filt(noise(1.2, 462), "band", function (t) { return 700 + 2600 * Math.exp(-t * 4); }, .7), dec(3.2, .05)), .24, 1]]); }],
    ["Punch", "Foley", "fight hit body smack", .4, function () { return drive(sum(.4, [[sub(.35, 180, 60, 40, 13), 0, 1], [times(filt(noise(.12, 471), "band", 1100, .8), dec(42)), 0, .9], [times(filt(noise(.03, 472), "high", 3000, .7), dec(160)), 0, .4]]), 1.8); }],
    ["Slap", "Foley", "smack hand hit", .3, function () { return sum(.3, [[times(filt(noise(.18, 481), "band", 1700, .8), dec(38)), 0, 1], [times(filt(noise(.03, 482), "high", 4000, .7), dec(170)), 0, .7]]); }],
    ["Arrow shot", "Foley", "bow archery release hit", .9, function () { return sum(.9, [[pluck(.3, 92, 2600, 491), 0, .7], [whoosh(.4, 900, 4600, 492, .3), .03, .7], [modal(.3, [[210, 1, 22], [390, .6, 30]], .9), .42, 1]]); }],
    ["Wood knock", "Foley", "door table tap", .7, function () { var k = modal(.25, [[190, 1, 28], [334, .7, 34], [560, .4, 46], [890, .2, 60]], .35); return sum(.7, [[k, 0, 1], [k.slice(), .19, .85], [k.slice(), .37, 1]]); }],
    ["Gravel footsteps", "Foley", "walk steps outside path", 2.4, function () { return grains(2.4, 4, 501, function (r, k) { return [grains(.26, 44, 510 + k, function (q) { return [times(filt(noise(.02, q() * 1e6), "band", 1100 + q() * 3600, 1.4), dec(190)), .22 * Math.pow(q(), 1.3), .3 + q() * .7]; }), .08 + k * .58, .8 + r() * .2]; }); }],
    ["Plate smash", "Foley", "break dish ceramic crash", 1.4, function () { return sum(1.4, [[times(filt(noise(.12, 521), "band", 2600, .7), dec(45)), 0, 1], [grains(1.4, 26, 522, function (r) { return [modal(.25, ratios(1300 + r() * 3800, plate, 20 + r() * 26)), Math.pow(r(), 2) * 1.05, .2 + r() * .6]; }), 0, .9]]); }],
    ["Drink pour", "Foley", "water glass liquid fill", 2.4, function () { return ends(grains(2.4, 330, 531, function (r, k) { var u = k / 330, f = 420 + 900 * u + r() * 700; return [osc(.035, function (t) { return f * (1 + t * 9); }, "sine", function (t, q) { return Math.sin(Math.PI * q) * (1 - q); }), u * 2.32, .2 + r() * .7]; }), .1, .15); }],
    ["Heavy door", "Foley", "close shut metal vault", 1.5, function () { return sum(1.5, [[sub(.9, 110, 46, 24, 6), 0, 1], [modal(1.4, ratios(143, plate, 6), .8), 0, .7], [modal(.3, ratios(720, plate, 40), .8), .2, .4]]); }],
    /* ambience */
    ["Heavy rain", "Ambience", "storm weather downpour loop", 8, function () { return ends(rainBed(8, 601, 7000), .4, .5); }],
    ["Rain on window", "Ambience", "cosy weather indoors loop", 8, function () { return ends(mix(times(rainBed(8, 611, 2600), function () { return .6; }), grains(8, 90, 612, function (r) { return [modal(.06, [[700 + r() * 900, 1, 90], [1900 + r() * 900, .4, 130]], .2), null, .15 + r() * .35]; }), 0, 1), .4, .5); }],
    ["Thunderstorm", "Ambience", "rain storm lightning weather", 9, function () { var r = rnd(621), g = 0; return ends(sum(9, [[rainBed(9, 622, 5200), 0, .45], [times(rumble(6, 623, 95), function (t) { if (r() < .0004) g = .4 + r() * .6; return (.5 + g * .5) * Math.min(1, t * 9) * Math.exp(-t * .55); }), 1.6, 1], [times(filt(noise(.7, 624), "band", 1200, .6), dec(7, .004)), 1.55, .5]]), .4, .6); }],
    ["Night forest", "Ambience", "crickets owl nature loop", 8, function () { var x = grains(8, 34, 631, function (r, k) { return [osc(.16, 4150 + (k % 3) * 260, "sine", function (t, u) { return Math.sin(Math.PI * u) * (Math.sin(TAU * 34 * t) > 0 ? 1 : .1); }), k * .23 + r() * .05, .16 + (k % 3) * .07]; }); [1.6, 5.3].forEach(function (t) { mix(x, osc(.32, function (q) { return 372 - 20 * q; }, "sine", bell(1)), t, .5); mix(x, osc(.7, function (q) { return 366 - 36 * q; }, "sine", bell(1)), t + .5, .6); }); return ends(mix(x, filt(noise(8, 632), "band", 600, .5), 0, .12), .4, .5); }],
    ["Stream", "Ambience", "river water brook nature loop", 8, function () { return ends(mix(filt(noise(8, 641), "band", 900, .5), grains(8, 900, 642, function (r) { var f = 380 + r() * 1300; return [osc(.05, function (t) { return f * (1 + t * 7); }, "sine", function (t, u) { return Math.sin(Math.PI * u) * (1 - u); }), null, .1 + r() * .5]; }), 0, 1.3), .4, .5); }],
    ["Café murmur", "Ambience", "cafe restaurant people talking crowd loop", 8, function () { return ends(mix(grains(8, 300, 651, function (r) { var f = 95 + r() * 130, v = 380 + r() * 520; return [filt(osc(.12 + r() * .22, function (t, u) { return f * (1 + .15 * Math.sin(u * 5)); }, "saw", bell(1)), "band", v, 3), null, .15 + r() * .35]; }), grains(8, 9, 652, function (r) { return [modal(.4, ratios(2100 + r() * 1700, glass, 15)), null, .1 + r() * .14]; }), 0, 1), .5, .6); }],
    ["City traffic", "Ambience", "street cars urban loop", 8, function () { return ends(sum(8, [[rumble(8, 661, 150), 0, .8], [times(filt(noise(3.4, 662), "band", function (t, u) { return 400 + 700 * Math.sin(Math.PI * u); }, .7), bell(2)), .6, .6], [times(filt(noise(3, 663), "band", function (t, u) { return 350 + 600 * Math.sin(Math.PI * u); }, .7), bell(2)), 4.4, .5], [osc(.35, 415, "square", bell(.2)), 3.6, .05]]), .5, .6); }],
    ["Train ride", "Ambience", "railway tracks travel loop", 8, function () { var c = sum(.2, [[modal(.2, [[130, 1, 30], [420, .5, 45], [1100, .3, 70]], .6), 0, 1]]); return ends(mix(times(rumble(8, 671, 170), function () { return 1.6; }), grains(8, 20, 672, function (r, k) { return [c, Math.floor(k / 2) * .8 + (k % 2) * .17, .3]; }), 0, 1), .5, .6); }],
    ["Plane cabin", "Ambience", "airplane flight jet interior loop", 8, function () { return ends(sum(8, [[filt(noise(8, 681), "low", 420, .7), 0, 1], [filt(noise(8, 682), "band", 1900, .6), 0, .16], [osc(8, function (t) { return 118 + .4 * Math.sin(t); }, "sine"), 0, .16]]), .5, .6); }],
    ["Room tone", "Ambience", "quiet indoor silence fan loop", 8, function () { return ends(sum(8, [[filt(noise(8, 691), "low", 260, .7), 0, 1], [osc(8, 100, "sine"), 0, .05]]), .3, .4); }],
    /* interface */
    ["Message sent", "UI", "chat swoosh text send", .5, function () { return sum(.5, [[osc(.3, function (t, u) { return 520 + 900 * u; }, "sine", bell(1)), 0, .8], [whoosh(.4, 900, 5200, 701, .5), 0, .35]]); }],
    ["Message received", "UI", "chat text incoming pop", .6, function () { return sum(.6, [[modal(.5, ratios(1175, [1, 2, 3.01], 11, .3)), 0, .8], [modal(.5, ratios(1568, [1, 2, 3.01], 10, .3)), .085, 1]]); }],
    ["Unlock", "UI", "open phone access click", .5, function () { return sum(.5, [[key(711), 0, .8], [modal(.4, ratios(1760, [1, 2.01], 13, .3)), .07, .7]]); }],
    ["Correct answer", "UI", "quiz right yes win", .9, function () { return sum(.9, [[modal(.8, ratios(784, [1, 2, 3, 4.02], 6, .4), .05), 0, .8], [modal(.8, ratios(1175, [1, 2, 3, 4.02], 5, .4), .05), .13, 1]]); }],
    ["Wrong answer", "UI", "quiz no fail buzzer", .8, function () { return filt(sum(.8, [[osc(.75, 147, "square", function (t, u) { return u < .9 ? 1 : (1 - u) * 10; }), 0, .8], [osc(.75, 156, "square", function (t, u) { return u < .9 ? 1 : (1 - u) * 10; }), 0, .8]]), "low", 1700, .7); }],
    ["Focus beep", "UI", "camera autofocus photo", .3, function () { var b = osc(.055, 2093, "sine", function (t, u) { return Math.min(1, u * 12, (1 - u) * 12); }); return sum(.3, [[b, 0, .8], [b.slice(), .1, .8]]); }],
    ["Warm chime", "UI", "soft success gentle notification", 1.8, function () { return sum(1.8, [523, 659, 784, 1047].map(function (f, i) { return [modal(1.6, ratios(f, [1, 2.003, 3.01], 2.8, .28)), i * .07, .8]; })); }],
    /* fun */
    ["Ba dum tss", "Fun", "joke drums comedy sting", 1.8, function () { var tom = function (f) { return sum(.35, [[sub(.35, f * 1.5, f, 30, 11), 0, 1], [times(filt(noise(.05, 721), "band", 1500, .8), dec(90)), 0, .4]]); }; return sum(1.8, [[tom(150), 0, .8], [tom(98), .17, 1], [times(filt(noise(1.3, 722), "high", 4200, .7), dec(4)), .42, .7], [sub(.3, 120, 50, 40, 14), .42, .7]]); }],
    ["Dun dun dun", "Fun", "dramatic suspense reveal sting", 3, function () { var c = function (m, s) { return sum(s, [m, m + 3, m + 6, m - 12].map(function (n) { return [filt(osc(s, function (t) { return hz(n) * (1 + .005 * Math.sin(TAU * 5.5 * t)); }, "saw", dec(2.2, .01)), "low", 1900, .8), 0, .6]; })); }; return sum(3, [[c(51, .5), 0, .8], [c(48, .5), .48, .85], [c(45, 1.9), .98, 1]]); }],
    ["Air horn", "Fun", "party hype mlg dj", 1.5, function () { return drive(filt(sum(1.5, [[osc(1.5, function (t) { return 466 * (1 - .12 * Math.exp(-t * 38)); }, "saw", function (t, u) { return Math.min(1, t * 90, (1 - u) * 12); }), 0, .8], [osc(1.5, function (t) { return 587 * (1 - .12 * Math.exp(-t * 38)); }, "saw", function (t, u) { return Math.min(1, t * 90, (1 - u) * 12); }), 0, .7], [osc(1.5, 699, "saw", function (t, u) { return Math.min(1, t * 90, (1 - u) * 12); }), 0, .5]]), "band", 1500, .5), 2.4); }],
    ["Party horn", "Fun", "birthday blower celebration", .9, function () { return filt(osc(.9, function (t, u) { return 340 + 190 * Math.min(1, u * 5) - 160 * Math.max(0, u - .75) * 4 + 9 * Math.sin(TAU * 42 * t); }, "saw", function (t, u) { return Math.min(1, t * 40, (1 - u) * 8); }), "band", 1300, 1.2); }],
    ["Cartoon fall", "Fun", "whistle drop comedy bomb", 1.7, function () { return sum(1.7, [[osc(1.35, function (t, u) { return 1700 * Math.pow(.2, u) + 22 * Math.sin(TAU * 9 * t); }, "sine", function (t, u) { return Math.min(1, t * 20); }), 0, .6], [sub(.35, 200, 55, 35, 11), 1.34, 1], [times(filt(noise(.2, 731), "low", 900, .7), dec(22)), 1.34, .6]]); }],
    ["Cartoon run", "Fun", "feet scramble comedy fast", 1.1, function () { return grains(1.1, 18, 741, function (r, k) { return [modal(.08, [[620 + (k % 2) * 170, 1, 55], [1330 + (k % 2) * 300, .5, 80]], .3), k * .055, .5 + k * .02]; }); }],
    ["Kiss", "Fun", "smooch love mwah", .32, function () { return sum(.32, [[times(filt(noise(.16, 751), "band", function (t, u) { return 1500 + 1900 * u; }, 5), function (t, u) { return u * u; }), 0, .6], [osc(.07, function (t, u) { return 700 + 1500 * u; }, "sine", dec(45)), .15, 1]]); }],
    ["Squeaky toy", "Fun", "dog rubber duck squeak", .5, function () { return osc(.5, function (t, u) { return 1150 + 620 * Math.sin(Math.PI * Math.min(1, u * 1.35)) + 30 * Math.sin(TAU * 60 * t); }, "tri", function (t, u) { return Math.min(1, t * 60) * Math.pow(1 - u, .5); }); }],
    ["Guitar strum", "Fun", "acoustic chord strings", 2.4, function () { return sum(2.4, [40, 47, 52, 56, 59, 64].map(function (m, i) { return [pluck(2.3, hz(m), 5200, 761 + i), i * .022, .8]; })); }]
  ];

  var have = {}, cache = new Map(); A.sfx.forEach(function (d) { have[d.name.toLowerCase()] = 1; });
  var fresh = NEW.filter(function (n) { return !have[n[0].toLowerCase()]; }).map(function (n) { return { id: "s2-" + n[0].toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-"), name: n[0], cat: n[1], tags: n[2], len: n[3], raw: n[4], isNew: true }; });
  A.sfx.forEach(function (d) { d.raw = d.gen; d.len = A.secs[d.id] || d.raw().length / SR; });
  A.sfx.unshift.apply(A.sfx, fresh);
  A.sfx.forEach(function (d) {
    var room = ROOM[d.cat] || ROOM.Fun;
    d.dur = Math.round((d.len + (room[0] ? room[1] : 0)) * 100) / 100; A.secs[d.id] = d.dur;
    d.stereo = function () {
      if (cache.has(d.id)) return cache.get(d.id);
      var r = finish(d.raw(), room); if (cache.size > 11) cache.delete(cache.keys().next().value); cache.set(d.id, r); return r;
    };
    d.gen = function () { var s = d.stereo(), m = new Float32Array(s[0].length); for (var i = 0; i < m.length; i++) m[i] = (s[0][i] + s[1][i]) * .5; return m; };   /* one channel, for waveforms and checks */
  });

  /* ---------- panel ---------- */
  var find = function (id) { return A.sfx.find(function (d) { return d.id === id; }); }, waves = {}, queue = [], busy = 0, eye = null, more = false;
  function paint(cv, w) { var W = cv.clientWidth || 120, H = 18, r = Math.min(2, window.devicePixelRatio || 1); cv.width = W * r; cv.height = H * r; var x = cv.getContext("2d"); x.scale(r, r); x.fillStyle = getComputedStyle(cv).color; var n = Math.floor(W / 3); for (var i = 0; i < n; i++) { var v = Math.max(1, Math.sqrt(w[Math.floor(i / n * w.length)]) * H); x.fillRect(i * 3, (H - v) / 2, 2, v); } }
  function work() {   /* waveforms are worked out one at a time, only for rows in view, and only while nothing is playing */
    if (busy || !queue.length) return; busy = 1;
    (window.requestIdleCallback || setTimeout)(function () {
      busy = 0; var cv = queue.pop(); if (!cv) return; if (window.__amiyoExporting || (typeof isPlaying !== "undefined" && isPlaying)) { queue.push(cv); setTimeout(work, 800); return; }
      try { var d = cv.isConnected && find(cv.dataset.w); if (d) { if (!waves[d.id]) { var g = d.gen(), N = 60, w = new Float32Array(N), s = Math.ceil(g.length / N); for (var i = 0; i < g.length; i++) { var v = Math.abs(g[i]), k = i / s | 0; if (v > w[k]) w[k] = v; } waves[d.id] = w; } paint(cv, waves[d.id]); } } catch (e) { note(e); }
      work();
    }, { timeout: 500 });
  }
  function dress() {
    var tabs = document.getElementById("auTabs"), list = document.getElementById("auList"); if (!tabs || !list) return;
    var card = tabs.closest(".panel-card"), q = document.getElementById("auQ"), cats = document.getElementById("auCats"), isFx = !!q;
    [["sfx", "Effects"], ["music", "Music"], ["narration", "Narration"], ["yours", "Your audio"]].forEach(function (t) { var b = tabs.querySelector('[data-tab="' + t[0] + '"]'); if (b && b.textContent !== t[1]) b.textContent = t[1]; });
    if (card && !card.querySelector(".sl-more") && isFx) {
      var box = document.createElement("details"), sum = document.createElement("summary"); box.className = "sl-more"; box.open = more; sum.textContent = "Sort, length, volume and checks"; box.append(sum); box.addEventListener("toggle", function () { more = box.open; });
      tabs.after(q); q.after(cats); var on = document.createElement("button"); on.type = "button"; on.className = "chip sl-online"; on.textContent = "Search recorded sounds online…"; on.onclick = function () { var b = document.getElementById("stockSearchBtn"); if (b) b.click(); }; 
      card.append(box, on);
      if (eye) eye.disconnect(); eye = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) return; eye.unobserve(e.target); queue.push(e.target); }); work(); }, { rootMargin: "120px" }); queue = [];
    }
    var fold = isFx && card && card.querySelector(".sl-more");
    if (fold) {   /* other add-ons bring their controls one by one, some of them late */
      var x = document.getElementById("auXtra"); if (x && cats.nextSibling !== x) cats.after(x);
      [].slice.call(card.children).forEach(function (n) { if (n !== tabs && n !== q && n !== cats && n !== x && n !== fold && n.tagName !== "H3" && !n.classList.contains("sl-online")) fold.append(n); });
    }
    if (isFx) [].forEach.call(list.querySelectorAll(".au-row:not([draggable])"), function (row) {
      var a = row.querySelector("[data-add]"), n = row.querySelector(".au-name"); if (!a || !n || a.dataset.kind !== "sfx") return; row.draggable = true; a.textContent = "Add"; row.title = "Drag onto the timeline, or press Add to put it at the playhead";
      var cv = document.createElement("canvas"); cv.dataset.w = a.dataset.add; cv.setAttribute("aria-hidden", "true"); n.append(cv); eye.observe(cv);
    });
  }
  var pr = window.renderLeftPanel; window.renderLeftPanel = function () { var r = pr.apply(this, arguments); try { dress(); } catch (e) { note(e); } return r; };
  var host = document.getElementById("leftPanel"), wait = 0; if (host) new MutationObserver(function () { if (!wait) wait = requestAnimationFrame(function () { wait = 0; try { dress(); } catch (e) { note(e); } }); }).observe(host, { childList: true, subtree: true });

  /* drag a sound to any point on the timeline */
  var held = null;
  document.addEventListener("dragstart", function (e) { var row = e.target.closest && e.target.closest("#auList .au-row"); if (!row) return; var a = row.querySelector("[data-add]"); held = a && find(a.dataset.add); if (!held) return; e.dataTransfer.effectAllowed = "copy"; e.dataTransfer.setData("text/plain", held.name); document.body.classList.add("sl-drag"); });
  document.addEventListener("dragend", function () { held = null; document.body.classList.remove("sl-drag"); });
  document.addEventListener("dragover", function (e) { if (held && e.target.closest && e.target.closest("#timelineScroll")) { e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = "copy"; } }, true);
  document.addEventListener("drop", function (e) {
    if (!held || !e.target.closest || !e.target.closest("#timelineScroll")) return; e.preventDefault(); e.stopPropagation();
    var d = held, x = e.clientX - document.getElementById("timelineInner").getBoundingClientRect().left - labelW(); held = null; document.body.classList.remove("sl-drag");
    try { A.add(d, "sfx", Math.max(0, pxToTime(x))); } catch (err) { note(err); if (window.toast) window.toast("That sound could not be added"); }
  }, true);
  window.AmiyoSounds = { total: A.sfx.length, added: fresh.length };
  try { A.refresh(); } catch (e) { note(e); }
})();
