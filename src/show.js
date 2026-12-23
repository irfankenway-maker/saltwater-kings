// Draws what the simulation holds: cars, people, traffic lights, knocked things, lamps and headlights.
import { CARS, seatOf, hingeOf } from './cars.js';
import { ANIM, HIP, J, SIZE, drawPerson, eul, follow, mul, pose } from './people.js';
import { clamp, hyp, rgb, wrap } from './util.js';
const { sin, cos, abs, max, min, atan2 } = Math, q = [0, 0, 0, 1], q2 = [0, 0, 0, 1], q3 = [0, 0, 0, 1], W = [1, 1, 1], WARM = [1, .79, .34], HEAD = [1, .92, .68], RED = [1, .16, .12], BLUE = [.2, .35, 1], YEL = rgb(0xffd35c), HC = [rgb(0x3fd0c4), rgb(0xff6a5a)], SPOT = { sit: 'sit', tan: 'tan', stand: 'idle' }, FLOPPY = new Set(['fly', 'down', 'dead']);
const rot = (u, x, y, z) => { const a = u[0], b = u[1], c = u[2], w = u[3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx]; };
export class Show {
  constructor(world, gfx, sim) { this.w = world; this.g = gfx; this.s = sim; this.put = world.put.bind(world); this.seen = [0, 0]; }
  car(k, night, t) {
    const c = k.c, put = this.put, x = k.x, y = k.y + .02, z = k.z; eul(q, k.pitch, k.yaw, k.roll); const on = k.driver && !k.burnt, dark = night > .4, cop = c.police && (k.driver === 'hero' ? k.horn : k.ai && k.ai.mood !== 'calm'), blink = k.alarm > 0 && t * 3 % 1 < .5, st = (on && k.brk > .15 || on && k.thr < 0 && k.vf > .5 ? 1 : 0) + (on && dark || blink ? 2 : 0) + (on && k.thr < 0 && k.vf < -.3 ? 4 : 0) + (cop ? (t * 4 % 1 < .5 ? 8 : 16) : 0) + (k.burnt ? .95 : clamp((100 - k.hp) / 100, 0, .9)); put('car_' + c.id, x, y, z, q, 1, k.col, k.col2, k.uid, st); k.blue = cop;
    const ma = .66 - .51 * clamp(abs(k.vf ?? 0) / 34); for (const b of [1, -1]) { eul(q2, k.wheel, k.yaw + (b > 0 ? k.steer * ma : 0), 0); for (const a of [-1, 1]) { const p = rot(q, a * (c.w / 2 - .1), c.rw, b * c.wb / 2); put(k.mw, x + p[0], y + p[1], z + p[2], q2, c.rw, W, W, k.uid, 0); } }
    if (k.door > .04) { const h = hingeOf(c), p = rot(q, h[0], h[1], h[2]); eul(q2, k.pitch, k.yaw - k.door * 1.15, k.roll); put('door', x + p[0], y + p[1], z + p[2], q2, 1, k.col, k.col, k.uid, 0); }
    if (c.open && (k.look || k.driver === 'hero')) { const L = k.driver === 'hero' ? this.s.me.car === k ? this.s.me.L : this.s.heroes.find((h) => h.car === k)?.L : k.look; if (L && k.driver) { const s = seatOf(c), p = rot(q, s[0], s[1] - HIP * L.h * SIZE, s[2]); ANIM.drive(0, t, k.steer); k.dq ??= new Float32Array(J.n); follow(k.dq, 14, .016); drawPerson(put, L, k.dq, x + p[0], y + p[1], z + p[2], k.yaw, (k.uid + 90) % 239 + 12); } }
  }
  person(p, t, dt) {
    const v = p.show ?? 0, st = p.st; let rate = 13, yaw = p.yaw, o = null; const go = () => { p.ph += v * dt * (v < 2.8 ? 4.19 : 2.4); v < .22 ? ANIM[p.hold > 0 && p.L.held === 'phone' ? 'phone' : 'idle'](p.uid, t) : v < 2.8 ? ANIM.walk(p.ph) : ANIM.run(p.ph); };
    if (st === 'walk') go(); else if (st === 'spot') { const d = p.spot.do; ANIM[d === 'sit' && p.beach ? 'ground' : SPOT[d] ?? d](p.uid, t); } else if (st === 'flee') { p.ph += v * dt * 2.4; ANIM[p.uid % 3 ? 'run' : 'flee'](p.ph); } else if (st === 'dodge') { ANIM.dive(0); rate = 20; }
    else if (st === 'fight') { if (p.swing) { ANIM[p.swing.n](0, t, p.swing.k); rate = 26; } else if (v > .5) go(); else ANIM.guard(0, t); }
    else if (st === 'fly') { ANIM.fly(p.uid, t); yaw += p.a ?? 0; } else if (st === 'down' || st === 'dead') { ANIM.down(p.face ?? 1); yaw += p.a ?? 0; rate = 16; } else if (st === 'getup') { if (p.a) { p.yaw = wrap(p.yaw + p.a); yaw = p.yaw; p.a = 0; } ANIM.getup(0, t, clamp(p.t / .7)); rate = 18; }
    else if (st === 'foot') { if (p.swing) { ANIM[p.swing.n](0, t, p.swing.k); rate = 30; } else if (p.swim) { p.ph += dt * (2 + v * 2.2); v > .5 ? ANIM.swim(p.ph) : ANIM.wave(p.ph, t * .4); if (v <= .5) { pose[J.y] = -.1; pose[J.aLx] = -1.3 + sin(t * 3) * .3; pose[J.aRx] = -1.3 - sin(t * 3) * .3; pose[J.aRz] = pose[J.aLz] = .7; } } else if (p.y > this.s.map.heightAt(p.x, p.z, p.y) + .12) ANIM.jump(0, t, 0); else if (v < .25 && p.act > 3) ANIM[p.idle ?? 'idle'](p.uid, t); else go(); }
    else if (st === 'enter') { if (p.phase === 'run') go(); else if (p.phase === 'pull') ANIM.pull(0, t, clamp(p.t / .5)); else if (p.phase === 'getin') ANIM.getin(0, t, clamp(p.t / .3)); else ANIM.pull(0, t, 0); rate = 20; } else if (st === 'exit') { ANIM.getin(0, t, clamp(1 - p.t / .34)); rate = 20; } else ANIM.idle(0, t);
    if (p.jolt > 0 && !p.swing && !FLOPPY.has(st)) { ANIM.hit(0, t, clamp(1 - p.jolt / .3)); rate = 30; } follow(p.q, rate, dt); drawPerson(this.put, p.L, p.q, p.x, p.y, p.z, yaw, p.uid, o ?? {});
  }
  /** r: the ground in view, [west, north, east, south] */
  draw(r, t, dt, o) {
    const s = this.s, g = this.g, night = g.night, put = this.put, inV = (x, z, m) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m + 3, mx = (r[0] + r[2]) / 2, mz = (r[1] + r[3]) / 2; let nc = 0, np = 0; const beams = [];
    for (const k of s.cars) if (!k.gone && inV(k.x, k.z, 5)) { nc++; this.car(k, night, t); if (night > .4 && k.driver && !k.burnt) beams.push(k); if (k.blue && t * 4 % 1 < .5) g.light(k.x, k.y + 2.4, k.z, 11, BLUE, 1.1); else if (k.blue) g.light(k.x, k.y + 2.4, k.z, 11, RED, 1.1); if (k.fire > 0) g.light(k.x, k.y + 1.6, k.z, 9, WARM, 1.2 + sin(t * 23) * .3); }
    for (const p of s.peds) if (inV(p.x, p.z, 2)) { np++; this.person(p, t, dt); }
    s.heroes.forEach((p, i) => { if (p.st !== 'drive' && inV(p.x, p.z, 3)) this.person(p, t, dt); if (o.hud && (p === s.me ? p.st !== 'drive' : inV(p.x, p.z, 0))) { eul(q, 0, t * 1.8, 0); put('marker', p.x, p.y + 2.75 + sin(t * 3.4) * .1, p.z, q, p === s.me ? .8 : .6, HC[i], HC[i], 9, 0); } });
    if (o.near) { const k = o.near; eul(q, 0, t * 2.4, 0); put('marker', k.x, k.y + k.c.roof + .75 + sin(t * 5) * .14, k.z, q, 1.1, YEL, YEL, 9, 0); }
    for (const m of s.map.signals) if (inV(m.x, m.z, 6)) { const L = s.light(s.map.nodes[m.node], m.wide), y = s.map.heightAt(m.x, m.z); eul(q, 0, m.ry, 0); put('signal', m.x, y, m.z, q, 1, W, W, 7, [1, 2, 4][L]); if (night > .4) g.light(m.x - 3.2 * cos(m.ry), y + 5, m.z + 3.2 * sin(m.ry), 5, L === 2 ? [.25, 1, .45] : L ? [1, .75, .2] : RED, .6); }
    for (const i of s.items) if (inV(i.x, i.z, 5)) { const p = i.p, a = i.a / 2, k = sin(a), h = i.tall ? 0 : .42 * p.s; q2[0] = i.ax * k; q2[1] = 0; q2[2] = i.az * k; q2[3] = cos(a); mul(q3, q2, p.q); const v = rot(q2, 0, h, 0); put(p.type, i.x - v[0], i.y + h - v[1], i.z - v[2], q3, p.s, p.c1, p.c2, p.id, i.p.st || 1); }
    // lamps first, then the headlights nearest to the middle
    if (night > .08) { for (const l of s.map.lamps) if (!l.off && l.x > r[0] - l.r && l.x < r[2] + l.r && l.z > r[1] - l.r && l.z < r[3] + l.r) g.light(l.x, l.y, l.z, l.r * 1.12, l.col ?? WARM, (l.y < 4 ? 1.7 : 2.15) * min(1, night * 1.15)); beams.sort((a, b) => hyp(a.x - mx, a.z - mz) - hyp(b.x - mx, b.z - mz)); for (let i = 0; i < min(beams.length, 22); i++) { const k = beams[i], a = sin(k.yaw), b = cos(k.yaw), f = k.c.l / 2 - .3; g.light(k.x + a * f, k.y + 1.05, k.z + b * f, 20, HEAD, .95 * night, [a * .975, -.17, b * .975], .8); if (k.driver === 'hero' || k.brk > .2 && i < 9) g.light(k.x - a * (f + .7), k.y + .8, k.z - b * (f + .7), k.brk > .2 ? 5.5 : 3.4, RED, k.brk > .2 ? .95 : .5); } }
    this.seen[0] = nc; this.seen[1] = np;
  }
}
void CARS; void atan2; void max;
