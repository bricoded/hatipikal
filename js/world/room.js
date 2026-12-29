/** One hour of the day: walls, window, sun, air, reflections and the object that lives there. */
import * as THREE from "three";
import { COMMON, WINDOWS, SHADOW_LITE, PLASTER_VERT, PLASTER_FRAG, BEAM_VERT, BEAM_FRAG, SKY_FRAG } from "./glsl.js";

export const HW = 7, HH = 7, STEP = 15, THICK = 0.9;
export const zFront = (k) => -STEP * k;                       // face of the wall at the end of room k
export const zMid = (k) => -STEP * k + 7.05;                  // centre of room k
const C = (h) => new THREE.Color(h);
const V3 = (a) => new THREE.Vector3(...a);

/* ---------- openings ---------- */
/* outlines are plain point lists with no doubled points, so the bevels stay clean */
const arcPts = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });
const toPath = (pts) => { const p = new THREE.Path(); pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); return p; };
export function letterPath(s = 1, ox = 0, oy = 0) {
  const cy = 2.15, a = Math.acos(-0.6 / 1.75);
  const pts = [[-1.75, 0], [-1.75, 5.6], [-0.6, 5.6], ...arcPts(0, cy, 1.75, a, 0, 56), [1.75, 0], [0.6, 0], ...arcPts(0, cy, 0.6, 0, Math.PI, 40), [-0.6, 0]];
  return toPath(pts.map(([x, y]) => [ox + x * s, oy + y * s]));
}
export const archPath = (hw, h, ox = 0, oy = 0) => toPath([[ox - hw, oy], ...arcPts(ox, oy + h - hw, hw, Math.PI, 0, 48), [ox + hw, oy]]);
const rectPath = (x0, y0, x1, y1) => { const p = new THREE.Path(); p.moveTo(x0, y0); p.lineTo(x0, y1); p.lineTo(x1, y1); p.lineTo(x1, y0); p.closePath(); return p; };
const circlePath = (x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; };
export const pathFor = (o) => o.type === "h" ? letterPath(o.s || 1, o.x, 0) : o.type === "arch" ? archPath(o.hw, o.h, o.x, 0) : circlePath(o.x, o.y, o.r);

function wall(hw, h, holes) {
  const s = new THREE.Shape();
  s.moveTo(-hw, -0.02); s.lineTo(hw, -0.02); s.lineTo(hw, h); s.lineTo(-hw, h); s.closePath();
  s.holes = holes;
  return new THREE.ExtrudeGeometry(s, { depth: THICK, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 40 });
}

