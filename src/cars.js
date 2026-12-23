// The cars. Each one is made from a few numbers and built as real 3D: body, glass, lights, wheels and a driver's door
// that opens. They are our own designs, loosely in the spirit of real cars, with made-up makers. The front faces +z, driver on +x (left).
import { B, K, P1, P2 } from './geo.js';

const PAINT = { taxi: [0xf2b632], police: [0xf3f0ea], ice: [0xf6f0e2] };
const POP = [0xd8483e, 0x3f7fc4, 0xf0ede4, 0x3a3742, 0xe0a63c, 0x4f9a63, 0x8fb8cf, 0xc9b28c, 0xe2773c, 0x7d5aa6, 0x2f9c95, 0xb0a9b2, 0x8a3140, 0xf39ab5];
/** w wide, l long, wb wheelbase, rw wheel size, y0 floor height, hood and deck heights, roof height; cab: [windscreen foot, windscreen top, rear top, rear foot] along the car */
export const CARS = {
  pip: { name: 'Sakana Pip', w: 1.62, l: 3.6, wb: 2.2, rw: .31, y0: .28, hood: .86, belt: .9, roof: 1.5, deck: .92, cab: [.95, .45, -1.2, -1.6], paint: [0xf2bf45, 0xd8483e, 0x8fd0c4, 0xf0ede4, 0xf39ab5, 0x3f7fc4], top: 33, acc: 7.5, grip: 1.05, mass: .8, worth: 900, often: 10, sound: .8 },
  familia: { name: 'Flounder Familia', w: 1.8, l: 4.5, wb: 2.7, rw: .33, y0: .3, hood: .9, belt: .95, roof: 1.46, deck: .98, cab: [.95, .25, -.95, -1.5], paint: [0x8fb8cf, 0xb0a9b2, 0xf0ede4, 0x8a3140, 0x4f6a8a, 0xc9b28c, 0x5a7a5e], top: 36, acc: 7.4, grip: 1, mass: 1, worth: 1100, often: 16, sound: 1 },
  breeze: { name: 'Dolphina Breeze', w: 1.86, l: 4.7, wb: 2.75, rw: .34, y0: .29, hood: .86, belt: .93, roof: 1.4, deck: .96, cab: [.8, .35, 0, 0], open: true, paint: [0x7fd0cf, 0xf39ab5, 0xf0ede4, 0xd8483e, 0xf2bf45], chrome: true, top: 41, acc: 9, grip: 1, mass: 1.05, worth: 3200, often: 7, sound: .9 },
  katsu: { name: 'Sakana Katsu RS', w: 1.8, l: 4.35, wb: 2.6, rw: .34, y0: .22, hood: .8, belt: .86, roof: 1.27, deck: .9, cab: [.8, .05, -.85, -1.7], wing: 1.15, stripe: true, paint: [0x3f7fc4, 0xf0ede4, 0xe2773c, 0x3a3742, 0x7d5aa6], top: 50, acc: 11.5, grip: 1.12, mass: .95, worth: 6500, often: 5, sound: .72 },
  thunder: { name: 'Grizzly Thunderpants', w: 1.92, l: 4.9, wb: 2.85, rw: .37, y0: .29, hood: .95, belt: .97, roof: 1.38, deck: 1, cab: [.55, -.05, -1.1, -1.95], scoop: true, stripe: true, paint: [0xd8483e, 0x3a3742, 0xe0a63c, 0xe2773c, 0x4f9a63], top: 48, acc: 11.8, grip: .93, mass: 1.15, worth: 5200, often: 6, sound: 1.3 },
  fuego: { name: 'Toroloco Fuego', w: 2, l: 4.5, wb: 2.65, rw: .36, y0: .18, hood: .68, belt: .82, roof: 1.12, deck: .92, cab: [1.35, .3, -.55, -1.6], wing: 1.12, wedge: true, paint: [0xe2574c, 0xf2bf45, 0xef8a3c, 0x7dbb4a, 0xf0ede4], top: 58, acc: 14, grip: 1.2, mass: .95, worth: 18000, often: 2, sound: .62 },
  kaiser: { name: 'Blitzen Kaisermax', w: 1.92, l: 5.1, wb: 3.05, rw: .37, y0: .29, hood: .93, belt: .99, roof: 1.46, deck: 1.02, cab: [1, .3, -1.15, -1.8], chrome: true, paint: [0x3a3742, 0xb0a9b2, 0x34406b, 0x6a3a44], top: 47, acc: 9.6, grip: 1.05, mass: 1.25, worth: 9000, often: 5, sound: .85 },
  grandpa: { name: 'Grizzly Grandpa', w: 1.98, l: 5.5, wb: 3.15, rw: .34, y0: .3, hood: .96, belt: .99, roof: 1.44, deck: 1, cab: [.8, .3, -1.1, -1.6], fins: true, chrome: true, paint: [0x8fd0c4, 0xc9b28c, 0xf0ede4, 0xf0b7a4, 0x8a3140], top: 37, acc: 6.6, grip: .86, mass: 1.35, worth: 2400, often: 6, sound: 1.15 },
  bigbox: { name: 'Flounder Big Box', w: 1.96, l: 4.85, wb: 2.85, rw: .4, y0: .42, hood: 1.16, belt: 1.18, roof: 1.86, deck: 1.18, cab: [1.05, .65, -2.1, -2.34], rack: true, paint: [0x4f6a8a, 0xf0ede4, 0x3a3742, 0x8a3140, 0x5a7a5e], top: 38, acc: 7.6, grip: .92, mass: 1.4, worth: 2800, often: 9, sound: 1.1 },
  haulmore: { name: 'Grizzly Haulmore', w: 1.98, l: 5.4, wb: 3.3, rw: .42, y0: .45, hood: 1.18, belt: 1.2, roof: 1.84, deck: 1.16, cab: [1.05, .65, -.55, -.7], bed: true, paint: [0xd8483e, 0xf0ede4, 0x4f6a8a, 0xe0a63c, 0x5a7a5e, 0x3a3742], top: 38, acc: 7.8, grip: .9, mass: 1.45, worth: 2600, often: 9, sound: 1.25 },
  mudpuppy: { name: 'Grizzly Mudpuppy', w: 1.86, l: 3.9, wb: 2.4, rw: .47, y0: .55, hood: 1.24, belt: 1.24, roof: 1.75, deck: 1.24, cab: [.55, .35, 0, 0], open: true, cage: true, spare: true, paint: [0x7dbb4a, 0xef8a3c, 0xc9b28c, 0xd8483e, 0x5a7a5e], top: 34, acc: 8.4, grip: .95, mass: 1.1, worth: 3400, often: 4, sound: 1.2 },
  taxi: { name: 'Palmera Taxi', like: 'familia', l: 4.8, wb: 2.9, paint: PAINT.taxi, taxi: true, top: 38, acc: 7.8, worth: 1200, often: 8 },
  police: { name: 'Costa Palmera Police', like: 'familia', w: 1.88, l: 4.9, wb: 2.9, paint: PAINT.police, police: true, top: 49, acc: 11.5, grip: 1.08, mass: 1.2, worth: 0, often: 3, sound: 1 },
  icecream: { name: 'Mister Brainfreeze', w: 2.1, l: 5, wb: 2.9, rw: .38, y0: .4, hood: 1.2, belt: 1.22, roof: 2.6, deck: 1.22, cab: [1.75, 1.35, -2.3, -2.42], van: true, paint: PAINT.ice, top: 28, acc: 5, grip: .8, mass: 1.7, worth: 1800, often: 2, sound: 1.1 },
};
const RAW = structuredClone(CARS), SZ = 1.08; // a touch larger than life, like the people
for (const k in CARS) { const c = CARS[k]; if (c.like) CARS[k] = { ...RAW[c.like], ...c }; const q = CARS[k]; for (const n of ['w', 'l', 'wb', 'rw', 'y0', 'hood', 'belt', 'roof', 'deck', 'wing']) if (typeof q[n] === 'number') q[n] *= SZ; q.cab = q.cab.map((v) => v * SZ); Object.assign(CARS[k], { id: k, r: Math.hypot(CARS[k].w, CARS[k].l) / 2 }); }
export const CAR_IDS = Object.keys(CARS), POP_PAINT = POP;

