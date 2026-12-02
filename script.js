(() => {
  const SITE = window.SITE;
  const $ = (s) => document.querySelector(s);
  const body = document.body;
  const canvas = $("#scene"), astro = $("#astro"), fade = $("#fade"), audio = $("#audio");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const SECTIONS = [
    { id: "about", num: "I", label: "About" },
    { id: "work", num: "II", label: "Work" },
    { id: "writing", num: "III", label: "Writing" },
    { id: "ideas", num: "IV", label: "Things that don't exist yet" },
    { id: "transmit", num: "V", label: "Transmit" }
  ];
  const isSection = (id) => SECTIONS.some((s) => s.id === id);

  let view = "landing";
  let section = "ideas";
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
        y = H - Math.max(56, H * 0.07) - size * 1.25 + 6 * Math.sin(t * 0.07);
      }
      r = -24 + 14 * Math.sin(t * 0.045);
    }
    astro.style.width = size + "px";
    astro.style.height = (size * 260) / 220 + "px";
    astro.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${r.toFixed(2)}deg)`;
  }
  function loop(now) { placeAstro(now); requestAnimationFrame(loop); }

  // ───────── content ─────────
  const statusClass = (s) => (/build/i.test(s) ? "build" : /progress|live|now/i.test(s) ? "live" : "");
  const RENDER = {
    about: () => `
      <div class="eyebrow">I</div>
      <h2>About</h2>
      <div class="prose">${SITE.about.map((p) => `<p>${esc(p)}</p>`).join("")}</div>`,
    work: () => `
      <div class="eyebrow">II</div>
      <h2>Work</h2>
      <ol class="list">${SITE.work.map((w, i) => {
        const inner = `<span class="n">${pad(i + 1)}</span><span class="t">${esc(w.title)}<small>${esc(w.note)}</small></span><span class="s">${esc(w.year)}${w.url ? " ↗" : ""}</span>`;
        return `<li>${w.url ? `<a class="row" href="${esc(w.url)}"${ext(w.url)}>${inner}</a>` : `<div class="row">${inner}</div>`}</li>`;
      }).join("")}</ol>`,
    writing: () => `
      <div class="eyebrow">III</div>
      <h2>Writing</h2>
      <p class="sub">${esc(SITE.writing.intro)}</p>
      ${SITE.writing.posts.length ? `<ol class="list">${SITE.writing.posts.map((p, i) =>
        `<li><a class="row" href="${esc(p.url)}"${ext(p.url)}><span class="n">${pad(i + 1)}</span><span class="t">${esc(p.title)}</span><span class="s">Read ↗</span></a></li>`).join("")}</ol>` : ""}
      <a class="link-out" href="${esc(SITE.writing.url)}"${ext(SITE.writing.url)}>Read on Substack ↗</a>`,
    ideas: () => `
      <div class="eyebrow">IV</div>
      <h2>Things that don't exist yet.</h2>
      <p class="sub">A running list. Some of them will.</p>
      <ol class="list">${SITE.ideas.map((d, i) =>
        `<li><div class="row"><span class="n">${pad(i + 1)}</span><span class="t">${esc(d.text)}</span><span class="s ${statusClass(d.status)}">${esc(d.status)}</span></div></li>`).join("")}</ol>`,
    transmit: () => `
      <div class="eyebrow">V</div>
      <h2>Transmit</h2>
      <p class="sub">Signals in, signals out.</p>
      <ol class="list compact">${SITE.socials.map((s, i) =>
        `<li><a class="row" href="${esc(s.url)}"${ext(s.url)}><span class="n">${pad(i + 1)}</span><span class="t">${esc(s.label)}</span><span class="s">${esc(s.handle)} ↗</span></a></li>`).join("")}</ol>`
  };

  function buildChrome() {
    $("#index").innerHTML = SECTIONS.map((s) =>
      `<li><button type="button" data-section="${s.id}"><span class="num">${s.num}</span>${esc(s.label)}</button></li>`).join("");
    $("#links").innerHTML = SITE.socials.map((s) => `<a href="${esc(s.url)}"${ext(s.url)}>${esc(s.label)}</a>`).join("");
    document.querySelectorAll(".tagline").forEach((el) => (el.textContent = SITE.tagline));
  }

  function showSection(id, animate = true) {
    section = isSection(id) ? id : "ideas";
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

  // ───────── views ─────────
  function swapTo(v) {
    view = v;
    body.classList.toggle("is-landing", v === "landing");
    body.classList.toggle("is-inside", v === "inside");
    $("#landing").hidden = v !== "landing";
    $("#inside").hidden = v !== "inside";
    if (v === "landing") drawLanding(); else drawInside();
  }

  function enter(id, instant = false) {
    if (view === "inside") { showSection(id || section); return; }
    if (busy) return;
    const go = () => { swapTo("inside"); showSection(id || section, false); playIfOn(true); };
    if (instant || reduceMotion) { go(); return; }
    busy = true;
    nav("pushState", null, "", "#" + (id || section));
    body.classList.add("zooming");
    fade.style.transition = "opacity 0.75s ease 0.55s";
    fade.style.opacity = "1";
    setTimeout(() => {
      body.classList.add("no-anim");
      body.classList.remove("zooming");
      go();
      void canvas.offsetWidth;
      body.classList.remove("no-anim");
      fade.style.transition = "opacity 1.1s ease";
      fade.style.opacity = "0";
      busy = false;
    }, 1400);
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
  let soundOn = false;
  function setSoundUI() {
    document.querySelectorAll("[data-sound]").forEach((b) => {
      b.classList.toggle("on", soundOn);
      b.querySelector("span").textContent = soundOn ? "on" : "off";
      b.setAttribute("aria-pressed", String(soundOn));
    });
  }
  function playIfOn(fromStart) {
    if (!soundOn) return;
    if (fromStart && audio.paused) audio.currentTime = 0;
    audio.volume = 0.7;
    audio.play().catch(() => {});
  }
  audio.addEventListener("ended", () => { soundOn = false; setSoundUI(); });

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
    const h = window.location.hash.slice(1);
    if (isSection(h)) enter(h, true); else exit(true);
  });
  let resizeT;
  window.addEventListener("resize", () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => (view === "landing" ? drawLanding() : drawInside()), 150);
  });

  const clock = $("#clock");
  setInterval(() => {
    const s = Math.floor((performance.now() - t0) / 1000);
    clock.textContent = `T+ ${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  }, 1000);

  // ───────── start ─────────
  buildChrome();
  setSoundUI();
  const start = window.location.hash.slice(1);
  if (isSection(start)) { swapTo("inside"); showSection(start, false); } else swapTo("landing");
  if (reduceMotion) placeAstro(t0); else requestAnimationFrame(loop);
})();