let pmrem;
/* one 512 px tile: value in red, slope in green and blue */
const NOISE = (() => {
  const C = 64, P = 8, n = C * P, d = new Uint8Array(n * n * 4), v = new Float32Array(C * C); let s = 7;
  for (let i = 0; i < C * C; i++) { s = (s * 16807) % 2147483647; v[i] = s / 2147483647; }
  const q = (x, y) => v[(y % C) * C + (x % C)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = x / P, Y = y / P, i = Math.floor(X), j = Math.floor(Y), f = X - i, h = Y - j, u = f * f * f * (f * (f * 6 - 15) + 10), w = h * h * h * (h * (h * 6 - 15) + 10), du = 30 * f * f * (f * (f - 2) + 1), dw = 30 * h * h * (h * (h - 2) + 1);
    const a = q(i, j), b = q(i + 1, j), c = q(i, j + 1), e = q(i + 1, j + 1), k = a - b - c + e, o = (y * n + x) * 4;
    d[o] = (a + (b - a) * u + (c - a) * w + k * u * w) * 255; d[o + 1] = (du * (b - a + k * w) / 4 + 0.5) * 255; d[o + 2] = (dw * (c - a + k * u) / 4 + 0.5) * 255; d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return { value: t };
})();
export class Room {
  constructor(renderer, k, cfg, isLast) {
    this.k = k; this.cfg = cfg; this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.zc = zMid(k); this.zf = zFront(k);
    const zBack = k === 0 ? 24 : zFront(k - 1) - THICK;
    this.box = { min: new THREE.Vector3(-HW, 0, this.zf), max: new THREE.Vector3(HW, HH, zBack) };
    const g = this.gobo(cfg.window);
    const u = this.u = {
      uAlbedo: { value: C(cfg.wall) }, uFloorC: { value: C(cfg.floor) }, uSunC: { value: C(cfg.sun).multiplyScalar(cfg.sunI) },
      uSky: { value: C(cfg.sky) }, uGround: { value: C(cfg.ground) }, uHaze: { value: C(cfg.haze) },
      uHazeD: { value: cfg.hazeD ?? 0.008 }, uWet: { value: cfg.wet || 0 }, uTime: { value: 0 }, uAmb: { value: cfg.amb ?? 1 }, uRelief: { value: cfg.relief ?? 0.16 },
      uBoxMin: { value: this.box.min }, uBoxMax: { value: this.box.max },
      uOcc: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) },
      uGlowP: { value: [0, 1].map((i) => new THREE.Vector4(...(cfg.glow?.[i]?.p || [0, 0, 0]).map((v, a) => a === 2 ? v + this.zc : v), cfg.glow?.[i]?.r || 1)) },
      uGlowC: { value: [0, 1].map((i) => C(cfg.glow?.[i]?.c || "#000").multiplyScalar(cfg.glow?.[i]?.i || 0)) },
      uPulse: { value: new THREE.Vector4(0, 0, 0, 0) }, uPulseC: { value: C("#000") },
      uDecal: { value: null }, uDecalR: { value: new THREE.Vector4(...(cfg.decal?.r || [0, 0, 1, 1])) }, uDecalZ: { value: this.zf }, uDecalA: { value: 0 }, uDecalC: { value: C(cfg.decal?.c || "#fff") },
      uRip: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 9, 0)) },
      uSkyA: { value: C(cfg.skyA) }, uSkyB: { value: C(cfg.skyB) }, uReflZ: { value: this.zf }, uAlpha: { value: 1 },
      uGobo: { value: g.type }, uGoboO: { value: g.o }, uGoboX: { value: g.x }, uGoboY: { value: g.y }, uGoboN: { value: g.n }, uGoboP: { value: g.p },
      uSun: { value: V3(cfg.sunDir).normalize() }, uSunSoft: { value: cfg.soft ?? 0.009 },
      uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 },
      uNoise: NOISE, uAir: { value: cfg.air ?? 0.03 }, uDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uFwd: { value: new THREE.Vector3() },
    };
    this.plaster = new THREE.ShaderMaterial({ vertexShader: PLASTER_VERT, fragmentShader: PLASTER_FRAG, uniforms: u, side: THREE.DoubleSide });
    this.build(isLast);
    this.sun = new THREE.DirectionalLight(u.uSunC.value, 1);
    this.sun.color.copy(u.uSunC.value).multiplyScalar(Math.PI * 0.8);
    this.scene.add(this.sun, this.sun.target);
    this.objects = [];
  }

  gobo(w) {
    const z = this.zc + (w?.z || 0), S = (o, x, y, n, type, p) => ({ type, o: V3(o), x: V3(x), y: V3(y), n: V3(n), p: new THREE.Vector4(...p) });
    if (!w) return S([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, -1], 5, [1, 1, 1, 1]);
    const type = { h: 0, slots: 1, circle: 2, arch: 3, slit: 4 }[w.type];
    const at = {
      front: [[w.x || 0, w.y || 0, this.zf], [1, 0, 0], [0, 1, 0], [0, 0, -1]],
      right: [[HW, w.y || 0, z], [0, 0, 1], [0, 1, 0], [1, 0, 0]],
      left: [[-HW, w.y || 0, z], [0, 0, 1], [0, 1, 0], [-1, 0, 0]],
      top: [[w.x || 0, HH, z], [1, 0, 0], [0, 0, 1], [0, 1, 0]],
    }[w.on];
    return S(...at, type, w.p);
  }

  build(isLast) {
    const { cfg, plaster: m, box, scene } = this, len = box.max.z - box.min.z, zc = (box.max.z + box.min.z) / 2, w = cfg.window;
    const add = (geo, x, y, z, ry = 0, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.updateMatrix(); scene.add(o); return o; };
    const floor = add(new THREE.PlaneGeometry(HW * 2, len + 1), 0, 0, zc, 0, -Math.PI / 2);
    this.floor = floor;
    /* ceiling, with a skylight when the hour asks for one */
    if (w?.on === "top") {
      const s = new THREE.Shape(); s.moveTo(-HW, -len / 2); s.lineTo(HW, -len / 2); s.lineTo(HW, len / 2); s.lineTo(-HW, len / 2); s.closePath();
      s.holes = [circlePath(w.x || 0, (w.z || 0) + this.zc - zc, w.p[0])];
      const geo = new THREE.ExtrudeGeometry(s, { depth: THICK, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 64 });
      geo.rotateX(-Math.PI / 2); geo.scale(1, 1, -1); geo.computeVertexNormals();
      add(geo, 0, HH, zc);
    } else add(new THREE.PlaneGeometry(HW * 2, len + 1), 0, HH, zc, 0, Math.PI / 2);
    /* side walls */
    for (const side of [-1, 1]) {
      const on = side < 0 ? "left" : "right";
      if (w?.on === on) {
        const off = (w.z || 0) + this.zc - zc, holes = [];
        /* local x of the wall runs along world z */
        if (w.type === "h") holes.push(letterPath(w.p[0], off, w.y || 0));
        if (w.type === "slots") for (let i = -w.p[3]; i <= w.p[3]; i++) holes.push(rectPath(off + i * w.p[0] - w.p[1], 0.35, off + i * w.p[0] + w.p[1], 0.35 + w.p[2]));
        if (w.type === "arch") for (let i = -w.p[3]; i <= w.p[3]; i++) holes.push(archPath(w.p[0], w.p[1], off + i * w.p[2], (w.y || 0) + 0.01));
        if (w.type === "slit") holes.push(rectPath(off - w.p[0], w.y - w.p[1], off + w.p[0], w.y + w.p[1]));
        const geo = wall(len / 2 + 0.5, HH, holes);
        const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(side, 0, 0));
        geo.applyMatrix4(M); geo.computeVertexNormals();
        add(geo, side * HW, 0, zc);
      } else add(new THREE.PlaneGeometry(len + 1, HH), side * HW, HH / 2, zc, -side * Math.PI / 2);
    }
    /* end wall, with the doorway to the next hour */
    const e = cfg.exit, geo = wall(HW + 0.2, HH, e ? [pathFor(e)] : []);
    add(geo, 0, 0, this.zf - THICK);
    /* sky behind side windows */
    if (w && w.on !== "front") {
      const q = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), this.skyMat(cfg.skyA, cfg.skyB, 0, 7, 1));
      const d = THICK + 0.3;
      if (w.on === "right") { q.position.set(HW + d, 3.5, this.zc); q.rotation.y = -Math.PI / 2; }
      if (w.on === "left") { q.position.set(-HW - d, 3.5, this.zc); q.rotation.y = Math.PI / 2; }
      if (w.on === "top") { q.position.set(0, HH + d, this.zc); q.rotation.x = Math.PI / 2; }
      scene.add(q);
    }
    /* the veil in the doorway: glowing and opaque from afar, clear once you reach it */
    this.veilMat = this.skyMat(cfg.veilA || cfg.skyA, cfg.veilB || cfg.skyB, 0, 5.6, cfg.sunDisc || 0);
    this.veilMat.transparent = true; this.veilMat.depthWrite = false;
    const veil = this.veil = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2.4, HH * 1.2), this.veilMat);
    veil.position.set(0, HH / 2, this.zf - THICK * (isLast ? 1.4 : 0.98)); this.veilScene = new THREE.Scene(); veil.updateMatrixWorld(); this.veilScene.add(veil);
    /* light in the air */
    if (cfg.air && w) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(HW * 2, HH, len), new THREE.ShaderMaterial({
        vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, uniforms: this.u, side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      b.position.set(0, HH / 2, zc); b.frustumCulled = false; b.updateMatrixWorld(); this.beam = b; this.air = new THREE.Scene(); this.air.add(b);
    }
  }

  skyMat(a, b, y0, y1, disc) {
    return new THREE.ShaderMaterial({ vertexShader: BEAM_VERT, fragmentShader: SKY_FRAG, side: THREE.DoubleSide,
      uniforms: { uSkyA: { value: C(a) }, uSkyB: { value: C(b) }, uSunDir: this.u.uSun, uSunCol: { value: C(this.cfg.sun).multiplyScalar(1.2) }, uAlpha: { value: 1 }, uSunSize: { value: disc }, uY0: { value: y0 }, uY1: { value: y1 } } });
  }

  /** stone plinths, steps and blocks: same plaster, same light */
  solid(geo, x, y, z, ry = 0) { const o = new THREE.Mesh(geo, this.plaster); o.position.set(x, y, this.zc + z); o.rotation.y = ry; o.layers.enable(1); this.scene.add(o); return o; }
  drum(r, h, x, y, z) {
    const b = 0.04, p = [[0, h], [r - b - 0.03, h], [r - b, h], [r - b * 0.3, h - b * 0.3], [r, h - b], [r, h - b - 0.03], [r, 0]].map((q) => new THREE.Vector2(...q));
    return this.solid(new THREE.LatheGeometry(p.reverse(), 128), x, y, z);
  }
  occ(i, x, y, z, r) { this.u.uOcc.value[i].set(x, y, this.zc + z, r); }

  /** product materials that receive the same window light and shadows as the walls */
  phys(p = {}) {
    const { vao, bump, bumpF, color2, tint, ...rest } = p;
    const m = new THREE.MeshPhysicalMaterial(rest), u = this.u, extra = { uBump: { value: bump || 0 }, uBumpF: { value: bumpF || 8 } };
    m.userData.u = extra;
    m.onBeforeCompile = (s) => {
      for (const k of ["uNoise", "uGobo", "uGoboO", "uGoboX", "uGoboY", "uGoboN", "uGoboP", "uSun", "uSunSoft", "uShadow", "uShadowM", "uShadowOn"]) s.uniforms[k] = u[k];
      Object.assign(s.uniforms, extra);
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vWp; varying vec3 vOp; varying vec3 vWn;${vao ? "attribute float vao; varying float vAoV;" : ""}`)
        .replace("#include <project_vertex>", `#include <project_vertex>
          vec4 wpp = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
          wpp = instanceMatrix * wpp;
          #endif
          vWp = (modelMatrix * wpp).xyz; vOp = position; vWn = normalize(mat3(modelMatrix) * objectNormal);${vao ? "vAoV = vao;" : ""}`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vWp; varying vec3 vOp; varying vec3 vWn; uniform mat3 normalMatrix; uniform float uBump, uBumpF;${vao ? "varying float vAoV;" : ""}\n${COMMON}${WINDOWS}${SHADOW_LITE}\n${tint?.head || ""}`)
        .replace("#include <color_fragment>", `#include <color_fragment>\n${tint?.color || ""}`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${tint?.rough || ""}`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${tint?.emissive || ""}`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          if (uBump > 0.) {
            vec3 pp = vOp * uBumpF; vec3 a = noised(pp.xy + 3.7), b = noised(pp.yz + 9.2), c2 = noised(pp.zx + 5.1);
            vec3 gg = vec3(a.y + c2.z, a.z + b.y, b.z + c2.y);
            gg = normalMatrix * gg;
            normal = normalize(normal - uBump * (gg - dot(gg, normal) * normal));
          }`)
        .replace("#include <lights_fragment_begin>", THREE.ShaderChunk.lights_fragment_begin.replace("getDirectionalLightInfo( directionalLight, directLight );",
          `getDirectionalLightInfo( directionalLight, directLight );
          { float sv = sunThrough(vWp); if (sv > .001) sv *= objectShadow(vWp, normalize(vWn), ign(gl_FragCoord.xy)); directLight.color *= sv; }`))
        .replace("#include <aomap_fragment>", vao ? `reflectedLight.indirectDiffuse *= vAoV; reflectedLight.indirectSpecular *= mix(vAoV, 1., .3);
          #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= mix(vAoV, 1., .3);
          #endif` : "#include <aomap_fragment>");
    };
    m.customProgramCacheKey = () => JSON.stringify([!!vao, tint?.key || ""]);
    return m;
  }

  /** reflections: a small photographic set in this room's colours */
  environment() {
    const c = this.cfg, s = new THREE.Scene(), a = c.amb ?? 1, W = C(c.wall), sky = C(c.sky), gr = C(c.ground);
    const bm = (col, i = 1) => new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(i), side: THREE.DoubleSide });
    const wl = W.clone().multiply(sky.clone().lerp(gr, 0.5)).multiplyScalar(a), fl = C(c.floor).multiply(sky).multiplyScalar(a * 0.8), ce = W.clone().multiply(sky).lerp(sky, 0.7).multiplyScalar(a * 1.5);
    s.add(new THREE.Mesh(new THREE.BoxGeometry(14, 7, 14), [bm(wl), bm(wl), bm(ce), bm(fl), bm(wl), bm(wl)]));
    const panel = (x, y, z, w, h, col, i) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bm(C(col), i)); q.position.set(x, y, z); q.lookAt(0, 0, 0); s.add(q); };
    for (const p of c.studio || []) panel(...p);
    pmrem ||= new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(s, 0.015).texture;
    this.scene.environmentIntensity = c.envI ?? 1;
  }

  setDecal(tex) { this.u.uDecal.value = tex; this.u.uDecalA.value = tex ? (this.cfg.decal?.a ?? 0.9) : 0; }

  shadow(target) {
    const r = this.renderer;
    if (!this.rt) {
      this.rt = new THREE.WebGLRenderTarget(896, 896, { depthTexture: new THREE.DepthTexture(896, 896, THREE.UnsignedIntType), stencilBuffer: false });
      this.rt.depthTexture.minFilter = this.rt.depthTexture.magFilter = THREE.NearestFilter;
      const e = this.cfg.shadowSize || 3.4;
      this.scam = new THREE.OrthographicCamera(-e, e, e, -e, 1, 26); this.scam.layers.set(1);
      this.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
      this.u.uShadow.value = this.rt.depthTexture;
    }
    const s = this.u.uSun.value, t = target || new THREE.Vector3(0, 1.2, this.zc);
    this.scam.position.copy(t).addScaledVector(s, 13); this.scam.up.set(0, Math.abs(s.y) > 0.9 ? 0 : 1, Math.abs(s.y) > 0.9 ? 1 : 0); this.scam.lookAt(t); this.scam.updateMatrixWorld();
    this.u.uShadowM.value.multiplyMatrices(this.scam.projectionMatrix, this.scam.matrixWorldInverse);
    const env = this.scene.environment; this.scene.environment = null; this.u.uShadowOn.value = 0;
    this.scene.overrideMaterial = this.depthMat; const old = r.getRenderTarget();
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.scam); r.setRenderTarget(old);
    this.scene.overrideMaterial = null; this.scene.environment = env; this.u.uShadowOn.value = 1;
  }
}
