/**
 * The six module pictures: body curve, coach panels, strength bars, macro ring, AI network, heartbeat.
 * Same compositions as the first version of the site, relit to match the rooms.
 */
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
const out = (x) => 1 - Math.pow(1 - clamp(x), 3), CREAM = "#fffbf5", SUN = "#ffc27a", CORAL = "#f0663c", LIME = "#dbe38c", SKY = "#a9bff0";
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const rgba = (hex, a) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join()},${a})`;
const WALL = { metrics: ["#1a6a6d", "#08333c"], dashboard: ["#4668bd", "#1d3576"], training: ["#a8401f", "#571b0f"], nutrition: ["#5f7340", "#28381f"], ai: ["#33529f", "#101f4c"], vitality: ["#8a3024", "#360f0d"] };

let grain;
const plaster = () => { if (grain) return grain; grain = document.createElement("canvas"); grain.width = grain.height = 160; const x = grain.getContext("2d"), d = x.createImageData(160, 160); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 11; } x.putImageData(d, 0, 0); return grain; };

/* painted wall with one arched window of sunlight crossing it */
function paintWall(x, w, h, type) {
  const [a, b] = WALL[type], g = x.createRadialGradient(w * 0.24, h * 0.05, 0, w * 0.4, h * 0.45, Math.hypot(w, h) * 0.8); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = x.createPattern(plaster(), "repeat"); x.fillRect(0, 0, w, h);
}
function sunbeam(x, w, h, t, m) {
  x.save(); x.translate(w * (0.30 + 0.05 * sin(t * 0.12) + m[0] * 0.05), h * 1.02); x.transform(1, 0, -0.52, 1, 0, 0);
  const s = h * 0.40, H = h * 0.98; for (const [ox, k] of [[0, 1], [s * 1.35, 0.62]]) { const q = x.createLinearGradient(0, -H, 0, 0); q.addColorStop(0, rgba("#ffe2b0", 0.20 * k)); q.addColorStop(1, rgba("#ffe2b0", 0.05 * k)); x.fillStyle = q; x.beginPath(); x.moveTo(ox, 0); x.lineTo(ox, -H + s / 2); x.arc(ox + s / 2, -H + s / 2, s / 2, Math.PI, 0); x.lineTo(ox + s, 0); x.fill(); }
  x.restore();
}
const door = (x, X, Y, W, H, r = W / 2) => { r = Math.min(r, W / 2, H); x.beginPath(); x.moveTo(X, Y + H); x.lineTo(X, Y + r); x.arc(X + r, Y + r, r, Math.PI, -Math.PI / 2); x.lineTo(X + W - r, Y); x.arc(X + W - r, Y + r, r, -Math.PI / 2, 0); x.lineTo(X + W, Y + H); x.closePath(); };
const bar = (x, X, Y, W, H, c) => { x.fillStyle = c; x.beginPath(); x.roundRect(X, Y, W, H, H / 2); x.fill(); };

const DRAW = {
  metrics(x, w, h, t, k) {
    x.strokeStyle = rgba(CREAM, 0.13); x.lineWidth = 1; for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(0, h / 5 * i); x.lineTo(w, h / 5 * i); x.stroke(); }
    const y = (f) => h * 0.78 - f * h * 0.45 + sin(t * 1.1 + f * 13.2) * h * 0.05, X = (f) => w * (0.06 + 0.88 * f), end = out(k), N = 90;
    const line = (dx, dy) => { x.beginPath(); for (let i = 0; i <= N; i++) { const f = i / N * end; i ? x.lineTo(X(f) + dx, y(f) + dy) : x.moveTo(X(f) + dx, y(f) + dy); } };
    line(0, 0); x.lineTo(X(end), h); x.lineTo(X(0), h); x.closePath(); const g = x.createLinearGradient(0, h * 0.25, 0, h); g.addColorStop(0, rgba(SUN, 0.34)); g.addColorStop(1, rgba(SUN, 0)); x.fillStyle = g; x.fill();
    x.lineCap = x.lineJoin = "round"; x.lineWidth = Math.max(4, w * 0.0095); line(w * 0.008, h * 0.028); x.strokeStyle = "rgba(2,20,26,.34)"; x.stroke(); line(0, 0); x.strokeStyle = CREAM; x.stroke();
    const f = Math.min(end, 0.773 + sin(t * 0.5) * 0.03), px = X(f), py = y(f), r = w * 0.021, s = x.createRadialGradient(px, py, 0, px, py, r * 6.5); s.addColorStop(0, rgba(SUN, 0.75)); s.addColorStop(1, rgba(SUN, 0)); x.fillStyle = s; x.fillRect(px - r * 7, py - r * 7, r * 14, r * 14); x.fillStyle = SUN; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill();
  },
  dashboard(x, w, h, t, k) {
    for (const i of [0, 2, 1]) {
      const e = out(k * 1.6 - i * 0.22), W = w * 0.225, H = h * 0.55, X = w * (0.12 + i * 0.27) - (i === 1 ? w * 0.004 : 0), Y = h * (0.27 + sin(t * 0.9 + i) * 0.03) + (1 - e) * h * 0.8, mid = i === 1, r = w * 0.045;
      x.fillStyle = "rgba(8,18,52,.30)"; door(x, X + w * 0.018, Y + h * 0.045, W, H, r); x.fill(); x.fillStyle = mid ? CREAM : "#6d8bd3"; door(x, X, Y, W, H, r); x.fill();
      const p = w * 0.028, ink = mid ? "#30282022" : "#fffbf544"; bar(x, X + p, Y + h * 0.10, W * 0.62, h * 0.055, mid ? CORAL : "#fffbf5aa"); bar(x, X + p, Y + h * 0.215, W * 0.74, h * 0.034, ink); bar(x, X + p, Y + h * 0.29, W * 0.5, h * 0.034, ink);
      const q = clamp(0.62 + 0.2 * sin(t * 0.5 + i * 2)); bar(x, X + p, Y + H - h * 0.09, W - p * 2, h * 0.03, ink); bar(x, X + p, Y + H - h * 0.09, (W - p * 2) * q * e, h * 0.03, mid ? SUN : CREAM);
    }
  },
  training(x, w, h, t, k) {
    const n = 10, bw = w * 0.72 / n, base = h * 0.80;
    for (const sh of [1, 0]) for (let i = 0; i < n; i++) {
      const e = out(k * 1.9 - i * 0.09), H = h * (0.28 + (sin(t * 1.25 + i * 0.6) * 0.5 + 0.5) * 0.46) * e, X = w * 0.13 + i * bw, W = bw * 0.7; if (H < 2) continue;
      if (sh) { x.fillStyle = "rgba(40,8,2,.26)"; x.beginPath(); x.moveTo(X, base); x.lineTo(X + H * 0.24, base - H * 0.9); x.lineTo(X + H * 0.24 + W, base - H * 0.9); x.lineTo(X + W, base); x.fill(); continue; }
      if (i % 2) x.fillStyle = "#cf7f64"; else { const g = x.createLinearGradient(0, base - H, 0, base); g.addColorStop(0, "#ffe3b3"); g.addColorStop(1, "#ff9b52"); x.fillStyle = g; } door(x, X, base - H, W, H); x.fill();
    }
    x.fillStyle = rgba(CREAM, 0.3); x.fillRect(w * 0.1, base, w * 0.8, 1.5);
  },
  nutrition(x, w, h, t, k) {
    const cx = w * 0.5, cy = h * 0.54, r = Math.min(w, h) * 0.29, T = t * 0.22 - 0.6, e = out(k * 1.1); x.lineCap = "butt";
    for (const [ox, oy, sh] of [[w * 0.018, h * 0.045, 1], [0, 0, 0]]) for (const [a, b, c] of [[0, 2.3, LIME], [2.45, 4.3, SKY], [4.45, 6.1, CORAL]]) {
      const B = a + (b - a) * e; x.lineWidth = r * 0.3; x.strokeStyle = sh ? "rgba(12,22,8,.30)" : c; x.beginPath(); x.arc(cx + ox, cy + oy, r, a + T, B + T); x.stroke();
      if (!sh) { x.lineWidth = r * 0.025; x.strokeStyle = "rgba(255,255,255,.4)"; x.beginPath(); x.arc(cx, cy, r * 1.137, a + T, B + T); x.stroke(); }
    }
    for (let i = 0; i < 5; i++) { const a = -t * 0.3 + i * TAU / 5, R = r * (1.55 + 0.07 * sin(t + i * 2)); x.fillStyle = rgba([LIME, CREAM, SKY, CREAM, CORAL][i], 0.9 * e); x.beginPath(); x.arc(cx + cos(a) * R, cy + sin(a) * R * 0.94, r * (0.035 + 0.012 * (i % 3)), 0, TAU); x.fill(); }
  },
  ai(x, w, h, t, k) {
    const P = Array.from({ length: 12 }, (_, i) => [w * (0.14 + (i % 4) * 0.24) + sin(t * 0.8 + i) * w * 0.022, h * (0.26 + Math.floor(i / 4) * 0.25) + cos(t * 0.9 + i) * h * 0.035]); let n = 0;
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) {
      const [a, b] = P[i], [c, d] = P[j], L = Math.hypot(a - c, b - d); if (L > w * 0.34) continue; n++; const e = out(k * 2 - (i + j) * 0.055); if (e <= 0) continue;
      x.strokeStyle = rgba(SKY, 0.36); x.lineWidth = 1.5; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (c - a) * e, b + (d - b) * e); x.stroke();
      if (n % 4 === 0 && k >= 1) { const q = (t * 0.32 + n * 0.137) % 1, o = sin(q * Math.PI); x.fillStyle = rgba(SUN, o); x.beginPath(); x.arc(a + (c - a) * q, b + (d - b) * q, w * 0.0052, 0, TAU); x.fill(); }
    }
    P.forEach(([a, b], i) => { const e = out(k * 2 - i * 0.08), hot = i % 3 === 0, r = w * (hot ? 0.0165 : 0.0125) * e * (hot ? 1 + 0.1 * sin(t * 2 + i) : 1); if (hot) { const g = x.createRadialGradient(a, b, 0, a, b, r * 5); g.addColorStop(0, rgba(SUN, 0.5)); g.addColorStop(1, rgba(SUN, 0)); x.fillStyle = g; x.beginPath(); x.arc(a, b, r * 5, 0, TAU); x.fill(); } x.fillStyle = hot ? SUN : "#dfe8ff"; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); });
  },
  vitality(x, w, h, t, k) {
    const head = (t * 0.2) % 1, y = (f) => { const c = Math.abs(f - head); let a = sin(f * 24 + t * 2) * h * 0.02; if (c < 0.08) a += sin(c / 0.08 * Math.PI * 3) * h * 0.22; return h * 0.56 - a * out(k); };
    const path = (dx, dy) => { x.beginPath(); for (let X = 0; X <= w + 3; X += 2) X ? x.lineTo(X + dx, y(X / w) + dy) : x.moveTo(dx, y(0) + dy); };
    const g = x.createRadialGradient(head * w, h * 0.56, 0, head * w, h * 0.56, w * 0.3); g.addColorStop(0, rgba("#ff7a4c", 0.42)); g.addColorStop(1, rgba("#ff7a4c", 0)); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.lineJoin = "round"; x.lineWidth = Math.max(3.5, w * 0.0082); path(w * 0.008, h * 0.03); x.strokeStyle = "rgba(28,4,2,.36)"; x.stroke();
    const s = x.createLinearGradient(0, 0, w, 0); for (const [o, c] of [[-0.24, "#e2623f"], [0, "#ffe0b8"], [0.24, "#e2623f"]]) s.addColorStop(clamp(head + o), c); x.strokeStyle = s; path(0, 0); x.stroke();
  },
};

export function mountVisual(canvas, type) {
  const x = canvas.getContext("2d"); const back = document.createElement("canvas"); let W = 0, H = 0, D = 1, seen = 0, vis = false, covered = false, raf = 0, m = [0, 0], target = [0, 0];
  const paint = (now) => { if (!W) return; if (vis && !seen) seen = now; m = m.map((v, i) => v + (target[i] - v) * 0.06); const t = still ? 2.4 : now / 1000, k = still ? 1 : seen ? (now - seen) / 1500 : 0; x.setTransform(D, 0, 0, D, 0, 0); x.drawImage(back, 0, 0, W, H); sunbeam(x, W, H, t, m); DRAW[type](x, W, H, t, Math.min(k, 1.0001)); };
  const loop = (now) => { if (!canvas.isConnected) return stop(); paint(now); raf = vis && !covered && !still ? requestAnimationFrame(loop) : 0; };
  const ro = new ResizeObserver(() => { const r = canvas.getBoundingClientRect(); W = canvas.clientWidth; H = canvas.clientHeight; D = Math.min(devicePixelRatio || 1, 1.75); if (!r.width) return; canvas.width = back.width = W * D; canvas.height = back.height = H * D; { const b = back.getContext("2d"); b.setTransform(D, 0, 0, D, 0, 0); paintWall(b, W, H, type); } paint(performance.now()); }), io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !raf) raf = requestAnimationFrame(loop); }, { threshold: 0.12 });
  const stop = () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); }; ro.observe(canvas); io.observe(canvas);
  return { aim: (a, b) => { target = [a, b]; }, stop, cover: (on) => { if (on === covered) return; covered = on; if (!on && vis && !raf) raf = requestAnimationFrame(loop); } };
}
