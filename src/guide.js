// Driving help. A thumb only says "that way"; this keeps the car in its lane, takes the turn that was pointed at,
// slows down for corners and goes round other cars. Point well away from the street and the car simply goes there.
import { clamp, damp, hyp, wrap } from './util.js';
const { sin, cos, abs, min, max, atan2, sqrt } = Math, A = {}, B = {}, C = {};
export const CRUISE = { wide: 19, small: 14.5, off: 11 };
const angOf = (q) => atan2(q.dx, q.dz), GRAB = .95, TURN = .95;

/** the nearest lane that leads the way the thumb points */
function findLane(sim, k, aim, G) {
  let best = null, m = 1e9; for (const t of sim.laneTracks) {
    const P = t.path; if (abs(P.x[P.n >> 1] - k.x) > P.len * .6 + 20 || abs(P.z[P.n >> 1] - k.z) > P.len * .6 + 20) continue; const s = P.near(k.x, k.z), off = P.off; if (off > 13 || s > P.len - 2) continue; const q = P.at(s, A), before = s < .5, d = abs(wrap(aim - angOf(q))); if (d > GRAB || !before && off > t.e.hw + 1.5) continue;
    const c = d + off * .13 + (before ? off * .04 : 0) - (G.t === t.i ? .15 : 0); if (c < m) { m = c; best = t; G.s = s; }
  } return best;
}
/** which way on from this lane fits the thumb best: [turn track, how far off] */
function pickTurn(T, t, aim) { let b = -1, m = 9; const own = t.e[t.s > 0 ? 'fwd' : 'bwd']; for (const l of own) for (const i of l.next) { const o = T[T[i].next[0]]; if (T[i].turn === 'U' && own.length + l.next.length > 2) continue; const d = abs(wrap(aim - angOf(o.path.at(3, B)))); if (d < m - .01) { m = d; b = i; } } return [b, m]; }

