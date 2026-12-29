/** The six objects. Each returns { group, update(t, a, ctx) } where a runs 0 to 1 across the stop. */
import * as THREE from "three";
import { meshSDF, smin, smax, len2, len3, roundBox, roundRect, roundCone, capsule } from "./sdfmesh.js";

const { PI, sin, cos, min, max, abs, floor } = Math;
export const clamp = (x, a = 0, b = 1) => min(max(x, a), b);
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
export const FONT = "Archivo";
export const INK = "#302820", CREAM = "#fffbf5", GOLD = "#e5c28a", CORAL = "#e2532f";

/* ---------- helpers ---------- */
function rr(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -PI / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, PI / 2, PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, PI, PI * 1.5, false);
  return s;
}
const slab = (shape, depth, bevel, seg = 4) => { const g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: 24 }); g.translate(0, 0, -depth / 2 + bevel); return g; };
/* lathe whose flat faces stay flat: every corner gets a tiny rounded bevel */
function turned(points, seg = 96, bevel = 0.012) {
  const out = [], n = points.length;
  points.forEach((p, i) => {
    if (i === 0 || i === n - 1) return out.push(new THREE.Vector2(...p));
    const a = points[i - 1], b = points[i + 1], la = len2(a[0] - p[0], a[1] - p[1]), lb = len2(b[0] - p[0], b[1] - p[1]), r = min(p[2] ?? bevel, la * 0.45, lb * 0.45);
    const A = [p[0] + (a[0] - p[0]) / la * r, p[1] + (a[1] - p[1]) / la * r], B = [p[0] + (b[0] - p[0]) / lb * r, p[1] + (b[1] - p[1]) / lb * r];
    out.push(new THREE.Vector2(mix(A[0], a[0], 0.04), mix(A[1], a[1], 0.04)));
    for (let k = 0; k <= 4; k++) { const t = k / 4, u = 1 - t; out.push(new THREE.Vector2(u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1])); }
    out.push(new THREE.Vector2(mix(B[0], b[0], 0.04), mix(B[1], b[1], 0.04)));
  });
  return new THREE.LatheGeometry(out, seg);
}
export function canvasTex(w, h, draw, mip = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d");
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = mip; if (!mip) t.minFilter = THREE.LinearFilter;
  const redraw = (...a) => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); draw(x, w, h, ...a); t.needsUpdate = true; };
  redraw(); return { t, redraw };
}
export const font = (x, wt, px, stretch = "normal") => { x.font = `${wt} ${px}px ${FONT}, Arial, sans-serif`; try { x.fontStretch = stretch; } catch {} };
const cast = (o) => { o.traverse((m) => { if (m.isMesh && !m.userData.noShadow) m.layers.enable(1); }); return o; };
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
const box2 = (x, X, Y, W, H, R, f) => { x.beginPath(); x.roundRect(X, Y, W, H, R); if (f) { x.fillStyle = f; x.fill(); } };

/* ================= 07:30  smart scale ================= */
export function scale(room) {
  const g = new THREE.Group();
  const glass = room.phys({ color: "#e9dfd2", roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.12 });
  const steel = room.phys({ color: "#cfc6ba", metalness: 1, roughness: 0.28 });
  const dark = room.phys({ color: "#191512", roughness: 0.5, metalness: 0.2 });
  const top = mesh(slab(rr(1.9, 1.9, 0.36), 0.075, 0.018, 5), glass); top.rotation.x = -PI / 2; top.position.y = 0.165;
  const under = mesh(slab(rr(1.62, 1.62, 0.3), 0.1, 0.03, 4), dark); under.rotation.x = -PI / 2; under.position.y = 0.085;
  g.add(top, under);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mesh(turned([[0, 0.05], [0.12, 0.05], [0.12, 0], [0, 0]], 40), dark, sx * 0.62, 0, sz * 0.62));
  /* two electrode arcs, set flush */
  const arc = (dir) => { const s = new THREE.Shape(), R = 1.05, w = 0.055, A = 0.62; s.absarc(0, 0, R, -A, A, false); s.absarc(0, 0, R - w, A, -A, true); s.closePath(); const m = mesh(slab(s, 0.008, 0.002, 1), steel); m.rotation.set(-PI / 2, 0, dir > 0 ? 0 : PI); m.position.set(dir * -0.36, 0.2045, 0.06); return m; };
  g.add(arc(1), arc(-1));
  /* round display under the glass */
  const S = 512, disp = canvasTex(S, S, (x, w, h, v = 68.4, p = 1, lab = "kg") => {
    x.fillStyle = "#100d0b"; x.beginPath(); x.arc(256, 256, 255, 0, 7); x.fill();
    x.lineCap = "round"; x.lineWidth = 9; x.strokeStyle = "rgba(255,251,245,.14)"; x.beginPath(); x.arc(256, 256, 214, 0, 7); x.stroke();
    x.strokeStyle = "#ffb074"; x.beginPath(); x.arc(256, 256, 214, -PI / 2, -PI / 2 + PI * 2 * (0.02 + 0.74 * p)); x.stroke();
    x.fillStyle = CREAM; x.textAlign = "center"; font(x, 600, 152); x.fillText(v.toFixed(1), 256, 300);
    font(x, 500, 40); x.fillStyle = "rgba(255,251,245,.6)"; x.fillText(lab, 256, 362);
    x.fillStyle = "#ffb074"; for (let i = 0; i < 7; i++) { const hh = 12 + 26 * (1 - i / 7) * (0.4 + 0.6 * p); box2(x, 196 + i * 18, 160 - hh, 9, hh, 4, i === 6 ? "#ffb074" : "rgba(255,251,245,.35)"); }
  });
  const dm = room.phys({ color: "#000", emissive: "#fff", emissiveMap: disp.t, emissiveIntensity: 0.95, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 });
  const d = mesh(new THREE.CircleGeometry(0.4, 72), dm); d.rotation.x = -PI / 2; d.position.set(0, 0.2035, -0.36); g.add(d);
  g.add((() => { const r = mesh(new THREE.TorusGeometry(0.402, 0.006, 10, 90), steel); r.rotation.x = PI / 2; r.position.set(0, 0.2035, -0.36); return r; })());
  cast(g);
  let last = -1;
  return { group: g, update(t, a) {
    const p = ss(0.02, 0.6, a), q = floor(p * 40); if (q !== last) { last = q; disp.redraw(mix(74.9, 68.4, q / 40), q / 40); }
  } };
}

