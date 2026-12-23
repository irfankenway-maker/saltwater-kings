// Puts everything together: loading, title, playing, pausing, the smoothness test.
import { audio } from './audio.js';
import { CARS } from './cars.js';
import { Fx } from './fx.js';
import { Gfx } from './gfx.js';
import { Hud } from './hud.js';
import { focusFirst, initInput, input, poll, rumble } from './input.js';
import { Z, makeMap } from './map.js';
import { Pace } from './pace.js';
import { ANIM, HEROES, J, drawPerson, eul, follow } from './people.js';
import { save, store } from './save.js';
import { Show } from './show.js';
import { CROWD, Sim } from './sim.js';
import { watchUpdates } from './update.js';
import { clamp, damp, hyp, lerp, rgb, smooth, wrap } from './util.js';
import { World } from './world.js';

const $ = (q) => document.querySelector(q), { sin, cos, abs, min, max, PI } = Math, S = save.set, map = makeMap(), gfx = new Gfx($('#c')), world = new World(gfx, map), HOURS = { day: 13.4, sunset: 18.85, night: 22 }, NAMES = { zebra: 0 };
let sim, show, fx, hud, mode = 'load', t = 0, last = 0, slow = 0, slowT = 0, todT = 0, hour = save.hour, nearK = null, W = 0, H = 0; const pace = new Pace(), cam = { x: 0, z: 0, wide: 130, shake: 0, sx: 0, sz: 0, swap: null, drop: 0 };
const run = { moved: false, inT: 0, drift: 0, driftD: 0, swaps: 0, nightT: 0, propsAt: 0, dead: 0, street: '', streetT: 0, step: 0, flows: [], hint: 0, foot: 0, last: null, combo: 0, comboT: 0 };
const loud = (n, x, z, v) => audio.play(n, x, z, v), shake = (k) => { cam.shake = min(1.6, cam.shake + k); }, paused = () => mode === 'play' && !!hud.panel;
function fit() { const d = min(devicePixelRatio || 1, 2.5), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); if (w === W && h === H && gfx.want === S.detail) return; W = w; H = h; gfx.size(W, H, S.detail); }
const put = (...a) => world.put(...a);

// ---- pictures of the two heroes for the button: their real 3D heads, drawn once ----
const faces = [];
function portraits() { gfx.tod(13); gfx.size(184, 200, 100); const keep = gfx.U.uFade.value; gfx.U.uFade.value = 0; [HEROES.irfan, HEROES.khalisa].forEach((L, i) => { const q = new Float32Array(J.n), y = 300; world.begin(); ANIM.idle(i, 1); follow(q, 99, 9); q[J.headY] = i ? -.35 : .35; drawPerson(put, L, q, 0, y, 0, i ? .3 : -.3, 30 + i * 60); const c = rgb(i ? 0xf0b13c : 0x2f9c95); put('spark', 0, y + 1.6, -3, [0, 0, 0, 1], 5, c, c, 0, 0); world.end(); gfx.free(0, y + 2.06, 3.2, 0, y + 1.98, 0, 19, 60); world.cull([0, 0, 1, 1]); gfx.render(1, 6); faces.push(gfx.r.domElement.toDataURL()); }); gfx.U.uFade.value = keep; world.sig = ''; W = 0; fit(); }

