(() => {
  const SITE = window.SITE;
  const $ = (s) => document.querySelector(s);
  const body = document.body;
  const canvas = $("#scene"), astro = $("#astro"), fade = $("#fade"), audio = $("#audio");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // a section only shows when it has content in content.js; numerals follow what's shown
  const ROMAN = ["I", "II", "III", "IV", "V", "VI"];
  const SECTIONS = [
    { id: "about", label: "About", has: () => (SITE.about?.lines || []).length > 0 },
    { id: "work", label: "Work", has: () => (SITE.work?.groups || []).some((g) => g.items.length) },
    { id: "writing", label: "Writing", has: () => true },
    { id: "ideas", label: "Things that don't exist yet", has: () => (SITE.ideas || []).length > 0 }
  ].filter((s) => s.has()).map((s, i) => ({ ...s, num: ROMAN[i] }));
  const numOf = (id) => (SECTIONS.find((s) => s.id === id) || {}).num || "";
  const ALIASES = { transmit: "about", socials: "about", communication: "about" }; // old links keep working
  const fromHash = () => { const h = window.location.hash.slice(1); return ALIASES[h] || h; };
  const isSection = (id) => SECTIONS.some((s) => s.id === id);

  let view = "landing";
  let section = (SECTIONS.find((s) => s.id === "ideas") || SECTIONS.find((s) => s.id === "work") || SECTIONS[0]).id;
  let layout = null;
  let busy = false;

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const nav = (fn, ...a) => { try { window.history[fn](...a); } catch (e) { /* sandboxed frames may refuse */ } };
  const ext = (url) => /^https?:/.test(url) ? ' target="_blank" rel="noopener"' : "";

  // ───────── layout & scenes ─────────
  function computeLayout() {
    const W = window.innerWidth, H = window.innerHeight;
    let lb, frameH;
    if (W / H >= 1.25) { frameH = Math.min(W / 2.2, H - 180); lb = (H - frameH) / 2; }
    else { lb = Math.round(H * 0.15); frameH = H - 2 * lb; }
    const horizonY = lb + frameH * 0.8;
    const monoH = Math.min(frameH * 0.5, W * 0.9);
    const monoW = (monoH * 4) / 9;
    const monoBottom = horizonY - frameH * 0.15;
    return { W, H, lb, frameH, horizonY, monoH, monoW, monoBottom, monoTop: monoBottom - monoH, mx: W / 2, planetR: Math.max(W * 1.8, 1400) };
  }

  function drawLanding() {
    layout = computeLayout();
    const L = layout, root = document.documentElement.style;
    root.setProperty("--lb", Math.round(L.lb) + "px");
    root.setProperty("--ox", L.mx + "px");
    root.setProperty("--oy", L.monoTop + L.monoH / 2 + "px");
    renderScene(canvas, {
      horizonY: L.horizonY, planetR: L.planetR, sunVisible: true, letterbox: Math.round(L.lb),
      monolith: { cx: L.mx, bottom: L.monoBottom, h: L.monoH }
    });
    const hit = $("#monolith").style;
    hit.left = L.mx - L.monoW / 2 + "px"; hit.top = L.monoTop + "px";
    hit.width = L.monoW + "px"; hit.height = L.monoH + "px";
    placeAstro(performance.now());
  }

  function drawInside() {
    layout = computeLayout();
    const H = window.innerHeight;
    renderScene(canvas, {
      horizonY: H - Math.max(56, H * 0.07), planetR: layout.planetR,
      sunVisible: false, sunStrength: 0.55, monolith: null, seed: 7
    });
    placeAstro(performance.now());
  }

  // ───────── the chimp: a slow orbit round the monolith, or a lazy drift inside ─────────
  const t0 = performance.now();
  function placeAstro(now) {
    if (!layout) return;
    const t = reduceMotion ? 0 : (now - t0) / 1000;
    const W = window.innerWidth, H = window.innerHeight;
    let size, x, y, r;
    if (view === "landing") {
      const L = layout;
      size = L.monoW * 0.52;
      const cx = L.mx, cy = L.monoTop + L.monoH * 0.48;
      const rx = Math.min(L.monoW * 1.25 + size * 0.6, W / 2 - size * 0.8);
      const ry = L.monoH * 0.36;
      const th = Math.PI + 0.3 + t * ((2 * Math.PI) / 120);
      x = cx + rx * Math.cos(th) - size / 2;
      y = cy + ry * Math.sin(th) - size * 0.59;
      r = 14 + 18 * Math.sin(t * 0.06);
    } else {
      size = Math.min(46, W * 0.1);
      const padR = Math.min(120, Math.max(28, W * 0.083));
      if (padR >= size + 30) {            // room in the right margin
        x = W - padR / 2 - size / 2 + 6 * Math.sin(t * 0.05);
        y = H * 0.56 + 16 * Math.sin(t * 0.07);
      } else {                            // phones: low, just above the planet
        x = W * 0.8 - size / 2 + 10 * Math.sin(t * 0.05);
        y = H - dockH - size * 2.1 + 6 * Math.sin(t * 0.07);
      }
      r = -24 + 14 * Math.sin(t * 0.045);
    }
    astro.style.width = size + "px";
    astro.style.height = (size * 260) / 220 + "px";
    astro.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${r.toFixed(2)}deg)`;
  }
  function loop(now) { placeAstro(now); requestAnimationFrame(loop); }

  // ───────── content ─────────
  const statusClass = (s) => (/build/i.test(s) ? "build" : /progress|live|now|written/i.test(s) ? "live" : "");
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const parseDate = (s) => { const d = new Date(String(s || "").replace(" ", "T")); return isNaN(d) ? null : d; };
  const fmtDate = (s) => { const d = parseDate(s); return d ? `${MONTHS[d.getMonth()]} ${d.getFullYear()}` : ""; };
  const stripTags = (s) => String(s || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

  const rowList = (items, cls = "list") => `<ol class="${cls}">${items.map((it, i) => {
    const inner = `<span class="n">${pad(it.n ?? i + 1)}</span><span class="t">${esc(it.title)}${it.note ? `<small>${esc(it.note)}</small>` : ""}</span><span class="s ${it.cls || ""}">${esc(it.tag || "")}${it.url ? " ↗" : ""}</span>`;
    return `<li>${it.url ? `<a class="row" href="${esc(it.url)}"${ext(it.url)}>${inner}</a>` : `<div class="row">${inner}</div>`}</li>`;
  }).join("")}</ol>`;

  // Writing: Substack posts, numbered in the order they were published, newest shown first
  let posts = (SITE.writing.posts || []).slice();
  const sortedPosts = () => {
    const byDate = posts.slice().sort((a, b) => (parseDate(a.date) || 0) - (parseDate(b.date) || 0));
    return byDate.map((p, i) => ({ ...p, n: i + 1 })).reverse();
  };
  async function loadFeed() {
    if (!SITE.writing.feed) return;
    try {
      const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 7000);
      const r = await fetch("https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(SITE.writing.feed), { signal: ctrl.signal });
      clearTimeout(timer);
      const data = await r.json();
      if (data.status !== "ok" || !Array.isArray(data.items) || !data.items.length) return;
      const live = data.items.map((it) => ({ title: stripTags(it.title), subtitle: stripTags(it.description).slice(0, 220), date: it.pubDate, url: it.link }));
      const known = new Set(live.map((p) => p.url));
      posts = live.concat(posts.filter((p) => !known.has(p.url)));
      if (view === "inside" && section === "writing") showSection("writing", false);
    } catch (e) { /* offline or blocked: the backup list in content.js stays */ }
  }

  const RENDER = {
    about: () => `
      <div class="eyebrow">${numOf("about")}</div>
      <h2>About</h2>
      <div class="prose">${SITE.about.lines.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
      <dl class="facts">${SITE.about.facts.map((f) => `<div><dt>${esc(f.k)}</dt><dd>${esc(f.v)}</dd></div>`).join("")}</dl>`,
    work: () => {
      let n = 0;
      return `
      <div class="eyebrow">${numOf("work")}</div>
      <h2>Work</h2>
      <p class="sub">${esc(SITE.work.intro)}</p>
      ${SITE.work.groups.map((g) => `${g.label ? `<div class="group-label">${esc(g.label)}</div>` : ""}${rowList(g.items.map((it) => ({ ...it, n: ++n })), g.label ? "list grouped" : "list")}`).join("")}`;
    },
    writing: () => `
      <div class="eyebrow">${numOf("writing")}</div>
      <h2>Writing</h2>
      <p class="sub">${esc(SITE.writing.intro)}</p>
      ${rowList(sortedPosts().map((p) => ({ n: p.n, title: p.title, note: p.subtitle, tag: fmtDate(p.date), url: p.url })))}`,
    ideas: () => `
      <div class="eyebrow">${numOf("ideas")}</div>
      <h2>Things that don't exist yet.</h2>
      <p class="sub">A running list. Some of them will.</p>
      ${rowList(SITE.ideas.map((d) => ({ title: d.text, tag: d.status, cls: statusClass(d.status), url: d.url })))}`
  };

  function buildChrome() {
    $("#index").innerHTML = SECTIONS.map((s) =>
      `<li><button type="button" data-section="${s.id}"><span class="num">${s.num}</span>${esc(s.label)}</button></li>`).join("");
    $("#links").innerHTML = SITE.socials.map((s) => `<a href="${esc(s.url)}"${ext(s.url)}>${esc(s.label)}</a>`).join("");
    document.querySelectorAll(".tagline").forEach((el) => (el.textContent = SITE.tagline));
  }

  function showSection(id, animate = true) {
    section = isSection(id) ? id : (isSection(section) ? section : SECTIONS[0].id);
    document.querySelectorAll("[data-section]").forEach((b) => {
      const on = b.dataset.section === section;
      b.classList.toggle("on", on);
      b.setAttribute("aria-current", on ? "true" : "false");
      if (on && window.innerWidth <= 760) {
        const ol = b.closest("ol");
        ol.scrollTo({ left: b.offsetLeft - (ol.clientWidth - b.offsetWidth) / 2, behavior: animate ? "smooth" : "auto" });
      }
    });
    const panel = $("#panel");
    panel.innerHTML = RENDER[section]();
