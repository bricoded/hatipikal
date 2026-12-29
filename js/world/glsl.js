/**
 * Shared light model.
 *
 * Sunlight is not a texture or a shadow map here: for every pixel we trace one ray
 * towards the sun and test it against the window it came through. That gives a crisp
 * edge near the window and a soft one far away, exactly like real sun, at almost no
 * cost, and it lets the sun move while you scroll.
 */
export const COMMON = /* glsl */ `
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
/* value noise and its slope, read from one small tile */
uniform sampler2D uNoise;
vec3 noised(vec2 x){ vec3 t = texture2D(uNoise, x / 64.).xyz; return vec3(t.x, (t.yz - .5) * 4.); }
float noise0(vec2 x){ return textureLod(uNoise, x / 64., 0.).x; }
`;

export const LETTER = /* glsl */ `
float sdArch(vec2 p, float hw, float h){
  p.x = abs(p.x);
  float cy = h - hw;
  if (p.y > cy) return length(p - vec2(0., cy)) - hw;
  return max(p.x - hw, -p.y);
}
float sdRect(vec2 p, vec2 b){ vec2 d = abs(p) - b; return min(max(d.x, d.y), 0.) + length(max(d, 0.)); }
/* the lowercase h of the wordmark: 3.5 m wide, 5.6 m tall, origin at bottom centre */
float sdLetter(vec2 p){
  float stem = sdRect(p - vec2(-1.175, 2.8), vec2(.575, 2.8));
  float shoulder = max(sdArch(p, 1.75, 3.9), -sdArch(p, .6, 2.75));
  return min(stem, shoulder);
}
`;

export const WINDOWS = /* glsl */ `
uniform int uGobo;            /* which opening the sun comes through */
uniform vec3 uGoboO, uGoboX, uGoboY, uGoboN;
uniform vec4 uGoboP;
uniform vec3 uSun;            /* direction to the sun */
uniform float uSunSoft;

${LETTER}
float sdWindow(vec2 q){
  if (uGobo == 0) return sdLetter(q / uGoboP.x) * uGoboP.x;
  if (uGobo == 1) {                                   /* tall slots: spacing, half width, height, count */
    float id = clamp(floor(q.x / uGoboP.x + .5), -uGoboP.w, uGoboP.w);
    return sdRect(q - vec2(id * uGoboP.x, uGoboP.z * .5 + .35), vec2(uGoboP.y, uGoboP.z * .5));
  }
  if (uGobo == 2) return length(q) - uGoboP.x;        /* round skylight */
  if (uGobo == 3) { float id = clamp(floor(q.x / uGoboP.z + .5), -uGoboP.w, uGoboP.w); return sdArch(q - vec2(id * uGoboP.z, 0.), uGoboP.x, uGoboP.y); }
  if (uGobo == 4) return sdRect(q, uGoboP.xy);        /* slit */
  return 1.;
}
float sunThrough(vec3 P){
  if (uGobo > 4) return 0.;
  float dn = dot(uSun, uGoboN);
  if (abs(dn) < 1e-3) return 0.;
  float t = dot(uGoboO - P, uGoboN) / dn;
  if (t < 0.) return 0.;
  vec3 h = P + uSun * t - uGoboO;
  vec2 q = vec2(dot(h, uGoboX), dot(h, uGoboY));
  /* the wall is 0.9 m thick, so the ray has to clear both faces */
  vec3 h2 = h + uSun * (.9 / abs(dn));
  vec2 q2 = vec2(dot(h2, uGoboX), dot(h2, uGoboY));
  float d = max(sdWindow(q), sdWindow(q2));
  float pen = .006 + t * uSunSoft;
  return smoothstep(pen, -pen, d);
}
`;

