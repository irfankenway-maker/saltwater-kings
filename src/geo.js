// Builds shapes out of coloured flat faces. Every corner carries: place, facing, colour, and what the surface is made of.
import { BufferGeometry, BufferAttribute } from 'three';
import { noise2, rgb } from './util.js';

/** What a surface is made of. The drawing code in gfx.js gives each its own pattern and light. */
export const K = { plain: 0, window: 1, lamp: 2, leaf: 3, neon: 5, tail: 6, head: 7, siding: 8, roof: 9, plank: 10, mesh: 11, glass: 12, water: 13, stripe: 15, grass: 16, sand: 17, road: 18, slab: 19, beacon: 21, flag: 22, brick: 24, metal: 25, trunk: 26, frond: 27, tuft: 28, redL: 29, blueL: 30, rev: 31, tile: 32, court: 33, pool: 34, sigR: 35, sigY: 36, sigG: 37 };
/** add one of these to a surface to colour it with the first or second colour given to each copy */
export const P1 = 64, P2 = 128;

const T = [];
export class B {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; this.stack = []; }
  // transforms: rows of a 3x3 followed by a move
  push() { this.stack.push(this.m.slice()); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  mul(r, t) { const m = this.m, o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = m[i * 3] * r[j] + m[i * 3 + 1] * r[3 + j] + m[i * 3 + 2] * r[6 + j]; for (let i = 0; i < 3; i++) o[9 + i] = m[i * 3] * t[0] + m[i * 3 + 1] * t[1] + m[i * 3 + 2] * t[2] + m[9 + i]; this.m = o; return this; }
  move(x, y, z) { return this.mul([1, 0, 0, 0, 1, 0, 0, 0, 1], [x, y, z]); }
  rotY(a) { const c = Math.cos(a), s = Math.sin(a); return this.mul([c, 0, s, 0, 1, 0, -s, 0, c], [0, 0, 0]); }
  rotX(a) { const c = Math.cos(a), s = Math.sin(a); return this.mul([1, 0, 0, 0, c, -s, 0, s, c], [0, 0, 0]); }
  rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return this.mul([c, -s, 0, s, c, 0, 0, 0, 1], [0, 0, 0]); }
  scale(x, y = x, z = x) { return this.mul([x, 0, 0, 0, y, 0, 0, 0, z], [0, 0, 0]); }
  at(x, y, z, fn, ry = 0) { this.push().move(x, y, z); if (ry) this.rotY(ry); fn(this); return this.pop(); }
  tp(v) { const m = this.m; return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2] + m[9], m[3] * v[0] + m[4] * v[1] + m[5] * v[2] + m[10], m[6] * v[0] + m[7] * v[1] + m[8] * v[2] + m[11]]; }

  vert(p, n, c, k, u, v) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.k.push(k, u, v); }
  /** a flat face from corners in order (counter-clockwise from outside); u runs along the first edge, v across it, in metres */
  face(vs, col, kind = K.plain) {
    const c = typeof col === 'number' ? rgb(col) : col, P = vs.map((v) => this.tp(v)), a = P[0], e = [0, 0, 0], n = [0, 0, 0];
    for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; n[0] += (p[1] - q[1]) * (p[2] + q[2]); n[1] += (p[2] - q[2]) * (p[0] + q[0]); n[2] += (p[0] - q[0]) * (p[1] + q[1]); }
    const l = Math.hypot(...n) || 1; n[0] /= l; n[1] /= l; n[2] /= l;
    // for walls u is sideways and v is up; for floors u is x and v is z
    const up = Math.abs(n[1]) > .92; if (up) { e[0] = 1; e[2] = 0; } else { const q = Math.hypot(n[0], n[2]); e[0] = n[2] / q; e[2] = -n[0] / q; }
    const f = up ? [0, 0, 1] : [n[1] * e[2] - n[2] * 0, n[2] * e[0] - n[0] * e[2], 0 - n[1] * e[0]];
    const uv = P.map((p) => { const d = [p[0] - a[0], p[1] - a[1], p[2] - a[2]]; return [d[0] * e[0] + d[2] * e[2], d[0] * f[0] + d[1] * f[1] + d[2] * f[2]]; });
    for (let i = 1; i < P.length - 1; i++) for (const j of [0, i, i + 1]) this.vert(P[j], n, c, kind, uv[j][0], uv[j][1]);
    return this;
  }
  /** a box standing on y, centred on x and z. o: { top, kind, topKind, skip: 'tbfrlk' } */
  box(x, y, z, w, h, d, col, o = T) {
    const a = x - w / 2, b = x + w / 2, e = z - d / 2, f = z + d / 2, t = y + h, k = o.kind ?? 0, s = o.skip ?? '';
    if (!s.includes('t')) this.face([[a, t, f], [b, t, f], [b, t, e], [a, t, e]], o.top ?? col, o.topKind ?? (o.top !== undefined ? 0 : k));
    if (!s.includes('b')) this.face([[a, y, e], [b, y, e], [b, y, f], [a, y, f]], col, k);
    if (!s.includes('f')) this.face([[a, y, f], [b, y, f], [b, t, f], [a, t, f]], col, k);
    if (!s.includes('k')) this.face([[b, y, e], [a, y, e], [a, t, e], [b, t, e]], col, k);
    if (!s.includes('r')) this.face([[b, y, f], [b, y, e], [b, t, e], [b, t, f]], col, k);
    if (!s.includes('l')) this.face([[a, y, e], [a, y, f], [a, t, f], [a, t, e]], col, k);
    return this;
  }
  /** a box narrower at the top: tw, td are the top's size */
  taper(x, y, z, w, h, d, tw, td, col, kind = 0, dz = 0) {
    const lo = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]].map(([p, q]) => [x + p, y, z + q]), hi = [[-tw / 2, td / 2], [tw / 2, td / 2], [tw / 2, -td / 2], [-tw / 2, -td / 2]].map(([p, q]) => [x + p, y + h, z + q + dz]);
    this.face(hi, col, kind).face(lo.slice().reverse(), col, kind);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.face([lo[i], lo[j], hi[j], hi[i]], col, kind); }
    return this;
  }
  /** upright round shape; r0 at the bottom, r1 at the top */
  cyl(x, y, z, r0, r1, h, seg, col, kind = 0, cap = true, topCol = col) {
    const ring = (r, q) => Array.from({ length: seg }, (_, i) => { const a = (i + .5) / seg * Math.PI * 2; return [x + Math.sin(a) * r, q, z + Math.cos(a) * r]; }), lo = ring(r0, y), hi = ring(r1, y + h);
    for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; if (r1 < .001) this.face([lo[i], lo[j], hi[i]], col, kind); else if (r0 < .001) this.face([lo[i], hi[j], hi[i]], col, kind); else this.face([lo[i], lo[j], hi[j], hi[i]], col, kind); }
    if (cap && r1 > .001) this.face(hi, topCol, kind); if (cap && r0 > .001) this.face(lo.slice().reverse(), col, kind); return this;
  }
  /** a bar between two points */
  bar(a, b, r, col, seg = 4, kind = 0, r1 = r) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, w = d.map((q) => q / l), h = Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    let u = [h[1] * w[2] - h[2] * w[1], h[2] * w[0] - h[0] * w[2], h[0] * w[1] - h[1] * w[0]]; const m = Math.hypot(...u); u = u.map((q) => q / m); const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const ring = (o, q) => Array.from({ length: seg }, (_, i) => { const t = (i + .5) / seg * Math.PI * 2, c = Math.cos(t) * q, s = Math.sin(t) * q; return [o[0] + u[0] * c + v[0] * s, o[1] + u[1] * c + v[1] * s, o[2] + u[2] * c + v[2] * s]; }), lo = ring(a, r), hi = ring(b, r1);
    for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; this.face([lo[i], lo[j], hi[j], hi[i]], col, kind); }
    this.face(hi, col, kind); this.face(lo.slice().reverse(), col, kind); return this;
  }
  /** a roof with two slopes; the ridge runs along x */
  gable(x, y, z, w, h, d, col, o = T) {
    const v = o.over ?? .45, a = x - w / 2 - v, b = x + w / 2 + v, dz = d / 2 + v, lo = y - v * h / (d / 2), t = .14, k = o.kind ?? K.roof, tr = o.trim ?? 0xf2ead8;
    this.face([[a, lo + t, z + dz], [b, lo + t, z + dz], [b, y + h + t, z], [a, y + h + t, z]], col, k); this.face([[b, lo + t, z - dz], [a, lo + t, z - dz], [a, y + h + t, z], [b, y + h + t, z]], col, k);
    this.face([[a, lo, z + dz], [b, lo, z + dz], [b, lo + t, z + dz], [a, lo + t, z + dz]], tr).face([[b, lo, z - dz], [a, lo, z - dz], [a, lo + t, z - dz], [b, lo + t, z - dz]], tr);
    for (const [q, s] of [[a, -1], [b, 1]]) { const f1 = [[q, lo, z + dz], [q, lo + t, z + dz], [q, y + h + t, z], [q, y + h, z]], f2 = [[q, lo + t, z - dz], [q, lo, z - dz], [q, y + h, z], [q, y + h + t, z]]; this.face(s > 0 ? f1.reverse() : f1, tr).face(s > 0 ? f2.reverse() : f2, tr); }
    this.face([[b, lo, z + dz], [a, lo, z + dz], [a, y + h, z], [b, y + h, z]], 0x8a7a80).face([[a, lo, z - dz], [b, lo, z - dz], [b, y + h, z], [a, y + h, z]], 0x8a7a80);
    if (o.wall !== undefined) { const wk = o.wallKind ?? K.siding, A = x - w / 2, C = x + w / 2; this.face([[A, y, z - d / 2], [A, y, z + d / 2], [A, y + h, z]], o.wall, wk).face([[C, y, z + d / 2], [C, y, z - d / 2], [C, y + h, z]], o.wall, wk); }
    return this;
  }
  /** a roof with four slopes */
  hip(x, y, z, w, h, d, col, o = T) {
    const v = o.over ?? .5, k = o.kind ?? K.roof, a = x - w / 2 - v, b = x + w / 2 + v, e = z - d / 2 - v, f = z + d / 2 + v, r = Math.max(0, (w - d) / 2) + (w > d ? 0 : .01), q = Math.max(0, (d - w) / 2), t = y + h, tr = o.trim ?? 0xf2ead8;
    const R = [[x - r, t, z + q], [x + r, t, z + q], [x + r, t, z - q], [x - r, t, z - q]];
    this.face([[a, y, f], [b, y, f], R[1], R[0]], col, k).face([[b, y, e], [a, y, e], R[3], R[2]], col, k).face([[b, y, f], [b, y, e], R[2], R[1]], col, k).face([[a, y, e], [a, y, f], R[0], R[3]], col, k);
    this.box(x, y - .16, z, w + v * 2, .16, d + v * 2, tr, { skip: 't' }); return this;
  }
  /** a lumpy ball, for leaves and bushes */
  blob(x, y, z, rx, ry, rz, col, kind = K.leaf, detail = 1, lump = .18, seed = 1) {
    const ph = (1 + Math.sqrt(5)) / 2; let V = [[-1, ph, 0], [1, ph, 0], [-1, -ph, 0], [1, -ph, 0], [0, -1, ph], [0, 1, ph], [0, -1, -ph], [0, 1, -ph], [ph, 0, -1], [ph, 0, 1], [-ph, 0, -1], [-ph, 0, 1]].map((v) => { const l = Math.hypot(...v); return v.map((q) => q / l); });
    let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let q = 0; q < detail; q++) { const M = new Map(), mid = (a, b) => { const key = a < b ? a * 4096 + b : b * 4096 + a; if (!M.has(key)) { const m = V[a].map((v, i) => v + V[b][i]), l = Math.hypot(...m); V.push(m.map((v) => v / l)); M.set(key, V.length - 1); } return M.get(key); }; F = F.flatMap(([a, b, c]) => { const d = mid(a, b), e = mid(b, c), f = mid(c, a); return [[a, d, f], [b, e, d], [c, f, e], [d, e, f]]; }); }
    const c = typeof col === 'number' ? rgb(col) : col, P = V.map((v) => { const g = 1 + lump * (noise2(v[0] * 2.3 + seed * 7.7 + 9, v[2] * 2.3 + v[1] * 3.1 + seed * 3.3) * 2 - 1); return this.tp([x + v[0] * rx * g, y + v[1] * ry * g, z + v[2] * rz * g]); });
    const o = this.tp([0, 0, 0]), N = V.map((v) => { const q = this.tp([v[0] / rx, v[1] / ry, v[2] / rz]), d = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], l = Math.hypot(...d) || 1; return d.map((w) => w / l); });
    for (const f of F) for (const i of f) this.vert(P[i], N[i], c, kind, V[i][0], V[i][1]); return this;
  }
  /** upright letters made of blocks, facing +z, centred */
  text(str, x, y, z, px, col, kind = K.neon, deep = .08) {
    const w = str.length * 6 - 1; let q = -w / 2;
    for (const ch of str) { const g = FONT[ch] ?? FONT['?']; for (let r = 0; r < 7; r++) { const bits = g[r]; for (let c = 0; c < 5; c++) { if (!(bits >> (4 - c) & 1)) continue; let e = c; while (e + 1 < 5 && bits >> (4 - e - 1) & 1) e++; const n = e - c + 1; this.box(x + (q + c + n / 2) * px, y + (6 - r) * px, z, n * px, px, deep, col, { kind, skip: 'kb' }); c = e; } } q += 6; }
    return this;
  }
  get tris() { return this.p.length / 9; }
  build() {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('aCol', new BufferAttribute(new Uint8Array(this.c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255))), 3, true)); g.setAttribute('aK', new BufferAttribute(new Float32Array(this.k), 3)); return g;
  }
}

