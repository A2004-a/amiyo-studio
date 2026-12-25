/* Amiyo Studio - 12-studio.js */
/* Stock media search across many engines, plus the glue for the Mac app (menus, shortcuts, keep-awake). Loaded last. */
(function () {
  "use strict";
  if (window.AmiyoStock) return;
  var N = window.amiyoNative || null, MAC = N ? N.platform === "darwin" : /Mac/i.test(navigator.platform || "");
  function $(id) { return document.getElementById(id); }
  function say(m, ms) { try { toast(m, ms || 4000); } catch (e) { } }
  /* Everything from the network is added as text or a checked https URL, never as HTML. */
  function el(tag, props, kids) {
    var n = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) { if (k in n && k !== "list" && k !== "style") n[k] = props[k]; else n.setAttribute(k, props[k]); });
    (kids || []).forEach(function (c) { if (c != null) n.append(c); });
    return n;
  }
  function https(u) { try { u = new URL(String(u || "").replace(/^http:/, "https:").replace(/^\/\//, "https://")); return u.protocol === "https:" ? u.href : ""; } catch (e) { return ""; } }
  function strip(h) { return new DOMParser().parseFromString(String(h || ""), "text/html").body.textContent.trim().replace(/\s+/g, " "); }
  function first(v) { return Array.isArray(v) ? v[0] : v; }
  function clock(s) { s = Math.round(s || 0); if (!s) return ""; var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, "0"); return h ? h + ":" + String(m).padStart(2, "0") + ":" + x : m + ":" + x; }
  function ccName(url) {
    url = String(url || ""); var m;
    if (/publicdomain\/zero/.test(url)) return "CC0"; if (/publicdomain/.test(url)) return "Public domain";
    return (m = url.match(/licenses\/([a-z-]+)\/([\d.]+)/)) ? "CC " + m[1].toUpperCase() + " " + m[2] : url ? "See licence" : "Check licence";
  }

  /* ---------- keys on the web build (the desktop app keeps them encrypted in the main process) ---------- */
  var KP = "amiyo.stockkey.", webKeys = {
    get: function (id) { try { return localStorage.getItem(KP + id) || ""; } catch (e) { return ""; } },
    set: function (id, v) { try { v ? localStorage.setItem(KP + id, v) : localStorage.removeItem(KP + id); } catch (e) { } }
  };
  var hasKey = {}, seq = 0;
  var WEB_AUTH = { pexels: function (o, k) { o.headers = { Authorization: k }; }, unsplash: function (o, k) { o.headers = { Authorization: "Client-ID " + k }; }, pixabay: "key", freesound: "token", giphy: "api_key" };
  async function json(url, engine, sig) {
    var id = "j" + (++seq), r;
    if (N) {
      var stop = function () { N.cancel(id); }; if (sig) sig.addEventListener("abort", stop, { once: true });
      r = await N.json({ url: url, engine: engine, id: id });
    } else {
      var o = { signal: sig, credentials: "omit" }, u = new URL(url), a = engine && WEB_AUTH[engine];
      if (engine) { var k = webKeys.get(engine); if (!k) throw new Error("NOKEY"); if (typeof a === "string") u.searchParams.set(a, k); else a(o, k); }
      var f = await fetch(u.href, o); r = { status: f.status, body: f.ok ? await f.json() : null };
    }
    if (r.status === 401 || r.status === 403) throw new Error(engine ? "Key not accepted" : "Refused by the site");
    if (r.status === 429) throw new Error("Too many searches, try again soon");
    if (r.status !== 200) throw new Error("Site error " + r.status);
    return r.body;
  }
  function qs(base, o) { var u = new URL(base); Object.keys(o).forEach(function (k) { u.searchParams.set(k, o[k]); }); return u.href; }

  /* ---------- engines ---------- */
  /* search(q, kind, page, signal) -> [{title, author, license, licenseUrl, page, thumb, dur, w, h, file | resolve(), preview}] */
  var ENGINES = {
    openverse: { name: "Openverse", kinds: ["image", "audio"], async search(q, kind, page, sig) {
      var d = await json(qs("https://api.openverse.org/v1/" + (kind === "audio" ? "audio" : "images") + "/", { q: q, page: page, page_size: 20 }), null, sig);
      return d.results.map(function (r) { return { title: r.title, author: r.creator, license: ccName(r.license_url), licenseUrl: r.license_url, page: r.foreign_landing_url, thumb: r.thumbnail, dur: (r.duration || 0) / 1000, w: r.width, h: r.height, file: r.url, preview: kind === "audio" ? r.url : "" }; });
    } },
    wikimedia: { name: "Wikimedia Commons", kinds: ["video", "image", "audio"], async search(q, kind, page, sig) {
      var url = qs("https://commons.wikimedia.org/w/api.php", { action: "query", format: "json", formatversion: 2, origin: "*", generator: "search", gsrnamespace: 6, gsrlimit: 20, gsroffset: (page - 1) * 20,
        gsrsearch: "filetype:" + (kind === "image" ? "bitmap" : kind) + " " + q, prop: "videoinfo", viprop: "url|size|mime|extmetadata|derivatives", viurlwidth: 400 });
      var d = await json(url, null, sig);
      if (d.error) { await new Promise(function (r) { setTimeout(r, 1200); }); if (sig && sig.aborted) return []; d = await json(url, null, sig); if (d.error) throw new Error("Busy, try again soon"); }
      return ((d.query || {}).pages || []).sort(function (a, b) { return a.index - b.index; }).map(function (p) {
        var v = (p.videoinfo || [])[0]; if (!v) return null; var m = v.extmetadata || {}, file = v.url, val = function (k) { return m[k] ? strip(m[k].value) : ""; };
        if (kind === "video") {   /* prefer the site's own 1080p / 720p WebM: original uploads are often huge or in formats that do not play */
          var der = (v.derivatives || []).filter(function (x) { return /^(1080|720|480)p\.vp9\.webm$/.test(x.transcodekey || ""); }).sort(function (a, b) { return parseInt(b.transcodekey) - parseInt(a.transcodekey); })[0];
          if (der) file = der.src; else if (!/webm|mp4/.test(v.mime)) return null;
        }
        if (kind === "image" && !/jpeg|png|webp|gif/.test(v.mime)) return null;
        return { title: p.title.replace(/^File:|\.\w+$/g, ""), author: val("Artist"), license: val("LicenseShortName") || "Check licence", licenseUrl: val("LicenseUrl"), page: v.descriptionurl, thumb: v.thumburl, dur: v.duration, w: v.width, h: v.height, file: file, preview: kind === "image" ? "" : file };
      }).filter(Boolean);
    } },
    archive: { name: "Internet Archive", kinds: ["video", "audio"], async search(q, kind, page, sig) {
      var u = qs("https://archive.org/advancedsearch.php", { q: "(" + q.replace(/[^\p{L}\p{N}\s'-]/gu, " ") + ") AND mediatype:" + (kind === "video" ? "movies" : "audio") + " AND licenseurl:*", rows: 30, page: page, output: "json" }) + "&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=licenseurl";
      var d = await json(u, null, sig);
      return d.response.docs.map(function (r) {
        var id = encodeURIComponent(r.identifier);
        return { title: first(r.title), author: first(r.creator), license: ccName(first(r.licenseurl)), licenseUrl: first(r.licenseurl), page: "https://archive.org/details/" + id, thumb: "https://archive.org/services/img/" + id, async resolve() {
          var f = (await json("https://archive.org/metadata/" + id + "/files")).result || [], want = kind === "video" ? /\.mp4$/i : /\.(mp3|m4a|ogg)$/i;
          f = f.filter(function (x) { return want.test(x.name); }).sort(function (a, b) { return (kind === "video" ? (+b.height || 0) - (+a.height || 0) : 0) || (+a.size || 0) - (+b.size || 0); })[0];
          if (!f) throw new Error("No playable file in this item");
          return "https://archive.org/download/" + id + "/" + f.name.split("/").map(encodeURIComponent).join("/");
        } };
      });
    } },
    nasa: { name: "NASA", kinds: ["video", "image", "audio"], async search(q, kind, page, sig) {
      var d = await json(qs("https://images-api.nasa.gov/search", { q: q, media_type: kind, page: page, page_size: 20 }), null, sig);
      return d.collection.items.map(function (it) {
        var a = it.data[0], th = (it.links || []).map(function (l) { return l.href; }).filter(function (h) { return /\.(jpe?g|png)$/i.test(h); });
        return { title: a.title, author: a.photographer || a.secondary_creator || "NASA " + (a.center || ""), license: "NASA media guidelines", licenseUrl: "https://www.nasa.gov/nasa-brand-center/images-and-media/", page: "https://images.nasa.gov/details/" + encodeURIComponent(a.nasa_id), thumb: th.find(function (h) { return /~(small|medium)/.test(h); }) || th[0], async resolve() {
          var f = (await json("https://images-api.nasa.gov/asset/" + encodeURIComponent(a.nasa_id))).collection.items.map(function (x) { return x.href; });
          var order = kind === "image" ? [/~large\.jpe?g$/i, /~orig\.(jpe?g|png)$/i, /\.(jpe?g|png)$/i] : kind === "audio" ? [/\.mp3$/i, /\.m4a$/i] : [/~large\.mp4$/i, /~medium\.mp4$/i, /~orig\.mp4$/i, /\.mp4$/i];
          for (var i = 0; i < order.length; i++) { var h = f.find(function (x) { return order[i].test(x); }); if (h) return encodeURI(decodeURI(h)); }
          throw new Error("No playable file in this item");
        } };
      });
    } },
    cleveland: { name: "Cleveland Museum of Art", kinds: ["image"], async search(q, kind, page, sig) {
      var d = await json(qs("https://openaccess-api.clevelandart.org/api/artworks/", { q: q, cc0: 1, has_image: 1, limit: 20, skip: (page - 1) * 20, fields: "title,creators,url,images" }), null, sig);
      return d.data.map(function (r) { var i = r.images || {}, big = i.print || i.web || {}; return { title: r.title, author: ((r.creators || [])[0] || {}).description, license: "CC0", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/", page: r.url, thumb: (i.web || {}).url, w: +big.width, h: +big.height, file: big.url }; });
    } },
    pexels: { name: "Pexels", kinds: ["video", "image"], key: "https://www.pexels.com/api/", async search(q, kind, page, sig) {
      var d = await json(qs("https://api.pexels.com/" + (kind === "video" ? "videos" : "v1") + "/search", { query: q, page: page, per_page: 20 }), "pexels", sig), L = { license: "Pexels License", licenseUrl: "https://www.pexels.com/license/" };
      if (kind === "image") return d.photos.map(function (p) { return Object.assign({ title: p.alt || "Photo", author: p.photographer, page: p.url, thumb: p.src.medium, w: p.width, h: p.height, file: p.src.large2x || p.src.original }, L); });
      return d.videos.map(function (v) {
        var f = v.video_files.filter(function (x) { return x.file_type === "video/mp4" && Math.min(x.width || 0, x.height || 0) <= 1080; }).sort(function (a, b) { return b.width * b.height - a.width * a.height; });
        return Object.assign({ title: decodeURIComponent((v.url.match(/video\/([^/]+?)-\d+\/?$/) || [0, "Video"])[1]).replace(/-/g, " "), author: v.user.name, page: v.url, thumb: v.image, dur: v.duration, w: v.width, h: v.height, file: (f[0] || v.video_files[0]).link, preview: (f[f.length - 1] || v.video_files[0]).link }, L);
      });
    } },
    pixabay: { name: "Pixabay", kinds: ["video", "image"], key: "https://pixabay.com/api/docs/", async search(q, kind, page, sig) {
      var d = await json(qs("https://pixabay.com/api/" + (kind === "video" ? "videos/" : ""), { q: q.slice(0, 100), page: page, per_page: 20, safesearch: "true" }), "pixabay", sig);
      return d.hits.map(function (r) {
        var o = { title: r.tags, author: r.user, license: "Pixabay Content License", licenseUrl: "https://pixabay.com/service/license-summary/", page: r.pageURL };
        if (kind === "image") return Object.assign(o, { thumb: r.webformatURL, w: r.imageWidth, h: r.imageHeight, file: r.largeImageURL });
        var v = r.videos, big = v.large && v.large.url && v.large.height <= 1080 ? v.large : v.medium;
        return Object.assign(o, { thumb: v.medium.thumbnail || v.small.thumbnail, dur: r.duration, w: big.width, h: big.height, file: big.url, preview: v.tiny.url });
      });
    } },
    unsplash: { name: "Unsplash", kinds: ["image"], key: "https://unsplash.com/developers", async search(q, kind, page, sig) {
      var d = await json(qs("https://api.unsplash.com/search/photos", { query: q, page: page, per_page: 20 }), "unsplash", sig);
      return d.results.map(function (r) { return { title: r.alt_description || r.description || "Photo", author: r.user.name, license: "Unsplash License", licenseUrl: "https://unsplash.com/license", page: r.links.html, thumb: r.urls.small, w: r.width, h: r.height, async resolve() { return (await json(r.links.download_location, "unsplash")).url; } }; });
    } },
    freesound: { name: "Freesound", kinds: ["audio"], key: "https://freesound.org/apiv2/apply", async search(q, kind, page, sig) {
      var d = await json(qs("https://freesound.org/apiv2/search/text/", { query: q, page: page, page_size: 20, fields: "id,name,username,license,duration,previews,url" }), "freesound", sig);
      return d.results.map(function (r) { var f = r.previews["preview-hq-mp3"]; return { title: r.name, author: r.username, license: ccName(r.license), licenseUrl: r.license, page: r.url, dur: r.duration, file: f, preview: f }; });
    } },
    giphy: { name: "GIPHY", kinds: ["video"], key: "https://developers.giphy.com/", async search(q, kind, page, sig) {
      var d = await json(qs("https://api.giphy.com/v1/gifs/search", { q: q.slice(0, 50), limit: 20, offset: (page - 1) * 20, rating: "pg-13" }), "giphy", sig);
      return d.data.map(function (r) { var i = r.images; return { title: r.title || "GIF", author: r.username, license: "GIPHY terms", licenseUrl: "https://giphy.com/terms", page: r.url, thumb: (i.fixed_width_still || i.original_still || {}).url, w: +i.original.width, h: +i.original.height, file: i.original.mp4, preview: (i.fixed_width || {}).mp4 || i.original.mp4 }; });
    } }
  };
  /* Sites without an open API: the search opens in the browser. */
  var WEB = {
    video: { "YouTube (CC)": "https://www.youtube.com/results?sp=EgIwAQ%253D%253D&search_query=", "Google Videos": "https://www.google.com/search?tbm=vid&q=", "Bing Videos": "https://www.bing.com/videos/search?q=", "DuckDuckGo": "https://duckduckgo.com/?ia=videos&iax=videos&q=", "Vimeo": "https://vimeo.com/search?q=", "Coverr": "https://coverr.co/s?q=", "Mixkit": "https://mixkit.co/free-stock-video/" },
    image: { "Google Images": "https://www.google.com/search?tbm=isch&q=", "Bing Images": "https://www.bing.com/images/search?q=", "DuckDuckGo": "https://duckduckgo.com/?ia=images&iax=images&q=", "Flickr": "https://www.flickr.com/search/?text=" },
    audio: { "Free Music Archive": "https://freemusicarchive.org/search?quicksearch=", "Pixabay Music": "https://pixabay.com/music/search/", "ccMixter": "https://ccmixter.org/search?search_text=", "YouTube": "https://www.youtube.com/results?search_query=" }
  };

  /* ---------- search window ---------- */
  var S = { kind: "video", q: "", page: 1, ctl: null, off: {}, cache: new Map(), audio: null };
  try { S.off = JSON.parse(localStorage.getItem("amiyo.stock.off") || "{}") || {}; } catch (e) { }
  var ui = null;
  function engines() { return Object.keys(ENGINES).filter(function (id) { return ENGINES[id].kinds.indexOf(S.kind) >= 0; }); }
  function build() {
    if (ui) return ui;
    ui = { root: el("div", { id: "stockSheet", role: "dialog", "aria-modal": "true", "aria-label": "Search stock media", hidden: true }) };
    ui.input = el("input", { type: "search", placeholder: "Search free video, images, music and sounds", "aria-label": "Search stock media", spellcheck: false, autocomplete: "off" });
    ui.kinds = el("div", { className: "ss-seg", role: "group", "aria-label": "Media type" }, [["video", "Video"], ["image", "Images"], ["audio", "Audio"]].map(function (k) {
      return el("button", { type: "button", textContent: k[1], "data-k": k[0], onclick: function () { S.kind = k[0]; run(1); } });
    }));
    ui.engines = el("div", { className: "ss-engines", role: "group", "aria-label": "Search engines" });
    ui.grid = el("div", { className: "ss-grid", role: "list" });
    ui.status = el("div", { className: "ss-status", role: "status" });
    ui.more = el("button", { type: "button", className: "ss-more", textContent: "Show more results", hidden: true, onclick: function () { run(S.page + 1); } });
    ui.web = el("div", { className: "ss-web" });
    ui.body = el("div", { className: "ss-body" }, [ui.status, ui.grid, ui.more, ui.web]);
    ui.root.append(el("div", { className: "ss-card" }, [
      el("div", { className: "ss-head" }, [ui.input, ui.kinds, el("button", { type: "button", className: "ss-ghost", textContent: "Copy credits", title: "Copy attribution for the stock media in this project", onclick: credits }), el("button", { type: "button", className: "ss-ghost", textContent: "Close", onclick: close })]),
      ui.engines, ui.body]));
    ui.root.addEventListener("pointerdown", function (e) { if (e.target === ui.root) close(); });
    ui.root.addEventListener("keydown", function (e) {
      e.stopPropagation();   /* typing here must not trigger timeline shortcuts */
      if (e.key === "Escape") { e.preventDefault(); close(); }
      if (e.key === "Tab") {
        var f = [].filter.call(ui.root.querySelectorAll("button,input,a[href]"), function (x) { return x.getClientRects().length; }), a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    });
    var t = 0; ui.input.addEventListener("input", function () { clearTimeout(t); t = setTimeout(function () { run(1); }, 400); });
    ui.input.addEventListener("keydown", function (e) { if (e.key === "Enter") { clearTimeout(t); run(1); } });
    document.body.append(ui.root); return ui;
  }
  async function loadKeys() { if (N) hasKey = await N.keys(); else Object.keys(ENGINES).forEach(function (id) { hasKey[id] = !!webKeys.get(id); }); }
  var back = null;
  async function open(q, kind) {
    build(); back = document.activeElement; try { if (isPlaying) pause(); } catch (e) { }
    if (kind) S.kind = kind; if (q != null) ui.input.value = q;
    ui.root.hidden = false; ui.input.focus(); ui.input.select();
    try { await loadKeys(); } catch (e) { }
    run(1);
  }
  function close() { if (!ui || ui.root.hidden) return; if (S.ctl) S.ctl.abort(); hush(); ui.root.hidden = true; if (back && back.focus) back.focus(); }
  function hush() { if (S.audio) { S.audio.pause(); S.audio = null; } ui.root.querySelectorAll(".ss-play.on").forEach(function (b) { b.classList.remove("on"); b.textContent = "Play"; }); }
  function paintEngines(state) {
    ui.kinds.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.k === S.kind)); });
    ui.engines.replaceChildren.apply(ui.engines, engines().map(function (id) {
      var E = ENGINES[id], need = E.key && !hasKey[id], st = state && state[id], on = !need && !S.off[id];
      return el("span", { className: "ss-chip" + (on ? " on" : "") + (st && st.err ? " bad" : "") }, [
        el("button", { type: "button", textContent: E.name + (need ? " · add key" : st ? (st.err ? " · " + st.err : st.busy ? " …" : " · " + st.n) : ""), "aria-pressed": String(on), onclick: function () {
          if (need) return askKey(id);
          S.off[id] = !S.off[id]; try { localStorage.setItem("amiyo.stock.off", JSON.stringify(S.off)); } catch (e) { } run(1);
        } }),
        E.key && !need ? el("button", { type: "button", className: "x", textContent: "Key", title: "Change or remove the " + E.name + " key", onclick: function () { askKey(id); } }) : null]);
    }));
  }
  function askKey(id) {
    var E = ENGINES[id], inp = el("input", { type: "password", placeholder: "Paste your " + E.name + " API key", autocomplete: "off", "aria-label": E.name + " API key" });
    async function save(v) {
      try { if (N) await N.setKey(id, v); else webKeys.set(id, v); await loadKeys(); S.cache.clear(); run(1); } catch (e) { say(clean(e)); }
    }
    ui.status.replaceChildren(el("form", { className: "ss-key", onsubmit: function (e) { e.preventDefault(); if (inp.value.trim()) save(inp.value.trim()); } }, [
      el("b", { textContent: E.name }), el("span", { textContent: "needs a free API key from its website." + (N ? " It is stored encrypted on this computer." : " It is stored in this browser.") }),
      el("button", { type: "button", className: "ss-ghost", textContent: "Get a key", onclick: function () { external(E.key); } }), inp, el("button", { type: "submit", className: "ss-main", textContent: "Save key" }),
      hasKey[id] ? el("button", { type: "button", className: "ss-ghost", textContent: "Remove key", onclick: function () { save(""); } }) : null]));
    inp.focus();
  }
  function external(u) { u = https(u); if (!u) return; if (N) N.open(u); else window.open(u, "_blank", "noopener"); }
  function clean(e) { return String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': (\w*Error: )?/, ""); }

  async function run(page) {
    var q = ui.input.value.trim(), kind = S.kind; S.q = q; S.page = page;
    if (S.ctl) S.ctl.abort(); var ctl = S.ctl = new AbortController(); hush();
    if (page === 1) { ui.grid.replaceChildren(); ui.body.scrollTop = 0; } ui.more.hidden = true;
    ui.web.replaceChildren.apply(ui.web, q ? [el("span", { textContent: "Search in browser:" })].concat(Object.keys(WEB[kind]).map(function (n) { return el("button", { type: "button", textContent: n, onclick: function () { var b = WEB[kind][n]; external(/[=/]$/.test(b) && n !== "Mixkit" ? b + encodeURIComponent(q) : b); } }); })) : []);
    if (!q) { paintEngines(); ui.status.textContent = "Type a subject, such as “ocean waves” or “city at night”. Results are free to use under the licence shown on each one."; return; }
    var list = engines().filter(function (id) { return !S.off[id] && (!ENGINES[id].key || hasKey[id]); }), state = {}, total = 0;
    if (!list.length) { paintEngines(); ui.status.textContent = "All engines are off. Turn one on above."; return; }
    list.forEach(function (id) { state[id] = { busy: true }; }); paintEngines(state); ui.status.textContent = "Searching " + list.length + " engine" + (list.length > 1 ? "s" : "") + "…";
    await Promise.all(list.map(async function (id) {
      var ck = [id, kind, page, q.toLowerCase()].join("|"), items = S.cache.get(ck);
      try {
        if (!items) { items = (await ENGINES[id].search(q, kind, page, ctl.signal)).filter(function (r) { return r && (r.resolve || https(r.file)) && !/\bND\b/.test(r.license || ""); });   /* "no derivatives" does not allow use in an edited video */ S.cache.set(ck, items); if (S.cache.size > 80) S.cache.delete(S.cache.keys().next().value); }
        if (ctl.signal.aborted) return;
        state[id] = { n: items.length }; total += items.length;
        ui.grid.append.apply(ui.grid, items.map(function (r) { return card(r, id, kind); }));
      } catch (e) { if (ctl.signal.aborted) return; state[id] = { err: /abort|timed? ?out/i.test(clean(e)) ? "No answer" : /fetch|network|ERR_/i.test(clean(e)) ? "Offline" : clean(e).slice(0, 40) }; }
      paintEngines(state);
    }));
    if (ctl.signal.aborted) return;
    ui.status.textContent = total ? "" : page > 1 ? "No more results." : "Nothing found for “" + q + "”. Try a simpler word or another media type.";
    ui.more.hidden = !total;
  }
  function card(r, id, kind) {
    var pic = el("div", { className: "ss-pic" + (kind === "audio" ? " audio" : "") }), th = https(r.thumb), prev = https(r.preview);
    if (th) pic.append(el("img", { src: th, alt: "", loading: "lazy", decoding: "async", referrerPolicy: "no-referrer", onerror: function () { this.remove(); } }));
    var d = clock(r.dur); if (d) pic.append(el("span", { className: "ss-dur", textContent: d }));
    if (prev && kind === "video") {
      var v = null; pic.addEventListener("pointerenter", function () { v = el("video", { src: prev, muted: true, loop: true, playsInline: true }); pic.append(v); v.play().catch(function () { }); });
      pic.addEventListener("pointerleave", function () { if (v) { v.removeAttribute("src"); v.load(); v.remove(); v = null; } });
    }
    if (prev && kind === "audio") pic.append(el("button", { type: "button", className: "ss-play", textContent: "Play", onclick: function () {
      var on = this.classList.contains("on"); hush(); if (on) return; var b = this; S.audio = new Audio(prev); S.audio.onended = hush; S.audio.play().then(function () { b.classList.add("on"); b.textContent = "Stop"; }).catch(function () { say("That sound could not be played"); });
    } }));
    var c = el("div", { className: "ss-item", role: "listitem" }), title = strip(r.title) || "Untitled";
    var add = function (tl) { return function () { take(r, id, kind, tl, c); }; };
    c.append(pic, el("div", { className: "ss-meta" }, [el("b", { textContent: title, title: title }), el("span", { textContent: [strip(r.author), ENGINES[id].name].filter(Boolean).join(" · ") }),
      el("button", { type: "button", className: "ss-lic", textContent: r.license + (/\bNC\b/.test(r.license || "") ? " · non-commercial only" : ""), title: "Open the source page and licence", onclick: function () { external(r.page || r.licenseUrl); } })]),
      el("div", { className: "ss-act" }, [el("button", { type: "button", className: "ss-main", textContent: "Add to timeline", onclick: add(true) }), el("button", { type: "button", className: "ss-ghost", textContent: "Media only", title: "Add to project media without placing it on the timeline", onclick: add(false) })]));
    return c;
  }
  var EXT = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/ogg": "ogg", "audio/wav": "wav", "audio/x-wav": "wav", "audio/mp4": "m4a", "audio/flac": "flac", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };
  var prog = new Map(); if (N) N.onProgress(function (p) { var f = prog.get(p.id); if (f) f(p); });
  async function take(r, id, kind, timeline, c) {
    if (c.classList.contains("busy")) return; c.classList.add("busy");
    var act = c.querySelector(".ss-act"), old = [].slice.call(act.children), bar = el("i"), txt = el("span", { textContent: "Starting…" }), did = "d" + (++seq), ac = new AbortController(), gone = false;
    act.replaceChildren(el("div", { className: "ss-prog" }, [bar]), txt, el("button", { type: "button", className: "ss-ghost", textContent: "Cancel", onclick: function () { gone = true; ac.abort(); if (N) N.cancel(did); } }));
    var show = function (p) { txt.textContent = p.total ? Math.round(p.got / p.total * 100) + "%" : (p.got / 1e6).toFixed(1) + " MB"; bar.style.width = p.total ? p.got / p.total * 100 + "%" : "40%"; };
    try {
      var url = https(r.file || await r.resolve()), blob, type; if (gone) throw new Error("cancelled"); if (!url) throw new Error("No file link");
      if (N) { prog.set(did, show); var o = await N.download({ url: url, id: did }); type = o.type; blob = o.data; }
      else { var f = await fetch(url, { signal: ac.signal, credentials: "omit" }); if (!f.ok) throw new Error("Site error " + f.status); type = (f.headers.get("content-type") || "").split(";")[0]; blob = await f.blob(); }
      if (gone) throw new Error("cancelled");
      var ext = EXT[type] || (new URL(url).pathname.match(/\.(\w{2,4})$/) || [])[1] || { video: "mp4", audio: "mp3", image: "jpg" }[kind];
      if (!/^(video|audio|image)\//.test(type)) type = (Object.keys(EXT).find(function (k) { return EXT[k] === ext.toLowerCase(); })) || type;
      var name = (strip(r.title) || kind).replace(/[\\/:*?"<>|\x00-\x1f]/g, " ").replace(/\.\w{2,4}$/, "").trim().slice(0, 80) + "." + ext;
      txt.textContent = "Importing…"; var had = new Set(Object.keys(project.assets)), prevMode = window.__amiyoImportMode;
      if (!timeline) window.__amiyoImportMode = "stock";
      try { await window.importFiles([new File([blob], name, { type: type })]); } finally { window.__amiyoImportMode = prevMode; }
      var aid = Object.keys(project.assets).find(function (k) { return !had.has(k); }); if (!aid) throw new Error("it is already in your media, or the file could not be read");
      project.assets[aid].credit = { title: strip(r.title), author: strip(r.author), license: r.license, licenseUrl: https(r.licenseUrl), url: https(r.page), source: ENGINES[id].name }; scheduleAutosave();
      act.replaceChildren(el("span", { className: "ss-ok", textContent: timeline ? "On the timeline" : "In project media" }));
    } catch (e) { c.classList.remove("busy"); act.replaceChildren.apply(act, old); if (!gone) say("Could not add it: " + clean(e), 5000); }
    finally { prog.delete(did); }
  }
  function creditText() {
    return Object.values(project.assets).filter(function (a) { return a.credit; }).map(function (a) { var c = a.credit; return "“" + c.title + "”" + (c.author ? " by " + c.author : "") + " (" + c.source + "), " + c.license + (c.url ? " - " + c.url : ""); }).join("\n");
  }
  async function credits() { var t = creditText(); if (!t) return say("No stock media in this project yet"); try { await navigator.clipboard.writeText(t); say("Credits copied. Paste them in your video description."); } catch (e) { say("Could not copy the credits"); } }
  window.AmiyoStock = { open: open, close: close, credits: creditText, engines: ENGINES };

  /* ---------- ways in: top bar, Stock panel, shortcut, Mac menu ---------- */
  var ex = $("exportBtn"); if (ex && ex.parentNode) ex.parentNode.insertBefore(el("button", { id: "stockSearchBtn", type: "button", className: "topbtn", textContent: "Search media", style: "order:" + (getComputedStyle(ex).order || 0), title: "Search free stock video, images and audio (" + (MAC ? "⇧⌘F" : "Ctrl+Shift+F") + ")", onclick: function () { open(); } }), ex);
  function stockCard() {
    var p = $("leftPanel"); if (!p || typeof activePanel === "undefined" || activePanel !== "stock" || $("stockCard")) return;
    var i = el("input", { type: "search", placeholder: "Search free stock media", "aria-label": "Search free stock media" }), go = function (k) { return function () { open(i.value, k); }; };
    i.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Enter") open(i.value); });
    p.prepend(el("div", { id: "stockCard" }, [i, el("div", {}, [["video", "Video"], ["image", "Images"], ["audio", "Audio"]].map(function (k) { return el("button", { type: "button", textContent: k[1], onclick: go(k[0]) }); }))]));
  }
  var rl = window.renderLeftPanel; if (typeof rl === "function") window.renderLeftPanel = function () { var r = rl.apply(this, arguments); stockCard(); return r; };
  function typing() { var a = document.activeElement; return a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable); }
  window.addEventListener("keydown", function (e) {
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && !e.altKey && e.code === "KeyF") { e.preventDefault(); e.stopImmediatePropagation(); ui && !ui.root.hidden ? close() : open(); }
  }, true);
  /* ---------- new project, open a project file ----------
     There was no way to start again with an empty timeline, and opening a file was hidden inside Settings. A new project is one Undo step. */
  function clipCount() { return project.tracks.reduce(function (n, t) { return n + t.clips.length; }, 0); }
  function halt() { try { if (isPlaying) togglePlay(); } catch (e) { } try { closeModal(); } catch (e) { } }
  async function newProject() {
    if (window.__amiyoExporting) return say("Wait for the export to finish first");
    if (clipCount() && !(await window.amiyoOk("Start a new project? This clears the timeline. Your media library stays.\nTo keep this project, save it as a file first.", { okLabel: "New project" }))) return;
    halt();
    transact("New project", function () {
      var keep = project.settings, h = project.history, fresh = defaultProject(); try { fresh = AMIYO_STUDIO_CORE.normalizeProject(fresh) || fresh; } catch (e) { } Object.keys(project).forEach(function (k) { delete project[k]; });
      Object.assign(project, fresh); project.settings = keep; project.history = h; try { AMIYO_PP3.layout(); } catch (e) { }
    });
    selectedClipId = null; selectedTrackId = null; $("projectName").value = project.metadata.name; setCurrentTime(0); renderAll(); try { renderLeftPanel(); } catch (e) { } scheduleAutosave();
    say("New project. Undo brings the old one back.");
  }
  function openProject() {
    var i = el("input", { type: "file", accept: ".amiyovideo,.json,application/json", hidden: true }); document.body.appendChild(i);
    i.addEventListener("cancel", function () { i.remove(); });
    i.addEventListener("change", async function () { var f = i.files[0]; i.remove(); if (!f) return; if (clipCount() && !(await window.amiyoOk("Open “" + f.name + "”? It replaces the project you have open.", { okLabel: "Open" }))) return; halt(); loadProjectFile(f); });
    i.click();
  }
  window.AmiyoProject = { create: newProject, open: openProject, save: function () { return saveProjectFile(); } };

  if (N) {
    document.documentElement.classList.add("native-app", "native-" + N.platform);
    var press = function (id) { var b = $(id); if (b) b.click(); };
    var CMD = { new: newProject, open: openProject, save: function () { saveProjectFile(); }, find: function () { window.AmiyoSearch.open(); }, search: function () { open(); }, import: function () { $("fileInput").click(); }, export: function () { press("exportBtn"); }, settings: function () { press("settingsBtn"); }, shortcuts: function () { press("shortcutsBtn"); },
      tour: function () { press($("amTourLink") ? "amTourLink" : "helpBtn"); },
      undo: function () { typing() ? document.execCommand("undo") : undo(); }, redo: function () { typing() ? document.execCommand("redo") : redo(); } };
    N.onCommand(function (c) { if (window.__amiyoExporting && c !== "search") return; if (Object.prototype.hasOwnProperty.call(CMD, c)) try { CMD[c](); } catch (e) { say("That is not available right now"); } });
    var busy = false; window.setInterval(function () { var b = !!(window.__amiyoExporting || window.__amExporting); if (b !== busy) { busy = b; N.busy(b); } }, 1000);
  }

  /* ---------- panel sizes (desktop) ----------
     Three older splitters each saved a size but the stylesheet pinned every panel, so dragging did nothing, and sizes were wiped at each start.
     This is now the only owner: drag to resize, arrow keys when focused, double-click to reset. Sizes are kept, and checked against the window on every use. */
  (function () {
    var main = $("amiyoMain"), left = main && main.querySelector(":scope>.sidebar"), mid = main && main.querySelector(":scope>.center"), right = $("inspectorCol");
    var top = mid && mid.querySelector(":scope>.preview-wrap"), low = mid && mid.querySelector(":scope>.timeline"); if (!left || !right || !top || !low) return;
    var KEY = "amiyo.studio.layout.v1", size = {}, wide = window.matchMedia("(min-width: 1025px)"), root = document.documentElement, set = [], queued = 0;
    try { var o = JSON.parse(localStorage.getItem(KEY)) || {}; ["l", "r", "t"].forEach(function (k) { if (typeof o[k] === "number" && isFinite(o[k])) size[k] = o[k]; }); } catch (e) { }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(size)); } catch (e) { } }
    function clamp(v, a, b) { return Math.max(a, Math.min(Math.max(a, b), v)); }
    function put(n, k, v) { if (n.style.getPropertyValue(k) !== v || n.style.getPropertyPriority(k) !== "important") n.style.setProperty(k, v, "important"); if (!set.some(function (x) { return x[0] === n && x[1] === k; })) set.push([n, k]); }
    function clear() { set.forEach(function (x) { if (x[0].style.getPropertyPriority(x[1]) === "important") x[0].style.removeProperty(x[1]); }); set = []; }
    function shown(n) { return getComputedStyle(n).display !== "none"; }
    function special() { return !wide.matches || /(^|\s)(pp5-max|am-fs|am-max-preview|am-max-timeline)(\s|$)/.test(document.body.className) || !!document.fullscreenElement; }
    function apply() {
      queued = 0; if (special()) { clear(); place(); return; }
      var W = main.clientWidth, H = mid.clientHeight;
      if ((size.l != null || size.r != null) && shown(left) && shown(right)) {
        var l = clamp(size.l == null ? 240 : size.l, 200, W * .4), r = clamp(size.r == null ? 310 : size.r, 240, W * .42); if (l + r > W - 420) { var k = (W - 420) / (l + r); l *= k; r *= k; }
        put(main, "grid-template-columns", Math.round(l) + "px minmax(0, 1fr) " + Math.round(r) + "px");
        [[left, l], [right, r]].forEach(function (x) { ["width", "min-width", "max-width"].forEach(function (k) { put(x[0], k, Math.round(x[1]) + "px"); }); });
      }
      if (size.t != null && H > 300) {
        var t = clamp(size.t, .22, .78); t = clamp(t * H, 190, H - 200);
        put(low, "flex", "0 0 " + Math.round(t) + "px"); put(low, "height", Math.round(t) + "px"); put(low, "max-height", "none"); put(top, "flex", "1 1 0px"); put(top, "max-height", "none"); put(top, "min-height", "0px");
      }
      place();
    }
    function soon() { if (!queued) queued = requestAnimationFrame(apply); }
    var bars = { l: ["v", "Resize the media panel"], r: ["v", "Resize the inspector"], t: ["h", "Resize the timeline"] };
    Object.keys(bars).forEach(function (k) { var b = bars[k] = el("div", { className: "st-split " + bars[k][0], tabIndex: 0, title: bars[k][1] + " (double-click to reset)" }); b.setAttribute("role", "separator"); b.setAttribute("aria-label", b.title); b.setAttribute("aria-orientation", k === "t" ? "horizontal" : "vertical"); main.appendChild(b); });
    function place() {
      var off = special(), m = main.getBoundingClientRect(), c = mid.getBoundingClientRect(), w = low.getBoundingClientRect();
      bars.l.hidden = off || !shown(left) || !left.offsetWidth; bars.r.hidden = off || !shown(right) || !right.offsetWidth; bars.t.hidden = off || !shown(low) || !shown(top);
      if (off) return;
      bars.l.style.left = left.getBoundingClientRect().right - m.left - 3 + "px"; bars.r.style.left = right.getBoundingClientRect().left - m.left - 4 + "px";
      bars.t.style.left = c.left - m.left + "px"; bars.t.style.width = c.width + "px"; bars.t.style.top = w.top - m.top - 4 + "px";
      bars.t.setAttribute("aria-valuenow", Math.round(w.height / Math.max(1, c.height) * 100));
    }
    function done() { save(); window.dispatchEvent(new Event("resize")); }
    function now(k) { return k === "l" ? left.offsetWidth : k === "r" ? right.offsetWidth : low.offsetHeight; }
    function go(k, px) { size[k] = k === "t" ? clamp(px / mid.clientHeight, .22, .78) : clamp(px, k === "l" ? 200 : 240, main.clientWidth * .42); soon(); }
    Object.keys(bars).forEach(function (k) {
      var b = bars[k], sign = k === "l" ? 1 : -1, at = 0, from = 0;
      b.addEventListener("pointerdown", function (e) { if (e.button) return; e.preventDefault(); e.stopPropagation(); b.setPointerCapture(e.pointerId); at = k === "t" ? e.clientY : e.clientX; from = now(k); b.classList.add("on"); });
      b.addEventListener("pointermove", function (e) { if (b.classList.contains("on")) go(k, from + sign * ((k === "t" ? e.clientY : e.clientX) - at)); });
      ["pointerup", "pointercancel"].forEach(function (n) { b.addEventListener(n, function () { if (!b.classList.contains("on")) return; b.classList.remove("on"); requestAnimationFrame(done); }); });
      b.addEventListener("dblclick", function () { delete size[k]; clear(); apply(); done(); });
      b.addEventListener("keydown", function (e) { var d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!d || (k === "t") !== /Up|Down/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); go(k, now(k) + sign * d * 16); requestAnimationFrame(function () { requestAnimationFrame(done); }); });
    });
    root.classList.add("st-layout");
    new ResizeObserver(soon).observe(main); new ResizeObserver(place).observe(low); new ResizeObserver(place).observe(mid);
    new MutationObserver(soon).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("fullscreenchange", soon); wide.addEventListener("change", soon); apply();
    window.AmiyoLayout = { reset: function () { size = {}; clear(); apply(); done(); }, get: function () { return Object.assign({}, size); } };
  })();

  /* ---------- keys the menus promise that nothing answered: cut, new text, command palette, help, previous / next edit ---------- */
  document.addEventListener("keydown", function (e) {
    var t = e.target, mod = e.ctrlKey || e.metaKey, press = function (id) { var b = $(id); if (b && !b.disabled) b.click(); };
    if (e.defaultPrevented || (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) || ($("modalBackdrop") || {}).style?.display === "grid") return;
    var run = mod && !e.altKey && !e.shiftKey && e.code === "KeyX" ? function () {
          if (!(window.amiyoX ? window.amiyoX.sel() : []).length) return toast("Select a clip to cut");
          document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "c", code: "KeyC", ctrlKey: true, bubbles: true, cancelable: true })); press("deleteBtn"); }
      : mod && !e.altKey && !e.shiftKey && e.code === "KeyT" ? function () { press("addTextBtn"); }
      : mod && !e.altKey && e.shiftKey && e.code === "KeyP" ? function () { window.openCommandPalette(); }
      : !mod && !e.altKey && !e.shiftKey && e.key === "F1" ? function () { press("helpBtn"); }
      : !mod && !e.altKey && !e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown") && (!t || t === document.body) ? function () { window.amiyoX && window.amiyoX.jumpPoint(e.key === "ArrowUp" ? -1 : 1, "cut"); } : null;
    if (run) { e.preventDefault(); run(); }
  });

  /* ---------- show Mac key names on a Mac ---------- */
  if (MAC) {
    var mac = window.amiyoKeyText;
    document.addEventListener("pointerover", function (e) { var t = e.target.closest && e.target.closest("[title]"); if (t && /\b(Ctrl|Alt|Shift)\s?\+/.test(t.title)) t.title = mac(t.title); }, { passive: true });
    var fix = function () { document.querySelectorAll("#inspectorCol :is(kbd,.kbd),#modalBody :is(kbd,.kbd)").forEach(function (k) { if (!k.children.length && /\b(Ctrl|Alt|Shift)\s?\+/.test(k.textContent)) k.textContent = mac(k.textContent); }); }, ft = 0;
    ["inspectorCol", "modalBody"].forEach(function (id) { var n = $(id); if (n) new MutationObserver(function () { clearTimeout(ft); ft = setTimeout(fix, 150); }).observe(n, { childList: true, subtree: true }); }); fix();
  }
})();
