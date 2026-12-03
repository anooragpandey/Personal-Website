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
    panel.classList.remove("swap"); void panel.offsetWidth; panel.classList.add("swap");
    $("#inside").scrollTop = 0;
    nav("replaceState", null, "", "#" + section);
  }

  // ───────── pinned links ─────────
  let dockH = 120;
  function measureDock() {
    const d = $("#dock");
    if (!d || d.hidden) return;
    dockH = Math.round(window.innerHeight - d.getBoundingClientRect().top);
    document.documentElement.style.setProperty("--dock-h", dockH + "px");
  }

  // ───────── views ─────────
  function swapTo(v) {
    view = v;
    body.classList.toggle("is-landing", v === "landing");
    body.classList.toggle("is-inside", v === "inside");
    $("#landing").hidden = v !== "landing";
    $("#inside").hidden = v !== "inside";
    $("#dock").hidden = v !== "inside";
    measureDock();
    if (v === "landing") drawLanding(); else drawInside();
  }

  // ───────── the star gate: slit-scan light rushing past on two planes ─────────
  const warpCanvas = $("#warp");
  function starGate(endAt) {
    return new Promise((resolve) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const W = window.innerWidth, H = window.innerHeight;
      warpCanvas.width = W * dpr; warpCanvas.height = H * dpr;
      const ctx = warpCanvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cx = W / 2, cy = H / 2;
      const kx = Math.max(W, H) * 0.12, ky = Math.min(H * 0.055, W * 0.07);
      const PAL = [[255, 255, 255], [205, 222, 255], [130, 168, 255], [70, 110, 255], [150, 120, 255], [90, 200, 255]];
      const RED = [255, 59, 48];
      const spawn = (q, far) => {
        q.u = (Math.random() * 2 - 1) * 3.2;
        q.y = Math.random() < 0.5 ? -1 : 1;
        q.z = far ? 1.1 + Math.random() * 0.5 : 0.08 + Math.random() * 1.5;
        q.w = 0.6 + Math.random() * 1.6;
        q.red = Math.random() < 0.035;
        return q;
      };
      const parts = Array.from({ length: W < 700 ? 520 : 1100 }, () => spawn({}, false));
      const t0 = performance.now();
      let last = t0;
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
      function frame(now) {
        const p = Math.min(1, (now - t0) / Math.max(400, endAt() - t0));
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        const speed = 0.35 + 3.4 * p * p;
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = "rgba(0,0,0,0.32)"; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = "lighter";
        const hb = 0.18 + 0.6 * p, sh = ky * 0.9;
        const hg = ctx.createLinearGradient(0, cy - sh, 0, cy + sh);
        hg.addColorStop(0, "rgba(90,130,255,0)"); hg.addColorStop(0.42, `rgba(150,185,255,${(hb * 0.18).toFixed(3)})`);
        hg.addColorStop(0.5, `rgba(245,250,255,${(hb * 0.75).toFixed(3)})`);
        hg.addColorStop(0.58, `rgba(150,185,255,${(hb * 0.18).toFixed(3)})`); hg.addColorStop(1, "rgba(90,130,255,0)");
        ctx.fillStyle = hg; ctx.fillRect(0, cy - sh, W, sh * 2);
        const band = (now / 1000) * 2.2;
        for (const q of parts) {
          q.z -= speed * dt;
          if (q.z < 0.03) { spawn(q, true); continue; }
          const zB = q.z + Math.max(0.02, speed * 0.07);
          const x1 = cx + (q.u * kx) / q.z, y1 = cy + (q.y * ky) / q.z;
          const x2 = cx + (q.u * kx) / zB, y2 = cy + (q.y * ky) / zB;
          if ((x1 < -60 && x2 < -60) || (x1 > W + 60 && x2 > W + 60) || (y1 < -60 && y2 < -60) || (y1 > H + 60 && y2 > H + 60)) continue;
          const near = Math.min(1, Math.max(0, (1.5 - q.z) / 1.4));
          const col = q.red ? RED : PAL[Math.abs(Math.floor(q.u * 1.4 + band)) % PAL.length];
          ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${((0.15 + 0.75 * near) * (0.5 + 0.5 * p)).toFixed(3)})`;
          ctx.lineWidth = Math.min(6, q.w * (0.4 + 0.3 / q.z));
          ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x1, y1); ctx.stroke();
        }
        if (p > 0.72) {
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = `rgba(240,246,255,${(Math.min(1, (p - 0.72) / 0.28) ** 2).toFixed(3)})`;
          ctx.fillRect(0, 0, W, H);
        }
        if (p < 1) requestAnimationFrame(frame); else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  function enter(id, instant = false) {
    if (view === "inside") { showSection(id || section); return; }
    if (busy) return;
    const go = () => { swapTo("inside"); showSection(id || section, false); };
    if (instant) { go(); return; }
    // The music starts inside the tap itself (browsers only allow sound after a tap).
    // Its big hit sits 2.75 s into the clip; the white flash is timed to land on it.
    const tap = performance.now();
    let hitAt = tap + 2750;
    if (soundOn) {
      audio.addEventListener("playing", () => { hitAt = performance.now() + Math.max(0, 2.75 - audio.currentTime) * 1000; }, { once: true });
      playIfOn(true);
    }
    if (reduceMotion) { go(); return; }
    busy = true;
    nav("pushState", null, "", "#" + (id || section));
    body.classList.add("zooming");                     // push into the monolith
    setTimeout(() => {
      warpCanvas.style.transition = "opacity 0.5s ease";
      warpCanvas.style.opacity = "1";
      starGate(() => hitAt).then(() => {                // ...through the star gate...
        body.classList.add("no-anim");
        body.classList.remove("zooming");
        go();                                           // ...and out the other side
        void canvas.offsetWidth;
        body.classList.remove("no-anim");
        warpCanvas.style.transition = "opacity 1.2s ease";
        warpCanvas.style.opacity = "0";
        setTimeout(() => { busy = false; }, 600);
      });
    }, 450);
  }

  function exit(fromHistory = false) {
    if (view === "landing" || busy) return;
    busy = true;
    if (!fromHistory) nav("pushState", null, "", window.location.pathname + window.location.search);
    fade.style.transition = "opacity 0.45s ease";
    fade.style.opacity = "1";
    setTimeout(() => {
      swapTo("landing");
      fade.style.transition = "opacity 1.2s ease";
      fade.style.opacity = "0";
      busy = false;
    }, reduceMotion ? 0 : 470);
  }

  // ───────── sound ─────────
  let soundOn = true; // music plays on entering; the Sound button turns it off
  function setSoundUI() {
    document.querySelectorAll("[data-sound]").forEach((b) => {
      b.classList.toggle("on", soundOn);
      b.querySelector("span").textContent = soundOn ? "on" : "off";
      b.setAttribute("aria-pressed", String(soundOn));
    });
  }
  function playIfOn(fromStart) {
    if (!soundOn) return;
    if (fromStart) { try { audio.currentTime = 0; } catch (e) { /* not loaded yet */ } }
    audio.volume = 1;
    audio.play().catch(() => {});
  }

  // ───────── wiring ─────────
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button, a");
    if (!t) return;
    if (t.id === "monolith" || t.hasAttribute("data-enter")) enter();
    else if (t.hasAttribute("data-exit")) exit();
    else if (t.dataset.section) showSection(t.dataset.section);
    else if (t.hasAttribute("data-sound")) {
      soundOn = !soundOn; setSoundUI();
      if (soundOn) playIfOn(false); else audio.pause();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (view === "landing" && e.key === "Enter" && (e.target === document.body || e.target === document.documentElement)) enter();
    if (view === "inside" && e.key === "Escape") exit();
  });
  window.addEventListener("popstate", () => {
    const h = fromHash();
    if (isSection(h)) enter(h, true); else exit(true);
  });
  let resizeT;
  window.addEventListener("resize", () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => { measureDock(); view === "landing" ? drawLanding() : drawInside(); }, 150);
  });

  const clock = $("#clock");
  setInterval(() => {
    const s = Math.floor((performance.now() - t0) / 1000);
    clock.textContent = `T+ ${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  }, 1000);

  // ───────── start ─────────
  buildChrome();
  setSoundUI();
  const start = fromHash();
  if (isSection(start)) { swapTo("inside"); showSection(start, false); } else swapTo("landing");
  if (reduceMotion) placeAstro(t0); else requestAnimationFrame(loop);
  loadFeed();
})();

// Email: mailto opens the visitor's mail app; many have none set, so also copy the address and offer Gmail
(() => {
  let timer;
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="mailto:"]');
    if (!a) return;
    const addr = decodeURIComponent(a.getAttribute("href").slice(7).split("?")[0]);
    try { navigator.clipboard?.writeText(addr).catch(() => {}); } catch (err) {}
    let el = document.getElementById("toast");
    if (!el) { el = document.createElement("div"); el.id = "toast"; el.className = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = "";
    const span = document.createElement("span"); span.textContent = addr + " ";
    const small = document.createElement("small"); small.textContent = "copied"; span.appendChild(small);
    const g = document.createElement("a"); g.target = "_blank"; g.rel = "noopener"; g.textContent = "Write in Gmail \u2197";
    g.href = "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(addr);
    el.append(span, g);
    el.classList.add("show");
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.remove("show"), 7000);
  });
})();