/* ================= 09:10  coaching tablet ================= */
export function tablet(room, getCopy) {
  const g = new THREE.Group(), W = 1.98, H = 2.72, D = 0.085;
  const alu = room.phys({ color: "#cfc4b3", metalness: 1, roughness: 0.32 });
  const black = room.phys({ color: "#0d0b0a", roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 });
  g.add(mesh(slab(rr(W, H, 0.17), D, 0.026, 6), alu));
  g.add(mesh(new THREE.ShapeGeometry(rr(W - 0.045, H - 0.045, 0.15), 24), black, 0, 0, D / 2 + 0.0015));
  g.add(mesh(slab(rr(0.03, 0.26, 0.013), 0.03, 0.005, 2), alu, W / 2 + 0.004, 0.86, 0)); g.children.at(-1).rotation.y = PI / 2;
  const SW = W - 0.17, SH = H - 0.17, K = 640; /* px per unit */
  const layers = [], C = () => getCopy();
  const shadowTex = canvasTex(256, 256, (x) => { x.filter = "blur(22px)"; box2(x, 54, 54, 148, 148, 26, "rgba(30,20,12,.85)"); }).t;
  const layer = (x, y, w, h, r, lift, draw) => {
    const tx = canvasTex(Math.round(w * K), Math.round(h * K), (c, cw, ch) => { c.save(); box2(c, 0, 0, cw, ch, r * K); c.clip(); draw(c, cw, ch, C()); c.restore(); });
    const m = new THREE.MeshBasicMaterial({ map: tx.t, transparent: true, toneMapped: false, depthWrite: false });
    const o = mesh(new THREE.PlaneGeometry(w, h), m, x, y, 0); o.renderOrder = 2 + layers.length * 2; g.add(o); o.userData.noShadow = !lift;
    let sh = null;
    if (lift) { sh = mesh(new THREE.PlaneGeometry(w * 1.75, h * 1.75), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0 }), x, y, 0); sh.userData.noShadow = true; sh.renderOrder = o.renderOrder - 1; g.add(sh); }
    layers.push({ o, sh, x, y, lift, tx }); return o;
  };
  const T = (c, s, x, y, wt, px, col, al = "left", st) => { font(c, wt, px, st); c.fillStyle = col; c.textAlign = al; c.fillText(s, x, y); };
  /* base screen */
  layer(0, 0, SW, SH, 0.085, 0, (c, w, h, t) => {
    c.fillStyle = "#f6efe4"; c.fillRect(0, 0, w, h);
    T(c, "hatipikal", 64, 98, 800, 42, INK); T(c, "09:10", w - 64, 96, 600, 32, INK, "right");
    T(c, t.today, 64, 232, 700, 88, INK);
    ["#e2532f", "#d9cdbb", "#d9cdbb", "#d9cdbb"].forEach((k, i) => { box2(c, 64 + i * ((w - 128 + 14) / 4), h - 98, (w - 128) / 4 - 10, 8, 4, k); });
    t.tabs.forEach((s, i) => T(c, s, 64 + i * ((w - 128 + 14) / 4), h - 48, 600, 26, i ? "#8a7d6d" : INK));
  });
  const pad = 0.1, cw = SW - pad * 2;
  /* session */
  layer(0, 0.43, cw, 0.76, 0.07, 1.0, (c, w, h, t) => {
    c.fillStyle = "#c9512c"; c.fillRect(0, 0, w, h);
    c.save(); c.translate(w - 190, h / 2 + 10); c.strokeStyle = "rgba(255,251,245,.25)"; c.lineWidth = 26; c.beginPath(); c.arc(0, 0, 124, 0, 7); c.stroke(); c.strokeStyle = CREAM; c.lineCap = "round"; c.beginPath(); c.arc(0, 0, 124, -PI / 2, PI * 0.62); c.stroke(); T(c, "4/7", 0, 22, 700, 62, CREAM, "center"); c.restore();
    T(c, "18:00", 48, 84, 600, 34, "rgba(255,251,245,.78)"); T(c, t.session, 48, 164, 700, 66, CREAM); t.moves.forEach((s, i) => T(c, s, 48, 268 + i * 56, 500, 36, "rgba(255,251,245,.88)"));
  });
  /* lunch */
  layer(-cw / 4 - 0.02, -0.43, cw / 2 - 0.04, 0.84, 0.07, 1.7, (c, w, h, t) => {
    c.fillStyle = "#a9b56b"; c.fillRect(0, 0, w, h); T(c, "12:45", 40, 78, 600, 32, "rgba(48,40,32,.7)"); T(c, t.lunch[0], 40, 150, 700, 50, INK); T(c, t.lunch[1], 40, 204, 700, 50, INK);
    [[0.42, "#5e6b2c"], [0.33, "#f6efe4"], [0.25, "#c9512c"]].reduce((x0, [f, col]) => { box2(c, x0, h - 178, (w - 80) * f - 8, 60, 14, col); return x0 + (w - 80) * f; }, 40);
    t.macros.forEach((s, i) => T(c, s, 40 + [0, 0.42, 0.75][i] * (w - 80), h - 66, 600, 24, INK));
  });
  /* progress */
  layer(cw / 4 + 0.02, -0.255, cw / 2 - 0.04, 0.49, 0.07, 2.3, (c, w, h, t) => {
    c.fillStyle = CREAM; c.fillRect(0, 0, w, h); T(c, t.progress, 40, 74, 600, 32, INK);
    const y = [150, 158, 138, 144, 176, 188, 210, 226]; c.beginPath(); y.forEach((v, i) => { const X = 40 + i * (w - 80) / 7; i ? c.lineTo(X, v) : c.moveTo(X, v); }); c.lineWidth = 9; c.lineJoin = c.lineCap = "round"; c.strokeStyle = CORAL; c.stroke();
    c.beginPath(); c.arc(w - 40, 226, 16, 0, 7); c.fillStyle = CORAL; c.fill();
  });
  /* coach note */
  layer(cw / 4 + 0.02, -0.69, cw / 2 - 0.04, 0.32, 0.07, 3.0, (c, w, h, t) => {
    c.fillStyle = INK; c.fillRect(0, 0, w, h); c.beginPath(); c.arc(74, 102, 36, 0, 7); c.fillStyle = GOLD; c.fill(); T(c, t.coachInitial, 74, 116, 700, 38, INK, "center");
    t.note.forEach((s, i) => T(c, s, 130, 86 + i * 44, 500, 32, CREAM));
  });
  cast(g);
  const front = D / 2 + 0.004;
  return { group: g, redraw() { layers.forEach((l) => l.tx.redraw()); }, update(t, a, ctx) {
    const e = ss(0.12, 0.62, a) * (1 - ss(0.94, 1.15, a) * 0.6);
    layers.forEach((l, i) => {
      const k = l.lift * e, fl = sin(t * 0.9 + i * 1.3) * 0.012 * e * l.lift;
      l.o.position.set(l.x * (1 + 0.2 * e), l.y * (1 + 0.13 * e) - (i === 1 ? 0.1 * e : 0) + fl, front + i * 0.0016 + k * 0.33);
      if (l.sh) { l.sh.position.set(l.x * (1 + 0.12 * e) - k * 0.03, l.y * (1 + 0.08 * e) - k * 0.05, front + 0.001 + i * 0.0014); l.sh.material.opacity = 0.42 * min(1, k); }
    });
    g.rotation.y = mix(-0.62, -0.4, ss(-0.4, 0.7, a)) + ctx.mx * 0.07; g.rotation.x = -0.03 - ctx.my * 0.04;
  } };
}

