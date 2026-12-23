import test from 'node:test'; import assert from 'node:assert/strict';
import { makeMap, Z } from '../src/map.js'; import { Sim } from '../src/sim.js'; import { hyp } from '../src/util.js';
const map = () => makeMap(), run = (s, sec, fn) => { for (let i = 0; i < sec * 60; i++) { fn?.(i); s.step(1 / 60); s.ev.length = 0; } };
test('the work per frame is small with a full street', () => { const s = new Sim(map(), { crowd: 'high' }); run(s, 5); const t = performance.now(); run(s, 10); const ms = (performance.now() - t) / 600; console.log(`# ${ms.toFixed(2)} ms a step with ${s.cars.length} cars and ${s.peds.length} people`); assert.ok(ms < 4); });