// ---- starting up ----
async function boot() {
  const bar = $('#boot b'), all = [...new Set(map.props.map((p) => p.type))].length + Object.keys(CARS).length; let n = 0, at = performance.now(); fit(); for (const _ of world.warm()) { n++; if (performance.now() - at > 30) { bar.style.width = min(100, n / all * 90) + '%'; await new Promise((r) => setTimeout(r)); at = performance.now(); } } await document.fonts?.load("20px 'Jersey 10'").catch(() => 0);
  sim = new Sim(map, { crowd: S.crowd, seed: Date.now() % 9999 | 0 }); show = new Show(world, gfx, sim); fx = new Fx(put, gfx, map.heightAt); fx.blood = S.blood; if (gfx.sN !== S.shadows) gfx.shadowSize(S.shadows); audio.volume(S.vol);
  hud = new Hud($('#ui'), map, { press: { play, smooth: bench, smooth2: bench, resume, quit }, sound: loud, set: setting, wiped: () => { hour = save.hour; sim.cur = 0; hud.who('Irfan', faces[0]); }, shown: () => setTimeout(focusFirst, 30) });
  initInput({ press: { car: () => live() && act(), punch: () => live() && (sim.me.st === 'drive' ? 0 : sim.punch()), jump: () => live() && sim.jump(), swap: () => live() && swap(), pause: () => mode === 'play' && !hud.panel && pause(), time: () => live() && nextHour(), brake() {}, drift() {}, horn() {}, gas() {} }, any: () => audio.start(), menu: () => mode !== 'play' || !!hud.panel, back: () => hud.panel && hud.panel !== 'title' && (hud.back(), loud('back')), panel: () => hud.panel && document.getElementById(hud.panel), how: () => { run.hint = 0; }, tick: () => loud('tick') });
  portraits(); hud.who('Irfan', faces[0]); toTitle(); watchUpdates(() => hud.updates()); addEventListener('resize', fit); document.addEventListener('visibilitychange', () => { audio.hush(document.hidden || paused()); if (document.hidden && mode === 'play' && !hud.panel) pause(); }); requestAnimationFrame(frame); setTimeout(() => $('#boot').classList.add('off'), 60);
  if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js').catch(() => {}); if (import.meta.env.DEV || location.search.includes('dev')) window.G = { get sim() { return sim; }, gfx, world, map, hud, cam, run, save, input, fx: () => fx, play, bench, setHour: (h) => { hour = h; todT = 0; }, get mode() { return mode; }, get hour() { return hour; } };
}
const live = () => mode === 'play' && !hud.panel && !cam.swap;
function toTitle() { mode = 'title'; document.body.classList.add('film'); hud.set('title'); hud.hush(); sim.focus = { x: 62, z: 118 }; sim.arrive(62, 118, 110); cam.film = 0; $('#title .tip').textContent = ''; }
function play() { audio.start(); if (mode === 'title') { loud('swap'); sim.focus = null; const p = sim.me; sim.arrive(p.x, p.z); cam.x = p.x; cam.z = p.z; cam.wide = 150; cam.drop = 1; run.hint = 0; } mode = 'play'; document.body.classList.remove('film'); hud.set(); hour = save.hour; todT = 0; audio.hush(false); goFull(); hud.name('PELICAN KEY', 'Costa Palmera'); run.street = ''; run.streetT = 4; }
const goFull = () => { if (input.how !== 'touch' || document.fullscreenElement || matchMedia('(display-mode:fullscreen)').matches) return; document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); };
function pause() { hud.set('pause'); $('#pc').textContent = '$' + Math.round(hud.cash).toLocaleString('en-US'); audio.hush(true); save.hour = hour; store(); } function resume() { hud.set(); audio.hush(false); } function quit() { save.hour = hour; store(); audio.hush(false); toTitle(); }
function setting(k, v) { if (k === 'detail') fit(); else if (k === 'crowd') { sim.crowd = CROWD[v]; } else if (k === 'shadows') gfx.shadowSize(v); else if (k === 'blood') fx.blood = v; else if (k === 'vol') audio.volume(v); else if (k === 'clock' && v !== 'flow') todT = 0; }
function nextHour() { const o = ['flow', 'day', 'sunset', 'night'], i = (o.indexOf(S.clock) + 1) % 4; S.clock = o[i]; store(); hud.marks(); todT = 0; hud.pop(['Time passes', 'Day', 'Sunset', 'Night'][i]); }

