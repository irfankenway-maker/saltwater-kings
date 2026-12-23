// Small maths helpers shared by everything. No DOM, no three.js.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const wrap = (a) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const dampAngle = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt));
export const hyp = (x, z) => Math.sqrt(x * x + z * z);
export const rgb = (h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Repeatable random numbers, so the island is the same every time. */
export function rng(seed) {
  let s = seed >>> 0;
  const r = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  r.range = (a, b) => a + r() * (b - a);
  r.int = (n) => Math.floor(r() * n);
  r.pick = (a) => a[Math.floor(r() * a.length)];
  return r;
}
export const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise2(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), a), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), a), b);
}

/** A polyline you can walk along by distance. pts: [[x, z], ...] */
export class Path {
  constructor(pts) {
    this.n = pts.length; this.x = new Float32Array(this.n); this.z = new Float32Array(this.n); this.d = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) { this.x[i] = pts[i][0]; this.z[i] = pts[i][1]; if (i) this.d[i] = this.d[i - 1] + hyp(this.x[i] - this.x[i - 1], this.z[i] - this.z[i - 1]); }
    this.len = this.d[this.n - 1];
  }
  seg(s) { let a = 0, b = this.n - 2; while (a < b) { const m = a + b + 1 >> 1; if (this.d[m] <= s) a = m; else b = m - 1; } return a; }
  /** out: {x, z, dx, dz} position and direction */
  at(s, out = {}) {
    s = clamp(s, 0, this.len); const i = this.seg(s), l = this.d[i + 1] - this.d[i] || 1, t = (s - this.d[i]) / l;
    out.dx = (this.x[i + 1] - this.x[i]) / l; out.dz = (this.z[i + 1] - this.z[i]) / l; out.x = lerp(this.x[i], this.x[i + 1], t); out.z = lerp(this.z[i], this.z[i + 1], t); return out;
  }
  /** nearest distance along the path to a point; looks only near `hint` when given */
  near(x, z, hint = -1, span = 14) {
    let best = 1e9, bs = 0; const a = hint < 0 ? 0 : this.seg(Math.max(0, hint - span)), b = hint < 0 ? this.n - 2 : this.seg(Math.min(this.len, hint + span));
    for (let i = a; i <= b; i++) { const ex = this.x[i + 1] - this.x[i], ez = this.z[i + 1] - this.z[i], t = clamp(((x - this.x[i]) * ex + (z - this.z[i]) * ez) / (ex * ex + ez * ez || 1)), px = this.x[i] + ex * t - x, pz = this.z[i] + ez * t - z, q = px * px + pz * pz; if (q < best) { best = q; bs = this.d[i] + t * (this.d[i + 1] - this.d[i]); } }
    this.off = Math.sqrt(best); return bs;
  }
  pts() { return Array.from(this.x, (x, i) => [x, this.z[i]]); }
}
/** Shift a line sideways. Positive is to the right of travel (x east, z south). */
export function offset(pts, o) {
  return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / l * o, p[1] + (b[0] - a[0]) / l * o]; });
}
export const bez2 = (a, c, b, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; });
export const bez3 = (a, c, d, b, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t, p = u * u * u, q = 3 * u * u * t, r = 3 * u * t * t, s = t * t * t; return [p * a[0] + q * c[0] + r * d[0] + s * b[0], p * a[1] + q * c[1] + r * d[1] + s * b[1]]; });
