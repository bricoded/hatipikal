/**
 * Turns a distance function into a smooth mesh (surface nets), with exact normals and
 * baked ambient occlusion. Used for shapes that primitives can't make: the kettlebell's
 * horns flowing into the bell, the coach's one-piece shell.
 */
import * as THREE from "three";

export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const len2 = (x, y) => Math.sqrt(x * x + y * y);
export const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
export const roundBox = (x, y, z, bx, by, bz, r) => {
  const qx = Math.abs(x) - bx + r, qy = Math.abs(y) - by + r, qz = Math.abs(z) - bz + r;
  return Math.min(Math.max(qx, qy, qz), 0) + len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) - r;
};
export const roundRect = (x, y, bx, by, r) => {
  const qx = Math.abs(x) - bx + r, qy = Math.abs(y) - by + r;
  return Math.min(Math.max(qx, qy), 0) + len2(Math.max(qx, 0), Math.max(qy, 0)) - r;
};
/* vertical round cone: r1 at the origin, r2 at height h */
export const roundCone = (x, y, z, r1, r2, h) => {
  const b = (r1 - r2) / h, a = Math.sqrt(1 - b * b), qx = len2(x, z), k = -b * qx + a * y;
  if (k < 0) return len2(qx, y) - r1;
  if (k > a * h) return len2(qx, y - h) - r2;
  return qx * a + y * b - r1;
};
export const capsule = (x, y, z, a, b, ra, rb) => {
  const px = x - a[0], py = y - a[1], pz = z - a[2], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const t = Math.min(Math.max((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0), 1);
  return len3(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
};

export function meshSDF(f, min, max, res = 56, aoField = null) {
  const size = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / res;
  const nx = Math.ceil((max[0] - min[0]) / size) + 1, ny = Math.ceil((max[1] - min[1]) / size) + 1, nz = Math.ceil((max[2] - min[2]) / size) + 1;
  const g = new Float32Array(nx * ny * nz), id = (x, y, z) => x + nx * (y + ny * z);
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++)
    g[id(x, y, z)] = f(min[0] + x * size, min[1] + y * size, min[2] + z * size);
  const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const E = [[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];
  const c = new Float32Array(8);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let m = 0;
    for (let i = 0; i < 8; i++) { c[i] = g[id(x + (i & 1), y + ((i >> 1) & 1), z + (i >> 2))]; if (c[i] < 0) m |= 1 << i; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) {
      if ((c[a] < 0) === (c[b] < 0)) continue;
      const t = c[a] / (c[a] - c[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t;
      sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
      sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++;
    }
    vid[id(x, y, z)] = pos.length / 3;
    pos.push(min[0] + (x + sx / n) * size, min[1] + (y + sy / n) * size, min[2] + (z + sz / n) * size);
  }
  const quad = (a, b, c2, d, flip) => { if (a < 0 || b < 0 || c2 < 0 || d < 0) return; flip ? idx.push(a, c2, b, a, d, c2) : idx.push(a, b, c2, a, c2, d); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const s = g[id(x, y, z)] < 0;
    if (s !== g[id(x + 1, y, z)] < 0) quad(vid[id(x, y - 1, z - 1)], vid[id(x, y, z - 1)], vid[id(x, y, z)], vid[id(x, y - 1, z)], !s);
    if (s !== g[id(x, y + 1, z)] < 0) quad(vid[id(x - 1, y, z - 1)], vid[id(x - 1, y, z)], vid[id(x, y, z)], vid[id(x, y, z - 1)], !s);
    if (s !== g[id(x, y, z + 1)] < 0) quad(vid[id(x - 1, y - 1, z)], vid[id(x, y - 1, z)], vid[id(x, y, z)], vid[id(x - 1, y, z)], !s);
  }
  const N = pos.length / 3, nor = new Float32Array(N * 3), ao = new Float32Array(N), e = size * 0.4, F = aoField || f;
  for (let i = 0; i < N; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], gx, gy, gz;
    for (let k = 0; k < 3; k++) {
      gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e);
      const l = len3(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      if (k < 2) { const d = f(x, y, z); x -= gx * d; y -= gy * d; z -= gz * d; }
    }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    nor[i * 3] = gx; nor[i * 3 + 1] = gy; nor[i * 3 + 2] = gz;
    let o = 0, w = 1;
    for (let k = 1; k <= 5; k++) { const h = k * 0.055; o += (h - F(x + gx * h, y + gy * h, z + gz * h)) * w; w *= 0.72; }
    ao[i] = Math.min(Math.max(1 - 1.9 * o, 0.12), 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setAttribute("vao", new THREE.BufferAttribute(ao, 1));
  geo.setIndex(idx);
  return geo;
}