// ---- things the player does ----
function act() { const was = sim.me.st; if (!sim.action() && was === 'foot') loud('tick'); }
function swap() { const a = sim.me; if (!sim.swap()) return; const b = sim.me; cam.swap = { t: 0, x0: cam.x, z0: cam.z, w0: cam.wide, far: hyp(a.x - b.x, a.z - b.z), done: false }; loud('swap'); hud.hush(); hud.who(b.hero, faces[sim.cur]); if (++run.swaps >= 2) hud.done('swap'); run.street = ''; run.streetT = 2.2; }
function wishes(dt) {
  const I = sim.in, i = input, me = sim.me; I.x = i.x; I.z = i.z; I.run = i.run; I.brake = i.brake; I.hand = me.st === 'drive' ? i.hand : 0; I.horn = i.horn; I.help = S.help && S.steer === 'point' ? 1 : 0; I.full = I.help ? max(i.gas, i.how === 'touch' ? 0 : i.run) : i.gas > .1; I.gas = null; I.turn = 0; if (i.hit && me.st === 'foot' && !cam.swap) sim.punch(); if (me.st === 'drive' && S.steer === 'turn') { I.turn = -i.x; I.gas = max(i.gas, i.how === 'pad' ? 0 : clamp(-i.z * 1.3)); I.brake = max(i.brake, i.how === 'pad' ? 0 : clamp(i.z * 1.3)); } if (cam.swap || cam.drop > .55) { I.x = I.z = I.turn = 0; I.brake = 0; if (I.gas !== null) I.gas = 0; I.full = 0; } if (hyp(I.x, I.z) > .3) run.moved = true; void dt;
}
function events() {
  const me = sim.me, mine = (k) => me.car === k; for (const e of sim.ev) switch (e.e) {
    case 'say': if (inView(e.p.x, e.p.z, 0) && mode === 'play' && !cam.swap) hud.say(e.p, e.text); break;
    case 'crash': fx.crash(e.x, e.y, e.z, e.v); loud('crash', e.x, e.z, e.v); if (mine(e.car)) { shake(e.v * .045); rumble(min(120, 20 + e.v * 5), min(1, e.v / 14)); if (e.v > 13) slowmo(.35, .12); hud.flash?.(); } break;
    case 'knock': fx.bits(6, e.x, e.y, e.z, [.85, .72, .5], 3 + e.v * .15, .13); loud(e.big ? 'clang' : 'knock', e.x, e.z); if (e.light) fx.bits(8, e.x, 5, e.z, [1, .9, .6], 3, .1, 'glow'); if (e.hydrant) run.flows.push({ x: e.x, z: e.z, t: 24 }); world.touch(); if (hyp(e.x - me.x, e.z - me.z) < 7) { shake(e.big ? .3 : .08); rumble(12, .3); combo(); } break;
    case 'splash': fx.splash(e.x, e.z, e.v); loud('splash', e.x, e.z, e.v); break;
    case 'land': loud('land', e.car.x, e.car.z, e.v); fx.puffs(5, e.car.x, e.car.y + .2, e.car.z, [.8, .76, .7], .9, 2, 1, .5); if (mine(e.car)) { shake(.3 + e.t * .3); rumble(50, .7); if (e.t > .5) { hud.pop(`Air ${e.t.toFixed(1)} s`, '+$' + Math.round(e.t * 60)); hud.earn(Math.round(e.t * 60)); hud.done('ramp'); } } break;
    case 'boom': fx.boom(e.x, e.y, e.z); loud('boom', e.x, e.z); { const d = hyp(e.x - me.x, e.z - me.z); shake(max(0, 1.5 - d / 26)); if (d < 26) { slowmo(.3, .3); rumble(200, 1); gfx.Uc.uFlash.value = max(0, .5 - d / 60); } } break;
    case 'horn': loud('horn', e.x, e.z, e.car.uid); break; case 'ouch': if (e.dmg > 1) fx.hit(e.x, e.y + .3, e.z, e.v); loud('punch', e.x, e.z); if (e.p === me) { shake(.5); rumble(90, .9); } else if (hyp(e.x - me.x, e.z - me.z) < 5) { shake(.12); if (me.swing && e.p.hp <= 14) hud.done('fight'); if (me.car && hyp(me.car.vx, me.car.vz) > 9) slowmo(.4, .07); } break;
    case 'punch': fx.hit(e.x, e.y, e.z, 2); loud('punch', e.x, e.z); if (e.p === me || hyp(e.x - me.x, e.z - me.z) < 2.4) { shake(.14); rumble(18, .4); slowmo(.12, .045); } break;
    case 'whoosh': loud('whoosh', e.x, e.z); break; case 'thud': loud('thud', e.x, e.z); if (e.blood) fx.pool(e.x, e.z, true); else fx.puffs(2, e.x, .2, e.z, [.8, .76, .68], .5, .8, .5, .4); break;
    case 'near': if (me.car && run.comboT < 2.6) { hud.pop('Near miss', '+$5'); hud.earn(5); run.comboT = 3; } break;
    case 'door': loud('door', e.x, e.z); break; case 'in': loud('shut', e.car.x, e.car.z); if (e.p === me) { setTimeout(() => loud('start'), 120); hud.name(e.car.c.name, e.car.own ? 'Yours' : `Worth $${e.car.c.worth.toLocaleString('en-US')}`); hud.done('car'); run.inT = 0; run.last = e.car; } break;
    case 'out': loud('shut', e.car.x, e.car.z); break; case 'jack': hud.done('jack'); loud('thud', e.car.x, e.car.z); break; case 'bail': if (e.p === me) { hud.done('bail'); shake(.3); } break; case 'jump': loud('jump'); break;
    case 'wiped': if (e.p === me && me.st === 'dead') { sim.revive(); run.dead = 0; cam.x = me.x; cam.z = me.z; cam.wide = 90; cam.drop = .5; loud('ok'); } break;
  } sim.ev.length = 0;
}
const slowmo = (k, d) => { slow = k; slowT = max(slowT, d); }; function combo() { run.combo = run.comboT > 0 ? run.combo + 1 : 1; run.comboT = 3.4; if (run.combo >= 4) { hud.pop(`Smash x${run.combo}`, '+$' + run.combo * 2); hud.earn(run.combo * 2); } }
let rect = [-60, -60, 60, 60]; const inView = (x, z, m) => x > rect[0] - m && x < rect[2] + m && z > rect[1] - m && z < rect[3] + m;

