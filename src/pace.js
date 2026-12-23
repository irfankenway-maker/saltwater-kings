// The frame limit. Says which of the screen's refreshes should be drawn, spread as evenly as the screen allows.
export const LIMITS = [30, 45, 60, 90, 120];
export class Pace {
  constructor() { this.scr = 0; this.gaps = []; this.prev = 0; this.last = 0; this.due = 0; }
  // the screen's own refresh time, from the quicker frames of the last second or so
  watch(ms) { if (ms < 2 || ms > 100) return; this.gaps.push(ms); if (this.gaps.length < 60) return; const q = this.gaps.sort((a, b) => a - b)[20]; this.gaps = []; this.scr = !this.scr || q < this.scr ? q : this.scr + (q - this.scr) * .2; }
  // t: time of this refresh, in ms. True when a new picture is wanted
  wants(t, limit) {
    if (this.prev) this.watch(t - this.prev); this.prev = t; const gap = 1000 / limit, scr = this.scr || 1000 / 120, r = gap / scr, near = Math.abs(r - Math.round(r)) < .06 * r;
    if (r > 1.06) { const slack = scr * .4; if (near) { if (t - this.last < gap - slack) return false; this.due = t + gap; } else { if (t < this.due - slack * .3) return false; this.due = t - this.due > gap ? t + gap : this.due + gap; } }   // 60 on a 120 screen is every second refresh; 45 on 60 has to take turns
    this.last = t; return true;
  }
  get hz() { return this.scr ? Math.round(1000 / this.scr) : 0; }
}
