/** The building, the camera that walks through it, and the clock that drives both. */
import * as THREE from "three";
import { Room, zFront, zMid, THICK } from "./room.js";
import { HOURS } from "./hours.js";
import * as O from "./objects.js";
import { ss, clamp, canvasTex, font } from "./objects.js";
import { createFacade } from "./facade.js";

const R = (k, x, y, z) => [x, y, zMid(k) + z];
/* p, position, target, fov, shift of the subject on wide screens (fraction of the width) */
const PATH = [
  [0.00, [-0.5, 1.5, 14.4], [0.2, 2.7, 0], 36, 0.17],
  [0.32, [0.7, 2.2, 9.0], [1.7, 2.9, 0], 38, 0.09],
  [0.60, [1.9, 3.32, 1.6], [1.9, 3.0, -8], 44, 0],
  [0.70, [1.85, 3.3, -1.6], [0.9, 2.0, -8.5], 44, 0.02],
  [0.84, R(1, 1.5, 3.9, 3.9), R(1, 0, 0.8, -0.3), 38, 0.15],
  [1.02, R(1, 0.1, 2.9, 5.1), R(1, 0, 1.42, -0.3), 37, 0.17],
  [1.22, R(1, -1.6, 2.3, 5.4), R(1, 0, 1.55, -0.3), 37, 0.17],
  [1.50, R(1, 3.3, 1.9, 0.4), R(1, 3.7, 1.9, -9), 42, 0],
  [1.66, R(1, 3.6, 1.8, -7.4), R(2, 1.4, 1.7, 0), 42, 0],
  [1.86, R(2, 1.7, 1.9, 5.4), R(2, 0, 1.75, 0), 36, -0.17],
  [2.24, R(2, 0.5, 1.7, 5.9), R(2, 0, 1.7, 0), 34, -0.17],
  [2.50, R(2, -3.3, 1.8, 0.8), R(2, -3.8, 1.9, -9), 42, 0],
  [2.66, R(2, -3.7, 1.8, -7.4), R(3, -1.4, 1.8, 0), 42, 0],
  [2.86, R(3, -1.6, 2.7, 5.8), R(3, 0, 1.9, 0), 36, 0.17],
  [3.26, R(3, 0.4, 2.0, 5.6), R(3, 0, 1.85, 0), 36, 0.17],
  [3.50, R(3, 3.2, 2.4, 0.8), R(3, 3.6, 2.5, -9), 42, 0],
  [3.66, R(3, 3.5, 2.5, -7.4), R(4, 1.6, 1.8, 0), 42, 0],
  [3.86, R(4, 2.0, 1.5, 5.8), R(4, 0, 1.28, 0), 38, -0.16],
  [4.26, R(4, -0.5, 2.1, 6.4), R(4, 0, 1.2, 0), 38, -0.16],
  [4.50, R(4, -3.8, 1.9, 0.8), R(4, -4.3, 1.9, -9), 42, 0],
  [4.66, R(4, -4.2, 1.8, -7.4), R(5, -1.6, 1.7, 0), 42, 0],
  [4.86, R(5, -1.3, 1.6, 5.2), R(5, 0, 1.72, 0), 34, 0.17],
  [5.26, R(5, 0.5, 1.9, 5.0), R(5, 0, 1.72, 0), 34, 0.17],
  [5.50, R(5, 3.4, 1.9, 0.8), R(5, 3.9, 1.9, -9), 42, 0],
  [5.66, R(5, 3.8, 1.8, -7.4), R(6, 1.8, 1.9, 0), 42, 0],
  [5.86, R(6, 1.7, 1.3, 6.9), R(6, 0, 1.15, 0), 36, -0.17],
  [6.26, R(6, -0.9, 1.6, 6.7), R(6, 0, 1.15, 0), 36, -0.17],
  [6.50, R(6, -3.0, 2.7, 0.0), R(6, -3.4, 3.2, -9), 42, 0],
  [6.74, R(6, -3.4, 3.32, -5.6), R(6, -3.4, 3.4, -14), 44, 0],
  [6.90, R(6, -3.4, 3.32, -7.6), R(6, -3.4, 3.5, -16), 44, 0],
].map(([p, a, b, f, s]) => [p, ...a, ...b, f, s]);
export const P_END = 6.86;

