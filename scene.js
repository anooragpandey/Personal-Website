// Photoreal-ish orbital sunrise, rendered on a 2D canvas.
// opts: { horizonY, planetR, sunX, sunVisible, sunStrength, monolith: {cx, bottom, h} | null, letterbox: px, seed }
function renderScene(canvas, opts) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = window.innerWidth, H = window.innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);

  const o = Object.assign({ sunStrength: 1, seed: 2001, letterbox: 0 }, opts);
  const cx = W / 2, R = o.planetR, pcy = o.horizonY + R;
  const sunX = o.sunX ?? cx, sunY = o.horizonY - 2;

  let s = o.seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const off = (w = W, h = H) => { const c = document.createElement("canvas"); c.width = w * dpr; c.height = h * dpr; const x = c.getContext("2d"); x.scale(dpr, dpr); return [c, x]; };
  const blit = (c, mode = "source-over", alpha = 1) => { ctx.save(); ctx.globalCompositeOperation = mode; ctx.globalAlpha = alpha; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, 0, 0); ctx.restore(); };

  // 1. space
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);

  // 2. sparse stars, washed out near the sun
  for (let i = 0; i < (W * H) / 4200; i++) {
    const x = rnd() * W, y = rnd() * H, d = Math.hypot(x - sunX, y - sunY);
    const glare = Math.min(1, Math.max(0, (d - 380) / 600));
    const a = (0.08 + rnd() * 0.5) * glare * (rnd() > 0.97 ? 1.6 : 1);
    if (a < 0.02) continue;
    ctx.beginPath(); ctx.arc(x, y, 0.35 + rnd() * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(236,240,255,${Math.min(a, 0.9)})`; ctx.fill();
  }

  // 3. sun disc (the planet will hide its lower part)
  if (o.sunVisible) {
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    let g = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 150);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.08, "rgba(246,250,255,0.95)");
    g.addColorStop(0.25, "rgba(200,220,255,0.30)"); g.addColorStop(1, "rgba(170,200,255,0)");
    ctx.fillStyle = g; ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
    ctx.restore();
  }

  // 4. planet night side
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, pcy, R, 0, Math.PI * 2); ctx.clip();
  let pg = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 1100);
  pg.addColorStop(0, "#0c1119"); pg.addColorStop(0.12, "#06090e"); pg.addColorStop(0.45, "#030406"); pg.addColorStop(1, "#010203");
  ctx.fillStyle = pg; ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // 5. atmosphere: cool Rayleigh rim along the whole limb ...
  const ring = (inner, outer, stops, maskR, maskStops) => {
    const [c, x] = off();
    const g = x.createRadialGradient(cx, pcy, R - inner, cx, pcy, R + outer);
    const span = inner + outer;
    stops.forEach(([px, col]) => g.addColorStop(Math.min(1, Math.max(0, (px + inner) / span)), col));
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = "destination-in";
    const m = x.createRadialGradient(sunX, sunY, 0, sunX, sunY, maskR);
    maskStops.forEach(([p, a]) => m.addColorStop(p, `rgba(0,0,0,${a})`));
    x.fillStyle = m; x.fillRect(0, 0, W, H);
    return c;
  };
  const k = o.sunStrength;
  blit(ring(3, 34, [[-3, "rgba(120,160,255,0)"], [0, "rgba(200,220,255,0.9)"], [3, "rgba(120,165,255,0.55)"], [12, "rgba(70,120,255,0.16)"], [34, "rgba(40,80,220,0)"]],
    1500, [[0, 1 * k], [0.2, 0.55 * k], [0.55, 0.2 * k], [1, 0.06 * k]]), "lighter");
  // ... and a warm, bright band where the sun is cresting
  blit(ring(2, 10, [[-2, "rgba(220,235,255,0)"], [0, "rgba(255,255,255,1)"], [2.5, "rgba(170,205,255,0.7)"], [10, "rgba(90,140,255,0)"]],
    420, [[0, 1 * k], [0.3, 0.6 * k], [1, 0]]), "lighter");

  // 6. lens bloom over everything that is lit
  if (o.sunVisible) {
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    let g = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 760);
    g.addColorStop(0, "rgba(235,244,255,0.42)"); g.addColorStop(0.08, "rgba(190,215,255,0.16)");
    g.addColorStop(0.3, "rgba(140,180,255,0.045)"); g.addColorStop(1, "rgba(120,160,255,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // soft six-blade starburst, symmetric like a real lens aperture
    ctx.filter = "blur(0.7px)";
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + 0.26, len = (i % 2 ? 150 : 260) * (0.85 + rnd() * 0.3);
      const ex = sunX + Math.cos(ang) * len, ey = sunY + Math.sin(ang) * len;
      const lg = ctx.createLinearGradient(sunX, sunY, ex, ey);
      lg.addColorStop(0, "rgba(235,242,255,0.22)"); lg.addColorStop(0.35, "rgba(220,232,255,0.07)"); lg.addColorStop(1, "rgba(220,232,255,0)");
      ctx.strokeStyle = lg; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(sunX, sunY); ctx.lineTo(ex, ey); ctx.stroke();
    }
    ctx.filter = "none";
    ctx.restore();
  }

  // 7. the monolith, 1 : 4 : 9, lit from below by the sun
  if (o.monolith) {
    const { cx: mx, bottom: yb, h } = o.monolith, w = (h * 4) / 9, x0 = mx - w / 2, yt = yb - h;
    // front face
    ctx.fillStyle = "#000"; ctx.fillRect(x0, yt, w, h);
    let fg = ctx.createLinearGradient(0, yt, 0, yb);
    fg.addColorStop(0, "rgba(0,0,0,0)"); fg.addColorStop(0.8, "rgba(160,185,230,0.006)"); fg.addColorStop(1, "rgba(170,195,240,0.035)");
    ctx.fillStyle = fg; ctx.fillRect(x0, yt, w, h);
    // grazing light on the side edges
    for (const ex of [x0 + 0.5, x0 + w - 0.5]) {
      const eg = ctx.createLinearGradient(0, yt, 0, yb);
      eg.addColorStop(0, "rgba(225,235,255,0)"); eg.addColorStop(0.6, "rgba(225,235,255,0.07)"); eg.addColorStop(1, "rgba(230,240,255,0.4)");
      ctx.strokeStyle = eg; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ex, yt); ctx.lineTo(ex, yb); ctx.stroke();
    }
    // underside, receding and sunlit
    const d = h / 9 * 0.22, inset = w * 0.05;
    ctx.beginPath(); ctx.moveTo(x0, yb); ctx.lineTo(x0 + w, yb); ctx.lineTo(x0 + w - inset, yb + d); ctx.lineTo(x0 + inset, yb + d); ctx.closePath();
    let ug = ctx.createLinearGradient(x0, 0, x0 + w, 0);
    ug.addColorStop(0, "rgba(88,96,110,0.9)"); ug.addColorStop(0.5, "rgba(196,206,222,0.95)"); ug.addColorStop(1, "rgba(88,96,110,0.9)");
    ctx.fillStyle = ug; ctx.fill();
    ctx.fillStyle = "rgba(240,246,255,0.55)"; ctx.fillRect(x0, yb - 0.5, w, 1);
    // a little bloom veiling the lower slab
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    let vg = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 260);
    vg.addColorStop(0, "rgba(220,232,255,0.05)"); vg.addColorStop(1, "rgba(220,232,255,0)");
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H); ctx.restore();
  }

  // 8. vignette
  let vg = ctx.createRadialGradient(cx, H * 0.5, Math.min(W, H) * 0.35, cx, H * 0.5, Math.max(W, H) * 0.75);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

  // 9. film grain
  const [gc, gx] = off(220, 220);
  const img = gx.createImageData(220 * dpr, 220 * dpr);
  for (let i = 0; i < img.data.length; i += 4) { const v = rnd() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  gx.putImageData(img, 0, 0);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 0.055; ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = ctx.createPattern(gc, "repeat"); ctx.fillRect(0, 0, W * dpr, H * dpr); ctx.restore();

  // 10. 70mm letterbox
  if (o.letterbox) { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, o.letterbox); ctx.fillRect(0, H - o.letterbox, W, o.letterbox); }
}
