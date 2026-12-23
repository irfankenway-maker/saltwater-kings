// Pelican Key: the plan of the island. The streets and the coast are drawn by hand; the rest is filled in by rule.
// Pure data, no drawing: x is east, z is south, y is up, all in metres.
import { Path, offset, bez2, bez3, clamp, hyp, lerp, noise2, rng, smooth } from './util.js';

export const Z = { sea: 0, sand: 1, grass: 2, road: 3, walk: 4, lot: 5, pier: 6 };
export const SEA = -.95, WALK = 2.3, KERB = .13;
export const GRID = { x0: -352, z0: -222, s: .5, w: 1440, h: 860 };
const LANE = 3.6;

// ---- the hand-drawn part ----
const NODES = { A: [-326, -26], B: [-205, -40], C: [-62, 2], D: [88, 20], E: [212, -22], N: [298, -60], F: [-212, -142], G: [-76, -124], H: [76, -98], I: [194, -130], J: [-196, 80], K: [-52, 106], L: [100, 112], M: [224, 74] };
const STREETS = [
  { name: 'PALMERA BOULEVARD', wide: true, at: 'ABCDE' }, { name: 'LIGHTHOUSE ROAD', at: 'EN' }, { name: 'HARBOR STREET', at: 'FGHI' }, { name: 'BEACH ROAD', at: 'JKLM' },
  { name: 'HERON STREET', at: 'JBF' }, { name: 'MANGO AVENUE', at: 'KCG' }, { name: 'PIER STREET', at: 'LDH' }, { name: 'SUNRISE LANE', at: 'MEI' },
];
const COAST = [[-338, -72], [-341, -20], [-337, 40], [-322, 98], [-272, 138], [-190, 160], [-90, 172], [20, 178], [120, 176], [200, 160], [262, 120], [304, 70], [332, 10], [344, -50], [330, -98], [286, -124], [250, -168], [190, -190], [120, -178], [72, -168], [56, -152], [53, -136], [30, -133], [-28, -138], [-50, -142], [-56, -160], [-92, -182], [-160, -198], [-230, -192], [-290, -162], [-326, -122]];