export const SHADOW = /* glsl */ `
uniform sampler2D uShadow;
uniform mat4 uShadowM;
uniform float uShadowOn;
vec2 vogel(int i, float n, float a){ float r = sqrt((float(i) + .5) / n), th = float(i) * 2.39996 + a; return r * vec2(cos(th), sin(th)); }
float objectShadow(vec3 P, vec3 N, float px){
  if (uShadowOn < .5) return 1.;
  vec4 c = uShadowM * vec4(P + N * .025, 1.);
  vec3 u = c.xyz * .5 + .5;
  if (u.x < .02 || u.y < .02 || u.x > .98 || u.y > .98 || u.z > 1.) return 1.;
  float z = u.z - .0012, a = px * 6.2831, sum = 0., n = 0.;
  for (int i = 0; i < 6; i++) {
    float d = textureLod(uShadow, u.xy + vogel(i, 6., a) * .022, 0.).r;
    if (d < z) { sum += d; n += 1.; }
  }
  if (n < .5) return 1.;
  float w = clamp((z - sum / n) * .16, .0011, .03), s = 0.;
  for (int i = 0; i < 12; i++) s += step(z, textureLod(uShadow, u.xy + vogel(i, 12., a) * w, 0.).r);
  return s / 12.;
}
`;

/* the lighter version the products use */
export const SHADOW_LITE = /* glsl */ `
uniform sampler2D uShadow;
uniform mat4 uShadowM;
uniform float uShadowOn;
float objectShadow(vec3 P, vec3 N, float px){
  if (uShadowOn < .5) return 1.;
  vec3 u = (uShadowM * vec4(P + N * .03, 1.)).xyz * .5 + .5;
  if (u.x < .02 || u.y < .02 || u.x > .98 || u.y > .98) return 1.;
  float a = px * 6.2831, s = 0.; vec2 e = vec2(cos(a), sin(a)) * .0035, f = vec2(-e.y, e.x);
  s += step(u.z - .0042, textureLod(uShadow, u.xy + e, 0.).r) + step(u.z - .0042, textureLod(uShadow, u.xy - e, 0.).r);
  s += step(u.z - .0042, textureLod(uShadow, u.xy + f * .5, 0.).r) + step(u.z - .0042, textureLod(uShadow, u.xy - f * .5, 0.).r);
  return s * .25;
}
`;

