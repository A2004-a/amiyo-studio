/* Amiyo Studio - 13-export-window.js */
/* The export window. The controls were built by about twenty add-ons into one 2,200 px scroll with Start at the very end.
   They keep their ids and code; this file sorts them into tabs, keeps a preview, the facts and Start always in view, and adds:
   what to make (video, sound, GIF, pictures), "fit under" a file size, H.265, the save folder, and a finished card with Show in Finder. */
(function () {
  "use strict";
  var N = window.amiyoNative || null, MAC = N ? N.platform === "darwin" : /Mac/.test(navigator.platform), TITLE = "Export video";
  function $(i) { return document.getElementById(i); }
  function el(tag, props, kids) { var n = document.createElement(tag); Object.assign(n, props || {}); (kids || []).forEach(function (k) { if (k) n.append(k); }); return n; }
  function size(b) { return b >= 1073741824 ? (b / 1073741824).toFixed(2) + " GB" : b >= 1048576 ? (b / 1048576).toFixed(b < 1.05e7 ? 1 : 0) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB"; }
  function clock(s) { s = Math.max(0, Math.round(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); }
  function length() { try { return window.amiyoXLen ? window.amiyoXLen() : window.amiyoContentEnd(); } catch (e) { return 0; } }
  function note(e) { if (window.__swl) window.__swl(e); }
  function wide() { return window.innerWidth >= 900; }
  function press(row, on) { [].forEach.call(row.querySelectorAll("button"), function (b) { b.setAttribute("aria-pressed", on(b) ? "true" : "false"); }); }

  /* ---------- where every control lives: [tab, order] ---------- */
  var TABS = [["basics", "Basics"], ["video", "Video"], ["sound", "Sound"], ["overlay", "Overlays"], ["cover", "Cover & info"], ["saved", "Presets & history"]];
  var HOME = {
    xwKind: ["basics", 1], expPresets: ["basics", 2], expName: ["basics", 4], xwSave: ["basics", 6], expSaveTo: ["basics", 6], expSizes: ["basics", 8], expCustom: ["basics", 9], expUpNote: ["basics", 10], expQual: ["basics", 12], xwFit: ["basics", 13], expRange: ["basics", 15],
    expFormat: ["video", 1], expFps: ["video", 2], expBitrate: ["video", 3], expParts: ["video", 5], expPartInfo: ["video", 6], expFromRow: ["video", 7], xwFast: ["video", 9],
    expSound: ["sound", 2], expAudio: ["sound", 3],
    xt1Card: ["overlay", 1], x16Burn: ["overlay", 2], x17Wm: ["overlay", 3], xwSrt: ["overlay", 4],
    x18Th: ["cover", 1], x15Info: ["cover", 2], x13Frame: ["cover", 3],
    expMine: ["saved", 1], expNameTpl: ["saved", 2], x14Hist: ["saved", 3], x20Row: ["saved", 5]
  };
  function sort(box) {
    var kids = [].slice.call(box.children), i, n, h;
    for (i = 0; i < kids.length; i++) {
      n = kids[i]; if (n.id === "expExtra") { sort(n); continue; }
      h = HOME[n.id];
      /* a bare label belongs to the control after it */
      if (!h && n.matches("label.field")) { for (var j = i + 1; j < kids.length && !h; j++) if (kids[j].id) h = HOME[kids[j].id]; if (h) h = [h[0], h[1] - .5]; }
      n.dataset.tab = h ? h[0] : n.id ? "saved" : "none"; n.style.order = h ? Math.round(h[1] * 2) : 99;
    }
  }

  /* ---------- fit under a file size ---------- */
  var FITS = [[0, "No limit"], [10, "10 MB", "Discord, most email"], [16, "16 MB", "WhatsApp video"], [25, "25 MB", "Gmail"], [50, "50 MB", ""], [100, "100 MB", ""]], fit = 0;
  function fitBox() {
    var row = el("div", { className: "mini-row", id: "xwFitRow" }); row.setAttribute("role", "group"); row.setAttribute("aria-label", "Fit under a file size");
    FITS.forEach(function (f) { var b = el("button", { type: "button", className: "chip", textContent: f[1], title: f[2] || "" }); b.dataset.mb = f[0]; row.append(b); });
    var own = el("input", { type: "number", id: "xwFitOwn", min: "1", max: "4000", placeholder: "Other", title: "Any size in MB" }); own.setAttribute("aria-label", "Other size in MB"); row.append(own, el("span", { className: "xw-unit", textContent: "MB" }));
    var box = el("div", { id: "xwFit" }, [el("label", { className: "field", textContent: "Fit under a file size" }), row, el("div", { id: "xwFitNote", className: "xw-note" })]);
    function set(mb) { fit = mb; press(row, function (b) { return +b.dataset.mb === mb; }); refit(); }
    row.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { own.value = ""; set(+b.dataset.mb); } });
    own.addEventListener("input", function () { var v = parseFloat(own.value); set(v > 0 ? Math.min(4000, v) : 0); });
    set(0); return box;
  }
  function refit() {
    var bytes = fit * 1048576, was = window.__amiyoXFit; window.__amiyoXFit = bytes; var q = $("expQual"), br = $("expBitrate"), n = $("xwFitNote");
    [q, br].forEach(function (x) { if (x) x.classList.toggle("xw-off", !!fit); });
    if (!fit) { if (was) window.__amiyoXBps = 0; if (n) n.textContent = ""; return; }
    var E = window.amiyoExportNow && window.amiyoExportNow(); if (!E) return;
    var secs = E.parts > 1 || E.n > 1 ? 600 : length(), ab = E.sound ? (window.__amiyoXAbps || 128000) : 0, room = bytes * 8 * .95 / Math.max(.1, secs); if (E.sound && !window.__amiyoXAbps && room < 9e5) ab = 64000;
    var vb = Math.max(8e4, Math.min(60e6, room - ab * 1.04)); window.__amiyoXBps = Math.round(vb);
    /* bits per pixel says whether the picture will hold up */
    var bpp = vb / (E.dims[0] * E.dims[1] * E.fps) / (window.amiyoCodecScale ? window.amiyoCodecScale() : 1);
    if (n) { n.textContent = bpp < .025 ? "Too little room for this size: the picture will look blocky. Choose a smaller size, or a shorter range." : bpp < .05 ? "Tight: busy scenes will look soft. A smaller size would look cleaner." : "The picture gets as many bits as fit. The size is checked afterwards, and the video is made again if it went over."; n.classList.toggle("warn", bpp < .05); }
  }

  /* ---------- save folder (Mac, Windows and Linux app) ---------- */
  function saveBox() {
    if (!N || !N.exportFolder) return null;
    var path = el("span", { id: "xwPath", textContent: "Downloads" }), change = el("button", { type: "button", className: "chip", textContent: "Change…" }), back = el("button", { type: "button", className: "chip", textContent: "Use Downloads", hidden: true });
    var box = el("div", { id: "xwSave" }, [el("label", { className: "field", textContent: "Save to" }), el("div", { className: "xw-path" }, [path, change, back])]);
    function show(d) { if (!d) return; path.textContent = d.name; path.title = d.dir; back.hidden = d.isDefault; }
    function ask(act) { return N.exportFolder(act).then(show).catch(function () { if (act) window.toast && window.toast("That folder cannot be used. Choose another one.", 4000); }); }
    change.onclick = function () { ask("pick"); }; back.onclick = function () { ask("reset"); }; ask(); return box;
  }
  if (N && N.exportFolder) try { localStorage.setItem("amiyo_editor_out_mode", "dl"); } catch (e) { note(e); }   /* the browser's own folder picker is replaced by the app's */

  /* ---------- what to make ---------- */
  function kindBox(at) {
    at = at || "video"; var go = { video: function () { window.exportProject(); }, sound: function () { window.amiyoExportWav(); }, gif: function () { window.amiyoX.exportGif(); }, pics: function () { window.amiyoExportSequence(); } };
    var row = el("div", { className: "xw-kind" }); row.setAttribute("role", "group"); row.setAttribute("aria-label", "What to make");
    [["video", "Video", "MP4 or WebM"], ["sound", "Sound only", "WAV or MP3"], ["gif", "GIF", "Short loop"], ["pics", "Pictures", "Every frame"]].forEach(function (k) {
      var b = el("button", { type: "button" }, [el("b", { textContent: k[1] }), el("span", { textContent: k[2] })]); b.setAttribute("aria-pressed", k[0] === at ? "true" : "false");
      b.onclick = function () { if (k[0] === at) return; window.closeModal(); setTimeout(function () { try { go[k[0]](); } catch (e) { note(e); window.toast && window.toast("That export could not be opened"); } }, 300);   /* the export window needs a moment to let go */ };
      row.append(b);
    });
    return at === "video" ? el("div", { id: "xwKind" }, [row]) : row;
  }

  /* ---------- preview and facts ---------- */
  function draw(cv) {
    try { var src = viewCanvas, W = 560, H = Math.max(80, Math.min(400, Math.round(W * src.height / src.width))); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } var x = cv.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, W, H); x.drawImage(src, 0, 0, W, H); } catch (e) { note(e); }
  }
  function format() { var c = String(window.__amiyoXCodec || ""); return /hvc1|hev1/.test(c) ? "MP4 · H.265" : /av01/.test(c) ? "WebM · AV1" : /vp9/.test(c) ? "WebM · VP9" : /vp8/.test(c) ? "WebM · VP8" : "MP4 · H.264"; }
  function facts(dl) {
    var E = window.amiyoExportNow && window.amiyoExportNow(); if (!E || !E.dims) return;
    var loud = window.__amiyoXAudio, off = !E.sound, kb = Math.round((window.__amiyoXAbps || E.ab || 128000) / 1000);
    var rows = [["Picture", E.dims[0] + " × " + E.dims[1] + " · " + E.fps + " fps"], ["Format", format()], ["Sound", off ? "None" : kb + " kbps" + (loud && loud.lufs ? " · " + String(loud.lufs).replace("-", "−") + " LUFS" : loud ? " · peaks limited" : "")], ["Length", clock(length()) + (E.n > 1 ? " · " + E.parts + " files" : "")],
      ["Size", fit ? "Under " + fit + " MB" + (E.parts > 1 ? " each" : "") : "Up to " + size(E.all)], ["Picture data", (E.vb / 1e6).toFixed(E.vb < 1e6 ? 2 : 1) + " Mbps"]];
    var key = JSON.stringify(rows); if (dl.dataset.key === key) return; dl.dataset.key = key; dl.textContent = "";
    rows.forEach(function (r) { dl.append(el("dt", { textContent: r[0] }), el("dd", { textContent: r[1] })); });
  }

  /* ---------- H.265, when this device can make it ---------- */
  var hevc = null;
  function canHevc() { if (!hevc) hevc = (typeof VideoEncoder === "undefined" ? Promise.resolve(false) : VideoEncoder.isConfigSupported({ codec: "hvc1.1.6.L120.B0", width: 1920, height: 1080, bitrate: 6e6, framerate: 30, hevc: { format: "hevc" } }).then(function (r) { return !!r.supported; }).catch(function () { return false; })); return hevc; }
  function addHevc() {
    canHevc().then(function (ok) {
      var row = $("expFmtRow"); if (!ok || !row || row.querySelector('[data-id="hevc"]')) return;
      var b = el("button", { type: "button", className: "chip", textContent: "MP4 · H.265 (HEVC)", title: "About 40% smaller at the same quality" }); b.dataset.id = "hevc"; b.dataset.m = "video/mp4;codecs=hvc1.1.6.L93.B0"; b.setAttribute("aria-pressed", "false");
      var h264 = row.querySelector('[data-id="mp4"]'); row.insertBefore(b, h264 ? h264.nextSibling : row.children[1] || null);
    });
  }
  document.addEventListener("click", function (e) {
    if (!e.target.closest || !e.target.closest("#expFmtRow")) return;
    setTimeout(function () { var n = $("expFmtNote"); if (n && /hvc1/.test(window.__amiyoXCodec || "")) n.textContent = "About 40% smaller than H.264 at the same quality. Plays on recent iPhones, Macs, Android phones and TVs. Some websites and older PCs cannot open it."; }, 0);
  });

  /* ---------- building it ---------- */
  var tab = "basics", timer = 0, seen = null;
  function build() {
    var body = $("modalBody"), left = body && body.querySelector(".x80-left"), side = body && body.querySelector(".x80-side"), go = $("expGo"); if (!left || !side || !go || body.querySelector(".xw-nav")) return;
    var modal = body.parentElement, wrap = body.querySelector(".x80"); if (!wide()) return;
    modal.classList.add("xw"); modal.style.maxWidth = modal.style.width = "";
    fit = 0; window.__amiyoXFit = 0;
    left.append(kindBox(), fitBox()); var sv = saveBox(); if (sv) { left.append(sv); left.classList.add("xw-native"); }
    var nav = el("div", { className: "xw-nav" }); nav.setAttribute("role", "tablist"); nav.setAttribute("aria-orientation", "vertical"); nav.setAttribute("aria-label", "Export settings");
    TABS.forEach(function (t) { var b = el("button", { type: "button", textContent: t[1] }); b.dataset.t = t[0]; b.setAttribute("role", "tab"); nav.append(b); });
    left.id = "xwPage"; left.setAttribute("role", "tabpanel");
    function open(t, focus) { tab = t; left.dataset.show = t; left.scrollTop = 0; [].forEach.call(nav.children, function (b) { var on = b.dataset.t === t; b.setAttribute("aria-selected", on ? "true" : "false"); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); }); left.setAttribute("aria-label", nav.querySelector('[aria-selected="true"]').textContent); }
    nav.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) open(b.dataset.t); });
    nav.addEventListener("keydown", function (e) { var d = { ArrowDown: 1, ArrowUp: -1, Home: -9, End: 9 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); var i = TABS.findIndex(function (t) { return t[0] === tab; }); i = Math.abs(d) === 9 ? (d < 0 ? 0 : TABS.length - 1) : (i + d + TABS.length) % TABS.length; open(TABS[i][0], true); });
    wrap.insertBefore(nav, left);
    var cv = el("canvas", { className: "xw-pic" }); cv.setAttribute("role", "img"); cv.setAttribute("aria-label", "The picture at the playhead"); var dl = el("dl", { className: "xw-facts" });
    side.prepend(cv, dl); draw(cv);
    var card = {}; try { (window.AMIYO_EXPORT_PRESETS || []).forEach(function (p) { card[p.id] = p; }); } catch (e) { note(e); }
    [].forEach.call(document.querySelectorAll("#expPresetRow [data-p]"), function (b) {
      var p = card[b.dataset.p]; if (!p || b.querySelector("i")) return; var a = (p.aspect || project.settings.width + ":" + project.settings.height).split(":"), k = 20 / Math.max(+a[0], +a[1]), i = el("i"); i.style.width = Math.max(8, a[0] * k) + "px"; i.style.height = Math.max(8, a[1] * k) + "px";
      b.title = p.note; b.textContent = ""; b.append(i, el("span", {}, [el("b", { textContent: p.label }), el("small", { textContent: (p.aspect || "Your shape") + " · " + p.short + "p" + (p.parts ? " · parts" : "") })]));
    });
    function tidy() {
      [["xt1Card", left], ["x14Hist", left]].forEach(function (m) { var n = $(m[0]); if (n && n.parentElement !== m[1]) m[1].append(n); });
      var f = $("expFast"), s = $("exp8Srt"), fl = f && f.closest("label"), sl = s && s.closest("label");
      if (fl && fl.id !== "xwFast") { fl.id = "xwFast"; left.append(fl); } if (sl && sl.id !== "xwSrt") { sl.id = "xwSrt"; left.append(sl); }
      sort(left);
    }
    tidy(); addHevc(); open("basics");
    if (seen) seen.disconnect(); seen = new MutationObserver(tidy); seen.observe(left, { childList: true }); seen.observe(side, { childList: true, subtree: true }); var x = $("expExtra"); if (x) seen.observe(x, { childList: true });
    clearInterval(timer); timer = setInterval(function () { if (!dl.isConnected || $("modalBackdrop").style.display === "none") { clearInterval(timer); if (seen) seen.disconnect(); return; } if (fit) refit(); facts(dl); var ad = $("expAdvice"); if (ad) ad.classList.toggle("xw-hide", !!fit || /^\s*(✓|$)/.test(ad.textContent)); if (!cv.dataset.done && performance.now() - born > 700) { cv.dataset.done = 1; draw(cv); } }, 250);
    var born = performance.now(); facts(dl); body.addEventListener("click", function () { setTimeout(function () { if (dl.isConnected) { if (fit) refit(); facts(dl); } }, 0); });
    setTimeout(function () { var a = nav.querySelector('[aria-selected="true"]'); if (a && a.isConnected && (!document.activeElement || document.activeElement.id === "expMineName" || !modal.contains(document.activeElement))) a.focus({ preventScroll: true }); }, 60);
  }

  /* ---------- finished ---------- */
  var last = null, waiting = null;
  if (N && N.onSaved) N.onSaved(function (f) { if (!f.ok) { window.toast && window.toast("“" + f.name + "” could not be saved. Check that the disk is not full.", 7000); return; } if (/\.(mp4|webm)$/i.test(f.name)) { last = f; if (waiting) waiting(); } else if (window.toast) window.toast("Saved “" + f.name + "” to " + f.folder, 3500); });
  function finished() {
    var X = window.amiyoLastExport, body = $("modalBody"), F = window.__amiyoLastFast, again = $("rdSave"), share = $("rdShare"), close = $("rdClose"); if (!X || !X.blob || !body || !again) return;
    var url = URL.createObjectURL(X.blob), v = el("video", { src: url, controls: true, preload: "metadata", className: "xw-film" }); v.setAttribute("aria-label", "Your finished video");
    var name = el("b", { textContent: X.name }), where = el("span", { textContent: "" }), line = el("div", { className: "xw-line" }), row = el("div", { className: "xw-done" });
    function facts() {
      var out = [size(X.blob.size)]; if (v.videoWidth) out.push(v.videoWidth + " × " + v.videoHeight); if (isFinite(v.duration) && v.duration) out.push(clock(v.duration));
      if (F) { out.push(F.vk === "hevc" ? "H.265" : F.vk === "avc" ? "H.264" : String(F.vk || "").toUpperCase()); if (F.lufs && isFinite(F.lufs.from)) out.push("loudness " + F.lufs.from.toFixed(1).replace("-", "−") + " → " + String(F.lufs.to).replace("-", "−") + " LUFS"); if (F.secs) out.push("made in " + (F.secs < 60 ? F.secs.toFixed(1) + " s" : clock(F.secs))); }
      line.textContent = out.join(" · ");
    }
    v.onloadedmetadata = facts; facts();
    again.style.cssText = ""; again.className = "chip";
    if (N && N.showFile) {
      var show = el("button", { type: "button", className: "chip xw-main", textContent: MAC ? "Show in Finder" : "Show in folder", disabled: true }), open = el("button", { type: "button", className: "chip", textContent: "Open", disabled: true });
      waiting = function () { if (!last) return; name.textContent = last.name; where.textContent = "Saved to " + last.folder; where.title = last.path; show.disabled = open.disabled = false; };
      show.onclick = function () { N.showFile(last.path).then(function (ok) { if (!ok) window.toast("That file is no longer there"); }).catch(note); }; open.onclick = function () { N.openFile(last.path).catch(note); };
      row.append(show, open); if (last && last.name.replace(/ \(\d+\)(?=\.\w+$)/, "") === X.name) waiting(); else { last = null; where.textContent = "Saving…"; }
    } else { where.textContent = "Saved to your Downloads folder. If you can’t find it there, press Save again."; again.classList.add("xw-main"); }
    row.append(again); if (share) row.append(share); close.classList.add("xw-end"); row.append(close);
    body.textContent = ""; body.append(v, el("div", { className: "xw-file" }, [name, where]), line, row); body.parentElement.classList.add("xw-ready");
    var end = setInterval(function () { if (v.isConnected && $("modalBackdrop").style.display !== "none") return; clearInterval(end); v.pause(); v.removeAttribute("src"); v.load(); URL.revokeObjectURL(url); waiting = null; }, 1000);
  }

  var OTHER = { "Export audio": "sound", "Export GIF": "gif", "Export image sequence": "pics" }, prev = window.openModal;
  window.openModal = function (title) {
    var r = prev.apply(this, arguments);
    try {
      var m = $("modalBody") && $("modalBody").parentElement; if (m) m.classList.remove("xw", "xw-ready");
      if (title === TITLE) build(); else if (title === "Your video is ready") finished();
      else if (OTHER[title] && innerWidth >= 900) $("modalBody").prepend(kindBox(OTHER[title]));   /* the same switch in the other three windows, so you can come back */
    } catch (e) { note(e); try { console.error("Export window:", e); } catch (x) { } }
    return r;
  };

  /* ---------- while it runs: show the picture and the speed ---------- */
  (function () {
    var card = document.querySelector("#amExp .amx-card"), pct = $("amxPct"); if (!card || !pct) return;
    var cv = el("canvas", { className: "xw-live" }), sp = el("div", { className: "xw-speed" }); card.insertBefore(cv, pct); $("amxSub").after(sp); var n0 = 0, t0 = 0, rate = 0;
    setInterval(function () {
      if ($("amExp").hidden) { n0 = t0 = rate = 0; return; }
      if (!window.__amiyoFastBusy) { sp.textContent = ""; return; }
      draw(cv); var S = window.__amiyoFastStats, now = performance.now(); if (!S) return;
      if (t0 && S.n > n0) { var r = (S.n - n0) / ((now - t0) / 1000); rate = rate ? rate * .6 + r * .4 : r; } n0 = S.n; t0 = now;
      sp.textContent = window.__amiyoExportPaused ? "" : rate ? Math.round(rate) + " pictures a second" : "Mixing the sound…";
    }, 600);
  })();
  window.AmiyoExport = { open: function () { window.exportProject(); }, tabs: TABS.map(function (t) { return t[0]; }) };
})();