const closed = (P, n) => { const out = [], m = P.length; for (let i = 0; i < m; i++) { const a = P[(i + m - 1) % m], b = P[i], c = P[(i + 1) % m], d = P[(i + 2) % m]; for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map((q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } } return out; };
const cross = (p, d, q, e) => { const k = d[0] * e[1] - d[1] * e[0]; if (Math.abs(k) < .22) return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; const t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / k; return [p[0] + d[0] * t, p[1] + d[1] * t]; };

export function makeMap(seed = 7) {
  const R = rng(seed), zone = new Uint8Array(GRID.w * GRID.h), taken = new Uint8Array(GRID.w * GRID.h), ground = [], marks = [], edges = [], nodes = {}, props = [], solids = [], parking = [], spots = [], lamps = [], docks = [], wires = [], ramps = [];
  const cell = (x, z) => { const i = Math.floor((x - GRID.x0) / GRID.s), j = Math.floor((z - GRID.z0) / GRID.s); return i < 0 || j < 0 || i >= GRID.w || j >= GRID.h ? -1 : j * GRID.w + i; };
  const zoneAt = (x, z) => { const c = cell(x, z); return c < 0 ? 0 : zone[c]; };
  const fill = (poly, v, map = zone, only = -1) => {
    let a = 1e9, b = -1e9; for (const p of poly) { a = Math.min(a, p[1]); b = Math.max(b, p[1]); }
    for (let j = Math.max(0, Math.floor((a - GRID.z0) / GRID.s)); j <= Math.min(GRID.h - 1, Math.ceil((b - GRID.z0) / GRID.s)); j++) {
      const z = GRID.z0 + (j + .5) * GRID.s, X = []; for (let i = 0, n = poly.length; i < n; i++) { const p = poly[i], q = poly[(i + 1) % n]; if (p[1] <= z !== q[1] <= z) X.push(p[0] + (z - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); }
      X.sort((p, q) => p - q); for (let k = 0; k + 1 < X.length; k += 2) for (let i = Math.max(0, Math.ceil((X[k] - GRID.x0) / GRID.s - .5)); i <= Math.min(GRID.w - 1, Math.floor((X[k + 1] - GRID.x0) / GRID.s - .5)); i++) if (only < 0 || zone[j * GRID.w + i] === only) map[j * GRID.w + i] = v;
    }
  };
  const strip = (l, r, k, y, z, o = {}) => { ground.push({ l, r, k, y, ...o }); if (z !== undefined) for (let i = 0; i + 1 < l.length; i++) fill([l[i], l[i + 1], r[i + 1], r[i]], z); };
  const line = (pts, w, col, y = .035) => marks.push({ l: offset(pts, -w / 2), r: offset(pts, w / 2), col, y });
  const dashes = (path, a, b, on, off, w, col) => { for (let s = a; s + on < b; s += on + off) line([0, .5, 1].map((t) => { const q = path.at(s + on * t); return [q.x, q.z]; }), w, col); };

  // ---- land ----
  const coast = closed(COAST, 6); fill(coast, Z.grass);

  // ---- streets ----
  for (const id in NODES) nodes[id] = { id, x: NODES[id][0], z: NODES[id][1], ends: [], conns: [] };
  for (const st of STREETS) {
    const P = [...st.at].map((c) => NODES[c]), T = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; return [(b[0] - a[0]) / (i && i < P.length - 1 ? 2 : 1), (b[1] - a[1]) / (i && i < P.length - 1 ? 2 : 1)]; });
    for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], e = { i: edges.length, name: st.name, wide: !!st.wide, a: st.at[i], b: st.at[i + 1], hw: st.wide ? 10.2 : 4.3, med: st.wide ? 1.9 : 0, full: new Path(bez3(a, [a[0] + T[i][0] / 3, a[1] + T[i][1] / 3], [b[0] - T[i + 1][0] / 3, b[1] - T[i + 1][1] / 3], b, 40)) }; edges.push(e); nodes[e.a].ends.push({ e, s: 1 }); nodes[e.b].ends.push({ e, s: -1 }); }
  }
  const trimOf = (n, e) => { const N = nodes[n], w = N.ends.some((q) => q.e.wide); if (N.ends.length === 1) return e.wide ? 17 : 13; if (N.ends.length === 2) return 8; return w ? (e.wide ? 12 : 17) : 11; };
  for (const e of edges) {
    const ta = trimOf(e.a, e), tb = trimOf(e.b, e), n = Math.ceil((e.full.len - ta - tb) / 2.5), pts = []; for (let i = 0; i <= n; i++) { const q = e.full.at(lerp(ta, e.full.len - tb, i / n)); pts.push([q.x, q.z]); }
    e.pts = pts; e.path = new Path(pts); const L = offset(pts, -e.hw), Rr = offset(pts, e.hw);
    strip(L, Rr, 'road', .02, Z.road); for (const s of [-1, 1]) { const a = offset(pts, s * e.hw), b = offset(pts, s * (e.hw + WALK)); s < 0 ? strip(b, a, 'walk', KERB, Z.walk) : strip(a, b, 'walk', KERB, Z.walk); }
    if (e.wide) {
      const m = pts.slice(2, -2); ground.push({ l: offset(m, -e.med), r: offset(m, e.med), k: 'median', y: .15 }); for (let i = 0; i + 1 < m.length; i++) { const a = offset(m, -e.med), b = offset(m, e.med); fill([a[i], a[i + 1], b[i + 1], b[i]], Z.grass); if (i > 60) break; }
      for (const s of [-1, 1]) { line(offset(m, s * (e.med + .35)), .14, 0xe0a63c); dashes(new Path(offset(pts, s * (e.med + .5 + LANE))), 4, e.path.len - 4, 2.4, 4.6, .16, 0xf4ecd8); line(offset(pts, s * (e.hw - .35)), .13, 0xf4ecd8); }
    } else dashes(e.path, 3, e.path.len - 3, 1.9, 3.4, .17, 0xe0a63c);
  }
  // crossings: rounded corners between neighbouring streets
  for (const id in nodes) {
    const N = nodes[id]; for (const q of N.ends) { const p = q.e.path, at = q.s > 0 ? p.at(0) : p.at(p.len); q.c = [at.x, at.z]; q.d = [at.dx * q.s, at.dz * q.s]; q.r = [-q.d[1], q.d[0]]; q.ang = Math.atan2(q.d[1], q.d[0]); }
    N.ends.sort((a, b) => a.ang - b.ang); const poly = [], side = (q, s, w) => [q.c[0] + q.r[0] * s * w, q.c[1] + q.r[1] * s * w]; N.corners = [];
    if (N.ends.length === 1) {
      const q = N.ends[0], ro = q.e.wide ? 14.5 : 11.5, ring = (r) => { const a = side(q, 1, q.e.hw + r - ro), b = side(q, -1, q.e.hw + r - ro), o = [N.x, N.z], a0 = Math.atan2(a[1] - o[1], a[0] - o[0]); let a1 = Math.atan2(b[1] - o[1], b[0] - o[0]); while (a1 < a0) a1 += Math.PI * 2; const g0 = a0 + .5, g1 = a1 - .5; return [a, ...Array.from({ length: 21 }, (_, i) => { const t = lerp(g0, g1, i / 20); return [o[0] + Math.cos(t) * r, o[1] + Math.sin(t) * r]; }), b]; };
      const a = ring(ro), b = ring(ro + WALK), m = ring(ro + WALK / 2); ground.push({ poly: a, k: 'road', y: .02 }); fill(a, Z.road); strip(a, b, 'walk', KERB, Z.walk); N.corners.push({ i: q, j: q, mid: m }); continue;
    }
    N.ends.forEach((q, i) => {
      const w = N.ends[(i + 1) % N.ends.length], mk = (o) => { const a = side(q, 1, q.e.hw + o), b = side(w, -1, w.e.hw + o); return bez2(a, cross(a, q.d, b, w.d), b, 8); }, a = mk(0), b = mk(WALK);
      poly.push(side(q, -1, q.e.hw), ...a.slice(0, -1)); strip(a, b, 'walk', KERB, Z.walk); N.corners.push({ i: q, j: w, mid: mk(WALK / 2) });
    });
    ground.push({ poly, mid: [N.x, N.z], k: 'road', y: .02 }); fill(poly, Z.road);
    if (N.ends.length > 2) for (const q of N.ends) { // zebra stripes and stop lines
      const hw = q.e.hw - .5, o = 1.9; for (let t = -hw; t <= hw; t += 1.05) { if (q.e.wide && Math.abs(t) < q.e.med + .1) continue; const c = [q.c[0] + q.d[0] * o + q.r[0] * t, q.c[1] + q.d[1] * o + q.r[1] * t]; line([[c[0] - q.d[0] * 1.1, c[1] - q.d[1] * 1.1], [c[0] + q.d[0] * 1.1, c[1] + q.d[1] * 1.1]], .5, 0xe9e0cb); }
      const a = q.e.wide ? q.e.med + .4 : .2, b = q.e.hw - .3, s = -1; line([a, b].map((t) => [q.c[0] + q.d[0] * 3.9 + q.r[0] * t * s, q.c[1] + q.d[1] * 3.9 + q.r[1] * t * s]), .42, 0xf4ecd8);
    }
  }

  // ---- lanes that traffic follows ----
  const tracks = [], add = (t) => { t.i = tracks.length; t.next = []; tracks.push(t); return t; };
  for (const e of edges) for (const s of [1, -1]) {
    const P = s > 0 ? e.pts : e.pts.slice().reverse(), offs = e.wide ? [e.med + .5 + LANE / 2, e.med + .5 + LANE * 1.5] : [2.1];
    e[s > 0 ? 'fwd' : 'bwd'] = offs.map((o, k) => add({ path: new Path(offset(P, o)), e, s, k, turn: 0, to: s > 0 ? e.b : e.a, from: s > 0 ? e.a : e.b, v: e.wide ? 13 : 9, stop: 4.6 }));
  }
  const into = (N, q) => q.e[q.s > 0 ? 'bwd' : 'fwd'], outof = (N, q) => q.e[q.s > 0 ? 'fwd' : 'bwd'];
  for (const id in nodes) {
    const N = nodes[id]; for (const q of N.ends) for (const w of N.ends) {
      if (q === w && N.ends.length > 1) continue; const a = into(N, q), b = outof(N, w), din = [-q.d[0], -q.d[1]], side = din[0] * w.d[1] - din[1] * w.d[0], dot = din[0] * w.d[0] + din[1] * w.d[1], turn = q === w ? 'U' : dot > .72 ? 'S' : side > 0 ? 'R' : 'L';
      a.forEach((la, k) => {
        if (a.length === 2 && (turn === 'L' && k === 1 || turn === 'R' && k === 0) && N.ends.length > 2) return; const lb = b[b.length === 1 ? 0 : turn === 'L' || turn === 'U' && k === 0 ? 0 : turn === 'R' ? 1 : k] ?? b[0], p = la.path.at(la.path.len, {}), r = lb.path.at(0, {}), d = hyp(r.x - p.x, r.z - p.z);
        const h = turn === 'U' ? 15 : d * (turn === 'S' ? .35 : .42), pts = bez3([p.x, p.z], [p.x + p.dx * h, p.z + p.dz * h], [r.x - r.dx * h, r.z - r.dz * h], [r.x, r.z], 14), t = add({ path: new Path(pts), turn, node: id, from: la.i, v: turn === 'S' ? 10 : 6.4, main: q.e.wide && turn !== 'L' }); la.next.push(t.i); t.next.push(lb.i); N.conns.push(t.i);
      });
    }
    N.stop = N.ends.length > 2;
  }
  // which turns at a crossing get in each other's way
  for (const id in nodes) { const C = nodes[id].conns.map((i) => tracks[i]), S = C.map((t) => Array.from({ length: 12 }, (_, k) => { const q = t.path.at(t.path.len * k / 11); return [q.x, q.z]; })); C.forEach((t, i) => { t.clash = new Set(); C.forEach((u, j) => { if (i === j || t.from === u.from) return; for (const a of S[i]) for (const b of S[j]) if ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 < 5.8) { t.clash.add(u.i); return; } }); }); }

  // ---- pavements that people follow ----
  const ways = [], way = (pts, kind, extra) => { const w = { i: ways.length, path: new Path(pts), kind, a: [], b: [], ...extra }; ways.push(w); return w; };
  for (const e of edges) { e.side = {}; for (const s of [-1, 1]) e.side[s] = way(offset(e.pts, s * (e.hw + WALK / 2)), 'walk', { e, s }); }
  const joint = (w, end, u, uend) => { w[end].push([u.i, uend]); u[uend].push([w.i, end]); };
  for (const id in nodes) {
    const N = nodes[id], endOf = (q, s) => [q.e.side[s * q.s], q.s > 0 ? 'a' : 'b'];
    for (const c of N.corners) { const w = way(c.mid, 'corner'); joint(w, 'a', ...endOf(c.i, 1)); joint(w, 'b', ...endOf(c.j, -1)); }
    if (N.ends.length > 2) for (const q of N.ends) { const p = [1, -1].map((s) => [q.c[0] + q.d[0] * 1.9 + q.r[0] * s * (q.e.hw + 1), q.c[1] + q.d[1] * 1.9 + q.r[1] * s * (q.e.hw + 1)]), w = way([p[0], [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], p[1]], 'zebra', { node: id, wide: q.e.wide }); joint(w, 'a', ...endOf(q, 1)); joint(w, 'b', ...endOf(q, -1)); }
  }

  // ---- beach ----
  const hitUp = (p) => { let z = p[1]; while (zoneAt(p[0], z - .5) !== Z.sea && z > -220) z -= .25; return z + .1; };
  const beach = ['J', 'K', 'L'].map((a, i) => edges.find((e) => e.a === a && e.name === 'BEACH ROAD')), bp = new Path(beach.flatMap((e, i) => i < 2 ? e.full.pts().slice(0, -1) : e.full.pts())), rows = [];
  const hitCoast = (p, d) => { let best = 1e9; for (let i = 0; i < coast.length; i++) { const a = coast[i], b = coast[(i + 1) % coast.length], ex = b[0] - a[0], ez = b[1] - a[1], k = d[0] * ez - d[1] * ex; if (Math.abs(k) < 1e-6) continue; const t = ((a[0] - p[0]) * ez - (a[1] - p[1]) * ex) / k, u = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / k; if (t > 1 && u >= 0 && u <= 1 && t < best) best = t; } return best; };
  for (let s = 4; s <= bp.len - 10; s += 5) { const q = bp.at(s, {}), r = [-q.dz, q.dx], d = Math.min(120, hitCoast([q.x, q.z], r)), edge = clamp(Math.min(s, bp.len - 6 - s) / 50), inner = lerp(d - 1.5, 9.5 + 1.8 * Math.sin(s * .11), smooth(0, 1, edge)); rows.push({ p: [q.x, q.z], r, d, inner: Math.min(inner, d - 1.5) }); }
  const pt = (w, t) => [w.p[0] + w.r[0] * t, w.p[1] + w.r[1] * t], beachIn = rows.map((w) => pt(w, w.inner)), beachOut = rows.map((w) => pt(w, w.d));
  for (let i = 0; i + 1 < rows.length; i++) fill([beachIn[i], beachIn[i + 1], beachOut[i + 1], beachOut[i]], Z.sand, zone, Z.grass);
  const beachRows = rows.map((w) => [w.inner, Math.max(w.inner, w.d - 9), Math.max(w.inner, w.d - 6), Math.max(w.inner, w.d - 3), w.d, w.d + 7].map((t) => [...pt(w, t), w.d - t])); // [x, z, metres from the water]

  // ---- how far each place is from the shore ----
  const shore = new Float32Array(zone.length).fill(99); { const W = GRID.w; const D = shore; for (let i = 0; i < D.length; i++) if (!zone[i] !== !zone[i + 1] || i + W < D.length && !zone[i] !== !zone[i + W]) D[i] = 0; const g = GRID.s, dg = g * 1.414; for (let j = 1; j < GRID.h - 1; j++) for (let i = 1; i < W - 1; i++) { const c = j * W + i; D[c] = Math.min(D[c], D[c - 1] + g, D[c - W] + g, D[c - W - 1] + dg, D[c - W + 1] + dg); } for (let j = GRID.h - 2; j > 0; j--) for (let i = W - 2; i > 0; i--) { const c = j * W + i; D[c] = Math.min(D[c], D[c + 1] + g, D[c + W] + g, D[c + W + 1] + dg, D[c + W - 1] + dg); } for (let i = 0; i < D.length; i++) if (!zone[i]) D[i] = -D[i]; }
  const shoreAt = (x, z) => { const c = cell(x, z); return c < 0 ? -99 : shore[c]; };

  // ---- putting things down ----
  const put = (type, x, z, ry = 0, o = {}) => { const p = { type, x, z, y: o.y ?? 0, ry, s: o.s ?? 1, t1: o.t1, t2: o.t2, i: props.length }; props.push(p); return p; };
  const box = (x, z, ry, hw, hd, o = {}) => { solids.push({ box: true, x, z, c: Math.cos(ry), s: Math.sin(ry), hw, hd, r: hyp(hw, hd), h: o.h ?? 4, prop: o.prop, loose: o.loose ?? 0 }); };
  const post = (x, z, r, o = {}) => { solids.push({ box: false, x, z, r, h: o.h ?? 4, prop: o.prop, loose: o.loose ?? 0 }); }; // loose: how hard a knock (metres a second) sends it flying; 0 never
  const loose = (type, x, z, ry, r, k, o) => { const p = put(type, x, z, ry, o); post(x, z, r, { prop: p.i, loose: k, h: 2 }); return p; };
  const free = (x, z, ry, w, d, zones = [Z.grass]) => { const c = Math.cos(ry), s = Math.sin(ry); for (let a = -w / 2; a <= w / 2 + .01; a += Math.min(1, w)) for (let b = -d / 2; b <= d / 2 + .01; b += Math.min(1, d)) { const i = cell(x + a * c + b * s, z - a * s + b * c); if (i < 0 || taken[i] || !zones.includes(zone[i])) return false; } return true; };
  const claim = (x, z, ry, w, d, z2) => { const c = Math.cos(ry), s = Math.sin(ry), P = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]); fill(P, 1, taken); if (z2 !== undefined) fill(P, z2); return P; };
  const pave = (x, z, ry, w, d, k = 'lot') => { const P = claim(x, z, ry, w, d, k === 'lot' || k === 'slab' ? Z.lot : undefined); ground.push({ poly: P, k, y: .016 }); };

  // streetside furniture that must come before the lots
  for (const e of edges) {
    if (e.wide) for (let s = 13; s < e.path.len - 9; s += 27) { const q = e.path.at(s), ry = Math.atan2(q.dx, q.dz); const p = put('lamp2', q.x, q.z, ry); post(q.x, q.z, .22, { prop: p.i, loose: 9, h: 7 }); lamps.push({ x: q.x - q.dz * 2.6, y: 6.6, z: q.z + q.dx * 2.6, r: 15, prop: p.i }, { x: q.x + q.dz * 2.6, y: 6.6, z: q.z - q.dx * 2.6, r: 15, prop: p.i }); }
    if (e.wide) for (let s = 6; s < e.path.len - 5; s += 9) { const q = e.path.at(s), n = (s - 6) / 9 | 0; if (Math.abs((s - 13) % 27) < 3 || (s - 13) % 27 > 24) continue; const p = put(n % 4 === 1 ? 'flame' : n % 4 === 3 ? 'bush' : 'palm', q.x, q.z, R() * 6, { s: n % 4 === 1 ? .62 : R.range(.85, 1.1), y: .1 }); if (n % 4 !== 3) post(q.x, q.z, .3, { prop: p.i }); }
    const out = e.hw + WALK - .35; // lamps stand at the back of the pavement
    if (!e.wide) for (let s = 10, k = 0; s < e.path.len - 6; s += 25, k++) { const side = e.name === 'BEACH ROAD' ? 1 : k % 2 ? 1 : -1, q = e.path.at(s), x = q.x - q.dz * out * side, z = q.z + q.dx * out * side, ry = Math.atan2(q.dz * side, -q.dx * side), quay = e.name === 'HARBOR STREET' && e.a === 'G' || e.name === 'BEACH ROAD', p = put(quay ? 'globe' : 'lamp', x, z, ry); post(x, z, .2, { prop: p.i, loose: quay ? 6 : 8, h: 6 }); lamps.push(quay ? { x, y: 3.2, z, r: 11, prop: p.i } : { x: x + Math.sin(ry) * 2.2, y: 5.7, z: z + Math.cos(ry) * 2.2, r: 13, prop: p.i }); }
    if (!e.wide && !['BEACH ROAD', 'LIGHTHOUSE ROAD'].includes(e.name) && !(e.name === 'HARBOR STREET' && e.a === 'G')) { // telegraph poles and their wires
      let last = null; const side = e.name === 'HARBOR STREET' ? 1 : -1; for (let s = 3; s < e.path.len; s += Math.max(26, (e.path.len - 6) / Math.max(1, Math.round((e.path.len - 6) / 32)))) { const q = e.path.at(s), o = e.hw + WALK + .9, x = q.x - q.dz * o * side, z = q.z + q.dx * o * side, ry = Math.atan2(q.dx, q.dz); if (zoneAt(x, z) !== Z.grass) { last = null; continue; } const p = put('pole', x, z, ry); post(x, z, .25, { prop: p.i, loose: 0, h: 9 }); claim(x, z, ry, 1.4, 1.4); const now = { x, z, ry }; if (last) wires.push([last, now]); last = now; }
    }
  }
  const signals = []; for (const id in nodes) if (nodes[id].stop && nodes[id].ends.some((q) => q.e.wide)) { const N = nodes[id]; N.lit = true; for (const q of N.ends) { const o = q.e.hw + .5, x = q.c[0] + q.d[0] * 4.4 - q.r[0] * o, z = q.c[1] + q.d[1] * 4.4 - q.r[1] * o; signals.push({ x, z, ry: Math.atan2(q.d[0], q.d[1]), node: id, wide: q.e.wide }); post(x, z, .2, { h: 7 }); } }
  for (const id in nodes) if (nodes[id].stop && !nodes[id].lit) for (const q of nodes[id].ends) if (!q.e.wide) { const x = q.c[0] + q.d[0] * 4.2 - q.r[0] * (q.e.hw + .45), z = q.c[1] + q.d[1] * 4.2 - q.r[1] * (q.e.hw + .45); loose('stop', x, z, Math.atan2(q.d[0], q.d[1]), .15, 3); }

  // ---- plots along the streets ----
  const HOUSE = [0xf2dfa8, 0xf0b7a4, 0xa9d6cf, 0xb9c9ea, 0xf3efe2, 0xe9a08c, 0xc6dca0, 0xe8c9e0, 0x8fc4d8, 0xf5c97f], ROOF = [0x3f7d62, 0xa9542f, 0x7a5140, 0x5b5a70, 0xb4bfc6, 0xc06a3d, 0x4d7f8c], CARS = 12;
  const LOTS = {
    house: { w: 17, d: 21, fn: (L) => {
      const v = R.int(8), hx = R.range(-1.6, 1.6), hz = -11.6; L.put(`house${v}`, hx, hz, 0, { t1: R.pick(HOUSE), t2: R.pick(ROOF) }); L.box(hx, hz, 0, 5, 4); const side = hx > 0 ? -1 : 1; L.pave(side * 6.3, -5.6, 3.2, 11.2, 'lot'); if (R() < .72) L.park(side * 6.3, -6.2, R() < .7 ? 0 : Math.PI); L.pave(hx * .4, -3.4, 1.2, 6.8, 'slab');
      const f = R(); if (f < .45) for (let a = -8; a <= 8; a += 2) { if (Math.abs(a - side * 6.3) < 2.6 || Math.abs(a - hx * .4) < 1.2) continue; L.loose('picket', a, -.5, 0, .5, 1.5, { t1: 0xfaf4e6 }); } else if (f < .62) for (let a = -8; a <= 8; a += 2) if (Math.abs(a - side * 6.3) > 2.6 && Math.abs(a - hx * .4) > 1.4) L.put('hedge', a, -.7, 0);
      L.loose('mail', side * 6.3 - side * 2.2, -.5, 0, .15, 1, { t1: R.pick([0x3f5e86, 0xb03a34, 0x37303a]) }); const yard = ['flamingo', 'gnome', 'bbq', 'deck', 'pool', 'dish', 'shed', 'swing', 'boatT', 'tyres']; for (let k = 0; k < 3; k++) { const it = R.pick(yard), big = it === 'pool' || it === 'shed' || it === 'boatT' || it === 'swing', x = big ? -side * R.range(5.6, 6.4) : R.range(-7, 7), z = big ? -17.6 : R.range(-6, -1.6); if (big && k || !big && (Math.abs(x - side * 6.3) < 2.4 || Math.abs(x - hx * .4) < 1.3)) continue; if (big) { L.put(it, x, z, 0, { t1: R.pick(HOUSE) }); L.box(x, z, 0, 1.5, 1.6); } else L.loose(it, x, z, R() * 6, .35, 1.2, { t1: R.pick(HOUSE) }); }
      if (R() < .8) L.tree(-side * 7, -2.6); if (R() < .6) L.tree(side * 6.8, -17.5); for (let k = 0; k < 5; k++) L.put('bush', hx + R.range(-5, 5), hz + 4.5 + R() * .5, R() * 6, { s: R.range(.5, .8) });
      if (R() < .5) spots.push({ ...L.to(R.range(-3, 3), -4.6), ry: L.ry + R.range(-.8, .8), do: R.pick(['phone', 'water', 'look', 'sit']) });
    } },
    boatshop: { w: 34, d: 24, fn: (L) => { L.pave(0, -12, 33, 23.6); L.put('boatshop', -5, -15.5); L.box(-5, -15.5, 0, 8, 5.5); L.put('boatrack', 11, -16); L.box(11, -16, 0, 4.5, 3); for (const x of [-12, -7.6, 3]) L.park(x, -4.8, 0); L.put('boatT', 9.5, -6, .3, { t1: 0xf3efe2 }); L.box(9.5, -6, .3, 1.2, 2.8); L.loose('tyres', 4, -10, 0, .5, 3); L.loose('crate', 5.4, -11, .3, .5, 2); L.home(-1, -7); } },
    pawn: { w: 15, d: 17, fn: (L) => { L.pave(0, -2.6, 14.4, 5.2, 'slab'); L.put('pawn', 0, -10); L.box(0, -10, 0, 6, 4.6); L.loose('bin', 5.6, -2.4, 0, .35, 2); spots.push({ ...L.to(-3, -3), ry: L.ry, do: 'phone' }); } },
    surf: { w: 15, d: 17, fn: (L) => { L.pave(0, -2.6, 14.4, 5.2, 'slab'); L.put('surf', 0, -10); L.box(0, -10, 0, 6, 4.6); L.loose('boards', 4.6, -3.2, 0, .6, 2); spots.push({ ...L.to(-2, -2.6), ry: L.ry + 1, do: 'chat', k: 2 }); } },
    bar: { w: 18, d: 18, fn: (L) => { L.pave(0, -3.6, 17.4, 7.2, 'slab'); L.put('bar', 0, -11.6); L.box(0, -11.6, 0, 7, 4.6); for (const x of [-5.4, 0, 5.4]) { L.put('table', x, -3.6, 0, { t1: R.pick([0xe2574c, 0x2f9c95, 0xf0b13c]) }); L.box(x, -3.6, 0, .5, .5, { h: 1 }); spots.push({ ...L.to(x + 1.1, -3.6), ry: L.ry - Math.PI / 2, do: 'chat', k: 2 }); } } },
    bait: { w: 13, d: 15, fn: (L) => { L.pave(0, -2.4, 12.4, 4.8, 'slab'); L.put('bait', 0, -8.8); L.box(0, -8.8, 0, 4.6, 3.8); L.loose('crate', 4, -3, .2, .5, 2); L.loose('barrel', -4.6, -3, 0, .4, 2); } },
    diner: { w: 30, d: 23, fn: (L) => { L.pave(0, -11, 29, 22); L.put('diner', -3, -14.6); L.box(-3, -14.6, 0, 8, 4.4); for (let k = 0; k < 7; k++) L.bay(-11.7 + k * 3.4, -4.4); for (const x of [8, 11.6]) { L.put('table', x, -13, 0, { t1: 0xe2574c }); L.box(x, -13, 0, .5, .5, { h: 1 }); spots.push({ ...L.to(x + 1.1, -13), ry: L.ry - 1.5, do: 'sit' }); } L.put('totem', 12.6, -2, 0); L.box(12.6, -2, 0, .5, .3); } },
    gas: { w: 32, d: 25, fn: (L) => { L.pave(0, -12, 31.4, 24); L.put('gasshop', -7, -18.6); L.box(-7, -18.6, 0, 6, 3.6); L.put('canopy', 4, -8); for (const x of [0, 8]) { L.box(4 + (x - 4), -8, 0, .5, .8, { h: 5 }); L.park(x + 2.2, -8, 0, .5); } L.put('totem2', -13.4, -2, 0); L.box(-13.4, -2, 0, .5, .3); L.loose('bin', 11, -17, 0, .35, 2); L.lamp(4, -8, 5.2, 15, true); } },
    carlot: { w: 36, d: 25, fn: (L) => { L.pave(0, -12, 35, 24); L.put('caroffice', -11.6, -18); L.box(-11.6, -18, 0, 3.6, 2.8); for (let k = 0; k < 8; k++) { L.bay(-14.4 + k * 3.7, -5, 1); if (k > 2) L.bay(-14.4 + k * 3.7, -17, 1); } L.put('totem3', 16, -2, 0); L.box(16, -2, 0, .5, .3); L.put('bunting', 0, -11.4); spots.push({ ...L.to(-8, -12), ry: L.ry, do: 'dance' }); } },
    motel: { w: 40, d: 29, fn: (L) => { L.pave(0, -14, 39, 28); L.put('motel', 0, -21.4); L.box(0, -21.4, 0, 18.6, 4.4, { h: 8 }); for (let k = 0; k < 8; k++) L.bay(-17 + k * 3.4, -13); L.put('bigpool', 13, -9.4); L.box(13, -9.4, 0, 4, 2.6, { h: .4 }); for (const x of [9.4, 11.8, 14.2, 16.6]) { L.loose('lounger', x, -4.6, 0, .5, 1.5, { t1: R.pick([0xe2574c, 0x2f9c95, 0xf0b13c, 0xf3efe2]) }); if (R() < .7) spots.push({ ...L.to(x, -4.6), ry: L.ry, do: 'tan', y: .35 }); } L.put('totem4', -18, -2.4, 0); L.box(-18, -2.4, 0, .5, .3); L.put('palm', 17.6, -13.2); L.post(17.6, -13.2, .3); L.lamp(13, -9.4, 1.2, 9, true, [.3, 1, .9]); } },
    market: { w: 34, d: 27, fn: (L) => { L.pave(0, -13, 33, 26); L.put('market', 0, -20.4); L.box(0, -20.4, 0, 11, 5); for (let k = 0; k < 8; k++) L.bay(-13.4 + k * 3.4, -4.6); L.loose('cart', 9, -12.6, 1, .4, 1); L.loose('cart', 10.2, -13, .6, .4, 1); L.loose('bin', -8, -14, 0, .35, 2); spots.push({ ...L.to(-3, -13.6), ry: L.ry, do: 'chat', k: 3 }, { ...L.to(5, -13), ry: L.ry, do: 'phone' }); } },
    police: { w: 32, d: 25, fn: (L) => { L.pave(0, -12, 31, 24); L.put('police', -4, -17); L.box(-4, -17, 0, 8.6, 5, { h: 6 }); for (let k = 0; k < 5; k++) L.bay(-12 + k * 3.6, -4.6, k < 4 ? 2 : 0, 0, 11); L.put('totem5', 13.4, -2.4, 0); L.box(13.4, -2.4, 0, .5, .3); spots.push({ ...L.to(2, -9.6), ry: L.ry, do: 'look', cop: true }, { ...L.to(4.6, -9), ry: L.ry + 2, do: 'phone', cop: true }); } },
    donut: { w: 16, d: 17, fn: (L) => { L.pave(0, -3.4, 15.4, 6.8, 'slab'); L.put('donut', 0, -11); L.box(0, -11, 0, 4.6, 3.6); L.put('table', -5, -3.4, 0, { t1: 0xf39ab5 }); L.box(-5, -3.4, 0, .5, .5, { h: 1 }); spots.push({ ...L.to(-3.9, -3.4), ry: L.ry - 1.5, do: 'sit' }); } },
    taco: { w: 16, d: 14, fn: (L) => { L.pave(0, -7, 15.4, 13.6, 'slab'); L.put('taco', 0, -9.6); L.box(0, -9.6, 0, 3.4, 1.5); for (const x of [-4.6, 4.6]) { L.put('table', x, -4, 0, { t1: 0xf0b13c }); L.box(x, -4, 0, .5, .5, { h: 1 }); } spots.push({ ...L.to(0, -6.4), ry: L.ry + Math.PI, do: 'look' }, { ...L.to(1.2, -6), ry: L.ry + Math.PI, do: 'phone' }, { ...L.to(-3.4, -4), ry: L.ry - 1.5, do: 'chat', k: 2 }); } },
    tower: { w: 15, d: 15, fn: (L) => { L.put('tower', 0, -7.5); L.box(0, -7.5, 0, 3.2, 3.2, { h: 14 }); for (let a = -6; a <= 6; a += 3) L.put('chain', a, -.8, 0); } },
    mast: { w: 13, d: 13, fn: (L) => { L.put('mast', 0, -6.5); L.box(0, -6.5, 0, 1.4, 1.4, { h: 30 }); L.put('shed', 4, -8, 0, { t1: 0xb4bfc6 }); L.box(4, -8, 0, 1.5, 1.6); } },
    court: { w: 24, d: 18, fn: (L) => { L.pave(0, -9, 22, 15.6, 'court'); for (const s of [-1, 1]) { L.put('hoop', s * 9.6, -9, s > 0 ? -Math.PI / 2 : Math.PI / 2); L.post(s * 9.9, -9, .2); } for (let k = 0; k < 5; k++) spots.push({ ...L.to(R.range(-7, 7), -9 + R.range(-5, 5)), ry: R() * 6, do: 'play' }); } },
    park: { w: 22, d: 18, fn: (L) => { for (const [x, z] of [[-7, -5], [7, -5], [-7, -14], [7, -14], [0, -16]]) L.tree(x, z); L.put('gazebo', 0, -8.6); for (const [x, z] of [[-3, -5.6], [3, -5.6], [-3, -11.6], [3, -11.6]]) L.post(...[x, z], .2); L.loose('bench', -5.4, -2, 0, .7, 3); L.loose('bench', 5.4, -2, 0, .7, 3); spots.push({ ...L.to(0, -8.4), ry: R() * 6, do: 'dance' }, { ...L.to(1.4, -7.6), ry: R() * 6, do: 'dance' }, { ...L.to(-5.4, -2), ry: L.ry, do: 'sit', y: .1 }); } },
  };
  let home = { x: 0, z: -90, ry: 0 };
  const build = (name, o, ry) => {
    const T = LOTS[name], c = Math.cos(ry), s = Math.sin(ry), to = (a, b) => ({ x: o[0] + a * c + b * s, z: o[1] - a * s + b * c }), mid = to(0, -T.d / 2); if (!free(mid.x, mid.z, ry, T.w - .6, T.d - .6)) return false; claim(mid.x, mid.z, ry, T.w, T.d);
    const L = { ry, to, put: (t, a, b, r = 0, q) => { const w = to(a, b); return put(t, w.x, w.z, ry + r, q); }, box: (a, b, r, hw, hd, q) => { const w = to(a, b); box(w.x, w.z, ry + r, hw, hd, q); }, post: (a, b, r, q) => { const w = to(a, b); post(w.x, w.z, r, q); }, loose: (t, a, b, r, rad, k, q) => { const w = to(a, b); return loose(t, w.x, w.z, ry + r, rad, k, q); }, pave: (a, b, w, d, k) => { const m = to(a, b); pave(m.x, m.z, ry, w, d, k); }, park: (a, b, r = 0, q = 1, type) => { const w = to(a, b); if (R() < q) parking.push({ ...w, yaw: ry + r, type }); },
      bay: (a, b, full = 0, r, type) => { const w = to(a, b); for (const k of [-1.7, 1.7]) { const p = to(a + k, b - 2.4), q = to(a + k, b + 2.4); line([[p.x, p.z], [q.x, q.z]], .13, 0xf4ecd8); } if (R() < (full ? .92 : .5)) parking.push({ ...w, yaw: ry + (R() < .5 ? 0 : Math.PI), type }); },
      tree: (a, b) => { const w = to(a, b), t = R.pick(['tree', 'tree', 'treeB', 'palm', 'flame']); const p = put(t, w.x, w.z, R() * 6, { s: R.range(.8, 1.1) }); post(w.x, w.z, .4, { prop: p.i }); }, home: (a, b) => { home = { ...to(a, b), ry }; }, lamp: (a, y, b, r, always, col) => { const w = to(a, y); lamps.push({ ...w, y: b, r, always, col, prop: -1 }); } };
    T.fn(L); return true;
  };
  const along = (e, side, list, from = 0) => { // walks down one side of a street and builds the list, then leaves the rest
    const p = e.path; let s = 2 + from; for (const name of list) { const T = LOTS[name]; let ok = false; for (; s + T.w / 2 < p.len; s += 1.5) { const q = p.at(s + T.w / 2), off = e.hw + WALK + .15, dir = [-q.dz * side, q.dx * side], o = [q.x + dir[0] * off, q.z + dir[1] * off]; if (build(name, o, Math.atan2(-dir[0], -dir[1]))) { s += T.w + .3; ok = true; break; } } if (!ok) return; }
  };
  const E = (a, b) => edges.find((e) => e.a === a && e.b === b), rep = (n, k) => Array(k).fill(n);
  along(E('G', 'H'), 1, ['boatshop', 'pawn', 'bar', 'bait', 'surf', 'donut']);
  along(E('A', 'B'), -1, ['carlot', 'taco', 'house', 'house']); along(E('A', 'B'), 1, ['gas', 'motel', 'house']);
  along(E('B', 'C'), -1, ['diner', 'market', 'donut', 'tower']); along(E('B', 'C'), 1, ['police', 'court', 'pawn', 'house', 'house']);
  along(E('C', 'D'), -1, ['gas', 'park', 'bar', 'surf', 'house']); along(E('C', 'D'), 1, ['market', 'carlot', 'taco', 'house']);
  along(E('D', 'E'), -1, ['motel', 'diner', 'mast', 'house']); along(E('D', 'E'), 1, ['park', 'court', 'donut', 'house', 'house']);
  along(E('J', 'K'), -1, ['motel', 'surf', 'bar', 'house', 'taco', 'house']); along(E('K', 'L'), -1, ['bar', 'motel', 'donut', 'surf', 'taco', 'house']); along(E('L', 'M'), -1, ['house', 'diner', 'house', 'house']);
  for (const e of edges) for (const s of [-1, 1]) if (!e.wide && !(e.name === 'BEACH ROAD' && s > 0) && !(e === E('G', 'H') && s < 0)) along(e, s, rep('house', 14));
  for (const e of edges) if (e.wide) for (const s of [-1, 1]) along(e, s, rep('house', 10));

  // the lighthouse stands on the eastern tip
  { const N = nodes.N, x = N.x + 26, z = N.z + 6; pave(x, z, 0, 12, 12, 'slab'); put('lighthouse', x, z); post(x, z, 3.2, { h: 20 }); lamps.push({ x, y: 17.5, z, r: 26, prop: -1 }); spots.push({ x: x - 5, z: z + 4, ry: 2, do: 'photo' }, { x: x - 6.4, z: z + 5, ry: -1, do: 'look' }); }
  // the raised bridge at the western end
  { const N = nodes.A; put('bridge', N.x - 14, N.z, Math.PI / 2); box(N.x - 15.6, N.z, 0, .5, 9); for (let k = -3; k <= 3; k++) loose('cone', N.x - 12.6, N.z + k * 2, 0, .3, .5); }
  // beach road kerbside parking, benches and bins; the promenade in front of the harbour
  for (const e of edges) { const quay = e === E('G', 'H'); for (const s of [-1, 1]) for (let d = 7; d < e.path.len - 7; d += R.range(16, 34)) { if (e.name === 'BEACH ROAD' && s < 0) continue; const q = e.path.at(d), o = e.hw + WALK - .45, x = q.x - q.dz * o * s, z = q.z + q.dx * o * s, face = Math.atan2(q.dz * s, -q.dx * s); if (solids.some((c) => c.prop !== undefined && hyp(c.x - x, c.z - z) < 2)) continue; const it = R.pick(quay ? ['bench', 'bin', 'crate', 'barrel'] : ['bin', 'hydrant', 'news', 'bench']); loose(it, x, z, face, it === 'bench' ? .7 : .33, it === 'hydrant' ? 4 : 2, { t1: R.pick([0xe2574c, 0x2f9c95, 0xf0b13c]) }); } }

  // ---- the promenade along the harbour ----
  { const e = E('G', 'H'), top = offset(e.pts, -(e.hw + WALK)).filter((p) => p[0] > -44 && p[0] < 50), bot = top.map((p) => [p[0], hitUp(p)]); ground.push({ l: bot, r: top, k: 'slab', y: .03 }); for (let i = 0; i + 1 < top.length; i++) { const q = [bot[i], bot[i + 1], top[i + 1], top[i]]; fill(q, Z.lot, zone, Z.grass); fill(q, 1, taken); }
    for (let i = 1; i < top.length - 1; i += 2) { const p = top[i], q = bot[i], z = lerp(p[1], q[1], .45), k = (i - 1) / 2 | 0, t = k % 3 === 1 ? 'planter' : 'palm', c = put(t, p[0], z, 0, { s: t === 'palm' ? R.range(.9, 1.15) : 1 }); t === 'palm' ? post(p[0], z, .3, { prop: c.i }) : box(p[0], z, 0, 1.6, .7, { h: 1 }); if (k % 2) { loose('bench', p[0] + 3, q[1] + 2.4, Math.PI, .7, 3); if (R() < .7) spots.push({ x: p[0] + 3, z: q[1] + 2.4, ry: Math.PI, do: 'sit', y: .1 }); } else spots.push({ x: p[0] + 2, z: q[1] + 1.2, ry: Math.PI + R.range(-.6, .6), do: R.pick(['photo', 'look', 'fish', 'chat']), k: 2 }); } }

  // ---- piers and docks ----
  const dock = (x, z, ry, len, w, o = {}) => { const c = Math.cos(ry), s = Math.sin(ry), at = (a, b) => [x + a * c + b * s, z - a * s + b * c], P = [at(-w / 2, 0), at(w / 2, 0), at(w / 2, len), at(-w / 2, len)]; fill(P, Z.pier); ground.push({ poly: P, k: 'plank', y: .05, deep: .35 }); for (let d = 1.2; d < len; d += 4.4) for (const k of [-1, 1]) { const q = at(k * (w / 2 + .1), d); put('pile', q[0], q[1], 0); } docks.push({ x, z, ry, len, w });
    for (let d = len - .8; d > 3; d -= 13) { const q = at(-w / 2 + .35, d), p = put('globe', q[0], q[1], ry + 1.57); post(q[0], q[1], .18, { prop: p.i, loose: 6, h: 3 }); lamps.push({ x: q[0], y: 3.2, z: q[1], r: 12, prop: p.i }); } if (o.fish !== false) for (let k = 0; k < (o.fish ?? 2); k++) { const d = R.range(len * .5, len - 1.4), sd = R() < .5 ? -1 : 1, q = at(sd * (w / 2 - .6), d); spots.push({ x: q[0], z: q[1], ry: ry + sd * 1.57, do: 'fish' }); } const e = at(w / 2 - .7, len - 1); loose('crate', e[0], e[1], .4, .45, 2); };
  for (const [s, len, w] of [[52, 46, 3.6], [205, 60, 4.6], [318, 44, 3.4]]) { const q = bp.at(s), i = clamp(Math.round((s - 4) / 5), 0, rows.length - 1), r = rows[i], o = pt(r, r.d - 16); dock(o[0], o[1], Math.atan2(r.r[0], r.r[1]), len, w, { fish: 3 }); }
  for (let k = 0; k < 6; k++) { const x = -40 + k * 16.4; dock(x, -133.5 - (x < 0 ? 3 : 0), Math.PI, 21 - (k % 2) * 4, 2.6, { fish: k % 3 === 0 ? 1 : 0 }); if (k < 5) { const bx = x + 5.2, bz = -143 - R() * 6; put(R() < .3 ? 'sail' : R() < .5 ? 'trawler' : 'boat', bx, bz, R() < .5 ? 0 : Math.PI, { y: SEA, t1: R.pick([0xf3efe2, 0xe2574c, 0x2f9c95, 0xf0b13c]) }); put('boat', x + 11, bz - 1.4, R() < .5 ? 0 : Math.PI, { y: SEA, t1: R.pick([0xf3efe2, 0x4a7fb5, 0xf39ab5]) }); } }
  for (const [x, z, r] of [[-120, -186, Math.PI], [-190, -193, Math.PI], [140, -181, Math.PI], [215, -180, 2.8], [336, -24, 1.57], [308, 62, 1], [-330, 74, -1.4], [-300, 122, -.7]]) { dock(x - Math.sin(r) * 6, z - Math.cos(r) * 6, r, 20, 2.4, { fish: 1 }); put(R() < .4 ? 'sail' : 'boat', x + Math.cos(r) * 3.4 + Math.sin(r) * 8, z - Math.sin(r) * 3.4 + Math.cos(r) * 8, r, { y: SEA, t1: R.pick([0xf3efe2, 0xe2574c, 0x2f9c95]) }); }
  for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, x = Math.cos(a) * 372, z = -5 + Math.sin(a) * 226; if (Math.abs(z) < 205 && Math.abs(x) < 345) put(R() < .5 ? 'sail' : 'boat', x, z, R() * 6, { y: SEA, t1: R.pick([0xf3efe2, 0xe2574c, 0xf0b13c]) }); }

  // ---- the beach crowd's things ----
  { const COL = [0xe2574c, 0x2f9c95, 0xf0b13c, 0xf39ab5, 0x4a7fb5, 0xf3efe2, 0x8a5fb0]; let n = 0; for (let t = 0; t < 2600 && n < 150; t++) { const r = rows[R.int(rows.length)], q = pt(r, R.range(r.inner + 3, r.d - 11)); if (r.d - r.inner < 18 || !free(q[0], q[1], 0, 4.6, 4.6, [Z.sand])) continue; claim(q[0], q[1], 0, 4.6, 4.6); n++; const f = R(), col = R.pick(COL), ry = R.range(-.5, .5);
    if (f < .55) { loose('brolly', q[0], q[1], ry, .25, 1, { t1: col, t2: R.pick(COL) }); put('towel', q[0] + 1.2, q[1] + .2, ry, { t1: R.pick(COL), t2: 0xf3efe2 }); if (R() < .85) spots.push({ x: q[0] + 1.2, z: q[1] + .2, ry, do: R() < .7 ? 'tan' : 'sit' }); if (R() < .5) spots.push({ x: q[0] - 1.1, z: q[1] + .5, ry: ry + 1, do: 'sit' }); if (R() < .4) loose('cooler', q[0] - .8, q[1] - .8, ry, .3, 1); }
    else if (f < .75) { loose('lounger', q[0], q[1], ry, .5, 1.5, { t1: col }); if (R() < .8) spots.push({ x: q[0], z: q[1], ry, do: 'tan', y: .35 }); }
    else if (f < .84) { put('sandcastle', q[0], q[1], ry); spots.push({ x: q[0] + 1, z: q[1] + .4, ry: -1.5, do: 'sit' }); }
    else if (f < .92) { const k = 2 + R.int(3); for (let i = 0; i < k; i++) { const a = i / k * 6.28; spots.push({ x: q[0] + Math.sin(a) * 1.3, z: q[1] + Math.cos(a) * 1.3, ry: a + Math.PI, do: R() < .6 ? 'dance' : 'chat' }); } loose('radio', q[0], q[1], 0, .25, 1); }
    else { const p = put('palm', q[0], q[1], R() * 6, { s: R.range(.9, 1.2) }); post(q[0], q[1], .3, { prop: p.i }); } }
    for (const s of [130, 265, 372]) { const r = rows[clamp(Math.round(s / 5), 0, rows.length - 1)], q = pt(r, r.d - 14), ry = Math.atan2(r.r[0], r.r[1]); put('guard', q[0], q[1], ry); box(q[0], q[1], ry, 1.5, 1.5); spots.push({ x: q[0] + Math.sin(ry) * 1.1, z: q[1] + Math.cos(ry) * 1.1, ry, do: 'look', y: 2.3, guard: true }); }
    for (const s of [95, 240]) { const r = rows[Math.round(s / 5)], q = pt(r, r.d - 21), ry = Math.atan2(r.r[0], r.r[1]) + 1.57; if (free(q[0], q[1], ry, 10, 6, [Z.sand])) { put('net', q[0], q[1], ry); for (const k of [[-3, 1], [3, 0], [-4, -1.4], [4, 1.5]]) spots.push({ x: q[0] + Math.sin(ry) * k[0] + Math.cos(ry) * k[1], z: q[1] + Math.cos(ry) * k[0] - Math.sin(ry) * k[1], ry: ry + (k[0] > 0 ? Math.PI : 0), do: 'play' }); } }
    for (const [s, yaw] of [[152, 0], [300, Math.PI]]) { const r = rows[Math.round(s / 5)], q = pt(r, r.inner + 8), ry = Math.atan2(r.r[0], r.r[1]) + 1.57 + yaw; put('ramp', q[0], q[1], ry); ramps.push({ x: q[0], z: q[1], ry, w: 4, l: 7, h: 1.9 }); }
    { const d = docks[1], x = d.x + Math.sin(d.ry) * (d.len - 5), z = d.z + Math.cos(d.ry) * (d.len - 5); put('ramp', x, z, d.ry, { s: 1 }); ramps.push({ x, z, ry: d.ry, w: 4, l: 7, h: 1.9 }); } }

  // ---- trees, bushes and long grass wherever there is room ----
  const near = new Map(), clear = (x, z, r) => { const i = Math.floor(x / 4), j = Math.floor(z / 4); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const p of near.get((i + a) * 1000 + j + b) ?? []) if (hyp(p[0] - x, p[1] - z) < r + p[2]) return false; return true; }, mark = (x, z, r) => { const k = Math.floor(x / 4) * 1000 + Math.floor(z / 4); (near.get(k) ?? near.set(k, []).get(k)).push([x, z, r]); };
  for (const p of props) if (/tree|flame|palm|pole|house|lamp/.test(p.type)) mark(p.x, p.z, /house/.test(p.type) ? 5 : 1.6);
  for (let t = 0; t < 9000; t++) { const x = R.range(-340, 345), z = R.range(-198, 178), n = noise2(x * .03 + 5, z * .03 + 9); if (R() > n * 1.25 || shoreAt(x, z) < 2 || !free(x, z, 0, 2, 2)) continue; const k = R(), type = shoreAt(x, z) < 9 ? 'palm' : k < .44 ? 'tree' : k < .64 ? 'treeB' : k < .76 ? 'flame' : 'palm', r = type === 'palm' ? 1.3 : 2.3; if (!clear(x, z, r)) continue; mark(x, z, r); const p = put(type, x, z, R() * 6, { s: R.range(.8, 1.25) }); post(x, z, type === 'palm' ? .3 : .42, { prop: p.i }); }
  let seaRocks = 0; for (let t = 0; t < 4000 && seaRocks < 130; t++) { const i = R.int(coast.length), a = coast[i], b = coast[(i + 1) % coast.length], k = R(), x = lerp(a[0], b[0], k) + R.range(-1.6, 1.6), z = lerp(a[1], b[1], k) + R.range(-1.6, 1.6); if (zoneAt(x, z) !== Z.sea || beachOut.some((q) => hyp(q[0] - x, q[1] - z) < 6) || x < -330 && Math.abs(z + 26) < 14) continue; put('rock', x, z, R() * 6, { y: SEA - .1, s: R.range(.7, 1.7) }); seaRocks++; }
  let tufts = 0; for (let t = 0; t < 60000 && tufts < 11500; t++) { const x = R.range(-342, 346), z = R.range(-200, 180), c = cell(x, z); if (c < 0 || zone[c] !== Z.grass || shoreAt(x, z) < .8) continue; if (taken[c] && R() > .34) continue; const n = noise2(x * .06 + 30, z * .06); if (R() > n * 1.5) continue; put(R() < .52 ? 'tuft' : R() < .72 ? 'bush' : R() < .5 ? 'flowers' : 'tuft2', x, z, R() * 6, { s: R.range(.6, 1.25) }); tufts++; }
  for (let t = 0; t < 700; t++) { const r = rows[R.int(rows.length)], q = pt(r, r.inner + R.range(-1, 2.5)); if (zoneAt(q[0], q[1]) === Z.sand || zoneAt(q[0], q[1]) === Z.grass) put('tuft2', q[0], q[1], R() * 6, { s: R.range(.5, .9) }); }

  // ---- lookups used while playing ----
  const G = 8, buckets = new Map(), key = (i, j) => i * 4096 + j; for (const s of solids) { s.id = buckets.size; const r = s.r; for (let i = Math.floor((s.x - r) / G); i <= Math.floor((s.x + r) / G); i++) for (let j = Math.floor((s.z - r) / G); j <= Math.floor((s.z + r) / G); j++) { const k = key(i + 512, j + 512); (buckets.get(k) ?? buckets.set(k, []).get(k)).push(s); } }
  let stamp = 0; const around = (x, z, r, out = []) => { out.length = 0; stamp++; for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) { const L = buckets.get(key(i + 512, j + 512)); if (L) for (const s of L) if (s.stamp !== stamp && !s.gone) { s.stamp = stamp; out.push(s); } } return out; };
  const heightAt = (x, z, y = 9) => { for (const r of ramps) { const dx = x - r.x, dz = z - r.z, a = dx * Math.cos(r.ry) - dz * Math.sin(r.ry), b = dx * Math.sin(r.ry) + dz * Math.cos(r.ry); if (Math.abs(a) < r.w / 2 && Math.abs(b) < r.l / 2) { const h = (b / r.l + .5) * r.h; if (h < y + 1.1) return h + .05; } } const q = zoneAt(x, z); if (q === Z.walk) return KERB; if (q === Z.pier) return .05; if (q === Z.sea) { return SEA - 1; } if (q === Z.sand) return sandY(shoreAt(x, z)); return .02; };
  return { seed, nodes, edges, tracks, ways, coast, beachIn, beachOut, beachRows, ground, marks, props, solids, parking, spots, lamps, wires, ramps, docks, signals, home, zone, shore, zoneAt, shoreAt, heightAt, around, cell, R };
}
/** height of the sand, from the distance to the water's edge */
export const sandY = (d) => (d >= 9 ? .02 : d < 0 ? SEA + d * .13 : lerp(SEA, .02, Math.sqrt(d / 9)));