/* Plaster, stone and water: everything architectural uses this one shader. */
export const PLASTER_VERT = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying vec2 vUv2;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv2 = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const PLASTER_FRAG = /* glsl */ `
precision highp float;
varying vec3 vW; varying vec3 vN; varying vec2 vUv2;
uniform vec3 uAlbedo, uFloorC, uSunC, uSky, uGround, uHaze;
uniform float uHazeD, uWet, uTime, uAmb, uRelief;
uniform vec3 uBoxMin, uBoxMax;
uniform vec4 uOcc[4];
uniform vec4 uGlowP[2]; uniform vec3 uGlowC[2];
uniform vec4 uPulse;                 /* xyz centre, w radius of the travelling wave */
uniform vec3 uPulseC;
uniform sampler2D uDecal; uniform vec4 uDecalR; uniform float uDecalZ, uDecalA; uniform vec3 uDecalC;
uniform vec4 uRip[6];                /* cursor ripples: x, z, age, strength */
uniform vec3 uSkyA, uSkyB; uniform float uReflZ; uniform float uAlpha;
${COMMON}${WINDOWS}${SHADOW}
vec3 windowGlow(vec2 q){ return mix(uSkyA, uSkyB, smoothstep(0., 6., q.y)); }
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float px = ign(gl_FragCoord.xy);
  bool isFloor = N.y > .7 && vW.y < .04;
  vec2 q = abs(N.y) > .6 ? vW.xz : (abs(N.x) > .6 ? vW.zy : vW.xy);

  /* hand-trowelled surface: broad mottling, fine relief that only shows in raking light */
  vec3 n1 = noised(q * .7 + 3.1), n2 = noised(q * vec2(3.1, 4.3)), n3 = noised(q * 17.);
  float mott = (n1.x - .5) * .10 + (n2.x - .5) * .05 + (n3.x - .5) * .025;
  vec3 alb = (isFloor ? uFloorC : uAlbedo) * (1. + mott);
  vec2 g = (n1.yz * .35 + n2.yz * .30 + n3.yz * .22) * uRelief * (isFloor ? .35 : 1.);
  vec3 T = abs(N.y) > .6 ? vec3(1,0,0) : (abs(N.x) > .6 ? vec3(0,0,1) : vec3(1,0,0));
  vec3 B = abs(N.y) > .6 ? vec3(0,0,1) : vec3(0,1,0);
  vec3 Nr = normalize(N - (T * g.x + B * g.y));

  /* the hour, painted on the wall */
  if (uDecalA > .001 && N.z > .7 && abs(vW.z - uDecalZ) < .12) {
    vec2 d = (vW.xy - uDecalR.xy) / uDecalR.zw;
    if (d.x > 0. && d.x < 1. && d.y > 0. && d.y < 1.) {
      float a = texture2D(uDecal, d).a;
      alb = mix(alb, uDecalC * (1. + mott), a * uDecalA);
    }
  }

  /* corners collect shade */
  vec3 a0 = vW - uBoxMin, a1 = uBoxMax - vW;
  float ao = 1.;
  if (abs(N.x) < .6) ao *= (1. - .34 * exp(-max(a0.x, 0.) * 1.15)) * (1. - .34 * exp(-max(a1.x, 0.) * 1.15));
  if (abs(N.y) < .6) ao *= (1. - .42 * exp(-max(a0.y, 0.) * 1.25)) * (1. - .36 * exp(-max(a1.y, 0.) * .95));
  if (abs(N.z) < .6) ao *= (1. - .32 * exp(-max(a0.z, 0.) * 1.15)) * (1. - .32 * exp(-max(a1.z, 0.) * 1.15));
  for (int i = 0; i < 4; i++) {
    vec3 d = uOcc[i].xyz - vW; float r = uOcc[i].w; if (r <= 0.) continue;
    float l2 = dot(d, d);
    ao *= 1. - .8 * clamp(max(dot(N, d) / sqrt(l2), 0.) * r * r / l2, 0., 1.);
  }

  vec3 amb = mix(uGround, uSky, Nr.y * .5 + .5) * uAmb;
  /* one bounce: the lit patch becomes a soft lamp of its own */
  for (int i = 0; i < 2; i++) {
    vec3 d = uGlowP[i].xyz - vW; float l2 = dot(d, d), r = uGlowP[i].w;
    amb += uGlowC[i] * (dot(Nr, d) / sqrt(l2 + .001) * .5 + .5) / (1. + l2 / (r * r));
  }
  if (uPulse.w > 0.) {
    float l = distance(vW, uPulse.xyz), w = (l - uPulse.w) / 1.1;
    amb += uPulseC * exp(-w * w) / (1. + l * l * .06);
  }
  float nl = max(dot(Nr, uSun), 0.);
  float sun = nl > 0. ? sunThrough(vW + N * .002) : 0.;
  if (sun > .001) sun *= objectShadow(vW, N, px);
  vec3 col = alb * (amb * ao + uSunC * nl * sun);

  /* shallow water: analytic reflection of the window, broken by ripples */
  if (uWet > 0. && isFloor) {
    vec2 w = vec2(0.);
    w += noised(vW.xz * 1.1 + uTime * vec2(.10, .16)).yz * .010;
    w += noised(vW.xz * 3.7 - uTime * vec2(.21, .13)).yz * .006;
    for (int i = 0; i < 6; i++) {
      if (uRip[i].w <= 0.) continue;
      vec2 d = vW.xz - uRip[i].xy; float l = length(d) + 1e-3, a = uRip[i].z;
      float e = exp(-pow((l - a * 1.7) * 2.6, 2.)) * uRip[i].w * exp(-a * 1.3);
      w += d / l * cos((l - a * 1.7) * 15.) * e * .16;
    }
    vec3 Nw = normalize(vec3(-w.x, 1., -w.y));
    vec3 R = reflect(-V, Nw);
    float fr = .05 + .95 * pow(1. - max(dot(V, Nw), 0.), 4.);
    vec3 rc = uAlbedo * (uSky * .5 + uGround * .5) * uAmb * .8;
    if (R.z < -.01) {
      float t = (uReflZ - vW.z) / R.z;
      vec3 h = vW + R * t;
      vec2 hq = h.xy - uGoboO.xy;
      if (uGobo == 0) {
        float d = sdWindow(hq), s = .015 + t * .004;
        rc = mix(rc, windowGlow(hq) * 1.05, smoothstep(s, -s, d));
        rc += uSunC * .05 * exp(-max(d, 0.) * .9);
      }
    }
    col = mix(col * .62, rc, clamp(fr * uWet, 0., 1.));
    vec3 H = normalize(uSun + V);
    col += uSunC * pow(max(dot(Nw, H), 0.), 420.) * sun * 1.4 * uWet;
  }

  float dist = distance(cameraPosition, vW);
  col = mix(col, uHaze, 1. - exp(-dist * uHazeD));
  gl_FragColor = vec4(col, uAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += (px - .5) / 160.;
}`;