/** returns {ang: how far to turn, v: speed to aim for, lane: following a street} */
export function guide(sim, p, k, I, dt) {
  const T = sim.map.tracks, G = p.guide ??= { t: -1, s: 0, n: -1, o: 0, car: null, side: 0 }, v = max(0, k.vf ?? 0), aim = atan2(I.x, I.z), push = clamp(hyp(I.x, I.z) * 1.2), full = I.full > .3, out = G.out ??= { ang: 0, v: 0, lane: false }; if (G.car !== k) { G.car = k; G.t = G.n = -1; G.o = 0; }
  let t = G.t >= 0 ? T[G.t] : null;
  if (t) { G.s = t.path.near(k.x, k.z, G.s, 12); if (t.path.off > (t.turn ? 6 : 9)) t = null; else if (G.s >= t.path.len - .8) { G.t = t.turn ? t.next[0] : G.n; t = G.t >= 0 ? T[G.t] : null; G.n = -1; G.s = 0; if (t) G.s = t.path.near(k.x, k.z, 0, 12); } }
  let turnOff = 9, wall = false; const L = 5 + v * .5;
  if (t && !t.turn) { // on a street: does the thumb still mean this street, or the next turn?
    const q = t.path.at(G.s, A), d0 = abs(wrap(aim - angOf(q))), d1 = abs(wrap(aim - angOf(t.path.at(G.s + L * 1.6, A)))), left = t.path.len - G.s; const [n, m] = pickTurn(T, t, aim); if (left < 16 + v * 2) { G.n = n; turnOff = m; } else G.n = -1;
    if (min(d0, d1) > GRAB && !(left < (v > 5 ? 48 : 14) && m < TURN)) { if (d0 < 2.2 && clear(sim, k, aim, 12) < 9) wall = true; else t = null; } else if (left < 9 && m > 1.35) t = null;
  } else if (t) { const o = T[t.next[0]]; if (abs(wrap(aim - angOf(o.path.at(3, A)))) > 1.45 && G.s < t.path.len * .6) t = null; else G.n = t.next[0]; }
  if (!t) { t = findLane(sim, k, aim, G); G.n = -1; if (t && G.t !== t.i) G.o = 0; } G.t = t ? t.i : -1;
  const cruise = !t ? CRUISE.off : (t.turn ? T[t.next[0]].e : t.e).wide ? CRUISE.wide : CRUISE.small; let want = (full ? k.c.top : min(cruise, k.c.top * .8)) * max(.3, push), ang;
  if (t) {
    // sideways wish: a small push to one side moves the car over
    const here = t.path.at(G.s, A), side = wrap(aim - angOf(here)), e = t.turn ? T[t.next[0]].e : t.e, own = t.turn ? 0 : e.wide ? e.med + .5 + 1.8 + t.k * 3.6 : 2.1, half = e.hw - k.c.w / 2 - .5, inner = e.wide ? e.med + k.c.w / 2 + .4 : -half; let goal = 0; const o = (k.x - here.x) * -here.dz + (k.z - here.z) * here.dx;
    if (t.turn) G.side = 0; else { if (abs(side) > .22 && abs(side) < GRAB) goal = clamp(own + o - sin(side) * 5, inner, half) - own;
      // cars in the way: use the other lane when it is free, otherwise slow down
      const s0 = G.s > .01 ? G.s : min(0, (k.x - here.x) * here.dx + (k.z - here.z) * here.dz), lanes = e.wide ? [own, own > 6 ? own - 3.6 : own + 3.6] : [2.1, -2.1], gaps = lanes.map((l) => room(sim, k, t, s0, own, l, v)), need = (g) => 7 + max(0, v - g[1]) * (g[1] < -1 ? 2.6 : 2.3); let i = 0; if (G.side === 1 && (gaps[1][0] > need(gaps[1]) || gaps[0][2])) i = 1; if (gaps[0][0] < need(gaps[0]) && gaps[1][0] > need(gaps[1]) + 4 && !gaps[1][2]) i = 1; if (i && gaps[0][0] > need(gaps[0]) + 6 && !gaps[0][2]) i = 0; if (!e.wide && i && !G.side && t.path.len - G.s < 16 && gaps[0][1] > 1.5) i = 0; if (!e.wide && k.c.w < 2.05 && !i && gaps[0][0] < need(gaps[0]) && gaps[0][1] < 2.5 && v < 9 || G.side === 2) { const g = room(sim, k, t, s0, own, 0, v, 0, 0, .06); if (g[0] > (G.side === 2 ? 1.5 : 6) && (gaps[0][0] < 14 || gaps[0][2])) { i = 2; lanes.push(0); gaps.push(g); want = min(want, full ? 9 : 6.5); } } // both sides full: squeeze through the middle
      G.side = i; if (i) goal = lanes[i] - own; for (const j of i === 2 ? [2] : [0, 1]) { const g = gaps[j]; if (abs(own + o - lanes[j]) > (j === i ? 9 : 2.1) || g[0] > 40) continue; if (g[0] < 7 && g[2] === false && g[3]?.ai && I.x + I.z) g[3].ai.hurry = 1; want = min(want, full ? 5 + g[0] * 1.7 + max(0, g[1]) : max(j !== i && g[0] > 1.6 ? 5 : 0, (g[0] - 2.2) * (j === i ? 1.5 : 2)) + max(0, g[1])); } }
    const c = t.turn ? t : G.n >= 0 ? T[G.n] : null, left = t.turn ? 0 : t.path.len - G.s; if (c && left < 9 + v * 2) { const N = sim.map.nodes[c.node]; let busy = false; for (const [o, i] of N.res) if (o !== k && c.clash.has(i) && !o.gone && hyp(o.x - k.x, o.z - k.z) > 2) busy = true; sim.claim(k, N, c.i); { if (busy && !t.turn && !full) want = min(want, left > 7.5 ? 2 + sqrt(12 * (left - 7)) : v > 5 ? 9 : 0); const g = cross(sim, k, v); if (g < 90) want = min(want, full ? 3 + g * 2 : max(0, (g - 1.5) * 1.3)); } } else sim.claim(k, null);
    G.o = damp(G.o, goal, 3.2, dt); let s = G.s + L, u = t; if (s > u.path.len) { const n = u.turn ? u.next[0] : G.n; if (n >= 0) { s -= u.path.len; u = T[n]; if (s > u.path.len && u.turn) { s -= u.path.len; u = T[u.next[0]]; } } } const q = u.path.at(s, B), w = u.turn ? .3 : 1, x = q.x - q.dz * G.o * w, z = q.z + q.dx * G.o * w; ang = wrap(atan2(x - k.x, z - k.z) - k.yaw);
    // corners ahead
    const lat = (full ? 12.5 : 10) * k.c.grip; let a0 = angOf(here), u2 = t, s2 = G.s, gone = 0; for (let i = 0; i < 8; i++) { const st = 3.5 + v * .16; s2 += st; gone += st; if (s2 > u2.path.len) { const n = u2.turn ? u2.next[0] : G.n; if (n < 0) break; s2 -= u2.path.len; u2 = T[n]; } const a1 = angOf(u2.path.at(s2, C)), c = abs(wrap(a1 - a0)) / st; a0 = a1; if (c > .012) want = min(want, sqrt(lat / c + 2 * 9 * max(0, gone - st - 2))); }
  } else { sim.claim(k, null); ang = 0; let far = -1; for (const d of [0, .28, -.28, .56, -.56, .9, -.9]) { const c = clear(sim, k, aim + d, 5 + v * 1.1); if (c > far + 1.5) { far = c; ang = d; } if (far > 4 + v) break; } want = min(want, max(3, sqrt(16 * max(0, far - 1.5)))); ang = wrap(aim + ang - k.yaw); const g = room(sim, k, null, 0, 0, 0, v, sin(aim), cos(aim)); if (!full && g[0] < 14 && abs(ang) < .6) want = min(want, max(2.5, (g[0] - 1.5) * 1.4) + max(0, g[1])); }
  if (t && v < 7) { let far = -1, pick = 0; for (const d of [0, .3, -.3, .65, -.65, 1.05, -1.05]) { const c = clear(sim, k, k.yaw + ang + d, 5); if (c > far + .8) { far = c; pick = d; } if (far > 4.4) break; } if (pick) { ang = wrap(ang + pick); want = min(want, 6); } }
  if (want < 1.2 && v < 1.2) { G.wait = (G.wait ?? 0) + dt; } else if (v > 3) G.wait = 0; if (G.wait > 1) want = max(want, 5); // nobody waits for ever
  if (wall) want = min(want, 9); // a house is where the thumb points: stay on the street
  const a = abs(ang); want = min(want, (full ? 1.25 : 1) * (5.2 + 7.5 / (a * 1.6 + .12))); out.ang = ang; out.v = want; out.lane = !!t; void turnOff; return out;
}
/** free road ahead in a lane: [metres, speed of the car that ends it] */
function room(sim, k, t, s, own, lane, v, ax, az, air = .35) {
  let gap = 99, ov = 0, beside = false, who = null; const reach = 14 + v * 2.6, P = t?.path; for (const o of sim.cars) { if (o === k || o.gone || abs(o.y - k.y) > 1.5) continue; const rx = o.x - k.x, rz = o.z - k.z; if (abs(rx) > reach + 5 || abs(rz) > reach + 5) continue; let al, lat, dx = ax, dz = az;
    if (P) { const so = P.near(o.x, o.z, s + reach * .5, reach * .5 + 8); if (P.off > 14) continue; const q = P.at(so, C); dx = q.dx; dz = q.dz; al = so - s; lat = (o.x - q.x) * -dz + (o.z - q.z) * dx - (lane - own); if (so <= .01 || so >= P.len - .01) { if (P.off > 6) continue; } } else { al = rx * dx + rz * dz; lat = rx * -dz + rz * dx; }
    if (al < -k.c.l / 2 - o.hd - (o.vx * dx + o.vz * dz > v + 1 ? 1.6 : .4) || !P && al <= 0) continue; const f = abs(sin(o.yaw) * dx + cos(o.yaw) * dz), g = sqrt(max(0, 1 - f * f)); if (abs(lat) > k.c.w / 2 + o.hd * g + o.hw * f + air) continue; const e = al - k.c.l / 2 - o.hd * f - o.hw * g; if (al < 1.5) { beside = true; continue; } if (e < gap) { gap = max(0, e); ov = o.vx * dx + o.vz * dz; who = o; } } return [gap, ov, beside, who];
}
/** something about to cross right in front of the car: metres to it */
function cross(sim, k, v) {
  const s = sin(k.yaw), c = cos(k.yaw); let m = 99; for (const o of sim.cars) { if (o === k || o.gone || !o.ai) continue; const rx = o.x - k.x, rz = o.z - k.z; if (abs(rx) > 24 || abs(rz) > 24) continue; const vx = o.vx - s * max(v, 3), vz = o.vz - c * max(v, 3), q = vx * vx + vz * vz, t = clamp(-(rx * vx + rz * vz) / (q || 1), 0, 1.6), d = hyp(rx + vx * t, rz + vz * t), al = rx * s + rz * c; if (d < 2.9 && al > 1 && t > .05) m = min(m, max(0, al - k.c.l / 2 - o.hd * .6)); } return m;
}
/** how far a car could go this way before a wall, tree or post */
function clear(sim, k, a, far) { const s = sin(a), c = cos(a), w = k.c.w / 2 + .25, L = sim.near2 ??= []; for (let d = k.c.l / 2; d < far; d += 1.5) { const x = k.x + s * d, z = k.z + c * d; for (const o of sim.map.around(x, z, w + .5, L)) { if (o.loose && o.loose < 8) continue; const dx = x - o.x, dz = z - o.z; if (o.box ? max(abs(dx * o.c - dz * o.s) - o.hw, abs(dx * o.s + dz * o.c) - o.hd) < w : hyp(dx, dz) < o.r + w) return d - k.c.l / 2; } } return far; }