// ---- once per picture, while playing ----
function rules(dt) {
  const me = sim.me, k = me.car, zone = map.zoneAt(me.x, me.z); run.comboT = max(0, run.comboT - dt); if (me.st === 'foot') { run.foot += dt; if (zone === Z.sand) hud.done('beach'); if (me.swim) hud.done('swim'); const f = me.show > .6 && me.y < .4 && !me.swim ? Math.floor(me.ph / PI) : run.step; if (f !== run.step) { run.step = f; loud('step', undefined, undefined, zone === Z.sand || zone === Z.grass ? 0 : 1); if (zone === Z.sand && me.show > 3) fx.puffs(1, me.x, .1, me.z, [.93, .82, .6], .35, .3, .5, .35); } }
  if (sim.count.props - run.propsAt >= 15) hud.done('props'); if (k) { run.inT += dt; const v = hyp(k.vx, k.vz); if (k.slip > 2.6 && v > 8 && k.y < .3) { run.drift += dt; run.driftD += v * dt; run.gap = .35; if (run.drift > 2) hud.done('drift'); } else if (run.drift > 0 && (run.gap -= dt) < 0) { if (run.drift > .9) { const m = Math.round(run.driftD * .7); hud.pop(`Drift ${run.drift.toFixed(1)} s`, '+$' + m); hud.earn(m); } run.drift = run.driftD = 0; } if (gfx.night > .85 && v > 5 && (run.nightT += dt) > 6) hud.done('night'); } if (run.last?.sink > 0) hud.done('sink');
  if (me.st === 'dead' && !run.dead) { run.dead = 1; loud('wiped'); const w = $('#wiped'); w.className = ''; void w.offsetWidth; w.className = 'on'; }
  if ((run.streetT -= dt) < 0) { run.streetT = .6; let b = null, d = 16; for (const e of map.edges) { e.path.near(me.x, me.z); if (e.path.off < d) { d = e.path.off; b = e.name; } } if (b && b !== run.street) { if (run.street) hud.name(b, 'Pelican Key'); run.street = b; run.streetT = 3.4; } }
  nearK = me.st === 'foot' && !me.swim && !cam.swap ? sim.nearCar(me) : null; hud.car(!!nearK); hud.mode(me.st === 'drive' ? 'drive' : 'foot'); hint(me);
  for (let i = run.flows.length - 1; i >= 0; i--) { const f = run.flows[i]; f.t -= dt; if (inView(f.x, f.z, 4)) for (let n = 0; n < 2; n++) fx.flow(f.x, .5, f.z); if (f.t < 0) run.flows.splice(i, 1); }
  for (const c of sim.cars) if (inView(c.x, c.z, 4) && !c.gone) { const s = sin(c.yaw), q = cos(c.yaw), v = hyp(c.vx, c.vz); if (c.skid || c.dust) for (const a of [-1, 1]) if (c.skid || Math.random() < .3) fx.tyre(c.x + a * (c.c.w / 2 - .15) * q - s * c.c.wb / 2, c.z - a * (c.c.w / 2 - .15) * s - q * c.c.wb / 2, c.skid && v > 1 ? Math.atan2(c.vx, c.vz) : c.yaw, c.dust, max(.5, v * dt * 1.15)); if (c.hp < 45 && !c.sink && Math.random() < dt * (c.hp < 22 ? 22 : 7)) fx.smoke(c.x + s * c.c.l * .36, c.y + 1.1, c.z + q * c.c.l * .36, c.hp < 22 || c.burnt); if (c.fire > 0 && Math.random() < dt * 40) fx.puffs(1, c.x + s * c.c.l * .3, c.y + 1.1, c.z + q * c.c.l * .3, [1, .6, .2], .8, .6, 2.6, .4, 0); if (c.alarm > 0 && (c.beep = (c.beep ?? 0) - dt) < 0) { c.beep = .62; loud('alarm', c.x, c.z); } }
}
function hint(me) { const k = (a, b, c) => (input.how === 'touch' ? a : `Press <kbd>${input.how === 'pad' ? c : b}</kbd>`); let h = null; if (!run.moved) h = input.how === 'touch' ? 'Drag on the left side to walk. Drag past the ring to run.' : input.how === 'pad' ? 'Left stick to walk, <kbd>B</kbd> to run' : '<kbd>W A S D</kbd> to walk, <kbd>Shift</kbd> to run'; else if (nearK && (!save.done.car || !save.done.jack && nearK.ai)) h = k('Tap Car', 'F', 'Y') + (nearK.ai ? ' to pull the driver out' : ` to take the ${nearK.c.name}`); else if (me.car && run.inT < 7 && !save.done.drift) h = S.steer === 'turn' ? 'Steer left and right, up for gas, down to brake' : (run.inT < 3.5 ? 'Point where you want to go.' + (S.help ? ' The car follows the street.' : '') : S.help ? k('Hold Gas', 'Shift', 'RT') + ' to go fast' : k('Hold Drift', 'Space', 'A') + ' to slide'); else if (!save.done.swap && run.foot > 40 && run.foot < 52) h = k('Tap the picture on the right', 'Tab', 'LB') + ' to become ' + sim.heroes[1 - sim.cur].hero; hud.hint(h); }

