import test from 'node:test'; import assert from 'node:assert/strict';
import { makeMap, Z } from '../src/map.js'; import { Sim } from '../src/sim.js'; import { hyp } from '../src/util.js';
const map = () => makeMap(), run = (s, sec, fn) => { for (let i = 0; i < sec * 60; i++) { fn?.(i); s.step(1 / 60); s.ev.length = 0; } };
test('the island has streets, plots, places to park and things to do', () => { const m = map(); assert.ok(m.tracks.length > 100); assert.ok(m.parking.length > 80); assert.ok(m.spots.length > 200); assert.ok(m.props.some((p) => p.type === 'boatshop')); for (const t of m.tracks) { assert.ok(t.next.length, 'every lane leads somewhere'); assert.ok(t.path.len > .5); } });
