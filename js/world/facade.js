/** Night façade. Every lit h is one client somewhere in their day. One quad, one shader. */
import * as THREE from "three";
import { COMMON, LETTER } from "./glsl.js";

const PAINT = ["#ffc79a", "#ffd9b8", "#fff0d6", "#dfe8ae", "#ffb088", "#9db9ff", "#ff9276"];
export const CELL = [1.12, 1.5];

export function createFacade(noise) {
  const u = { uNoise: noise, uR: { value: new THREE.Vector2(1, 1) }, uZ: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Vector2() }, uVH: { value: 1.6 }, uM: { value: new THREE.Vector2() },
    uHover: { value: new THREE.Vector2(99, 99) }, uHot: { value: 0 }, uPaint: { value: PAINT.map((c) => new THREE.Color(c)) }, uDim: { value: 1 } };
  const tri = new THREE.BufferGeometry(); tri.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const m = new THREE.Mesh(tri, new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: "void main(){ gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: /* glsl */ `
    precision highp float;
    uniform vec2 uR, uC, uM, uHover; uniform float uZ, uT, uVH, uHot, uDim; uniform vec3 uPaint[7];
    ${COMMON}${LETTER}
    const vec2 CELL = vec2(${CELL[0]}, ${CELL[1]});
    vec3 paint(float h){ int i = int(floor(h * 7.)); return uPaint[i < 0 ? 0 : (i > 6 ? 6 : i)]; }
    void main(){
      vec2 s = (gl_FragCoord.xy - .5 * uR) / uR.y;
      vec2 p = s * uVH + uC;
      float px = uVH / uR.y;
      vec2 id = floor(p / CELL + .5), q = p - id * CELL;
      float h1 = hash21(id + 17.3), h2 = hash21(id * 1.7 + 4.1);
      bool me = abs(id.x) + abs(id.y) < .5;
      /* windows come on from the middle outwards, each at its own moment */
      float lag = length(id * vec2(1., 1.2)) * .075 + h2 * .22;
      float on = me ? 1. : smoothstep(lag, lag + .16, uZ * 1.15) * step(h1, .86);
      float slow = me ? 1. : smoothstep(.0, .12, abs(fract(uT * .013 + h2 * 7.) - .5) * 2. - .04);
      on *= mix(1., slow, .9);
      float hot = (abs(id.x - uHover.x) + abs(id.y - uHover.y) < .5) ? uHot : 0.;
      vec3 c = me ? vec3(1., .78, .50) : paint(h1 * 1.16);
      float d = sdLetter((q + vec2(0., .5)) * 5.6) / 5.6;

      /* plaster wall at night */
      vec3 n = noised(p * 2.2), n2 = noised(p * 11.);
      vec3 wall = vec3(.020, .040, .085) * (1. + (n.x - .5) * .5 + (n2.x - .5) * .22);
      wall *= .8 + .5 * smoothstep(-.5, .5, s.y);
      float rim = smoothstep(.035, .0, d) * step(0., d);
      vec2 dn = vec2(.4, -.9); float relief = dot(n2.yz, dn) * .09;
      vec2 ce = CELL * .5 - abs(q); float fade = me ? 0. : smoothstep(0., .2, min(ce.x, ce.y));
      float dm = sdLetter((p + vec2(0., .5)) * 5.6) / 5.6; wall += vec3(1., .78, .50) * step(0., dm) * (exp(-dm * 6.) * .17 + smoothstep(.035, 0., dm) * .08 + exp(-pow((p.y + .53) / .035, 2.)) * smoothstep(.40, .1, abs(p.x)) * .2) * (1. + relief);
      wall += c * on * fade * (exp(-max(d, 0.) * 9.) * .16 + rim * .10) * (1. + relief) * (1. + .8 * hot);
      wall += c * on * exp(-pow((q.y + .53) / .035, 2.)) * smoothstep(.40, .1, abs(q.x)) * .22 * fade;

      /* the room behind the glass */
      vec3 eye = vec3(uC + uM * uVH * .28, uVH * 1.25), rd = normalize(vec3(p, 0.) - eye);
      vec3 ro = vec3(q, 0.), bx = vec3(.52, .62, 0.); float depth = .95;
      vec3 t3 = vec3((sign(rd.x) * bx.x - ro.x) / rd.x, (sign(rd.y) * bx.y - ro.y) / rd.y, -depth / rd.z);
      float t = min(t3.x, min(t3.y, t3.z)); vec3 hp = ro + rd * t;
      vec3 room = c;
      float k = t == t3.z ? .92 : (t == t3.y ? (rd.y < 0. ? .62 : .8) : .74);
      float corner = (1. - .35 * exp(-(.52 - abs(hp.x)) * 9.)) * (1. - .35 * exp(-(hp.y + .62) * 8.)) * (1. - .3 * exp(-(.62 - hp.y) * 8.)) * (1. - .28 * exp(-(depth + hp.z) * 7.));
      room *= k * corner * (.72 + .5 * exp(-length(hp - vec3(.18 * (h2 - .5), .1, -.7)) * 1.6));
      /* a patch of light inside, shaped by the same letter */
      if (t == t3.z) { float ld = sdLetter((hp.xy + vec2(.02 + .1 * (h2 - .5) - uM.x * .05, .44)) * vec2(9., 8.)) ; room += c * .34 * smoothstep(.35, -.35, ld); }
      room *= 1. + .5 * hot;
      vec3 glass = mix(vec3(.030, .052, .10), room * 1.05, on);
      vec3 col = mix(wall, glass, smoothstep(px, -px, d));
      col *= mix(1., mix(mix(.6, .10, uZ), 1., smoothstep(-.42, .16, s.x)), uDim);
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (ign(gl_FragCoord.xy) - .5) / 160.;
    }` }));
  m.frustumCulled = false; const scene = new THREE.Scene(); scene.add(m); const cam = new THREE.Camera();
  const ease = (x) => x * x * (3 - 2 * x); let hx = 99, hy = 99;
  return { u, scene, cam, cell: null, render(r, W, H, st, z, dt, portrait) {
    const e = ease(Math.min(Math.max(z, 0), 1)), as = W / H; u.uR.value.set(W, H); u.uZ.value = z; u.uT.value = st.t; u.uVH.value = Math.exp(Math.log(portrait ? 2.3 : 1.42) * (1 - e) + Math.log(portrait ? 9.5 : 7.4) * e);
    /* close up the window sits beside the text; far away the wall fills the screen */
    const off = portrait ? 0 : 0.27 * as * (1 - e) + 0.06 * as * e; u.uC.value.set(-off * u.uVH.value + st.mx * 0.03 * u.uVH.value, (portrait ? -0.24 * u.uVH.value : 0) * (1 - e) - st.my * 0.02 * u.uVH.value);
    u.uM.value.set(st.mx, -st.my); u.uDim.value = portrait ? 0 : 1;
    const px = (st.tx * 0.5 * as) * u.uVH.value + u.uC.value.x, py = (-st.ty * 0.5) * u.uVH.value + u.uC.value.y, ix = Math.round(px / CELL[0]), iy = Math.round(py / CELL[1]);
    const inside = z > 0.7 && Math.abs(px - ix * CELL[0]) < 0.36 && Math.abs(py - iy * CELL[1]) < 0.55; 
    if (inside && (ix !== hx || iy !== hy)) { hx = ix; hy = iy; u.uHover.value.set(ix, iy); u.uHot.value = 0; }
    u.uHot.value += ((inside ? 1 : 0) - u.uHot.value) * (1 - Math.exp(-dt * 8)); this.cell = inside ? [ix, iy] : null;
    r.render(scene, cam);
  } };
}
