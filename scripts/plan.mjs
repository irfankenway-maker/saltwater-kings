// Draws the island plan as a picture (shots/plan.ppm), to check streets and plots without opening the game.
import { makeMap, GRID } from '../src/map.js'; import { writeFileSync, mkdirSync } from 'node:fs';
console.time('map'); const m = makeMap(); console.timeEnd('map');
const COL = [[47, 163, 155], [240, 210, 150], [110, 160, 66], [92, 86, 94], [222, 208, 178], [190, 172, 142], [176, 110, 60]], buf = Buffer.alloc(GRID.w * GRID.h * 3); for (let i = 0; i < m.zone.length; i++) { const c = COL[m.zone[i]]; buf[i * 3] = c[0]; buf[i * 3 + 1] = c[1]; buf[i * 3 + 2] = c[2]; }
const dot = (x, z, c, r = 1) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const i = m.cell(x + a * .5, z + b * .5); if (i >= 0) { buf[i * 3] = c[0]; buf[i * 3 + 1] = c[1]; buf[i * 3 + 2] = c[2]; } } };
for (const s of m.solids) if (s.box) for (let a = -s.hw; a <= s.hw; a += .5) for (let b = -s.hd; b <= s.hd; b += .5) dot(s.x + a * s.c + b * s.s, s.z - a * s.s + b * s.c, [170, 70, 50], 0); else dot(s.x, s.z, s.prop !== undefined && s.loose ? [250, 250, 250] : [40, 90, 40], 1);
for (const t of m.tracks) for (let s = 0; s < t.path.len; s += .6) { const q = t.path.at(s); dot(q.x, q.z, t.turn ? { L: [255, 80, 80], R: [255, 220, 60], S: [80, 255, 90], U: [255, 120, 255] }[t.turn] : [60, 200, 255], 0); }
for (const w of m.ways) for (let s = 0; s < w.path.len; s += 1.5) { const q = w.path.at(s); dot(q.x, q.z, [150, 60, 160], 0); }
for (const p of m.parking) dot(p.x, p.z, [30, 30, 200], 2); for (const p of m.spots) dot(p.x, p.z, [255, 0, 255], 1); dot(m.home.x, m.home.z, [255, 255, 0], 4);
mkdirSync('shots', { recursive: true }); writeFileSync('shots/plan.ppm', Buffer.concat([Buffer.from(`P6 ${GRID.w} ${GRID.h} 255\n`), buf]));
const n = {}; for (const p of m.props) n[p.type] = (n[p.type] ?? 0) + 1; console.log(n, 'solids', m.solids.length, 'parking', m.parking.length, 'spots', m.spots.length, 'lamps', m.lamps.length, 'tracks', m.tracks.length, 'ways', m.ways.length, 'street metres', Math.round(m.edges.reduce((a, e) => a + e.path.len, 0)));