/* monotone cubic: smooth through every key, never overshoots into a wall */
const SLOPES = (() => {
  const n = PATH.length, out = PATH.map(() => new Float32Array(9));
  for (let c = 1; c < 9; c++) {
    const d = []; for (let i = 0; i < n - 1; i++) d.push((PATH[i + 1][c] - PATH[i][c]) / (PATH[i + 1][0] - PATH[i][0]));
    for (let i = 0; i < n; i++) {
      if (i === 0) out[i][c] = d[0]; else if (i === n - 1) out[i][c] = d[n - 2];
      else if (d[i - 1] * d[i] <= 0) out[i][c] = 0;
      else { const h0 = PATH[i][0] - PATH[i - 1][0], h1 = PATH[i + 1][0] - PATH[i][0], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; out[i][c] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
    }
  }
  return out;
})();
const tmp = new Float32Array(9);
function sample(p) {
  p = clamp(p, PATH[0][0], PATH.at(-1)[0]); let i = 0; while (i < PATH.length - 2 && p > PATH[i + 1][0]) i++;
  const a = PATH[i], b = PATH[i + 1], h = b[0] - a[0], t = (p - a[0]) / h, t2 = t * t, t3 = t2 * t;
  for (let c = 1; c < 9; c++) tmp[c] = (2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * h * SLOPES[i][c] + (-2 * t3 + 3 * t2) * b[c] + (t3 - t2) * h * SLOPES[i + 1][c];
  return tmp;
}

export async function createWorld(canvas, { getCopy, onProgress = () => {}, reduced = false }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1; renderer.autoClear = false; renderer.setClearColor("#1b2b30");
  const cam = new THREE.PerspectiveCamera(36, 1, 0.05, 90);
  const rooms = [], items = [], tick = () => new Promise((r) => setTimeout(r));
  const UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), v2 = new THREE.Vector3();

  const place = {
    scale(r) { r.drum(2.1, 0.16, 0, 0, -0.3); r.drum(1.55, 0.4, 0, 0, -0.3); r.occ(0, 0, 0.62, -0.3, 0.55);
      const o = O.scale(r); o.group.position.set(0, 0.405, r.zc - 0.3); o.group.rotation.y = -0.28; return o; },
    tablet(r) { r.solid(new THREE.BoxGeometry(3.6, 0.34, 1.9), 0, 0.17, 0); r.solid(new THREE.BoxGeometry(5.4, 0.14, 3.0), 0.3, 0.07, 0.1); r.occ(0, 0, 0.5, 0, 0.75);
      const o = O.tablet(r, getCopy); o.group.position.set(0, 0.34 + 1.37, r.zc + 0.1); return o; },
    avocado(r) { r.drum(3.3, 0.14, 0, 0, -0.2); r.drum(2.55, 0.28, 0, 0, -0.2); r.drum(1.75, 0.42, 0, 0, -0.2); r.occ(0, 0, 0.7, -0.2, 0.6);
      const o = O.avocado(r); o.group.position.set(0, 1.72, r.zc); o.group.userData.y = 1.72; return o; },
    weights(r) { r.solid(new THREE.BoxGeometry(6.4, 0.22, 3.4), 0, 0.11, -0.3); r.solid(new THREE.BoxGeometry(1.45, 0.62, 1.45), 2.15, 0.31, -1.9, 0.1); r.occ(0, 2.15, 1.15, -1.9, 0.55); r.occ(1, 0, 1.2, 0.2, 0.5);
      const o = O.weights(r); o.group.position.set(0, 0, r.zc); o.db.position.set(-0.1, 1.62, 0.3); o.db.userData.y = 1.62; o.db.scale.setScalar(0.86); o.kb.position.set(2.15, 0.61, -1.9); o.kb.rotation.y = -0.5; return o; },
    coach(r) { r.drum(1.6, 0.18, 0, 0, 0); r.drum(1.05, 0.42, 0, 0, 0); r.occ(0, 0, 0.62, 0, 0.42);
      const o = O.coach(r); o.group.position.set(0, 0.5, r.zc); o.group.userData.yaw = 0; return o; },
    heart(r) { const o = O.heart(r); o.group.scale.setScalar(0.94); o.group.position.set(0, 1.42, r.zc); o.group.userData.y = 1.42; return o; },
  };

  try { await Promise.all(["800 100px Archivo", "600 100px Archivo", "500 100px Archivo"].map((f) => document.fonts.load(f))); } catch {}
  const N = HOURS.length;
  for (let k = 0; k < N; k++) {
    const cfg = HOURS[k], r = new Room(renderer, k, cfg, k === N - 1); rooms.push(r);
    if (cfg.decal) r.setDecal(canvasTex(2048, 760, (x, w, h) => { x.fillStyle = "#fff"; x.textAlign = "center"; font(x, 800, 700, "expanded"); const m = x.measureText(cfg.time); x.save(); x.translate(w / 2, h - 118); x.scale((w - 40) / m.width, 1); x.fillText(cfg.time, 0, 0); x.restore(); }).t);
    if (k > 0) { r.environment(); const o = place[cfg.id](r); r.scene.add(o.group); r.objects.push(o); items[k] = o; }
    if (cfg.id === "heart") {
      /* still water: the heart stands on its own reflection */
      const src = r.objects[0].group, m = new THREE.Group(); const im = src.children[0], c = new THREE.InstancedMesh(im.geometry, im.material, im.count); c.instanceMatrix = im.instanceMatrix; c.frustumCulled = false; m.add(c); m.scale.set(0.94, -0.94, 0.94); r.scene.add(m); r.mirror = m;
      const fm = r.plaster.clone(); fm.uniforms = { ...r.u, uAlpha: { value: 0.8 } }; fm.transparent = true; r.floor.material = fm;
    }
    onProgress((k + 1) / (N + 2)); await tick();
  }

  /* light in the air renders at a third of the size, then gets laid over the frame */
  const airD = new THREE.WebGLRenderTarget(4, 4, { depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); airD.depthTexture.minFilter = airD.depthTexture.magFilter = THREE.NearestFilter;
  const airC = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, type: THREE.HalfFloatType });
  const depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const over = new THREE.Scene(), overCam = new THREE.Camera();
  { const tri = new THREE.BufferGeometry(); tri.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    /* last pass: smooth the edges, then lay the light in. Far cheaper than multisampling. */
    const m = new THREE.Mesh(tri, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: airC.texture }, px: { value: new THREE.Vector2() }, f: { value: null }, fp: { value: new THREE.Vector2() }, lit: { value: 1 } },
      vertexShader: "varying vec2 u; void main(){ u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: `uniform sampler2D t, f; uniform vec2 px, fp; uniform float lit; varying vec2 u;
        float n(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
        const vec3 L = vec3(.299, .587, .114);
        void main(){
          vec3 M = texture2D(f, u).rgb;
          float nw = dot(texture2D(f, u + vec2(-1., -1.) * fp).rgb, L), ne = dot(texture2D(f, u + vec2(1., -1.) * fp).rgb, L), sw = dot(texture2D(f, u + vec2(-1., 1.) * fp).rgb, L), se = dot(texture2D(f, u + vec2(1., 1.) * fp).rgb, L), l = dot(M, L);
          float lo = min(l, min(min(nw, ne), min(sw, se))), hi = max(l, max(max(nw, ne), max(sw, se)));
          vec3 c = M;
          if (hi - lo > max(.03, hi * .08)) {
            vec2 d = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se));
            float r = max((nw + ne + sw + se) * .03125, .0078125); d = clamp(d / (min(abs(d.x), abs(d.y)) + r), -8., 8.) * fp;
            vec3 A = .5 * (texture2D(f, u + d * (1. / 3. - .5)).rgb + texture2D(f, u + d * (2. / 3. - .5)).rgb);
            vec3 B = A * .5 + .25 * (texture2D(f, u - d * .5).rgb + texture2D(f, u + d * .5).rgb);
            float lb = dot(B, L); c = lb < lo || lb > hi ? A : B;
          }
          if (lit > .5) {
            vec3 q = texture2D(t, u + px * vec2(1.15, .5)).rgb + texture2D(t, u - px * vec2(1.15, .5)).rgb + texture2D(t, u + px * vec2(-.5, 1.15)).rgb + texture2D(t, u + px * vec2(.5, -1.15)).rgb;
            q = pow(1. - exp(-q * .25), vec3(1. / 2.2)); c += (1. - c) * q;
          }
          gl_FragColor = vec4(c + (n(gl_FragCoord.xy) - .5) / 255., 1.);
        }` }));
    m.frustumCulled = false; over.add(m); over.userData = { px: m.material.uniforms.px, u: m.material.uniforms }; }
  let shotTex = null;
  let W = 1, H = 1, dpr = 1, portrait = false;
  const maxDpr = Math.min(window.devicePixelRatio || 1, 1.75);
  dpr = Math.min(maxDpr, 1.25);
  function resize() { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; portrait = W / H < 0.85; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); cam.aspect = W / H; if (items[3]) { items[3].group.scale.setScalar(portrait ? 0.72 : 1); items[3].group.position.x = portrait ? -0.12 : 0; items[4].group.scale.setScalar(portrait ? 0.86 : 1); }
    const aw = Math.max(2, Math.round(W * dpr / 3)), ah = Math.max(2, Math.round(H * dpr / 3)); airD.setSize(aw, ah); airC.setSize(aw, ah); over.userData.px.value.set(1 / aw, 1 / ah);
    { const s = renderer.getDrawingBufferSize(new THREE.Vector2()); shotTex?.dispose(); shotTex = new THREE.FramebufferTexture(s.x, s.y); shotTex.minFilter = shotTex.magFilter = THREE.LinearFilter; over.userData.u.f.value = shotTex; over.userData.u.fp.value.set(1 / s.x, 1 / s.y); } for (const r of rooms) { r.u.uRes.value.set(aw, ah); r.u.uDepth.value = airD.depthTexture; } }
  resize();

  const facade = createFacade(rooms[0].u.uNoise);
  const base0 = { sun: rooms[0].u.uSunC.value.clone(), a: rooms[0].veilMat.uniforms.uSkyA.value.clone(), b: rooms[0].veilMat.uniforms.uSkyB.value.clone(), g: rooms[0].cfg.amb };
  const state = { dawn: 1, off: 0, p: 0, target: 0, mx: 0, my: 0, tx: 0, ty: 0, t: 0, room: 0 };
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(UP, 0), nd = new THREE.Vector2(); let ripI = 0, ripT = 0; const lastR = new THREE.Vector3();

  function aimSun(r, dp) {
    const c = r.cfg, d = v.set(...c.sunDir).normalize(); d.applyAxisAngle(UP, dp * (c.sunMove || 0) + state.mx * 0.09); if (c.window?.on !== "top") d.y = Math.max(0.03, d.y - dp * 0.10 + state.my * 0.02);
    r.u.uSun.value.copy(d.normalize()); r.sun.position.copy(r.sun.target.position).addScaledVector(d, 10);
    /* the lit patch bounces: find where the beam lands */
    if (r.cfg.window && r.cfg.bounce) {
      const o = v2.copy(r.u.uGoboO.value); if (r.cfg.window.on !== "top") o.y += 2.3; const b = r.box; let best = 1e9;
      for (const [ax, lo, hi] of [["x", b.min.x, b.max.x], ["y", 0, b.max.y], ["z", b.min.z, b.max.z]]) { const s = -d[ax]; if (Math.abs(s) < 1e-4) continue; const tt = ((s > 0 ? hi : lo) - o[ax]) / s; if (tt > 0.05 && tt < best) best = tt; }
      o.addScaledVector(d, -best * 0.94); r.u.uGlowP.value[0].set(o.x, o.y + 0.3, o.z, 3.4);
      r.u.uGlowC.value[0].copy(r.u.uSunC.value).multiply(r.u.uAlbedo.value).multiplyScalar(r.cfg.bounce);
    }
  }

  let tickN = 0;
  function facadeFrame(dt, z) { state.t += dt; const e = 1 - Math.exp(-dt * 3.2); state.mx += (state.tx - state.mx) * e; state.my += (state.ty - state.my) * e; renderer.clear(); facade.render(renderer, W * dpr, H * dpr, state, z, dt, portrait); }
  function frame(dt) {
    tickN++;
    { const u = rooms[0].u, q = state.dawn, v0 = rooms[0].veilMat.uniforms; u.uSunC.value.copy(base0.sun).multiplyScalar(q * q); u.uAmb.value = base0.g * (0.35 + 0.65 * q); v0.uSkyA.value.copy(base0.a).multiplyScalar(0.04 + 0.96 * q); v0.uSkyB.value.copy(base0.b).multiplyScalar(0.04 + 0.96 * q * q); u.uSkyA.value.copy(v0.uSkyA.value); u.uSkyB.value.copy(v0.uSkyB.value); }
    state.t += dt; const t = state.t, e = reduced ? 1 : 1 - Math.exp(-dt * 5.5);
    state.p += (state.target - state.p) * e; state.mx += (state.tx - state.mx) * (1 - Math.exp(-dt * 3.2)); state.my += (state.ty - state.my) * (1 - Math.exp(-dt * 3.2));
    const s = sample(state.p), fovK = portrait ? 1.42 : W / H < 1.25 ? 1.12 : 1, far = portrait ? (state.p < 0.5 ? 1.3 : 1.12) : 1;
    v.set(s[1], s[2], s[3]); v2.set(s[4], s[5], s[6]); const hold = Math.abs(state.p - Math.round(state.p));
    const k0 = Math.round(state.p), inHold = 1 - ss(0.22, 0.42, hold);
    v.sub(v2).multiplyScalar(1 + (far - 1) * inHold).add(v2); if (k0 > 0) v.z = Math.min(v.z, Math.max(s[3], zMid(k0) + 6.9)); /* never back through the wall behind */
    cam.position.copy(v); cam.position.x += state.mx * 0.26 * (0.35 + 0.65 * inHold); cam.position.y -= state.my * 0.14 * (0.35 + 0.65 * inHold);
    cam.fov = s[7] * fovK; cam.aspect = W / H; cam.up.copy(UP); cam.lookAt(v2);
    const sx = portrait ? 0 : state.off + s[8] * (W / H < 1.25 ? 0.75 : 1), sy = portrait ? (k0 > 0 ? 0.15 : 0.17) * inHold : 0;
    cam.setViewOffset(W, H, -sx * W, sy * H, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();

    let i = 0; while (i < N - 1 && cam.position.z < zFront(i) - THICK) i++; state.room = i;
    const list = [], d = cam.position.z - zFront(i); const veil = i === N - 1 || !ready[i + 1] ? 1 : ss(2.0, 7.0, d);
    rooms[i].veilMat.uniforms.uAlpha.value = veil; rooms[i].veil.visible = veil > 0.002;
    if (veil < 0.999 && i < N - 1) { list.push(i + 1); rooms[i + 1].veilMat.uniforms.uAlpha.value = 1; rooms[i + 1].veil.visible = true; }
    list.push(i);
    const ctx = { mx: state.mx, my: state.my };
    for (const k of list) {
      const r = rooms[k], o = items[k], dp = state.p - k; r.u.uTime.value = t; aimSun(r, dp); r.sun.target.position.set(0, 1.2, r.zc);
      const a = clamp((dp + 0.14) / 0.42, -0.6, 1.4);
      if (o) { o.update(t, a, ctx); }
      if (r.mirror) { const g = o.group; r.mirror.position.set(g.position.x, -g.position.y, g.position.z); r.mirror.rotation.set(-g.rotation.x, g.rotation.y, -g.rotation.z);
        const ph = (t * 52 / 60) % 1, q = ((ph - 0.1) + 1) % 1; r.u.uPulse.value.set(0, 1.3, r.zc, 0.6 + q * 9); r.u.uPulseC.value.set("#ff8560").multiplyScalar(2.6 * Math.pow(1 - q, 1.6));
        r.u.uGlowP.value[1].set(0, 1.5, r.zc, 3.1); r.u.uGlowC.value[1].set("#ff8560").multiplyScalar(1.5 + 2.1 * o.uBeat.value);
        const dawn = ss(6.28, 6.8, state.p); r.u.uGlowP.value[0].set(-3.4, 3.2, r.zf - 1.3, 2.4); r.u.uGlowC.value[0].set("#ffa877").multiplyScalar(0.16 + 1.0 * dawn); r.veilMat.uniforms.uSkyA.value.set("#7a2a22").lerp(new THREE.Color("#ff9c66"), dawn); r.veilMat.uniforms.uSkyB.value.set("#a4483a").lerp(new THREE.Color("#ffe9c9"), dawn); }
      if (r.cfg.id === "coach") { r.u.uGlowP.value[1].set(0, 1.7, r.zc + 1.4, 1.5); r.u.uGlowC.value[1].set("#ffcf98").multiplyScalar(0.16); }
      if (o && r.cfg.window && (!r.rt || (k + tickN) % 2 === 0)) r.shadow(v.set(0, 1.25, r.zc));
    }
    for (const u of [rooms[0].u, rooms[N - 1].u]) for (const q of u.uRip.value) q.z += dt;
    const lit = list.filter((k) => rooms[k].air);
    if (lit.length) {
      cam.layers.set(1); renderer.setRenderTarget(airD); renderer.clear();
      for (const k of lit) { const s = rooms[k].scene, env = s.environment; s.environment = null; s.overrideMaterial = depthMat; renderer.render(s, cam); s.overrideMaterial = null; s.environment = env; }
      cam.layers.set(0); renderer.setRenderTarget(airC); renderer.setClearColor("#000", 1); renderer.clear(); cam.getWorldDirection(v);
      for (const k of lit) { rooms[k].u.uFwd.value.copy(v); renderer.render(rooms[k].air, cam); }
      renderer.setRenderTarget(null);
    }
    renderer.clear();
    /* nearest room first, so whatever its walls hide is never shaded */
    for (const k of [...list].reverse()) renderer.render(rooms[k].scene, cam);
    for (const k of list) if (rooms[k].veil.visible) renderer.render(rooms[k].veilScene, cam);
    renderer.copyFramebufferToTexture(shotTex); over.userData.u.lit.value = lit.length ? 1 : 0; renderer.render(over, overCam);
  }

  function pointer(x, y) {
    state.tx = (x / W) * 2 - 1; state.ty = (y / H) * 2 - 1;
    if (state.room !== 0 && state.room !== N - 1) return;
    nd.set(state.tx, -state.ty); ray.setFromCamera(nd, cam); if (!ray.ray.intersectPlane(plane, v)) return;
    const now = performance.now(); if (now - ripT < 90 || v.distanceTo(lastR) < 0.35) return; ripT = now; const f = Math.min(1, v.distanceTo(lastR) * 0.8); lastR.copy(v);
    rooms[state.room].u.uRip.value[ripI++ % 6].set(v.x, v.z, 0, f);
  }

  /* the first room opens the site; the others compile in parallel behind it */
  const ready = new Array(N).fill(false);
  async function prepare(k) {
    const r = rooms[k], jobs = [renderer.compileAsync(r.scene, cam), renderer.compileAsync(r.veilScene, cam)];
    if (r.air) { renderer.setRenderTarget(airC); jobs.push(renderer.compileAsync(r.air, cam)); renderer.setRenderTarget(null); }
    r.scene.traverse((m) => { for (const key of ["map", "emissiveMap", "bumpMap"]) if (m.material?.[key]) renderer.initTexture(m.material[key]); }); if (r.u.uDecal.value) renderer.initTexture(r.u.uDecal.value);
    await Promise.all(jobs); ready[k] = true;
  }
  async function warm() {
    state.p = state.target = 0; const first = [prepare(0), renderer.compileAsync(over, overCam)]; const rest = [prepare(1), renderer.compileAsync(facade.scene, facade.cam)];
    await Promise.all(first); frame(0.016); onProgress(1);
    (async () => { await Promise.all(rest); await prepare(2); await prepare(3); await Promise.all([prepare(4), prepare(5)]); await prepare(6); })();
  }

  return { state, ready, warm, frame, facade, facadeFrame, resize, pointer, renderer, rooms, items, cam,
    set(p) { state.target = p; }, jump(p) { state.p = state.target = p; },
    quality(q) { const n = clamp(q, 0.75, maxDpr); if (Math.abs(n - dpr) > 0.04) { dpr = n; resize(); } return dpr; }, get dpr() { return dpr; }, relabel() { items[2]?.redraw(); } };
}