// ---- the camera ----
function camera(dt) {
  const me = sim.me, k = me.car, v = k ? hyp(k.vx, k.vz) : me.sp ?? 0, z = S.zoom, base = (k ? 50 + min(1, v / 36) * 32 + abs(k.vz) * .35 : me.swim ? 38 : 40) * z, ahead = k ? .72 : .35, vx = k ? k.vx : me.vx, vz = k ? k.vz : me.vz; let tx = me.x + vx * ahead, tz = me.z + clamp(vz * ahead, -base * .17, base * .17) - .4;
  if (cam.swap) { const s = cam.swap; s.t += dt / (s.far < 30 ? .7 : 1.75); const e = smooth(.12, .88, s.t); cam.x = lerp(s.x0, tx, e); cam.z = lerp(s.z0, tz, e); cam.wide = lerp(s.w0, base, s.t) + sin(clamp(s.t) * PI) * min(130, s.far * 1.1); if (!s.done && s.t > .5) { s.done = true; if (s.far > 90) { sim.arrive(me.x, me.z); } } if (s.t >= 1) { cam.swap = null; hud.name(me.hero, me.car ? me.car.c.name : 'Your turn'); } }
  else { const r = cam.drop > 0 ? 9 : k ? 4.2 : 6; cam.x = damp(cam.x, tx, r, dt); cam.z = damp(cam.z, tz, r, dt); cam.wide = damp(cam.wide, base, cam.drop > 0 ? 2.6 : k ? 1.6 : 2.6, dt); cam.drop = max(0, cam.drop - dt); }
  cam.shake = damp(cam.shake, 0, 6.5, dt); const s = cam.shake * cam.wide * .011; gfx.view(cam.x + (Math.random() - .5) * s, 0, cam.z + (Math.random() - .5) * s, cam.wide);
}
function sky(dt) { if (S.clock === 'flow' && mode !== 'bench') hour = (hour + dt / 60) % 24; else { const g = mode === 'bench' ? 18.85 : HOURS[S.clock], d = ((g - hour + 36) % 24) - 12; hour = (hour + Math.sign(d) * min(abs(d), dt * 7) + 24) % 24; if (abs(d) > .01) todT = 0; } if ((todT -= dt) <= 0) { todT = .5; gfx.tod(mode === 'title' ? 18.75 : hour); sim.dark = gfx.night > .4; if (mode === 'play') save.hour = hour; } }