/* ================= 12:45  avocado ================= */
export function avocado(room) {
  const g = new THREE.Group(), r1 = 0.8, r2 = 0.4, H = 0.86;
  const b = (r1 - r2) / H, al = Math.sqrt(1 - b * b), pts = [];
  const a0 = -PI / 2, a1 = Math.asin(b);
  for (let i = 0; i <= 40; i++) { const a = mix(a0, a1, i / 40); pts.push(new THREE.Vector2(max(cos(a) * r1, 0.0001), sin(a) * r1)); }
  for (let i = 1; i <= 12; i++) { const t = i / 12, A = [cos(a1) * r1, sin(a1) * r1], B = [cos(a1) * r2, H + sin(a1) * r2]; pts.push(new THREE.Vector2(mix(A[0], B[0], t), mix(A[1], B[1], t))); }
  for (let i = 1; i <= 26; i++) { const a = mix(a1, PI / 2, i / 26); pts.push(new THREE.Vector2(max(cos(a) * r2, 0.0001), H + sin(a) * r2)); }
  const skinTint = { key: "skin", color: `float sk = noised(vOp.xy * 5. + vOp.z * 4.).x; float sk2 = noised(vOp.zy * 13. + vOp.x * 9.).x;
      diffuseColor.rgb = mix(vec3(.018,.034,.012), vec3(.075,.125,.030), sk * .8); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17,.20,.055), smoothstep(.72,.95, sk2) * .55);`, rough: `roughnessFactor = mix(.34, .56, sk);` };
  const skin = room.phys({ color: "#2c3f1a", roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, bump: 0.2, bumpF: 17, tint: skinTint, side: THREE.DoubleSide });
  const pitY = -0.02, pr = 0.4;
  const fleshTint = { key: "flesh", head: `float rc(vec2 p){ p.x = abs(p.x); float r1 = ${r1.toFixed(3)}, r2 = ${r2.toFixed(3)}, h = ${H.toFixed(3)}; float b = (r1 - r2) / h, a = sqrt(1. - b * b), k = dot(p, vec2(-b, a));
        if (k < 0.) return length(p) - r1; if (k > a * h) return length(p - vec2(0., h)) - r2; return dot(p, vec2(a, b)) - r1; }`,
    color: `float e = -rc(vOp.xy), pd = length(vOp.xy - vec2(0., ${pitY.toFixed(3)})) - ${pr.toFixed(3)};
      float an = atan(vOp.y - .1, vOp.x), nz = noised(vec2(an * 16., e * 5.)).x, nz2 = noised(vOp.xy * 7.).x;
      vec3 rim = vec3(.10,.17,.03), green = vec3(.36,.52,.09), lime = vec3(.66,.72,.22), butter = vec3(.90,.80,.38);
      vec3 fc = mix(rim, green, smoothstep(.004, .05, e)); fc = mix(fc, lime, smoothstep(.05, .15 + nz * .05, e)); fc = mix(fc, butter, smoothstep(.13, .34 + nz * .07, e));
      fc *= .97 + nz * .05 + nz2 * .04; fc = mix(fc, vec3(.78,.60,.25), smoothstep(.045, 0., pd) * .55); diffuseColor.rgb = fc;` };
  const flesh = room.phys({ color: "#fff", roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.3, bump: 0.035, bumpF: 6, tint: fleshTint, side: THREE.DoubleSide });
  const cavMat = room.phys({ color: "#cda94e", roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25, bump: 0.05, bumpF: 9, side: THREE.DoubleSide });
  const pit = room.phys({ color: "#5d3116", roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.22, bump: 0.09, bumpF: 5, tint: { key: "pit", color: `float w1 = noised(vec2(atan(vOp.z, vOp.x) * 3.2 + noised(vOp.xy * 6.).x * 1.6, vOp.y * 4.5)).x * .7 + noised(vOp.zy * 22.).x * .3; diffuseColor.rgb = mix(vec3(.13,.045,.016), vec3(.36,.16,.058), w1);` } });
  const half = (side) => {
    const h = new THREE.Group();
    const lg = new THREE.LatheGeometry(pts, 72, side > 0 ? -PI / 2 : PI / 2, PI); /* half towards +z or -z */
    h.add(mesh(lg, skin));
    const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y)); for (let i = pts.length - 1; i >= 0; i--) s.lineTo(-pts[i].x, pts[i].y);
    const hole = new THREE.Path(); hole.absarc(0, pitY, pr, 0, PI * 2, true); s.holes = [hole];
    const cap = new THREE.ShapeGeometry(s, 64); if (side > 0) { cap.scale(-1, 1, 1); cap.rotateY(PI); cap.scale(1, 1, 1); }
    h.add(mesh(cap, flesh));
    const cv = new THREE.SphereGeometry(pr, 56, 28, 0, PI, 0, PI); if (side < 0) cv.rotateY(PI); cv.scale(1, 1, 0.94); /* hollow left by the stone */
    h.add(mesh(cv, cavMat, 0, pitY, 0));
    return h;
  };
  const back = half(-1), front = half(1);
  const pg = new THREE.SphereGeometry(pr * 0.965, 72, 48); { const p = pg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / pr; p.setY(i, p.getY(i) * (1 + 0.05 * y)); p.setX(i, p.getX(i) * (1 - 0.04 * y)); p.setZ(i, p.getZ(i) * (1 - 0.04 * y)); } pg.computeVertexNormals(); }
  const stone = mesh(pg, pit, 0, pitY, 0);
  g.add(back, front, stone);
  const stem = mesh(turned([[0, 0.05], [0.045, 0.05], [0.055, 0], [0, 0]], 20, 0.01), pit, 0, H + r2 - 0.012, 0); back.add(stem);
  cast(g);
  return { group: g, update(t, a, ctx) {
    const o = ss(0.0, 0.5, a), l = ss(0.42, 0.85, a);
    const fl = sin(t * 0.8) * 0.03;
    /* the front half swings away like a door, the stone lifts free */
    front.position.set(mix(0, 0.98, o), mix(0, -0.18, o), mix(0, 0.42, o)); front.rotation.set(0, mix(0, PI * 0.86, o), mix(0, -0.3, o));
    back.position.set(mix(0, -0.72, o), 0.05 * o, 0); back.rotation.set(mix(0, -0.16, o), mix(0, 0.2, o), mix(0, 0.13, o));
    stone.position.set(mix(0, -0.72, o) + 0.30 * l, pitY + 0.05 * o + 0.42 * l, 0.02 + 0.10 * o + 0.86 * l); stone.rotation.set(l * 0.9 + t * 0.12 * l, l * 1.4 + t * 0.16 * l, 0.12 * o);
    g.position.y = g.userData.y + fl; g.rotation.y = mix(0.55, 0.0, o) + ctx.mx * 0.16 + sin(t * 0.35) * 0.04; g.rotation.z = mix(-0.16, 0, o);
  } };
}