const CH = 0xc9ccd2, IRON = 0x2f2b38, GL = 0x44596e;
/** cross-section of the body at z: half widths at the sill, the waist and the shoulder, and its heights */
function shell(b, c) {
  const { w, l, wb, rw, y0, hood, belt, deck } = c, H = l / 2, hw = w / 2, wf = wb / 2, arch = rw + .1, [a0, , , a3] = c.cab, wedge = c.wedge;
  // stations along the car, nose to tail: [z, top height, half width at the top, pinch at the ends]
  const nose = hood - (wedge ? .3 : .12), tail = deck - .05, S = [[H, nose - .06, .9], [H - .22, nose + .02, .96], [wf + arch, wedge ? hood - .13 : hood - .03, 1], [wf - arch, hood, 1], [Math.min(a0, wf - arch - .02), belt, 1], [0, belt, 1], [-wf + arch, belt, 1], [-wf - arch, Math.max(deck, belt - .04), 1], [-H + .2, deck, .97], [-H, tail, .92]];
  if (c.fins) { S[8][1] += .06; S[9][1] += .04; }
  const pr = ([z, t, k]) => { const mid = y0 + (t - y0) * .56; return [[hw * k * .95, y0, z], [hw * k, mid, z], [hw * k * .955, t - .035, z], [hw * k * .9, t, z]]; };
  for (const s of [1, -1]) for (let i = 0; i + 1 < S.length; i++) {
    const p = pr(S[i]).map(([x, y, z]) => [x * s, y, z]), q = pr(S[i + 1]).map(([x, y, z]) => [x * s, y, z]), F = (v, col, k) => b.face(s > 0 ? v : v.slice().reverse(), col, k), isArch = i === 2 || i === 7 - 1 && true && Math.abs(S[i][0] - (-wf + arch)) < .001; // the wheel openings
    if (isArch || i === 2) { // a wheel arch: skin above, dark inside
      const zc = (S[i][0] + S[i + 1][0]) / 2, n = 6, ring = Array.from({ length: n + 1 }, (_, k) => { const a = k / n * Math.PI; return [Math.cos(a) * arch + zc, Math.sin(a) * arch + rw]; }); let last = null;
      for (const [z, y] of ring) { const t = (S[i][0] - z) / (S[i][0] - S[i + 1][0]), top = [0, 1, 2].map((v) => p[2][v] + (q[2][v] - p[2][v]) * t), mid = [0, 1, 2].map((v) => p[1][v] + (q[1][v] - p[1][v]) * t), yy = Math.max(y0, y), lo = [mid[0], yy, z], inn = [mid[0] - s * .24, yy, z]; if (last) { if (yy < mid[1] && last.yy < last.mid[1]) { F([lo, last.lo, last.mid, mid], 0xffffff, P1); F([mid, last.mid, last.top, top], 0xffffff, P1); } else F([lo, last.lo, last.top, top], 0xffffff, P1); F([last.lo, lo, inn, last.inn], IRON); } last = { lo, mid, top, inn, yy }; }
      F([p[3], p[2], q[2], q[3]].reverse(), 0xffffff, P1);
    } else for (let k = 0; k < 3; k++) F([q[k], p[k], p[k + 1], q[k + 1]], 0xffffff, P1);
  }
  const top = (i, j, kind = P1, col = 0xffffff) => { for (let k = i; k < j; k++) { const p = pr(S[k])[3], q = pr(S[k + 1])[3]; b.face([[-p[0], p[1], p[2]], [p[0], p[1], p[2]], [q[0], q[1], q[2]], [-q[0], q[1], q[2]]], col, kind); } };
  top(0, S.length - 1); b.face([[-hw * .9, y0, H - .1], [-hw * .9, y0, -H + .1], [hw * .9, y0, -H + .1], [hw * .9, y0, H - .1]], IRON);
  for (const [z, s, k, t] of [[H, 1, S[0][2], S[0][1]], [-H, -1, S[9][2], S[9][1]]]) { const p = pr([z, t, k]), L = p.map(([x, y, q]) => [-x, y, q]).reverse(), ring = [...p, ...L]; b.face(s > 0 ? ring : ring.slice().reverse(), 0xffffff, P1); }
  return { S, pr };
}
function cabin(b, c) {
  const { w, belt, roof, cab: [a0, a1, a2, a3] } = c, bw = w / 2 * .9, tw = w / 2 * (c.van ? .88 : .74), y0 = belt - .01, t = .07;
  if (c.open) { // windscreen, seats and a dashboard
    b.face([[-bw, y0, a0], [bw, y0, a0], [tw, roof, a1], [-tw, roof, a1]], GL, K.glass).face([[bw, y0, a0 - .03], [-bw, y0, a0 - .03], [-tw, roof, a1 - .03], [tw, roof, a1 - .03]], GL, K.glass); for (const s of [-1, 1]) b.bar([s * bw, y0, a0], [s * tw, roof, a1], .035, CH); b.bar([-tw, roof, a1], [tw, roof, a1], .035, CH);
    const back = c.cage ? -1.5 : -1.05; b.box(0, belt - .42, (a0 + back) / 2 - .05, w * .8, .44, a0 - back - .1, 0x4a3540, { top: 0x4a3540 }); b.box(0, belt, a0 - .28, w * .78, .08, .3, IRON); for (const s of [-1, 1]) { b.box(s * w * .21, belt, -.32, .52, .1, .55, 0xe9ddc0).box(s * w * .21, belt, -.62, .52, .48, .16, 0xe9ddc0); } b.box(0, belt, -1, w * .72, .3, .2, 0xe9ddc0);
    if (c.cage) { for (const s of [-1, 1]) b.bar([s * tw, belt, -1.1], [s * tw, roof + .08, -.9], .05, IRON).bar([s * tw, roof + .08, -.9], [s * tw, roof, a1], .045, IRON); b.bar([-tw, roof + .08, -.9], [tw, roof + .08, -.9], .05, IRON); }
    return;
  }
  const A = [a0, a1, a2, a3], lo = (x, z) => [x, y0, z], hi = (x, z) => [x, roof, z];
  b.face([[-tw, roof, a1], [tw, roof, a1], [tw, roof, a2], [-tw, roof, a2]], 0xffffff, c.van ? 0 : P1); b.face([lo(-bw, a0), lo(bw, a0), hi(tw, a1), hi(-tw, a1)], GL, K.glass).face([lo(bw, a3), lo(-bw, a3), hi(-tw, a2), hi(tw, a2)], c.van ? 0xffffff : GL, c.van ? P1 : K.glass);
  for (const s of [-1, 1]) {
    const F = (v, col, k) => b.face(s > 0 ? v : v.slice().reverse(), col, k); F([lo(s * bw, a0), lo(s * bw, a3), hi(s * tw, a2), hi(s * tw, a1)], 0xffffff, P1); // the painted frame, then glass set just outside it
    const at = (u, v) => { const z0 = a0 + (a3 - a0) * u, z1 = a1 + (a2 - a1) * u, x = bw + (tw - bw) * v; return [s * (x + .012), y0 + (roof - y0) * v, z0 + (z1 - z0) * v]; }, pane = (u0, u1) => F([at(u0, .1), at(u1, .1), at(u1, .86), at(u0, .86)], GL, K.glass);
    if (c.van) { pane(.05, .2); if (s < 0) { b.box(s * (tw + .1), 1.5, -.7, .16, .75, 1.7, 0xffe9b8, { kind: K.window }); b.face([[s * (tw + .1), 2.5, .3], [s * (tw + .1), 2.5, -1.7], [s * (tw + .9), 2.2, -1.7], [s * (tw + .9), 2.2, .3]], 0xf08fb0).face([[s * (tw + .1), 2.46, .3], [s * (tw + .9), 2.16, .3], [s * (tw + .9), 2.16, -1.7], [s * (tw + .1), 2.46, -1.7]], 0xf08fb0); } } else if (a2 - a3 > .5 && a1 - a2 < 1) pane(.08, .62); else { pane(.07, .47); pane(.52, c.bed ? .9 : .92); }
  }
  void t; void A;
}
export function buildCar(id) {
  const c = CARS[id], b = new B(), { w, l, y0, hood, belt, deck, roof } = c, H = l / 2, hw = w / 2; shell(b, c); cabin(b, c);
  const yl = hood - (c.wedge ? .34 : .3), yt = deck - .3, lw = c.wedge ? .5 : .36; for (const s of [-1, 1]) { b.box(s * (hw * .9 - lw / 2 - .06), yl, H + .005, lw, c.chrome ? .2 : .16, .06, 0xfff6da, { kind: K.head }); b.box(s * (hw * .92 - .24), yt, -H - .005, .4, .17, .06, 0xc22f34, { kind: K.tail }); b.box(s * (hw * .92 - .52), yt, -H - .005, .14, .15, .05, 0xf3efe2, { kind: K.rev }); b.box(s * (hw + .06), belt + .02, c.cab[0] - .25, .16, .13, .1, 0xffffff, { kind: P1 }); }
  b.box(0, yl - .02, H + .002, w * .4, .17, .05, IRON); for (const [z, d] of [[H, 1], [-H, -1]]) b.box(0, y0 - .02, z + d * .03, w * .97, .2, .18, c.chrome ? CH : IRON); b.box(0, yt - .1, -H - .02, .46, .16, .04, 0xf3efe2);
  if (c.stripe) for (const s of [-1, 1]) { b.box(s * .22, hood - .01, (H + c.cab[0]) / 2 - .1, .2, .022, H - c.cab[0] - .25, 0xffffff, { kind: P2, skip: 'b' }); if (!c.open) b.box(s * .22, roof, (c.cab[1] + c.cab[2]) / 2, .2, .02, c.cab[1] - c.cab[2] - .06, 0xffffff, { kind: P2, skip: 'b' }); if (-c.cab[3] < H - .3) b.box(s * .22, deck - .01, (c.cab[3] - H) / 2, .2, .025, H + c.cab[3] - .2, 0xffffff, { kind: P2, skip: 'b' }); }
  if (c.scoop) b.box(0, hood, H - 1.15, .5, .13, .6, IRON); if (c.wing) { for (const s of [-1, 1]) b.box(s * hw * .6, deck, -H + .22, .06, c.wing - deck, .2, IRON); b.box(0, c.wing, -H + .2, w * .92, .05, .36, 0xffffff, { kind: P1 }); }
  if (c.fins) for (const s of [-1, 1]) { b.face([[s * hw * .93, deck + .02, -H + 1.5], [s * hw * .93, deck + .02, -H], [s * hw * .93, deck + .24, -H]].slice()[s > 0 ? 'slice' : 'reverse'](), 0xffffff, P1); b.box(s * hw * .9, deck, -H + .5, .07, .16, 1, 0xffffff, { kind: P1 }); } if (c.chrome) for (const s of [-1, 1]) b.box(s * (hw + .005), y0 + (belt - y0) * .55, 0, .03, .05, l * .86, CH);
  if (c.rack) { for (const s of [-1, 1]) b.box(s * hw * .6, roof, -.7, .06, .09, 2.2, IRON); b.box(0, roof + .06, -.2, w * .66, .05, .08, IRON).box(0, roof + .06, -1.3, w * .66, .05, .08, IRON); }
  if (c.bed) { const z1 = c.cab[3] - .12, L = H + z1 - .14, z = z1 - L / 2; b.box(0, deck - .012, z, w * .8, .03, L, IRON, { skip: 'b' }); for (const s of [-1, 1]) b.box(s * w * .44, deck, z, .13, .16, L + .1, 0xffffff, { kind: P1 }); b.box(0, deck, -H + .07, w * .9, .16, .12, 0xffffff, { kind: P1 }); }
  if (c.spare) b.push().move(0, .95, -H - .16).rotX(Math.PI / 2).cyl(0, -.12, 0, .4, .4, .24, 10, 0x231f2b).cyl(0, -.14, 0, .18, .18, .28, 8, CH).pop();
  if (c.taxi) { b.box(0, roof, -.2, .75, .22, .28, 0xfff3cf, { kind: K.lamp }).text('TAXI', 0, roof + .05, -.05, .022, 0x2c2733, 0, .02); for (const s of [-1, 1]) for (let i = 0; i < 16; i++) b.box(s * (hw + .004), y0 + (belt - y0) * (i % 2 ? .45 : .6), -1.5 + i * .2, .02, .1, .2, 0x2c2733); }
  if (c.police) { b.box(0, roof, -.2, 1.15, .06, .3, IRON).box(-.32, roof + .06, -.2, .46, .15, .26, 0x3b6cff, { kind: K.blueL }).box(.32, roof + .06, -.2, .46, .15, .26, 0xff3b3b, { kind: K.redL }); for (const s of [-1, 1]) { b.box(s * (hw + .004), y0 + .12, 0, .02, belt - y0 - .16, 2, 0x34406b); b.push().move(s * (hw + .014), y0 + .28, 0).rotY(s * Math.PI / 2).text('POLICE', 0, 0, 0, .036, 0xf3efe2, 0, .012).pop(); } b.box(0, hood - .005, H - .8, w * .82, .018, 1.2, 0x34406b, { skip: 'b' }); b.box(0, y0 + .1, H + .14, w * .7, .4, .1, IRON); }
  if (c.van) { b.push().move(0, roof, .6); b.cyl(0, 0, 0, .06, .34, .75, 9, 0xd9974f).blob(0, .92, 0, .42, .36, .42, 0xf7c9d4, 0, 1, .1).blob(0, 1.25, 0, .28, .26, .28, 0xf6f0e2, 0, 1, .1).blob(0, 1.52, 0, .09, .09, .09, 0xd8483e, 0, 1, 0).pop(); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.box(s * (hw + .004), y0 + .3, -1.9 + i * .85, .02, .24, .42, i % 2 ? 0x7fd0cf : 0xf08fb0); }
  if (!c.open) for (const s of [-1, 1]) for (const f of [.02, .5]) if (!c.van) b.box(s * (hw * .985), y0 + (belt - y0) * .72, c.cab[0] + (c.cab[3] - c.cab[0]) * (f + .37) * .9, .05, .04, .16, CH);
  return b.build();
}
/** the driver's door on its own, its hinge at 0,0,0; drawn when somebody opens it */
export function buildDoor() { const b = new B(); b.box(0, -.28, -.5, .08, .62, 1, 0xffffff, { kind: P1 }).box(0, .34, -.52, .05, .4, .84, GL, { kind: K.glass }).box(-.05, -.2, -.5, .05, .5, .9, 0x4a3540); return b.build(); }
/** where the door's hinge sits on a car */
export const hingeOf = (c) => [c.w / 2 * .98, (c.y0 + c.belt) / 2 + .02, Math.min(c.cab[0] - .15, c.wb / 2 - c.rw - .12)];
export const seatOf = (c) => [c.w * .21, c.open ? c.belt - .28 : c.belt - .5, c.van ? 1 : c.cab[0] - 1.18];
export function buildWheel(kind) { const b = new B(); b.push().rotZ(Math.PI / 2); b.cyl(0, -.5, 0, 1, 1, 1, 12, 0x231f2b, 0, true, 0x1b1822).cyl(0, -.53, 0, .62, .62, 1.06, 8, kind ? 0xe9ddc0 : CH, 0, true); b.pop(); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; b.box(s * .535, Math.sin(a) * .38 - .07, Math.cos(a) * .38, .02, .16, .16, 0x3d3844); } return b.build(); }
