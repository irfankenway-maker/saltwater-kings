// Smoke, sparks, splashes, tyre marks and the like. All small 3D pieces, no flat pictures.
import { rgb } from './util.js';
const { sin, cos, random: rnd, PI } = Math, r = (a, b) => a + rnd() * (b - a), Q = [0, 0, 0, 1], C = { smoke: [.72, .7, .74], dark: [.2, .18, .22], dust: [.8, .7, .52], white: [.95, .97, .95], sea: [.55, .86, .84], glass: [.7, .88, .95], red: [.7, .06, .08], fire: [1, .62, .2], spark: [1, .86, .45], paint: [1, 1, 1] };
export class Fx {
  constructor(put, gfx, height) { this.put = put; this.gfx = gfx; this.h = height; this.p = []; this.marks = []; this.mi = 0; this.lights = []; this.blood = true; }
  add(o) { if (this.p.length > 420) this.p.shift(); this.p.push({ vx: 0, vy: 0, vz: 0, g: 0, t: 0, life: 1, s: .3, s1: 0, m: 'spark', c: C.white, drag: 0, a: rnd() * 6, w: r(-6, 6), alpha: 1, ...o }); }
  mark(x, z, s, c, yaw = 0, y, k = 'mark') { this.marks[this.mi++ % 1400] = { k, x, z, y: (y ?? this.h(x, z)) + .022, s, c, q: [0, sin(yaw / 2), 0, cos(yaw / 2)], t: 0 }; }
  bits(n, x, y, z, c, v = 4, s = .12, m = 'spark', vx = 0, vz = 0) { for (let i = 0; i < n; i++) { const a = rnd() * 6.28, k = r(.3, 1) * v; this.add({ x, y, z, vx: sin(a) * k + vx, vz: cos(a) * k + vz, vy: r(.4, 1.1) * v, g: 15, life: r(.5, 1), s: s * r(.6, 1.3), c, m, bounce: true }); } }
  puffs(n, x, y, z, c, s = .6, v = 1, up = 1, life = .9, id = 0) { for (let i = 0; i < n; i++) { const a = rnd() * 6.28; this.add({ x: x + r(-.2, .2), y, z: z + r(-.2, .2), vx: sin(a) * v * rnd(), vz: cos(a) * v * rnd(), vy: r(.4, 1) * up, life: life * r(.7, 1.3), s: s * .4, s1: s * r(.9, 1.5), c, m: 'puff', drag: 1.6, alpha: .85, id }); } }
  smoke(x, y, z, dark) { this.puffs(1, x, y, z, dark ? C.dark : C.smoke, dark ? 1 : .8, .5, 2, 1.1); }
  tyre(x, z, yaw, dust, len = .5, puff = .22) { if (dust) this.puffs(1, x, .2, z, C.dust, .7, .6, .8, .5); else { this.mark(x, z, len, [.17, .15, .2], yaw, undefined, 'skid'); if (rnd() < puff) this.puffs(1, x, .15, z, C.white, .7, .5, .7, .55); } }
  crash(x, y, z, v) { const n = Math.min(26, v * 1.7 | 0); this.bits(n, x, y, z, C.spark, 3 + v * .24, .1, 'glow'); this.bits(n >> 1, x, y, z, C.glass, 2.5 + v * .15, .13); if (v > 8) this.puffs(5, x, y, z, C.smoke, .9, 1.6, 1.4, .7); }
  splash(x, z, v) { this.bits(8 + v * 3 | 0, x, -.7, z, C.white, 2.4 + v * .42, .17); this.bits(6 + v * 2 | 0, x, -.7, z, C.sea, 2 + v * .4, .2); this.puffs(5, x, -.7, z, C.white, .8 + v * .1, 2, 1.4, .6); }
  hit(x, y, z, v) { this.bits(5, x, y, z, C.white, 3, .09); if (this.blood) this.bits(4 + v * .8 | 0, x, y, z, C.red, 2 + v * .22, .1); }
  pool(x, z, big) { if (this.blood) for (let i = 0; i < (big ? 9 : 3); i++) this.mark(x + r(-.4, .4), z + r(-.4, .4), r(.25, big ? .75 : .4), [.46, .05, .08], rnd() * 6); }
  boom(x, y, z) { for (let i = 0; i < 22; i++) { const a = rnd() * 6.28, k = r(1, 9); this.add({ x, y, z, vx: sin(a) * k, vz: cos(a) * k, vy: r(1, 9), life: r(.35, .8), s: r(.8, 1.7), s1: .2, c: rnd() < .5 ? C.fire : [1, .86, .5], m: 'glow', drag: 3.4, id: 0 }); } this.puffs(16, x, y, z, C.dark, 3.4, 5, 5, 2.4, 6); this.bits(24, x, y, z, C.dark, 11, .26); this.bits(16, x, y, z, C.fire, 12, .14, 'glow'); this.lights.push({ x, y: y + 2, z, r: 26, c: [1, .7, .35], k: 2.4, t: .6, T: .6 }); for (let i = 0; i < 26; i++) { const a = rnd() * 6.28, d = rnd() * 2.6; this.mark(x + sin(a) * d, z + cos(a) * d, r(.5, 1.3), [.15, .13, .16], a); } }
  leaves(x, y, z, c = 0x7dab4e) { for (let i = 0; i < 9; i++) this.add({ x: x + r(-1.4, 1.4), y: y + r(-.5, 1), z: z + r(-1.4, 1.4), vx: r(-1, 1), vz: r(-1, 1), vy: r(-.4, .6), g: 1.6, life: r(1, 2), s: .16, c: rgb(c) }); }
  flow(x, y, z) { this.add({ x, y, z, vx: r(-.7, .7), vz: r(-.7, .7), vy: r(7, 9.4), g: 13, life: 1.2, s: r(.16, .3), c: rnd() < .5 ? C.white : C.sea }); } // a broken hydrant
  step(dt, view) {
    const put = this.put, P = this.p; for (let i = P.length - 1; i >= 0; i--) { const o = P[i]; o.t += dt; if (o.t >= o.life) { P[i] = P.at(-1); P.pop(); continue; } o.vy -= o.g * dt; const d = Math.exp(-o.drag * dt); o.vx *= d; o.vz *= d; o.vy *= o.g ? 1 : d; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.a += o.w * dt; if (o.bounce && o.y < .05) { const g = this.h(o.x, o.z); if (o.y < g + .05 && o.vy < 0) { o.y = g + .05; o.vy *= -.35; o.vx *= .5; o.vz *= .5; o.w *= .5; } } const k = o.t / o.life, s = o.s1 ? o.s + (o.s1 - o.s) * Math.sqrt(k) : o.s * (k > .7 ? (1 - k) / .3 : 1); Q[0] = sin(o.a * .5) * .7; Q[1] = sin(o.a * .5) * .7; Q[3] = cos(o.a * .5); Q[2] = 0; put(o.m, o.x, o.y, o.z, Q, s, o.c, o.c, o.id ?? 0, o.m === 'puff' ? 64 + o.alpha * (1 - k) : 0); }
    for (const m of this.marks) if (m && m.x > view[0] && m.x < view[2] && m.z > view[1] && m.z < view[3]) put(m.k, m.x, m.y, m.z, m.q, m.s, m.c, m.c, 0, 0);
    for (let i = this.lights.length - 1; i >= 0; i--) { const l = this.lights[i]; l.t -= dt; if (l.t <= 0) this.lights.splice(i, 1); else this.gfx.light(l.x, l.y, l.z, l.r, l.c, l.k * l.t / l.T); }
  }
}
void PI;