/* ================= 18:00  dumbbell and kettlebell ================= */
export function weights(room) {
  const g = new THREE.Group();
  const knurl = canvasTex(256, 256, (x) => { x.fillStyle = "#777"; x.fillRect(0, 0, 256, 256); x.lineWidth = 5; for (let i = -16; i < 32; i++) { x.strokeStyle = "#1c1c1c"; x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16 + 256, 256); x.stroke(); x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16 - 256, 256); x.stroke(); } }).t;
  knurl.wrapS = knurl.wrapT = THREE.RepeatWrapping; knurl.repeat.set(5, 9); knurl.colorSpace = THREE.NoColorSpace;
  const chrome = room.phys({ color: "#e9e2d8", metalness: 1, roughness: 0.13 });
  const grip = room.phys({ color: "#d8d0c5", metalness: 1, roughness: 0.3, bumpMap: knurl, bumpScale: 2.2 });
  const rubber = room.phys({ color: "#37302b", roughness: 0.52, bump: 0.035, bumpF: 60 });
  const band = room.phys({ color: "#d2431f", roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const db = new THREE.Group();
  const X = (o) => { o.rotation.z = -PI / 2; return o; };
  db.add(X(mesh(turned([[0, -1.62], [0.07, -1.62], [0.07, 1.62], [0, 1.62]], 40), chrome)));
  db.add(X(mesh(turned([[0.07, -0.46], [0.098, -0.44, 0.02], [0.108, 0, 0.3], [0.098, 0.44, 0.02], [0.07, 0.46]], 48), grip)));
  const face = (r, kg) => canvasTex(1024, 1024, (x) => {
    x.translate(512, 512); x.fillStyle = "#e9ddc9"; x.textAlign = "center"; x.textBaseline = "middle";
    const around = (s, rad, a0, px, step, wt = 700) => { font(x, wt, px); [...s].forEach((ch, i) => { x.save(); x.rotate(a0 + (i - (s.length - 1) / 2) * step); x.translate(0, -rad); x.fillText(ch, 0, 0); x.restore(); }); };
    around("hatipikal", 372, 0, 104, 0.158, 800); x.save(); x.rotate(PI); around(kg, 372, 0, 104, 0.16, 700); x.restore();
  }).t;
  const plates = [];
  const plate = (r, w, kg, col) => {
    const h = w / 2, p = new THREE.Group();
    p.add(mesh(turned([[0.075, -h * 0.75], [r * 0.3, -h * 0.75], [r * 0.34, -h * 0.5], [r * 0.80, -h * 0.5], [r * 0.85, -h, 0.02], [r, -h, 0.035], [r, h, 0.035], [r * 0.85, h, 0.02], [r * 0.80, h * 0.5], [r * 0.34, h * 0.5], [r * 0.3, h * 0.75], [0.075, h * 0.75]], 120), rubber));
    p.add(mesh(turned([[r * 0.862, h * 0.9], [r * 0.862, h + 0.004, 0.002], [r * 0.90, h + 0.004, 0.002], [r * 0.90, h * 0.9]], 120), col));
    const m = new THREE.MeshPhysicalMaterial({ map: face(r, kg), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
    const f = mesh(new THREE.CircleGeometry(r * 0.79, 80), m, 0, h * 0.5 + 0.003, 0); f.rotation.x = -PI / 2; f.userData.noShadow = true; p.add(f);
    p.add(mesh(turned([[0.072, h * 0.7], [0.072, h * 0.86], [0.15, h * 0.86], [0.15, h * 0.7]], 48, 0.006), chrome));
    return p;
  };
  const spec = [[0.74, 0.2, "10 kg", band], [0.6, 0.15, "5 kg", band], [0.46, 0.12, "2.5 kg", band]];
  for (const s of [-1, 1]) {
    let x = 0.5; db.add(X(mesh(turned([[0.07, -0.04], [0.17, -0.04], [0.17, 0.04], [0.07, 0.04]], 48), chrome, s * x, 0, 0))); x += 0.05;
    spec.forEach(([r, w, kg, c], i) => { const p = plate(r, w, kg, c); p.rotation.z = -s * PI / 2; x += w / 2; p.position.x = s * x; plates.push({ p, s, x, i }); x += w / 2 + 0.006; db.add(p); });
    const nut = new THREE.Group(); nut.add(mesh(turned([[0.072, 0], [0.2, 0, 0.02], [0.2, 0.09, 0.02], [0.13, 0.12, 0.01], [0.13, 0.19, 0.012], [0.072, 0.19]], 48), chrome));
    for (let k = 0; k < 6; k++) { const n = mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.088, 16), chrome, cos(k * PI / 3) * 0.2, 0.045, sin(k * PI / 3) * 0.2); nut.add(n); }
    nut.rotation.z = -s * PI / 2; nut.position.x = s * (x + 0.005); plates.push({ p: nut, s, x: x + 0.005, i: 3, nut: true }); db.add(nut);
  }
  g.add(db);
  /* kettlebell, one casting */
  const kf = (x, y, z) => {
    const bell = smax(len3(x, y - 0.55, z) - 0.55, 0.05 - y, 0.05), hy = y - 1.13, le = 0.1, qy = max(abs(hy) - le, 0);
    const splay = x * (1 + 0.12 * clamp(hy + 0.2, -0.4, 0.4));
    return smin(bell, len2(len2(splay, qy) - 0.31, z) - 0.082, 0.17);
  };
  const iron = room.phys({ color: "#3c3430", roughness: 0.56, metalness: 0.25, bump: 0.12, bumpF: 34, vao: true });
  const kb = new THREE.Group(); kb.add(mesh(meshSDF(kf, [-0.62, -0.06, -0.62], [0.62, 1.62, 0.62], 66), iron));
  for (const s of [-1, 1]) { const m = mesh(new THREE.TorusGeometry(0.0885, 0.02, 14, 44), band, s * 0.297, 1.09, 0); m.rotation.x = PI / 2; m.rotation.y = s * 0.04; m.scale.set(1, 1, 1.5); kb.add(m); }
  const lab = canvasTex(512, 256, (x) => { x.fillStyle = "#e9ddc9"; x.textAlign = "center"; font(x, 800, 170); x.fillText("16", 256, 176); }).t;
  { const s = new THREE.SphereGeometry(0.5535, 40, 24, PI / 2 - 0.42, 0.84, PI / 2 - 0.26, 0.52); const m = mesh(s, new THREE.MeshPhysicalMaterial({ map: lab, transparent: true, roughness: 0.6 }), 0, 0.55, 0); m.userData.noShadow = true; kb.add(m); }
  g.add(kb);
  cast(g);
  return { group: g, db, kb, update(t, a, ctx) {
    const e = ss(0.06, 0.5, a) * (1 - ss(0.8, 1.1, a));
    plates.forEach(({ p, s, x, i, nut }) => { p.position.x = s * (x + e * (0.16 + 0.26 * i)); if (nut) p.rotation.x = e * 9 * s; });
    db.rotation.set(0.24 + a * 0.7 + ctx.my * 0.05, mix(1.12, 0.78, a) + ctx.mx * 0.12, mix(0.16, 0.10, a)); db.position.y = db.userData.y + sin(t * 0.7) * 0.03;
  } };
}

/* ================= 20:15  the coach ================= */
export function coach(room) {
  const g = new THREE.Group(), hy = 1.62;
  const head = (x, y, z) => roundBox(x, y - hy, z + 0.02 * (y - hy), 0.66, 0.5, 0.54, 0.44);
  const vis = (x, y, z) => smax(head(x, y, z) - 0.014, max(roundRect(x, y - hy - 0.02, 0.5, 0.285, 0.215), -z), 0.018);
  const body = (x, y, z) => { const d = roundCone(x, y - 0.3, z, 0.27, 0.45, 0.42); return smax(d, y - 1.02, 0.12); };
  const arm = (s) => (x, y, z) => capsule(x, y, z, [s * 0.565, 0.86, 0.0], [s * 0.66, 0.36, 0.1], 0.115, 0.075);
  const all = (x, y, z) => min(head(x, y, z), body(x, y, z), arm(1)(x, y, z), arm(-1)(x, y, z));
  const shell = room.phys({ color: "#efe6d8", roughness: 0.3, clearcoat: 0.85, clearcoatRoughness: 0.14, vao: true });
  const glass = room.phys({ color: "#07080d", roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 });
  const gold = room.phys({ color: "#e0b674", metalness: 1, roughness: 0.24 });
  const face = new THREE.Group(), rest = new THREE.Group();
  const hg = meshSDF(head, [-0.76, hy - 0.6, -0.66], [0.76, hy + 0.6, 0.66], 52, all), vg = meshSDF(vis, [-0.6, hy - 0.4, 0], [0.6, hy + 0.42, 0.66], 54);
  hg.translate(0, -hy, 0); vg.translate(0, -hy, 0);
  face.add(mesh(hg, shell));
  const eu = { uLook: { value: new THREE.Vector2() }, uBlink: { value: 1 }, uTalk: { value: 0 }, uT: { value: 0 }, uEye: { value: new THREE.Color("#ffd9a6") } };
  const om = glass.onBeforeCompile;
  glass.onBeforeCompile = (s, r) => { om(s, r); Object.assign(s.uniforms, eu);
    s.fragmentShader = s.fragmentShader.replace("void main() {", `uniform vec2 uLook; uniform float uBlink, uTalk, uT; uniform vec3 uEye;
      float rrb(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - r; }
      void main() {`).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        { vec2 p = vOp.xy - uLook; float b = mix(.012, .098, uBlink);
          float d = min(rrb(p - vec2(-.175, .03), vec2(.052, b), min(.052, b)), rrb(p - vec2(.175, .03), vec2(.052, b), min(.052, b)));
          float px = max(fwidth(d), .001); float on = step(.1, vOp.z);
          totalEmissiveRadiance += uEye * on * (smoothstep(px, -px, d) * 1.9 + exp(-max(d, 0.) * 26.) * .26);
          float mv = 1e3; for (int i = 0; i < 5; i++) { float k = float(i) - 2.; mv = min(mv, rrb(p - vec2(k * .034, -.135), vec2(.0085, .0085 + .026 * uTalk * abs(sin(uT * (5.2 + k * .7) + k * 1.9)) * (1. - .22 * abs(k))), .0085)); }
          totalEmissiveRadiance += uEye * on * smoothstep(px, -px, mv) * 1.2 * smoothstep(0., .15, uTalk); }`); };
  glass.customProgramCacheKey = () => "visor";
  face.add(mesh(vg, glass));
  for (const s of [-1, 1]) { const e = mesh(turned([[0, 0.05], [0.13, 0.05, 0.02], [0.16, 0, 0.01], [0.16, -0.05], [0, -0.05]], 56), gold, s * 0.665, 0, 0); e.rotation.z = -s * PI / 2; face.add(e); }
  face.position.y = hy;
  rest.add(mesh(meshSDF(body, [-0.56, -0.02, -0.56], [0.56, 1.1, 0.56], 46, all), shell));
  rest.add(mesh(meshSDF(arm(1), [0.4, 0.2, -0.2], [0.82, 1.04, 0.28], 34, all), shell), mesh(meshSDF(arm(-1), [-0.82, 0.2, -0.2], [-0.4, 1.04, 0.28], 34, all), shell));
  const ring = mesh(new THREE.TorusGeometry(0.352, 0.016, 14, 80), gold, 0, 1.03, 0); ring.rotation.x = PI / 2; rest.add(ring);
  /* the small h on the chest */
  const lt = canvasTex(256, 256, (x) => { x.fillStyle = "#b98d4b"; x.textAlign = "center"; font(x, 800, 220); x.fillText("h", 128, 206); }).t;
  { const m = mesh(new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshPhysicalMaterial({ map: lt, transparent: true, metalness: 0.6, roughness: 0.4 }), 0, 0.72, 0.452); m.rotation.x = 0.0; m.userData.noShadow = true; rest.add(m); }
  g.add(face, rest); cast(g);
  let blink = 1, nb = 1.5, lx = 0, ly = 0;
  return { group: g, eye: eu.uEye, update(t, a, ctx) {
    if (t > nb) { const k = (t - nb) / 0.16; blink = abs(k * 2 - 1); if (k >= 1) { blink = 1; nb = t + 1.6 + Math.random() * 3.4; } }
    lx += (ctx.mx - lx) * 0.09; ly += (ctx.my - ly) * 0.09;
    eu.uBlink.value = blink; eu.uT.value = t; eu.uLook.value.set(lx * 0.12, -ly * 0.055); eu.uTalk.value = ss(0.2, 0.32, a) * (1 - ss(0.72, 0.85, a)) * (0.55 + 0.45 * sin(t * 2.1));
    const fl = sin(t * 1.3) * 0.035;
    face.rotation.set(ly * 0.2, lx * 0.52 + g.userData.yaw * 0, sin(t * 0.6) * 0.03 - lx * 0.05); face.position.y = hy + fl * 1.25; rest.position.y = fl; rest.rotation.y = lx * 0.16;
  } };
}

/* ================= 22:00  heart ================= */
export function heart(room) {
  const g = new THREE.Group(), N = 25, D = 1.32;
  const s = new THREE.Shape();
  s.moveTo(0, -1.18); s.bezierCurveTo(0.26, -0.98, 1.28, -0.30, 1.28, 0.42); s.bezierCurveTo(1.28, 0.95, 0.92, 1.2, 0.62, 1.2); s.bezierCurveTo(0.32, 1.2, 0.1, 1.0, 0, 0.74);
  s.bezierCurveTo(-0.1, 1.0, -0.32, 1.2, -0.62, 1.2); s.bezierCurveTo(-0.92, 1.2, -1.28, 0.95, -1.28, 0.42); s.bezierCurveTo(-1.28, -0.30, -0.26, -0.98, 0, -1.18);
  const th = D / N * 0.56, geo = slab(s, th, 0.012, 3);
  const uB = { value: 0 }, uHot = { value: new THREE.Color("#ff5a2a") };
  const mat = room.phys({ color: "#e0492c", roughness: 0.3, metalness: 0.0, side: THREE.FrontSide });
  const om = mat.onBeforeCompile;
  mat.onBeforeCompile = (q, r) => { om(q, r); q.uniforms.uBeat = uB; q.uniforms.uHot = uHot;
    q.vertexShader = q.vertexShader.replace("#include <common>", "#include <common>\nattribute float layer; varying float vL; varying vec3 vNo;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvL = layer; vNo = normal;");
    q.fragmentShader = q.fragmentShader.replace("void main() {", "varying float vL; varying vec3 vNo; uniform float uBeat; uniform vec3 uHot;\nvoid main() {")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        { float inner = smoothstep(.35, .95, abs(vNo.z)), core = exp(-dot(vOp.xy, vOp.xy) * .55);
          float mid = 1. - abs(vL);
          totalEmissiveRadiance += uHot * inner * (.16 + 2.6 * core * core) * (.7 + 1.3 * uBeat) * mid * mid;
          totalEmissiveRadiance += uHot * (1. - inner) * (.12 + .34 * uBeat) * (.3 + .7 * mid); }`); };
  mat.customProgramCacheKey = () => "heart";
  const im = new THREE.InstancedMesh(geo, mat, N), lay = new Float32Array(N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  for (let i = 0; i < N; i++) lay[i] = 1 - (i / (N - 1)) * 2; /* nearest first, so hidden slices cost nothing */
  geo.setAttribute("layer", new THREE.InstancedBufferAttribute(lay, 1)); im.frustumCulled = false; g.add(im);
  const P = new THREE.Vector3(), S = new THREE.Vector3();
  const pulse = (x) => { x = ((x % 1) + 1) % 1; return Math.exp(-Math.pow((x - 0.1) / 0.045, 2)) + 0.55 * Math.exp(-Math.pow((x - 0.3) / 0.055, 2)); };
  return { group: g, uBeat: uB, pulse, update(t, a, ctx) {
    const bpm = 52 / 60, ph = t * bpm, open = ss(-0.1, 0.5, a), b0 = pulse(ph); uB.value = b0;
    for (let i = 0; i < N; i++) {
      const u = lay[i], sc = Math.pow(max(1 - Math.pow(abs(u), 2.35), 0.0), 0.5) * 0.93 + 0.07, w = pulse(ph - abs(u) * 0.16);
      P.set(0, 0, u * (D / 2) * (1 + 0.55 * open + 0.2 * w)); S.set(sc * (1 + 0.055 * w), sc * (1 + 0.055 * w), 1);
      E.set(0, 0, u * 0.10 * sin(t * 0.5) * open); Q.setFromEuler(E); M.compose(P, Q, S); im.setMatrixAt(i, M);
    }
    im.instanceMatrix.needsUpdate = true;
    g.rotation.y = mix(-1.05, -0.5, ss(-0.5, 1.2, a)) + sin(t * 0.3) * 0.06 + ctx.mx * 0.22; g.rotation.x = 0.05 - ctx.my * 0.08; g.position.y = g.userData.y + sin(t * 0.7) * 0.04;
    return b0;
  } };
}