// Our own small letters, five wide and seven tall. Each number is one row, read as five dots.
const FONT = {}; const rows = {
  A: '0E11111F111111', B: '1E11111E11111E', C: '0E11101010110E', D: '1E11111111111E', E: '1F10101E10101F', F: '1F10101E101010', G: '0E11101713110E', H: '1111111F111111', I: '0E04040404040E', J: '0702020202120C', K: '11121418141211', L: '1010101010101F', M: '111B1515111111', N: '11191513111111', O: '0E11111111110E', P: '1E11111E101010', Q: '0E11111115120D', R: '1E11111E141211', S: '0F10100E01011E', T: '1F040404040404', U: '1111111111110E', V: '11111111110A04', W: '11111115151B11', X: '11110A040A1111', Y: '11110A04040404', Z: '1F01020408101F',
  0: '0E11131519110E', 1: '040C040404040E', 2: '0E11010204081F', 3: '1F02040201110E', 4: '02060A121F0202', 5: '1F101E0101110E', 6: '0608101E11110E', 7: '1F010204080808', 8: '0E11110E11110E', 9: '0E11110F01020C', ' ': '00000000000000', "'": '04040800000000', '!': '04040404040004', '&': '0C12140815120D', '.': '00000000000C0C', '-': '0000001F000000', '$': '040F140E051E04', '?': '0E110102040004', '/': '01010204081010', '+': '0004041F040400',
}; for (const c in rows) FONT[c] = rows[c].match(/../g).map((h) => parseInt(h, 16));