// ---- the title: real letters standing in the evening air ----
const TOP = 'SALTWATER', LOW = 'KINGS', CREAM = rgb(0xfff0c8), CORAL = rgb(0xff5d5a), INK = rgb(0x4a1f4a), GOLD = rgb(0xffc84a);
function logo(dt) {
  const T = cam.film += dt, c = gfx.cam, e = c.matrixWorld.elements, R = [e[0], e[1], e[2]], U = [e[4], e[5], e[6]], F = [-e[8], -e[9], -e[10]], D = 34, asp = min(2.2, gfx.lw / gfx.lh), full = 2 * D * Math.tan(c.fov * PI / 360) * asp, q = [0, 0, 0, 1], yaw = Math.atan2(-F[0], -F[2]), pit = Math.asin(F[1]); const letter = (ch, i, n, px, y, col, side, d) => { const a = clamp((T - d - i * .07) / .55), b = a >= 1 ? 1 : 1 - (1 - a) ** 3 * cos(a * 7), x = (i - (n - 1) / 2) * 6 * px, up = y + (1 - b) * 16 + sin(T * 1.6 + i * .55) * .13; if (a <= 0) return; eul(q, pit, yaw + sin(T * .7 + i * .3) * .1, 0); put('L_' + ch, c.position.x + F[0] * D + R[0] * x + U[0] * up, c.position.y + F[1] * D + R[1] * x + U[1] * up, c.position.z + F[2] * D + R[2] * x + U[2] * up, q, px, col, side, 200 + i % 2, 0); };
  const p1 = full * .56 / 53, p2 = p1 * 1.5; [...TOP].forEach((ch, i) => letter(ch, i, 9, p1, p1 * 6.4, CREAM, INK, .25)); [...LOW].forEach((ch, i) => letter(ch, i, 5, p2, p1 * -5.6, CORAL, INK, .85)); letter('crown', 0, 1, p1 * 1.1, p1 * 15.4, GOLD, INK, 1.5);
}

