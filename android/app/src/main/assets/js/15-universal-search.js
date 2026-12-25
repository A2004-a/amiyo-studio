/* Amiyo Studio - 15-universal-search.js */
/* One search box for everything: tools, menu items, panels, settings, the project's media, clips and markers, sounds, looks, text, graphics, export
   presets and shortcuts, plus a way on to the free stock media engines. Nothing is sent online until an online row is chosen. */
(function () {
  "use strict";
  if (window.AmiyoSearch) return;
  var MAC = /Mac/i.test(navigator.platform || ""), RECENT = "amiyo.search.recent.v1", CHIPS = [["all", "All"], ["tools", "Tools"], ["project", "Project"], ["sounds", "Sounds"], ["looks", "Looks"], ["text", "Text"], ["graphics", "Graphics"], ["settings", "Settings"], ["online", "Online"]];
  function $(id) { return document.getElementById(id); }
  function note(e) { if (window.__swl) window.__swl(e); }
  function say(m) { try { toast(m); } catch (e) { note(e); } }
  function el(tag, props, kids) { var n = document.createElement(tag); Object.keys(props || {}).forEach(function (k) { if (k in n) n[k] = props[k]; else n.setAttribute(k, props[k]); }); (kids || []).forEach(function (c) { if (c != null) n.append(c); }); return n; }
  function keyText(k) { return window.amiyoKeyText ? window.amiyoKeyText(k) : k; }
  function clock(t) { t = Math.max(0, t || 0); return Math.floor(t / 60) + ":" + ("0" + Math.floor(t % 60)).slice(-2); }

  /* ---------- words: spelling variants count as the same word, and everyday words find the right tool ---------- */
  var SPELL = { colour: "color", colours: "color", colors: "color", grey: "gray", centre: "center", subtitles: "caption", subtitle: "caption", captions: "caption", photo: "image", photos: "image", picture: "image", pictures: "image", images: "image", videos: "video", sounds: "sound", sfx: "sound", stickers: "sticker", emoji: "sticker", emojis: "sticker", titles: "title", effects: "effect", filters: "filter", transitions: "transition", animations: "animation", templates: "template", markers: "marker", clips: "clip", tracks: "track" };
  var ALSO = { cut: "split razor trim", split: "cut razor", trim: "cut", remove: "delete", erase: "delete", loud: "volume loudness", louder: "volume", quiet: "volume", quieter: "volume", slow: "speed", slowmo: "speed slow", fast: "speed", save: "export project", render: "export", download: "export save", music: "bed sound audio", write: "text title", words: "text caption", crop: "crop", magnet: "snap", dark: "theme mode", light: "theme mode", bright: "light theme brightness", subtitle: "caption", noise: "noise denoise grain", stabilise: "stabilize", stabilize: "stabilise", shaky: "stabilize stabilise", bw: "black white mono noir", reel: "vertical short", reels: "vertical short", tiktok: "vertical short" };
  function norm(s) { return String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}\p{Extended_Pictographic}.:%+]+/gu, " ").trim(); }
  function words(s) { return norm(s).split(" ").filter(Boolean).map(function (w) { return Object.prototype.hasOwnProperty.call(SPELL, w) ? SPELL[w] : w; }); }
  function near(a, b) {   /* one slip of the finger: a wrong, missing, extra or swapped letter */
    if (a === b) return true; var d = a.length - b.length; if (d > 1 || d < -1) return false; var i = 0; while (i < a.length && a[i] === b[i]) i++;
    if (!d) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
    return d > 0 ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  }

  /* ---------- the index: what never changes is read once, the project every time the box opens ---------- */
  var fixed = null, index = [];
  function item(chip, group, icon, name, sub, more, act, o) {
    var it = { chip: chip, group: group, icon: icon, name: String(name).trim(), sub: sub || "", act: act }; if (o) Object.assign(it, o);
    it.nw = words(it.name); it.mw = words(it.sub + " " + group + " " + (more || "")); it.joined = it.nw.join(" "); it.id = group + "|" + it.name + "|" + (it.uid || ""); return it;
  }
  function press(id) { var b = $(id); if (b) b.click(); else say("That is not available right now"); }
  function panel(p) { var b = document.querySelector('.navbtn[data-panel="' + p + '"]'); if (b) b.click(); }
  function selected() { try { return getClip(); } catch (e) { return null; } }
  /* looks need a clip: take the selected one, or else the topmost one under the playhead */
  function onClip(fn, visual) {
    return function () {
      var f = selected(), t = currentTime; if (f && visual && !seen(f.clip)) f = null;
      if (!f) for (var i = 0; i < project.tracks.length && !f; i++) { var tr = project.tracks[i], c = tr.locked ? null : tr.clips.find(function (c) { return t >= c.start && t < c.start + c.duration && (!visual || seen(c)); }); if (c) { f = { clip: c }; selectedClipId = c.id; selectedTrackId = tr.id; renderAll(); } }
      if (!f) { say("Move the playhead over a clip or select one, then try again"); return; } return fn();
    };
  }
  /* a transition goes on a cut: the start of the selected clip, or else the cut nearest to the playhead */
  function onCut(id) {
    var f = selected(), best = null, near = Infinity;
    project.tracks.forEach(function (tr) {
      if (tr.kind !== "video" || tr.locked) return; var cs = tr.clips.slice().sort(function (a, b) { return a.start - b.start; });
      for (var i = 1; i < cs.length; i++) { if (cs[i].start - cs[i - 1].start - cs[i - 1].duration > .05) continue; var d = f && f.clip === cs[i] ? -2 : f && f.clip === cs[i - 1] ? -1 : Math.abs(cs[i].start - currentTime); if (d < near) { near = d; best = { t: tr, c: cs[i] }; } }
    });
    if (!best) { say("A transition goes between two clips that touch. Put a second clip next to the first one"); return; }
    selectedClipId = best.c.id; selectedTrackId = best.t.id; return applyTransition(id);
  }
  function seen(c) { var a = project.assets[c.assetId]; return !(a && a.type === "audio"); }
  function each(list, fn) { try { (list || []).forEach(fn); } catch (e) { note(e); } }

  function buildFixed() {
    var out = [], have = {}; [].forEach.call(document.querySelectorAll(".navbtn[data-panel]"), function (b) { have[norm(b.getAttribute("aria-label") || b.textContent)] = {}; });   /* a tool that only opens a panel is listed once, as the panel */
    function tool(icon, name, sub, more, act, o) { var k = norm(name).replace(/^[^\p{L}\p{N}]+/u, ""); if (!k || !act) return; if (have[k]) { if (o && o.key && !have[k].key) have[k].key = o.key; if (/ menu$/.test(sub)) have[k].top = 1; return; } name = String(name).replace(/^[^\p{L}\p{N}(+−-]+/u, "") || name; out.push(have[k] = item("tools", "Tools", icon, name, sub, more, act, o)); }
    each(Object.values(window.amiyoToolItems || {}), function (t) { tool(t.icon, t.label, t.tip || t.grp, t.grp, function () { if (t.o.sel && !selected()) { say("Select a clip first: " + t.label + " works on the selected clip"); return; } return t.run(); }, { key: t._sk || "" }); });
    each(window.amiyoX && amiyoX.paletteCommands(), function (c) { tool("⌘", c.name, "", c.run, function () { return amiyoX.runCommandString(c.run); }, { key: c.key }); });
    each(window.amiyoMenus, function (m) { each(m.items(), function (x) { if (x.l && x.f && !/^(Find everything|Switch to )/.test(x.l)) tool("☰", x.l.replace(/…$/, ""), m.n + " menu", "", x.f, { key: x.k || "", top: 1 }); }); });
    each(window.AMIYO_PR2_TOOLS, function (t) { if (typeof t[2] === "function") tool("✦", t[0], "Pro tools", "", t[2], { key: /^menu$/i.test(t[1]) ? "" : t[1] || "" }); });
    each(window.amiyoX && amiyoX.batchTools, function (t) { if (typeof t[3] === "function") tool("⚙", t[0], "Tools window", t[4] || "", t[3], {}); });
    each(window.AMIYO_AI_STUDIO && AMIYO_AI_STUDIO.actions, function (a) { tool("✨", a.t, "AI Studio", a.cmd, function () { return AMIYO_AI_STUDIO.run(a); }); });
    each(window.amiyoDirector && amiyoDirector.recipes, function (r) { tool("✨", r.name, "AI recipe: " + r.desc, r.goal, function () { return amiyoDirector.open(r.goal); }); });
    each(window.AMIYO_PIPX && AMIYO_PIPX.items, function (t) { if (t.id !== "about") tool("⧉", t.label, "Picture in picture · " + t.group, "pip overlay", function () { if (t.needs !== false && AMIYO_PIPX.pips && !AMIYO_PIPX.pips().length) { say("Add a picture in picture first (a clip on V2 or higher)"); return; } return t.run(); }); });
    each(window.AMIYO_LIBX && AMIYO_LIBX.items, function (t) { if (t.id !== "about") tool("▤", t.label, "Media library · " + t.group, "media bin", t.run); });

    /* the selected clip's own settings, and the cards inside panels: open the place and point at the control */
    [["Timing", "Start, duration and in point"], ["Speed / Duration", "Exact speed or length", "slow fast rate"], ["Transform", "Position, scale and rotation", "move size rotate resize flip"], ["Opacity", "See-through amount", "transparent transparency"], ["Crop", "Trim the edges of the picture", "cut edges frame"], ["Blend Mode", "Multiply, screen, overlay…", "mix"], ["Chroma Key", "Remove a green or blue screen", "green screen background remove spill keying"], ["Track Matte", "Use another track as a mask", "mask"], ["Effect Mask", "Limit effects to a shape", "mask shape"], ["Auto Reframe", "Fit another shape automatically", "vertical follow"], ["Creative Looks & LUTs", "Looks and .cube files", "lut cube color grade"], ["Keyframes", "Animate values over time", "animate motion"], ["Time Remapping", "Change speed over time", "speed ramp"], ["Scene Detection & Freeze Frame", "Find cuts, hold a frame", "freeze still"], ["Clean-up", "Denoise, sharpen, vibrance", "noise denoise sharpen vibrance"], ["Background blur", "Blur what is behind", "bokeh blur"], ["Beat detection", "Find the beat", "music rhythm"]].forEach(function (c) { control(c, true); });
    [["Audio", "Clip volume", "volume loudness gain"], ["Fades", "Fade in and out", "fade"], ["Essential Sound", "Dialogue, music, effects", "voice"]].forEach(function (c) { control(c, false); });
    function control(c, visual) { out.push(item("tools", "Clip settings", "⚒", c[0], c[1], "clip inspector " + (c[2] || ""), onClip(function () { reveal(c[0]); }, visual), { uid: "clip", verb: "Show", top: 2 })); }
    [["Stabilize", "Steady a shaky clip", "effects", "stabilise shaky shake steady smooth"], ["Color Wheels", "Shadows, midtones, highlights", "color", "grade lift gamma gain"], ["Color Match", "Match two clips", "color", "grade same"], ["Lumetri-style Color", "Exposure, contrast, temperature", "color", "exposure contrast highlights shadows whites blacks temperature tint saturation basic correction"], ["Auto-captions from the audio", "Speech to text", "captions", "transcribe speech subtitle"], ["Edit by words", "Cut the video by its words", "captions", "transcript"], ["Voice-over", "Record your voice", "record", "microphone mic narration"], ["Screen & camera recorder", "Record the screen or camera", "record", "webcam screen capture"], ["Piano roll", "Write a melody", "music", "melody notes midi"], ["Sampler", "Play your own sounds", "music", "sample"], ["Export stems", "One file per sound", "music", "stems"], ["Export MIDI", "Notes for other music apps", "music", "midi"], ["Remove silence", "Cut the quiet parts", "ai", "pause gaps jump cut"], ["Make your own", "Your own gradient background", "backgrounds", "gradient color"], ["Master limiter", "Stop the sound from clipping", "mixer", "loud peak"], ["Track EQ", "Bass, mid and treble per track", "mixer", "equalizer equaliser bass treble"], ["Checkpoints", "Saved points in the history", "history", "restore version"], ["Getting started", "Help topic", "help", "learn tutorial"], ["Autosave and crash recovery", "Help topic", "help", "restore lost"], ["Problems log", "Help topic", "help", "error"], ["Something looks wrong", "Help topic", "help", "bug error fix"]].forEach(function (c) { out.push(item("tools", c[2] === "help" ? "Help" : "Inside panels", c[2] === "help" ? "?" : "◨", c[0], c[1] + (c[2] === "help" ? "" : " · " + c[2] + " panel"), c[3], function () { panel(c[2]); setTimeout(function () { flash($("leftPanel"), c[0]); }, 380); }, { uid: c[2], verb: "Show" })); });

    each(document.querySelectorAll(".navbtn[data-panel]"), function (b) { var p = b.dataset.panel, n = (b.getAttribute("aria-label") || b.textContent).trim(); out.push(item("tools", "Panels", "◧", n, "Open the panel", "panel open show", function () { panel(p); })); });

    each(window.AMIYO_AUDIO && AMIYO_AUDIO.sfx, function (d) { out.push(item("sounds", "Sound effects", "♪", d.name, d.cat + " · " + (d.dur || d.len || 0).toFixed(1) + " s", d.tags, function () { AMIYO_AUDIO.add(d, "sfx"); }, { play: [d, "sfx"], uid: d.id, verb: "Add" })); });
    each(window.AMIYO_AUDIO && AMIYO_AUDIO.beds, function (d) { out.push(item("sounds", "Music beds", "♫", d.name, "Background music · " + Math.round(d.dur) + " s", "music background song", function () { AMIYO_AUDIO.add(d, "bed"); }, { play: [d, "bed"], uid: d.id, verb: "Add" })); });

    each(window.AMIYO_TRANSITIONS && AMIYO_TRANSITIONS.list, function (d) { out.push(item("looks", "Transitions", d.icon || "⧗", d.name, d.cat, "between clips", function () { return onCut(d.id); }, { uid: d.id, verb: "Apply" })); });
    each(window.AMIYO_FILTERS && AMIYO_FILTERS.list, function (d) { out.push(item("looks", "Filters", "◐", d.name, d.cat, "look", onClip(function () { return applyFilter(d.id); }, true), { uid: d.id, verb: "Apply" })); });
    var FX = window.AMIYO_EFFECT_STACK; if (FX) {
      each(FX.names, function (n) { out.push(item("looks", "Effects", "✺", n.charAt(0).toUpperCase() + n.slice(1), "Clip effect", "", onClip(function () { return applyEffect(n); }, true), { uid: n, verb: "Apply" })); });
      each(FX.looks, function (l, i) { out.push(item("looks", "Effects", "✺", l[0], "One-click effect look", Object.keys(l[1]).join(" "), onClip(function () { FX.look(i); }, true), { uid: "look" + i, verb: "Apply" })); });
    }
    each(window.AMIYO_COLOR_LOOKS && AMIYO_COLOR_LOOKS.list, function (l) { out.push(item("looks", "Colour looks", "◉", l.label, "Colour grade", "color grading lut", onClip(function () { AMIYO_COLOR_LOOKS.apply(l.id); }, true), { uid: l.id, verb: "Apply" })); });
    var AN = window.AMIYO_ANIMATE; if (AN) {
      [["in", AN.ins, "Entrance"], ["out", AN.outs, "Exit"], ["loop", AN.loops, "Loop"]].forEach(function (g) { each(g[1], function (a) { if (a[0] && a[0] !== "none") out.push(item("looks", "Animations", "↝", a[1], g[2] + " animation", "motion animate", onClip(function () { AN.set(g[0], a[0]); }, true), { uid: g[0] + a[0], verb: "Apply" })); }); });
      each(AN.looks, function (l, i) { out.push(item("looks", "Animations", "↝", l[0], "Animation look", "motion animate", onClip(function () { AN.look(i); }, true), { uid: "look" + i, verb: "Apply" })); });
    }

    each(window.AMIYO_TEXT && AMIYO_TEXT.styles, function (s) { out.push(item("text", "Titles", "T", s.label, "Title style", "text title " + (s.txt || ""), function () { return AMIYO_TEXT.add(s); }, { uid: s.id, verb: "Add" })); });
    each(window.AMIYO_CAPTIONS && AMIYO_CAPTIONS.styles, function (s) { out.push(item("text", "Caption styles", "CC", s.label, "Caption style", "", function () { return AMIYO_CAPTIONS.apply(s.id); }, { uid: s.id, verb: "Apply" })); });

    each(window.AMIYO_ELEMENTS && AMIYO_ELEMENTS.defs, function (d) { var st = d.emoji; out.push(item("graphics", st ? "Stickers" : "Shapes and graphics", st ? d.glyph : "◆", st ? d.name || d.keys : d.label, d.cat, (d.keys || "") + (st ? " " + d.glyph : ""), function () { return AMIYO_ELEMENTS.addElement(d.id); }, { uid: d.id, verb: "Add" })); });
    each(window.AMIYO_BACKGROUNDS && AMIYO_BACKGROUNDS.list, function (b) { out.push(item("graphics", "Backgrounds", "▦", b.n, b.c, "backdrop wallpaper", function () { return AMIYO_BACKGROUNDS.add(b.id); }, { uid: b.id, verb: "Add" })); });
    each(window.AMIYO_LAYOUTS && AMIYO_LAYOUTS.list, function (l) { out.push(item("graphics", "Layouts", "⊞", l.n, "Split screen layout", "grid collage split screen", function () { return AMIYO_LAYOUTS.apply(l); }, { uid: l.id, verb: "Apply" })); });

    var SET = [["Resolution", "720p, 1080p, 4K, vertical, square", "size width height hd uhd portrait landscape"], ["Frame rate", "24, 25, 30, 50 or 60 fps", "fps speed smooth"], ["Background colour", "The colour behind the picture", "background canvas"], ["Aspect ratio", "16:9, 9:16, 1:1, 4:5, 4:3", "shape vertical square widescreen"], ["AMIYO AI endpoint", "Optional AI server address", "ai server"], ["Import project", "Open a saved project file", "open load amiyovideo"], ["Run diagnostics", "Check this computer and the app", "test check health"]];
    each(SET, function (s) { out.push(item("settings", "Settings", "⚙", s[0], s[1], "settings preferences options " + s[2], function () { press("settingsBtn"); setTimeout(function () { flash($("modalBody"), s[0]); }, 60); })); });
    out.push(item("settings", "Settings", "◑", "Bright or dark mode", "Switch the app's colours", "theme light white black appearance", function () { amiyoToggleTheme(); }, { key: "Alt+L", verb: "Switch" }));
    var TABS = { basics: "File name, size, quality", video: "Codec, frame rate, bit rate", audio: "Sound format and loudness", more: "Extra export options" };
    each(window.AMIYO_EXPORT_PRESETS, function (p) { out.push(item("settings", "Export presets", "⇪", p.label, (p.aspect || "Your shape") + " · " + p.short + "p", "export preset save render " + (p.tag || "") + " " + (p.note || ""), function () { window.exportProject(); setTimeout(function () { var b = document.querySelector('#expPresetRow [data-p="' + p.id + '"]'); if (b) b.click(); }, 350); }, { uid: p.id, verb: "Open" })); });
    each(window.AmiyoExport && AmiyoExport.tabs, function (t) { out.push(item("settings", "Export settings", "⇪", "Export: " + t, TABS[t] || "Export window", "export settings", function () { window.exportProject(); setTimeout(function () { var b = document.querySelector('.xw-nav [data-t="' + t + '"]'); if (b) b.click(); }, 200); })); });
    var seenKey = {}; each(window.amiyoShortcutList && amiyoShortcutList(), function (r) { var k = norm(r[1]); if (!k || have[k] || seenKey[k]) return; seenKey[k] = 1; out.push(item("settings", "Shortcuts", "⌨", r[1], "Keyboard shortcut", "key keyboard " + r[0], function () { openShortcutsModal(); setTimeout(function () { var i = document.querySelector('#modalBody input[type="search"],#modalBody input'); if (i) { i.value = r[1]; i.dispatchEvent(new Event("input", { bubbles: true })); } }, 60); }, { key: r[0], low: 1, verb: "Show" })); });
    if (have["export video"]) have["export video"].top = 2;
    return out;
  }
  function flash(root, label) {
    if (!root) return; var q = words(label).join(" "), first = words(label)[0], all = [].slice.call(root.querySelectorAll("h3,h4,summary,label,button")), txt = function (x) { return words(x.textContent).join(" "); };
    var n = all.find(function (x) { return txt(x).startsWith(q) && x.offsetParent; }) || all.find(function (x) { return txt(x).startsWith(first) && x.offsetParent; }); if (!n) return;
    var g = n.closest(".group,details"); if (g) { if (g.tagName === "DETAILS") g.open = true; else if (g.classList.contains("ui20-c") || g.classList.contains("ins-fold")) n.click(); }
    n.scrollIntoView({ block: "center" }); n.classList.add("us-flash"); setTimeout(function () { n.classList.remove("us-flash"); }, 1600);
  }
  function reveal(name) { var t = document.querySelector('#ppInspTabs [data-t="clip"]'); if (t) t.click(); setTimeout(function () { flash($("inspector"), name); }, 120); }
  function goClip(tr, c) {
    selectedTrackId = tr.id; selectedClipId = c.id; setCurrentTime(c.start); renderAll();
    var n = document.querySelector('.clip[data-clip-id="' + c.id + '"],.clip[data-id="' + c.id + '"]'); if (n) n.scrollIntoView({ block: "nearest", inline: "center" });
  }
  function buildProject() {
    var out = [];
    each(Object.values(project.assets || {}), function (a) {
      var th = [a.thumb, a.poster, a.thumbnail].find(function (x) { return typeof x === "string" && /^(data:image|blob:)/.test(x); });
      out.push(item("project", "Media", a.type === "audio" ? "♪" : a.type === "image" ? "▣" : "▶", a.name, (a.type || "file") + (a.duration ? " · " + clock(a.duration) : ""), "media file " + (a.tags || []).join(" "), function () { return addAssetToTimeline(a.id); }, { uid: a.id, thumb: th, verb: "Add" }));
    });
    each(project.tracks, function (tr) { each(tr.clips, function (c) {
      var a = project.assets[c.assetId], n = c.text || c.name || (a && a.name) || "Clip"; if (String(n).length > 90) n = String(n).slice(0, 90) + "…";
      out.push(item("project", "On the timeline", c.text ? "T" : "▬", String(n).replace(/\s+/g, " "), (tr.name || "Track") + " · at " + clock(c.start), "clip timeline " + (c.text || ""), function () { goClip(tr, c); }, { uid: c.id, verb: "Go to" }));
    }); });
    each(project.markers, function (m) { var t = m.time != null ? m.time : m.t; out.push(item("project", "Markers", "⚑", m.label || m.name || "Marker", "at " + clock(t), "marker note " + (m.note || m.comment || ""), function () { setCurrentTime(t); renderAll(); }, { uid: m.id || t, verb: "Go to" })); });
    each(window.AMIYO_TEMPLATES && AMIYO_TEMPLATES.list(), function (t) { out.push(item("graphics", "Templates", "▤", t.name, t.cat, "template " + (t.aspect || ""), function () { return AMIYO_TEMPLATES.apply(t); }, { uid: t.id, verb: "Add" })); });
    return out;
  }

  /* ---------- matching ---------- */
  function rate(it, qw, q, loose) {
    var s = 0;
    for (var i = 0; i < qw.length; i++) {
      var w = qw[i], best = 0, j, x;
      for (j = 0; j < it.nw.length; j++) { x = it.nw[j]; if (x === w) best = Math.max(best, j ? 34 : 40); else if (x.startsWith(w)) best = Math.max(best, (j ? 24 : 30) - Math.min(8, x.length - w.length)); else if (w.length > 2 && x.includes(w)) best = Math.max(best, 10); else if (loose && w.length > 3 && near(w, x.length > w.length + 1 ? x.slice(0, w.length) : x)) best = Math.max(best, 8); }
      if (best < 14) for (j = 0; j < it.mw.length; j++) { x = it.mw[j]; if (x === w) best = Math.max(best, 14); else if (x.startsWith(w)) best = Math.max(best, 9); else if (loose && w.length > 3 && near(w, x)) best = Math.max(best, 4); }
      if (!best && Object.prototype.hasOwnProperty.call(ALSO, w)) { var al = ALSO[w].split(" "); if (it.nw.some(function (n) { return al.includes(n); })) best = 7; }
      if (!best) return 0; s += best;
    }
    s /= qw.length; if (it.joined === q) s += 40; else if (it.joined.startsWith(q)) s += 14; else if (qw.length > 1 && it.joined.includes(q)) s += 10;
    return s - Math.min(5, it.nw.length * .5) + (it.chip === "tools" && !loose ? 3 : 0) + (loose ? 0 : 3 * (it.top || 0)) - (it.low ? 8 : 0);
  }
  function find(text, chip) {
    var qw = words(text), q = qw.join(" "), hits = [];
    if (!qw.length) return [];
    for (var pass = 0; pass < 2 && !hits.length; pass++) index.forEach(function (it) { if (chip && chip !== "all" && it.chip !== chip) return; var s = rate(it, qw, q, pass === 1); if (s > 0) hits.push({ it: it, s: s }); });
    hits.sort(function (a, b) { return b.s - a.s; }); return hits.map(function (h) { return h.it; });
  }
  function refresh() { if (!fixed) fixed = buildFixed(); index = buildProject().concat(fixed); return index.length; }

  /* ---------- the box ---------- */
  var ui = null, chip = "all", group = "", rows = [], act = 0, back = null, timer = 0;
  function build() {
    var input = el("input", { type: "text", id: "usInput", placeholder: "Search tools, clips, sounds, looks, text, settings…", autocomplete: "off", spellcheck: false, role: "combobox", "aria-expanded": "true", "aria-controls": "usList", "aria-autocomplete": "list", "aria-label": "Search everything" });
    var list = el("div", { id: "usList", role: "listbox", "aria-label": "Results" }), chips = el("div", { className: "us-chips", role: "group", "aria-label": "What to search" }), foot = el("div", { className: "us-foot" }), live = el("div", { className: "us-live", role: "status", "aria-live": "polite" });
    CHIPS.forEach(function (c) { var b = el("button", { type: "button", textContent: c[1], onclick: function () { chip = c[0]; group = ""; paint(); input.focus(); } }); b.dataset.c = c[0]; chips.append(b); });
    foot.append(el("span", { textContent: "↑ ↓ choose" }), el("span", { textContent: (MAC ? "return" : "Enter") + " use it" }), el("span", { textContent: "tab next group" }), el("span", { textContent: "esc close" }), live);
    var box = el("div", { className: "us-box", role: "dialog", "aria-modal": "true", "aria-label": "Search everything" }, [el("div", { className: "us-top" }, [el("span", { className: "us-lens", "aria-hidden": "true", textContent: "⌕" }), input, el("button", { type: "button", className: "us-x", "aria-label": "Close search", textContent: "✕", onclick: function () { close(); } })]), chips, list, foot]);
    var root = el("div", { id: "usRoot", hidden: true }, [box]);
    root.addEventListener("pointerdown", function (e) { if (e.target === root) close(); });
    input.addEventListener("input", function () { group = ""; clearTimeout(timer); timer = setTimeout(paint, 40); });
    ["keyup", "keypress"].forEach(function (t) { root.addEventListener(t, function (e) { e.stopPropagation(); }); });
    list.addEventListener("click", function (e) { var p = e.target.closest(".us-play"), r = e.target.closest(".us-row"); if (!r) return; var it = rows[+r.dataset.i]; if (p) { e.stopPropagation(); AMIYO_AUDIO.preview(it.play[0], it.play[1]); return; } use(it); });
    list.addEventListener("pointermove", function (e) { var r = e.target.closest(".us-row"); if (r && +r.dataset.i !== act) mark(+r.dataset.i, true); });
    document.body.append(root); ui = { root: root, input: input, list: list, chips: chips, live: live };
  }
  function keys(e) {
    if (!ui || ui.root.hidden) return; var k = e.key; e.stopImmediatePropagation();
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.code === "KeyF") { e.preventDefault(); ui.input.select(); return; }
    if (e.isComposing) return;
    if (k === "Escape") { e.preventDefault(); if (ui.input.value) { ui.input.value = ""; group = ""; paint(); } else close(); }
    else if (k === "ArrowDown" || k === "ArrowUp") { e.preventDefault(); if (rows.length) mark((act + (k === "ArrowDown" ? 1 : rows.length - 1)) % rows.length); }
    else if (k === "Tab") { e.preventDefault(); var i = CHIPS.findIndex(function (c) { return c[0] === chip; }); chip = CHIPS[(i + (e.shiftKey ? CHIPS.length - 1 : 1)) % CHIPS.length][0]; group = ""; paint(); ui.input.focus(); }
    else if (k === "Enter" && (e.target === ui.input || e.target === document.body)) { e.preventDefault(); if (timer) { clearTimeout(timer); timer = 0; paint(); } if (rows[act]) use(rows[act]); }
  }
  function mark(i, quiet) {
    act = i; [].forEach.call(ui.list.querySelectorAll(".us-row"), function (r) { var on = +r.dataset.i === i; r.setAttribute("aria-selected", on ? "true" : "false"); if (on) { ui.input.setAttribute("aria-activedescendant", r.id); if (!quiet) r.scrollIntoView({ block: "nearest" }); } });
  }
  function online(q) { return [["video", "videos", "▶"], ["image", "pictures", "▣"], ["audio", "sounds and music", "♪"]].map(function (k) { return { id: "online|" + k[0], group: "Free stock media online", icon: k[2], name: "Search online " + k[1] + (q ? " for “" + q + "”" : ""), sub: "Opens the stock media search", verb: "Search", act: function () { AmiyoStock.open(q, k[0]); }, keep: 1 }; }); }
  function jump(q) {
    var m = /^(?:go to |goto )?(?:(\d+):)?(\d+):(\d{1,2}(?:\.\d+)?)$/i.exec(q); if (!m) return null; var t = (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3];
    return { id: "time", group: "Playhead", icon: "⏱", name: "Go to " + q.replace(/^go ?to /i, ""), sub: "Move the playhead", verb: "Go", act: function () { setCurrentTime(t); renderAll(); }, keep: 1 };
  }
  function recents() { try { var r = JSON.parse(localStorage.getItem(RECENT) || "[]"); return Array.isArray(r) ? r : []; } catch (e) { return []; } }
  function paint() {
    timer = 0; var q = ui.input.value.trim(), groups = [], by = {}, frag = document.createDocumentFragment(), total = 0; rows = [];
    function put(name, list) { if (!list.length) return; if (!by[name]) { by[name] = { name: name, list: [] }; groups.push(by[name]); } by[name].list = by[name].list.concat(list); }
    var t = q && jump(q); if (t) put(t.group, [t]);
    if (chip === "online") put("Free stock media online", online(q));
    else if (q) { var hits = find(q, chip); total = hits.length; hits.forEach(function (h) { put(h.group, [h]); }); }
    else if (chip === "all") {
      var ids = recents(); put("Recent", ids.map(function (id) { return index.find(function (x) { return x.id === id; }); }).filter(Boolean));
      put("Try", ["Split", "Speed", "Captions", "Transitions", "Sound effects", "Resolution"].map(function (n) { var k = words(n).join(" "); return index.find(function (x) { return x.joined === k && x.chip !== "looks" && x.chip !== "graphics"; }); }).filter(Boolean));
    } else index.forEach(function (x) { if (x.chip === chip) { put(x.group, [x]); total++; } });
    if (q && chip !== "online") put("Free stock media online", online(q));
    if (group && !by[group]) group = "";
    groups.forEach(function (g) {
      if (group && g.name !== group) return; var cap = group ? 400 : q && chip === "all" ? 5 : chip === "all" ? 8 : 12;
      var h = el("div", { className: "us-h", role: "presentation" }, [el("span", { textContent: g.name })]);
      if (g.list.length > cap && !group) { h.append(el("button", { type: "button", textContent: "Show all " + g.list.length, onclick: function () { group = g.name; paint(); ui.input.focus(); } })); }
      if (group) h.append(el("button", { type: "button", textContent: "Back to all results", onclick: function () { group = ""; paint(); ui.input.focus(); } }));
      frag.append(h);
      g.list.slice(0, cap).forEach(function (it) {
        var i = rows.push(it) - 1, pic = el("span", { className: "us-i", "aria-hidden": "true" }); if (it.thumb) pic.append(el("img", { src: it.thumb, alt: "" })); else pic.textContent = it.icon;
        var r = el("div", { className: "us-row", id: "usR" + i, role: "option", "aria-selected": "false" }, [pic, el("span", { className: "us-n" }, [el("b", { textContent: it.name }), it.sub ? el("small", { textContent: it.sub }) : null]),
          it.play ? el("button", { type: "button", className: "us-play", tabIndex: -1, textContent: "▶", title: "Listen", "aria-label": "Listen to " + it.name }) : null, it.key ? el("kbd", { textContent: keyText(it.key) }) : null, el("span", { className: "us-v", textContent: it.verb || "Open" })]);
        r.dataset.i = i; frag.append(r);
      });
    });
    if (q && chip !== "online" && !total && !t) frag.prepend(el("div", { className: "us-none", textContent: "Nothing in the app matches “" + q + "”" + (chip === "all" ? "." : " here. Try All.") }));
    ui.list.replaceChildren(frag); ui.list.scrollTop = 0;
    [].forEach.call(ui.chips.children, function (b) { var on = b.dataset.c === chip; b.setAttribute("aria-pressed", on ? "true" : "false"); b.classList.toggle("on", on); });
    ui.live.textContent = q ? (total ? total + (total === 1 ? " result" : " results") : "No results in the app") : index.length.toLocaleString() + " things to find"; mark(0);
  }
  async function use(it) {
    close(true);
    if (!it.keep) try { localStorage.setItem(RECENT, JSON.stringify([it.id].concat(recents().filter(function (x) { return x !== it.id; })).slice(0, 6))); } catch (e) { note(e); }
    try { if ($("modalBackdrop") && getComputedStyle($("modalBackdrop")).display !== "none") closeModal(); await it.act(); } catch (e) { note(e); say("That did not work: " + ((e && e.message) || e)); }
  }
  function open(text) {
    if (window.__amiyoExporting) { say("Wait for the export to finish first"); return; }
    if (!ui) build(); if (ui.root.hidden) back = document.activeElement; refresh(); chip = "all"; group = ""; ui.input.value = typeof text === "string" ? text : ""; ui.root.hidden = false; paint(); ui.input.focus();
  }
  function close(used) { if (!ui || ui.root.hidden) return; ui.root.hidden = true; clearTimeout(timer); timer = 0; ui.list.replaceChildren(); try { if (back && back.isConnected && !used) back.focus(); else ui.input.blur(); } catch (e) { note(e); } back = null; }

  /* ---------- ways in ---------- */
  window.addEventListener("keydown", function (e) {
    if (ui && !ui.root.hidden) return keys(e);
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.code === "KeyF") { e.preventDefault(); e.stopImmediatePropagation(); open(); }
  }, true);
  var old = $("stockSearchBtn"); if (old) {   /* one search button: stock media is a row in here, a panel, a menu item and its own shortcut */
    var b = el("button", { id: "findAllBtn", type: "button", className: "topbtn", title: "Search everything in the app (" + keyText("Ctrl+F") + ")", onclick: function () { open(); } }, [el("span", { "aria-hidden": "true", textContent: "⌕" }), el("span", { className: "us-lb", textContent: "Search everything" }), el("kbd", { textContent: keyText("Ctrl+F") })]);
    b.style.order = old.style.order; old.before(b); old.hidden = true; old.classList.add("us-old");
  }
  window.AmiyoSearch = { open: open, close: close, refresh: refresh, find: function (q, c) { if (!index.length) refresh(); return find(q, c); }, items: function () { return index; }, use: use };
})();
