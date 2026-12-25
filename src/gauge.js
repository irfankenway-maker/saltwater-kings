// How long the graphics chip needs for one picture, on devices that tell (many phones don't). Asks for one picture in six, so it costs nothing.
export class Gauge {
  constructor(gl) { this.gl = gl; this.x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.wait = []; this.L = []; this.n = 0; this.on = null; }
  start() { if (!this.x || this.on || this.wait.length > 2 || this.n++ % 6) return; const gl = this.gl; this.on = gl.createQuery(); gl.beginQuery(this.x.TIME_ELAPSED_EXT, this.on); }
  stop() {
    if (!this.x) return; const gl = this.gl; if (this.on) { gl.endQuery(this.x.TIME_ELAPSED_EXT); this.wait.push(this.on); this.on = null; return; } const q = this.wait[0]; if (!q || !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return;
    this.wait.shift(); if (!gl.getParameter(this.x.GPU_DISJOINT_EXT)) { this.L.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); if (this.L.length > 9) this.L.shift(); } gl.deleteQuery(q);
  }
  // The usual time of the last few, in ms. 0: not known.
  get ms() { return this.L.length < 4 ? 0 : this.L.slice().sort((a, b) => a - b)[Math.floor(this.L.length * 0.6)]; }
  clear() { this.L = []; }
}
