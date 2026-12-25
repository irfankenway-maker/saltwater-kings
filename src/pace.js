// The frame limit, and what the game reads from the clock. No drawing, tested in node. A limit of 0 means none.
export const LIMITS = [30, 45, 60, 90, 120];
const HEAR = 16, LOOK = 74, PEEK = 26, FILL = 14, KNOWN = [30, 36, 40, 45, 48, 50, 60, 72, 75, 80, 90, 120, 144, 165], at = (L, k) => L[Math.min(L.length - 1, Math.floor(L.length * k))];
const near = (r) => { const k = KNOWN.reduce((a, b) => (Math.abs(r / b - 1) < Math.abs(r / a - 1) ? b : a)); return Math.abs(r / k - 1) < .045 ? k : r; };
// Which of the screen's refreshes should be drawn. Always every one, every second one, every third one and so on: a picture that stands for one refresh and the next
// for two looks like stutter, however many there are. So 60 on a 90 Hz screen is an even 45. Never slower than 28, though: 30 on a 72 Hz screen is 36, not 24.
export const evenly = (hz, limit) => { if (!limit) return 1; const r = hz / limit, n = r < 1.2 ? 1 : Math.ceil(r - .08); return n > 1 && hz / n < 28 ? n - 1 : n; };
export class Pace {
  // seek: look for a limiter outside the game (the Steam Deck has one) and smooth the clock. Not on a phone: there nothing holds pictures back but the phone itself, a busy graphics chip would look like a limiter, and the clock can be trusted.
  constructor(seek = true) { this.seek = seek; this.tick = this.prev = this.mean = this.owed = this.odd = this.known = 0; this.last = -1e9; this.n = 1; this.few = []; this.ask(); }
  // Look again how the screen beats, and whether something outside the game holds the pictures back.
  ask() { this.hear = HEAR; this.look = this.size = this.seek ? LOOK : 0; this.calm = 12e3; this.soon = 1500; this.tries = 3; this.cap = this.next = this.prev = this.busy = this.dry = this.full = this.mine = 0; this.blind = false; this.wait = 4e3; this.again = 1e12; this.gaps = []; }
  // How many pictures a second there are places for.
  get real() { const b = this.tick ? 1000 / this.tick : 0; return this.cap && this.cap < b * .97 ? this.cap : b; }
  // The refreshes of the last moment: their usual gap, and how many really arrive.
  heard() { const q = this.gaps.slice().sort((a, b) => a - b), m = q.length ? q.reduce((a, b) => a + b, 0) / q.length : 100; this.gaps = []; return [at(q, .3), 1000 / m]; }
  // Can the game itself be what makes pictures late? busy: ms it needs for one, on the processor or the graphics chip.
  own(got) { return got > 930 / Math.max(this.tick, this.busy * 1.05); }
  // Fewer pictures come through than the screen and the game could show: a limiter outside. p, q: how many came in the first and in the second half of a look. If the game just reaches its own limit it is treated the same: a limited Deck slows its graphics chip down, and the chip then looks busy. When the chip's time is not known, only a rate near or below the game's limit is believed, or a very exact 60, the usual one.
  outside(p, q, limit) { const k = near((p + q) / 2); return p > 9 && q > 9 && !(this.blind && limit && q > limit * 1.05 && Math.abs(q / 60 - 1) > .015) && Math.abs(p / q - 1) < .04 && Math.abs(q / k - 1) < .03 && (!this.own(q) || limit && q < 930 / this.tick && Math.abs(q / limit - 1) < .03) ? k : 0; }
  // A look is over. Nothing sure, though pictures were held back (a hitch?): look again soon. A steady rate above the game's limit, on a chip that does not tell its time, is the game's own pace.
  over(t, limit, got) {
    const held = got < 930 / this.tick; this.known = this.real; if (this.real < 990 / this.tick) this.next = t + 3300 / this.real; // the row of waiting pictures may empty
    this.mean = Math.max(evenly(this.real, limit) / this.real, .8 / got); if (this.size === LOOK) this.mine = held && !this.cap && this.blind && limit && got > limit * 1.05 && Math.abs(this.half / got - 1) < .04 ? got : 0; if (held && !this.cap && !this.mine && !this.own(got) && this.tries-- > 0) { this.again = t + 2e3; this.size = LOOK; return; }
    if (this.cap && this.size === LOOK) { this.again = t + 4e3; this.size = PEEK; return; } // a limiter found: make sure soon, a busy second can look the same
    if (held && !this.cap && !this.mine && this.soon < 12e3) { this.soon *= 2; this.again = t + this.soon; this.size = PEEK; return; } // the game was too busy to tell
    this.again = this.cap || held || evenly(this.real, limit) > 1 ? t + this.calm : 1e12; this.size = PEEK; this.calm = Math.min(this.calm * 2, this.cap ? 3e4 : 24e3);
  }
  // t: time of this refresh, in ms. busy: ms the game itself needs for a picture. True when a new picture is wanted.
  // Something outside (the Deck's limiter) can only be noticed while every refresh is drawn: leave some out and it has nothing to hold back. The Deck turns its screen down to 60 while the browser goes on believing in 90, and a game that then draws every second of
  // those 90 gives 45 pictures to a screen doing 60, which is as uneven as it gets. So the game listens for a moment, then draws every refresh for a moment and looks how many come through; later a short peek now and then is enough. At 30 it needs none: every third of 90 is even on 60 too.
  wants(t, limit, { draws = true, busy = 0, blind = false } = {}) {
    if (!draws) { this.prev = 0; this.gaps = []; this.next = 0; if (t - this.last < 1000 / Math.min(limit || 60, 60) - 3) return false; this.last = t; return true; }
    const gap = this.prev ? t - this.prev : 0, yes = () => { this.last = t; return true; }; this.prev = t; this.blind = blind; if (gap > 2 && gap < 100) this.gaps.push(gap);
    if (this.hear > 0) { if (--this.hear === 0) { this.tick = this.heard()[0] || 1000 / 60; if (limit && limit <= 30) this.look = 0; if (!this.look) { this.known = this.real; this.mean = evenly(this.real, limit) / this.real; } } return this.hear & 1 && gap < 40 ? false : yes(); }
    if (this.look > 0) {
      const left = --this.look, S = this.size; if (left === S - FILL) { this.gaps = []; this.busy = 0; } else if (left === (S - FILL) >> 1 && S === LOOK) this.half = this.heard()[1]; if (left < S - FILL) this.busy = Math.max(this.busy, Math.min(busy, 200)); if (left) return yes();
      const got = this.heard()[1]; if (S === LOOK) this.cap = this.outside(this.half, got, limit); else if (got > 950 / this.tick) this.cap = 0; else if (this.cap ? Math.abs(got / this.cap - 1) > .1 : !this.own(got) && Math.abs(got / (this.mine || 1) - 1) > .1) { this.look = this.size = LOOK; return yes(); } this.over(t, limit, got); return yes();
    }
    const ms = this.tick, real = this.real, own = !this.cap || real > 970 / ms; this.n = evenly(real, limit);
    if (own && limit && t - this.last < Math.min(700 / limit, ms * .9)) return false; // after a slow moment, or when the screen gets quicker: never more than the limit
    if (this.gaps.length >= 48) { const q = this.heard()[0]; if (q < ms * .9 || (q > ms * 1.15 && (this.n > 1 || !own))) { this.tick = q; if (!this.cap) this.known = this.real; return yes(); } }
    if (t > this.again) { this.look = this.size; this.gaps = []; return yes(); }
    if (own) return this.n > 1 && t - this.last < (this.n - .4) * ms ? false : yes();
    // The screen shows fewer than the browser believes: pictures at the screen's own beat, each on the nearest refresh. So the row of finished pictures that wait for the screen stays short; a long row is what makes the controls feel late.
    const P = (1000 / real) * this.n; if (!this.next || t - this.next > P * 1.5) this.next = t; if (t < this.next - ms / 2) return false; this.next += P;
    this.full = gap > ms * 1.6 && gap < ms * 4 ? this.full + 1 : Math.max(0, this.full - .12); if (this.full > 3 && t - this.dry > this.wait) { this.full = 0; this.wait = t - this.dry < this.wait * 3 ? this.wait * 4 : 4e3; this.dry = t; return false; } // refreshes come late again and again: the row is full, and one picture less empties it. If it fills at once, that was the game's own work: leave it
    return yes();
  }
  // The clock reports 11, 22, 11, 22 ms while the pictures reach the eye evenly: whoever moves by those numbers jerks. This gives even steps that add up to the same time; a real hitch is passed on as it is.
  even(real) {
    if (!this.seek) return real;
    const R = this.few; R.push(real); if (R.length > 4) R.shift(); if (this.mean && R.length === 4 && (R.every((x) => x < this.mean * .86) || R.every((x) => x > this.mean * 1.16))) { this.mean = Math.min(.1, (R[0] + R[1] + R[2] + R[3]) / 4); this.owed = 0; } // another beat: follow at once, or the game would race or crawl
    if (!this.mean || real > this.mean * 2.6 || real > .1) { if (!this.mean || ++this.odd > 2) this.mean = Math.min(real, .1); this.owed = 0; return real; } this.odd = 0;
    this.mean += (real - this.mean) * .04; this.owed += real - this.mean; const k = Math.max(-this.mean * .15, Math.min(this.mean * .15, this.owed * .06)); this.owed -= k; return this.mean + k;
  }
  // For people to read: the screen's rate as last known, and what a limit really gives on it.
  get hz() { return Math.round(near(this.known || 0)); }
  gives(limit) { return this.hz ? Math.round(this.hz / evenly(this.hz, limit)) : limit; }
}
