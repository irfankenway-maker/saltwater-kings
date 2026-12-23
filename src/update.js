// Is there a newer version on the site? The page compares itself with /version.json; a reload brings the new one.
export const HERE = __VERSION__; export const upd = { v: '' };
const newer = (a, b) => { const x = a.split('.'), y = b.split('.'); for (let i = 0; i < 3; i++) if (+x[i] !== +y[i]) return +x[i] > +y[i]; return false; }; let seen = -1e9, tell = () => {};
async function look() { if (document.hidden || performance.now() - seen < 6e4) return; seen = performance.now(); try { const r = await fetch('/version.json', { cache: 'no-store' }), v = r.ok && (await r.json()).version; if (v && /^\d+\.\d+\.\d+$/.test(v) && newer(v, HERE)) { upd.v = v; tell(); } } catch { /* offline: try again later */ } }
export function watchUpdates(fn) { tell = fn; if (!import.meta.env.PROD) return; setTimeout(look, 1500); setInterval(look, 6e5); document.addEventListener('visibilitychange', look); addEventListener('online', look); }