// ---- the smoothness test ----
let test = null;
function bench() { audio.start(); test = { t: 0, n: 0, ms: 0, worst: [], cars: 0, peds: 0, back: mode, crowd: sim.crowd, hour, s: 0, js: 0 }; mode = 'bench'; hud.set(); document.body.classList.add('film'); sim.crowd = CROWD.high; const L = map.edges.filter((e) => e.wide && e.name === 'PALMERA BOULEVARD').map((e) => e.full); test.path = L; test.len = L.reduce((a, p) => a + p.len, 0); sim.focus = at0(); sim.arrive(sim.focus.x, sim.focus.z); hud.pop('Testing for 20 seconds'); audio.hush(false); }
const at0 = () => { let s = 30 + (test.t * 20) % (test.len - 60); for (const p of test.path) { if (s < p.len) { const q = p.at(s); return { x: q.x, z: q.z }; } s -= p.len; } return { x: 0, z: 0 }; };
function benchEnd() { const q = test, f = q.worst.sort((a, b) => b - a), avg = 1000 * q.n / q.ms, low = f.slice(0, max(1, f.length * .01 | 0)), lo = 1000 / (low.reduce((a, b) => a + b, 0) / low.length); let gpu = ''; try { const g = gfx.r.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); gpu = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)).replace(/ANGLE \(|\)$/g, '').slice(0, 44); } catch { /* not told */ }
  sim.crowd = q.crowd; sim.focus = null; sim.arrive(sim.me.x, sim.me.z); hour = q.hour; test = null; audio.hush(q.back === 'play'); if (q.back === 'play') { mode = 'play'; document.body.classList.remove('film'); hud.set('pause', 'bench'); const p = sim.me; cam.x = p.x; cam.z = p.z; } else { toTitle(); hud.open('bench'); }
  const r = save.bench = { fps: +avg.toFixed(1), low: +lo.toFixed(1), js: +(q.js / q.n).toFixed(1) }; store(); document.getElementById('res').innerHTML = `<big>${r.fps}</big>pictures a second on average<table>${[['Slowest moments', r.low + ' a second'], ['Work for the processor', r.js + ' ms a picture'], ['On screen', `${Math.round(q.cars / q.n)} cars, ${Math.round(q.peds / q.n)} people`], ['Your screen', pace.hz ? pace.hz + ' Hz' : 'not known'], ['Drawing size', `${gfx.lw} x ${gfx.lh}`], ['Graphics chip', gpu || 'not told']].map((x) => `<tr><td>${x[0]}</td><td>${x[1]}</td></tr>`).join('')}</table>`; }