/* Air: short ray-march through the room, testing the same window. */
export const BEAM_VERT = /* glsl */ `
varying vec3 vW;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const BEAM_FRAG = /* glsl */ `
precision highp float;
varying vec3 vW;
uniform vec3 uBoxMin, uBoxMax, uSunC, uFwd; uniform float uAir, uTime; uniform sampler2D uDepth; uniform vec2 uRes;
${COMMON}${WINDOWS}
void main(){
  vec3 ro = cameraPosition, rd = normalize(vW - ro);
  vec3 inv = 1. / rd, a = (uBoxMin - ro) * inv, b = (uBoxMax - ro) * inv;
  vec3 mn = min(a, b), mx = max(a, b);
  float t0 = max(max(mn.x, max(mn.y, mn.z)), 0.), t1 = min(mx.x, min(mx.y, mx.z));
  if (t1 <= t0) discard;
  float z = textureLod(uDepth, gl_FragCoord.xy / uRes, 0.).r;
  float vz = (.05 * 90.) / (90. - z * (90. - .05));
  t1 = min(t1, min(t0 + 22., vz / max(dot(rd, uFwd), .05)));
  if (t1 <= t0) discard;
  const int S = 22;
  float dt = (t1 - t0) / float(S), t = t0 + dt * ign(gl_FragCoord.xy), s = 0.;
  for (int i = 0; i < S; i++) {
    vec3 p = ro + rd * t;
    s += sunThrough(p) * (.7 + .6 * noise0(p.xz * .8 + p.y * .6 + uTime * .05));
    t += dt;
  }
  float c = dot(rd, uSun), g = .55;
  float ph = (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5) * .35 + .25;
  vec3 col = uSunC * s * dt * uAir * ph;
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
  }`;

/* What you see through an opening: the sky at that hour, or the haze of the next room. */
export const SKY_FRAG = /* glsl */ `
precision highp float;
varying vec3 vW;
uniform vec3 uSkyA, uSkyB, uSunDir, uSunCol; uniform float uAlpha, uSunSize, uY0, uY1;
${COMMON}
void main(){
  vec3 rd = normalize(vW - cameraPosition);
  float h = clamp((vW.y - uY0) / (uY1 - uY0), 0., 1.);
  vec3 col = mix(uSkyA, uSkyB, smoothstep(0., 1., h));
  float c = max(dot(rd, uSunDir), 0.);
  col += uSunCol * (pow(c, 900.) * 3. * uSunSize + pow(c, 24.) * .35 * uSunSize);
  gl_FragColor = vec4(col, uAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb += (ign(gl_FragCoord.xy) - .5) / 160.;
}`;
