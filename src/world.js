// Turns the island plan into things to draw: the ground, the wires, and all props sorted into squares so that only
// what is near the view is drawn.
import { ShapeUtils, Vector2 } from 'three';
import { B, K, P1, P2 } from './geo.js';
import { Batch } from './gfx.js';
import { BUILDINGS } from './buildings.js';
import { CARS, buildCar, buildDoor, buildWheel } from './cars.js';
import { PARTS, buildPart } from './people.js';
import { PROPS } from './props.js';
import { GRID, SEA, sandY } from './map.js';
import { hyp, lerp, rgb } from './util.js';

const COL = { road: 0x5f5863, walk: 0xe0d5b9, median: 0x76a546, lot: 0xc0af91, slab: 0xd6c8a6, court: 0xc9785a, plank: 0xb87445 }, KIND = { road: K.road, walk: K.slab, median: K.grass, lot: K.slab, slab: K.slab, court: K.court, plank: K.plank };
const SHADE = { tree: 'treeS', treeB: 'treeS', flame: 'flameS', bush: 'bushS' };
const FAR = { tree: 'treeS', treeB: 'treeS', flame: 'flameS' };
const NOCAST = new Set(['tuft', 'tuft2', 'flowers', 'towel', 'mark', 'skid', 'ground', 'wires', 'spark', 'glow', 'puff', 'marker']), NOID = new Set(['tuft', 'tuft2', 'towel']), CELL = 32, Q0 = [0, 0, 0, 1], W = [1, 1, 1];

export function groundMesh(m) {
  const b = new B(), quad = (a, c, y, col, k) => { for (let i = 0; i + 1 < a.length; i++) b.face([[a[i][0], y, a[i][1]], [c[i][0], y, c[i][1]], [c[i + 1][0], y, c[i + 1][1]], [a[i + 1][0], y, a[i + 1][1]]], col, k); };
  // grass everywhere except the beach
  const near = (p) => { let k = 0, d = 1e9; m.coast.forEach((q, i) => { const e = hyp(q[0] - p[0], q[1] - p[1]); if (e < d) { d = e; k = i; } }); return k; }, o0 = m.beachOut[0], o1 = m.beachOut.at(-1), i0 = near(o0), i1 = near(o1), land = [...m.coast.slice(0, i0), o0, ...m.beachIn, o1, ...m.coast.slice(i1 + 1)], pts = land.map((p) => new Vector2(p[0], p[1]));
  for (const [x, y, z] of ShapeUtils.triangulateShape(pts, [])) { const t = [land[x], land[y], land[z]], up = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) < 0; b.face((up ? t : t.reverse()).map((p) => [p[0], 0, p[1]]), 0x78a848, K.grass); }
  const wall = [...m.coast.slice(i1), ...m.coast.slice(0, i0 + 1)]; for (let i = 0; i + 1 < wall.length; i++) { const p = wall[i], q = wall[i + 1], stone = p[1] < -128 && p[0] > -60 && p[0] < 66; b.face([[p[0], SEA - 1, p[1]], [q[0], SEA - 1, q[1]], [q[0], 0, q[1]], [p[0], 0, p[1]]], stone ? 0xb3a58c : 0x7d5d49, stone ? K.brick : 0); }
  // sand, sloping into the water
  const S = 0xf1d393, row = m.beachRows; for (let i = 0; i + 1 < row.length; i++) for (let j = 0; j + 1 < 6; j++) { const v = (r) => [r[0], r[2] < 0 ? SEA - .8 : sandY(r[2]), r[1]], f = [row[i][j], row[i][j + 1], row[i + 1][j + 1], row[i + 1][j]]; b.face(f.map(v), S, K.sand); }
  for (const g of m.ground) {
    const c = COL[g.k], k = KIND[g.k]; if (g.poly && g.mid) for (let i = 0; i < g.poly.length; i++) { const p = g.poly[i], q = g.poly[(i + 1) % g.poly.length]; b.face([[g.mid[0], g.y, g.mid[1]], [q[0], g.y, q[1]], [p[0], g.y, p[1]]], c, k); }
    else if (g.poly) { const P = g.poly.map((p) => new Vector2(p[0], p[1])); for (const t of ShapeUtils.triangulateShape(P, [])) { const [p, q, r] = t.map((i) => g.poly[i]); b.face([p, q, r].map((v) => [v[0], g.y, v[1]]), c, k); } if (g.deep) for (let i = 0; i < g.poly.length; i++) { const p = g.poly[i], q = g.poly[(i + 1) % g.poly.length]; b.face([[p[0], g.y - g.deep, p[1]], [q[0], g.y - g.deep, q[1]], [q[0], g.y, q[1]], [p[0], g.y, p[1]]], 0x7a4a34); } }
    else { quad(g.l, g.r, g.y, c, k); if (g.k === 'walk' || g.k === 'median') for (const e of [g.l, g.r]) for (let i = 0; i + 1 < e.length; i++) b.face([[e[i][0], 0, e[i][1]], [e[i + 1][0], 0, e[i + 1][1]], [e[i + 1][0], g.y, e[i + 1][1]], [e[i][0], g.y, e[i][1]]], g.k === 'walk' ? 0xb8ab93 : 0xd8cdb2); }
  }
  for (const k of m.marks) quad(k.l, k.r, k.y, k.col, K.plain);
  for (let i = 0; i < b.p.length; i += 9) if (b.n[i + 1] < -.5) { for (const a of [b.p, b.k, b.c]) for (let j = 3; j < 6; j++) [a[i + j], a[i + j + 3]] = [a[i + j + 3], a[i + j]]; for (const j of [1, 4, 7]) b.n[i + j] = 1; } // floors always face up
  // the sea, finer near the island
  const E = 1500, X = [-E, -420, 420, E], Y = [-E, -290, 290, E]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) b.face([[X[i], SEA, Y[j + 1]], [X[i + 1], SEA, Y[j + 1]], [X[i + 1], SEA, Y[j]], [X[i], SEA, Y[j]]], 0x35a59c, K.water);
  return b.build();
}
function wireMesh(m) { const b = new B(); for (const [p, q] of m.wires) for (const [x, y] of [[-1.1, 8.2], [.45, 8.2], [1.1, 8.2], [.7, 7.2]]) { const e = (o) => [o.x + Math.cos(o.ry) * x, o.z - Math.sin(o.ry) * x], a = e(p), c = e(q); let last = null; for (let i = 0; i <= 8; i++) { const t = i / 8, v = [lerp(a[0], c[0], t), y - Math.sin(t * Math.PI) * .9, lerp(a[1], c[1], t)]; if (last) b.bar(last, v, .04, 0x2a2433, 3); last = v; } } return b.build(); }

