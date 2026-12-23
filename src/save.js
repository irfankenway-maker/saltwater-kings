// What is remembered between visits: settings, cash and the list of things to try.
const KEY = 'saltwater-kings', BASE = { set: { crowd: 'normal', detail: 360, limit: 0, blood: true, vol: .8, zoom: 1, steer: 'point', help: true, clock: 'flow', shadows: 2048, thumb: 1 }, cash: 200, done: {}, hero: 0, hour: 16.6, bench: null };
let q = {}; try { q = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { q = {}; }
export const save = { ...structuredClone(BASE), ...q, set: { ...BASE.set, ...q.set } }; let t = 0;
const write = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private window */ } };
export const store = () => { clearTimeout(t); t = setTimeout(write, 300); }; addEventListener('pagehide', write);
export function wipe() { const s = save.set; Object.assign(save, structuredClone(BASE)); save.set = s; write(); }