function frame(now) {
  requestAnimationFrame(frame); const lim = S.limit; if (lim && !test) { if (!pace.wants(now, lim)) return; } else { if (pace.prev) pace.watch(now - pace.prev); pace.prev = now; } const real = last ? now - last : 16; last = now; const j0 = performance.now(), dt = min(.05, real / 1000), stop = paused(); if (stop && (run.skip = !run.skip)) return; t += stop ? 0 : dt; poll(dt);
  let g = dt; if (slowT > 0) { slowT -= dt; g *= slow; } if (stop) g = 0; else { if (mode === 'play') wishes(dt); else Object.assign(sim.in, { x: 0, z: 0, gas: null, full: 0, brake: 0, hand: 0, horn: 0 }); if (test) { sim.focus = at0(); } const n = Math.max(1, Math.ceil(g / .0168)); for (let i = 0; i < n; i++) sim.step(g / n); events(); sky(dt); if (mode === 'play') rules(g); fxDecay(dt); }
  let far = 0; if (mode === 'title') { const a = cam.film * .03, px = 176 + sin(a) * 26, pz = 236 + cos(a * .8) * 12; gfx.free(px, 13.5 + sin(a * 1.3) * 1.5, pz, px - 92, 14.5, pz - 34, 44, 900); gfx.Uc.uFog.value.set(90, .0024, .85, 0); far = 60; } else { if (mode === 'bench') { const p = at0(); cam.x = p.x; cam.z = p.z; cam.wide = 74; gfx.view(p.x, 0, p.z, 74); } else if (!stop) camera(dt); gfx.Uc.uFog.value.set(400, .001, .4, 0); if (cam.wide > 100) far = 1; }
  rect = gfx.ground(mode === 'title' ? 420 : 700); if (!cam.swap || !cam.swap.done) sim.view = mode === 'title' ? [rect[0], rect[1], rect[2], rect[3]] : rect; const vr = rect;
  world.begin(); if (mode === 'title') logo(dt); show.draw(vr, t, g, { hud: mode === 'play', near: mode === 'play' && !stop ? nearK : null }); fx.step(g, vr); world.end(); if (far) world.cull([vr[0], vr[1], vr[2], vr[3], mode === 'title' ? gfx.cam.position.x : 1e5, mode === 'title' ? gfx.cam.position.z : 1e5], far); else world.cull(vr);
  const me = sim.me, F = gfx.mF.uniforms; if (mode === 'play') { gfx.U.uFade.value = 1; gfx.hero(me.x, me.y, me.z, me.car ? gfx.lh * .16 : gfx.lh * .125); } else gfx.U.uFade.value = 0; F.uHurt.value = damp(F.uHurt.value, mode === 'play' ? clamp(1 - me.hp / 55) * .8 : 0, 6, dt); F.uGrey.value = damp(F.uGrey.value, mode === 'play' && me.st === 'dead' ? 1 : stop ? .55 : 0, 5, dt); gfx.render(t, mode === 'title' ? 110 : undefined);
  const k = me.car, sp = k ? hyp(k.vx, k.vz) : 0; audio.ear(mode === 'play' ? me.x : cam.x, mode === 'play' ? me.z : cam.z); audio.frame({ v: k ? clamp(sp / k.c.top, 0, 1.1) : 0, load: k ? clamp(k.thr) : 0, on: !!k && mode === 'play', skid: k?.skid ? clamp(k.slip / 6 + .25) : 0, tone: k?.c.sound ?? 1, near: mode === 'title' ? 1 : clamp(1 - abs(map.shoreAt(me.x, me.z)) / 60), night: gfx.night > .8 ? 1 : 0, horn: k && mode === 'play' && !stop ? sim.in.horn : 0 });
  if (mode === 'play') { const o = sim.heroes[1 - sim.cur], r = devicePixelRatio ? innerHeight / gfx.H : 1; hud.frame(dt, { hp: me.hp, x: cam.swap ? cam.x : me.x, z: cam.swap ? cam.z : me.z, yaw: me.yaw, ox: o.x, oz: o.z, fast: sp > 9 }, (x, y, z) => { const p = gfx.project(x, y, z); return [p[0] * r, p[1] * r]; }); }
  const js = performance.now() - j0; if (test) { test.t += real / 1000; if (test.t > 1.2) { test.n++; test.ms += real; test.js += js; test.worst.push(real); test.cars += show.seen[0]; test.peds += show.seen[1]; } if (test.t > 21) benchEnd(); } run.js = lerp(run.js ?? js, js, .05); run.fps = lerp(run.fps ?? real, real, .05);
}
const fxDecay = (dt) => { gfx.Uc.uFlash.value = damp(gfx.Uc.uFlash.value, 0, 5, dt); };
boot().catch((e) => { console.error(e); $('#boot span').textContent = 'This browser cannot draw the game: ' + String(e.message).slice(0, 80); }); void NAMES; void wrap;