/** one letter of the title, standing up: a lit front and a deep dark back */
function letter(b, ch) {
  const D = 1.7; if (ch === 'crown') { for (const [z, d, g, k] of [[-D / 2, D, .42, K.plain + P2], [.12, .5, 0, K.neon + P1]]) { b.box(0, -g, z, 11 + g * 2, 2 + g * 2, d, 0xffffff, { kind: k }); for (const [x, h] of [[-4.5, 4], [0, 5], [4.5, 4]]) { b.box(x, 2 - g, z, 2 + g * 2, h - 2 + g * 2, d, 0xffffff, { kind: k }); } for (const x of [-2.5, 2.5]) b.box(x, 2 - g, z, 2 + g * 2, 1 + g * 2, d, 0xffffff, { kind: k }); } return; }
  for (const [ox, oy] of [[-.4, 0], [.4, 0], [0, .4], [0, -.4]]) b.text(ch, ox, oy, -D / 2, 1, 0xffffff, K.plain + P2, D); b.text(ch, 0, 0, .1, 1, 0xffffff, K.neon + P1, .5);
}

export class World {
  constructor(gfx, map) {
    this.gfx = gfx; this.map = map; this.geo = new Map(); this.still = new Map(); this.move = new Map(); this.cells = new Map(); this.sig = '';
    const g = new Batch(gfx, groundMesh(map), 1, { cast: false }); g.put(0, 0, 0, Q0, 1, W, W, 0, 0); g.done(); const w = new Batch(gfx, wireMesh(map), 1, { cast: false }); w.put(0, 0, 0, Q0, 1, W, W, 0, 0); w.done(); this.wires = w;
    let id = 0; for (const p of map.props) { p.q = [0, Math.sin(p.ry / 2), 0, Math.cos(p.ry / 2)]; p.c1 = p.t1 === undefined ? W : rgb(p.t1); p.c2 = p.t2 === undefined ? W : rgb(p.t2); id = (id + 37) % 240; p.id = NOID.has(p.type) ? 0 : 10 + id; const k = Math.floor(p.x / CELL) * 1000 + Math.floor(p.z / CELL); (this.cells.get(k) ?? this.cells.set(k, []).get(k)).push(p); }
    // how far each spot is from the shore, small, for the foam
    const s = 4, tw = GRID.w / s, th = GRID.h / s, d = new Uint8Array(tw * th); for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) d[j * tw + i] = Math.max(0, Math.min(255, Math.round((map.shore[(j * s + 2) * GRID.w + i * s + 2] / 32 + .5) * 255))); gfx.shore(d, tw, th, GRID.x0, GRID.z0, GRID.w * GRID.s, GRID.h * GRID.s);
  }
  shape(k) {
    let g = this.geo.get(k); if (g) return g; const b = new B(); if (k.startsWith('car_')) g = buildCar(k.slice(4)); else if (k === 'door') g = buildDoor(); else if (k === 'wheel') g = buildWheel(0); else if (k === 'wheelW') g = buildWheel(1); else if (k === 'skid') { b.face([[-.23, 0, .5], [.23, 0, .5], [.23, 0, -.5], [-.23, 0, -.5]], 0xffffff, 64); g = b.build(); } else if (k === 'mark') { b.face([[-.5, 0, .5], [.5, 0, .5], [.5, 0, -.5], [-.5, 0, -.5]], 0xffffff, 64); g = b.build(); } else if (PARTS[k]) g = buildPart(k); else if (k.startsWith('L_')) { letter(b, k.slice(2)); g = b.build(); } else { (PROPS[k] ?? BUILDINGS[k])(b); g = b.build(); } this.geo.set(k, g); return g;
  }
  batch(set, k, still) { let b = set.get(k); if (!b) { b = new Batch(this.gfx, this.shape(k), still ? 32 : 24, { still, cast: !NOCAST.has(k) && !k.startsWith('L_'), shade: SHADE[k] && this.shape(SHADE[k]) }); set.set(k, b); } return b; }
  /** builds every shape at the start, so that nothing stutters later */
  *warm() { for (const p of new Set(this.map.props.map((q) => q.type))) { this.batch(this.still, p, true); yield p; } for (const c in CARS) { this.batch(this.move, 'car_' + c); yield c; } for (const p in PARTS) this.batch(this.move, p); for (const k of ['wheel', 'wheelW', 'door', 'mark', 'skid', 'spark', 'glow', 'puff', 'marker', 'signal', ...[...'SALTWERKING', 'crown'].map((c) => 'L_' + c)]) this.batch(this.move, k); }
  begin() { for (const b of this.move.values()) b.n = 0; }
  put(k, x, y, z, q, s, a, c, id, st) { (this.move.get(k) ?? this.batch(this.move, k)).put(x, y, z, q, s, a, c, id, st); }
  end() { for (const b of this.move.values()) b.done(); }
  /** picks the squares in view. r: [west, north, east, south] */
  cull(r, far = 0) {
    const i0 = Math.floor((r[0] - 9) / CELL), i1 = Math.floor((r[2] + 9) / CELL), j0 = Math.floor((r[1] - 5) / CELL), j1 = Math.floor((r[3] + 13) / CELL), sig = `${i0},${i1},${j0},${j1},${far ? far + ',' + Math.round(r[4] / 20) + ',' + Math.round(r[5] / 20) : 0},${this.dirty ?? 0}`; if (sig === this.sig) return; this.sig = sig; for (const b of this.still.values()) b.n = 0;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const L = this.cells.get(i * 1000 + j); if (!L) continue; for (const p of L) { if (p.gone || far && (p.id === 0 || p.type === 'bush')) continue; const k = far && FAR[p.type] && hyp(p.x - r[4], p.z - r[5]) > far ? FAR[p.type] : p.type; (this.still.get(k) ?? this.batch(this.still, k, true)).put(p.x, p.y, p.z, p.q, p.s, p.c1, p.c2, p.id, p.st ?? 0); } } for (const b of this.still.values()) b.done();
  }
  touch() { this.dirty = (this.dirty ?? 0) + 1; }
  mover(p) { const k = Math.floor(p.x / CELL) * 1000 + Math.floor(p.z / CELL); (this.cells.get(k) ?? this.cells.set(k, []).get(k)).push(p); this.touch(); }
}
