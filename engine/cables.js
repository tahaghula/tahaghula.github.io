// How the cables move. A cable that holds the road is a tight string: it sags a little and rings at its own slow note. One that has been taken off is
// a heavy rope: 41 weights in a chain, falling, swinging and dragging its end along the footway. Each cable has one state that is never reset, so it
// can be taken off or put back at any moment, and goes on from where it is.
import { TOWERS, FOOT, DEEP } from './structure.js';
import { follow } from './motion.js';
export const NODES = 41;
const LAST = NODES - 1, G = 9.81, SAG = .006, FACE = DEEP / 2 + .3, PIPE = 2.5, TAU = 2 * Math.PI;
const along = Array.from({ length: NODES }, (_, i) => i / LAST), belly = along.map((k) => 4 * k * (1 - k)), one = along.map((k) => Math.sin(Math.PI * k)), two = along.map((k) => Math.sin(TAU * k));
const smooth = (t) => t * t * t * (10 + t * (6 * t - 15)), carry = (t) => t - t ** 3 * (6 + t * (3 * t - 8));   // from here to there; and how a speed fades out on the way

/** B: the structure. road(x): how high the road is drawn at x. Everything is for the near side; the far side is its mirror image. */
export function cables(B, road) {
  const at = new Float64Array(B.stays.length * NODES * 3), before = at.slice(), C = { at, out: at, seated: null };
  for (const s of B.stays) { s.hold = 1; s.ring = new Float64Array(6); s.speed = new Float64Array(6); s.pull = null; s.rope = null; s.tight = { x: 1, v: 0 }; }

  // the shape of a cable that holds the road
  function string(s, put) {
    const x0 = s.x0, y1 = FOOT + road(s.x), len = Math.hypot(s.x - x0, s.top - y1, 13 - s.z), q = s.ring;
    for (let i = 0; i < NODES; i++) { const k = along[i]; put(i, x0 + (s.x - x0) * k + one[i] * q[0] + two[i] * q[3], s.top + (y1 - s.top) * k - belly[i] * len * SAG + one[i] * q[1] + two[i] * q[4], s.z + (13 - s.z) * k + one[i] * q[2] + two[i] * q[5]); }
    return len;
  }
  // it rings at the note its length and pull really give, and twice that. A hand on it moves it instead.
  function sing(s, h) {
    const w = TAU * B.note(s), { ring: q, speed: v } = s;
    for (let i = 0; i < 6; i++) {
      if (s.pull && i < 3) { const m = { x: q[i], v: v[i] }; follow(m, s.pull[i], 18, h); q[i] = m.x; v[i] = m.v; continue; }
      const f = i < 3 ? w : 2 * w; v[i] -= (f * f * q[i] + (i < 3 ? .7 : 1.5) * v[i]) * h; q[i] += v[i] * h;
    }
  }
  const row = (s) => s.i * NODES * 3, length = (s) => { let l = 0; for (let i = row(s), e = i + LAST * 3; i < e; i += 3) l += Math.hypot(at[i + 3] - at[i], at[i + 4] - at[i + 1], at[i + 5] - at[i + 2]); return l; };

  function loosen(s, h) { // the string becomes a rope of the same shape and speed
    const r0 = row(s), p = at.slice(r0, r0 + NODES * 3), o = before.slice(r0, r0 + NODES * 3); const pin = Math.min(LAST - 4, Math.ceil(PIPE / s.len * LAST));                                       // it stays held inside its steel pipe
    for (let i = 0; i < p.length; i++) o[i] = p[i] - (p[i] - o[i]) / 2;                                          // the rope takes two small steps for each one here
    for (let i = pin + 1; i < NODES; i++) o[i * 3 + 2] -= one[i] * .5 * h / 2;                                   // it comes away from its neighbours, so it falls beside them
    s.rope = { p, o, pin, len: { x: length(s), v: 0 }, seat: { x: 0, v: 0 }, draw: null }; s.ring.fill(0); s.speed.fill(0); s.pull = null;
  }
  function rope(s, h) {
    const r = s.rope, { p, o, pin } = r, e = LAST * 3, dt = h / 2, sx = s.s, x0 = s.x0, tower = TOWERS[s.p], foot = [s.x, FOOT + road(s.x), 13];
    if (r.draw) follow(r.len, Math.hypot(s.x - x0, s.top - foot[1], 13 - s.z) * (1.00001 + .012 * (1 - s.tight.x)), 3, h);
    for (let n = 0; n < 2; n++) {
      for (let i = (pin + 1) * 3; i <= e; i += 3) for (let c = 0; c < 3; c++) { const v = (p[i + c] - o[i + c]) * (1 - (r.draw ? 1.1 : .16) * dt); o[i + c] = p[i + c]; p[i + c] += v - (c === 1 ? G * dt * dt : 0); }
      let hand = 1; if (r.draw) { const d = r.draw; d.t = Math.min(d.T, d.t + dt); const t = d.t / d.T, a = 1 - smooth(t), b = d.T * carry(t); hand = 0; for (let c = 0; c < 3; c++) p[e + c] = foot[c] + d.p[c] * a + d.v[c] * b; p[e + 1] = Math.max(p[e + 1] + d.lift * 16 * t * t * (1 - t) * (1 - t), road(p[e]) + .4); }
      const seg = r.len.x / LAST;
      for (let turn = 0; turn < 8; turn++) {
        for (let i = pin; i < LAST; i++) join(p, i * 3, i * 3 + 3, seg, i === pin ? 0 : 1, i + 1 === LAST ? hand : 1, false);
        for (let i = pin; i < LAST - 1; i++) join(p, i * 3, i * 3 + 6, seg * 1.93, i === pin ? 0 : 1, i + 2 === LAST ? hand : 1, true);          // steel this thick can't fold
        for (let i = pin + 1; i < NODES - (hand ? 0 : 1); i++) { // the tower, the footway, and the walls that keep it on the footway
          const k = i * 3, d = Math.min(FACE, sx * (p[pin * 3] - tower) + (i - pin) * .5) - sx * (p[k] - tower); if (d > 0) p[k] += sx * d;
          const y = road(p[k]) + .36, up = Math.max(0, p[k + 1] - y - .6); if (p[k + 1] < y) p[k + 1] = y; p[k + 2] = Math.min(14.2 + up * .7, Math.max(11.7 - up * .7, p[k + 2]));
        }
      }
      for (let i = pin + 1; i < NODES; i++) { const k = i * 3, down = p[k + 1] < road(p[k]) + .40 ? .09 : 0; for (let c = 0; c < 3; c++) o[k + c] += (p[k + c] - o[k + c]) * down; }                        // it drags on the concrete
      for (let i = pin + 2; i < LAST; i++) for (let c = 0; c < 3; c++) { const k = i * 3 + c, v = p[k] - o[k], m = (p[k - 3] - o[k - 3] + p[k + 3] - o[k + 3]) / 2; o[k] -= (m - v) * .035; }               // wires rub inside it
    }
  }
  /** Keeps two points this far apart, or at least this far. a and b: how freely each can move. */
  function join(p, i, j, want, a, b, least) { const x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], l = Math.hypot(x, y, z) || 1e-6; if (a + b === 0 || (least && l >= want)) return; const q = (l - want) / l / (a + b) * (least ? .3 : 1); p[i] += x * q * a; p[i + 1] += y * q * a; p[i + 2] += z * q * a; p[j] -= x * q * b; p[j + 1] -= y * q * b; p[j + 2] -= z * q * b; }

  C.step = (h) => {
    let changed = false; before.set(at);
    for (const s of B.stays) {
      const r = s.rope, r0 = row(s), home = s.on && (!r || (r.draw && r.draw.t >= r.draw.T));
      if (s.hold !== (home ? 1 : 0)) { follow(s.tight, home ? 1 : 0, home ? 2.4 : 5, h); if (Math.abs(s.tight.x - (home ? 1 : 0)) < 4e-4) s.tight = { x: home ? 1 : 0, v: 0 }; s.hold = Math.min(1, Math.max(0, s.tight.x)); changed = true; }
      if (!r) { sing(s, h); string(s, (i, x, y, z) => { const k = r0 + i * 3; at[k] = x; at[k + 1] = y; at[k + 2] = z; }); continue; }
      rope(s, h); if (home) { const was = r.seat.x; follow(r.seat, 1, 2.4, h); if (was === 0) C.seated?.(s); } const w = r.seat.x;
      string(s, (i, x, y, z) => { const k = r0 + i * 3, q = i * 3; at[k] = r.p[q] + (x - r.p[q]) * w; at[k + 1] = r.p[q + 1] + (y - r.p[q + 1]) * w; at[k + 2] = r.p[q + 2] + (z - r.p[q + 2]) * w; });
      if (w > .9996 && s.hold === 1) s.rope = null;
    }
    if (changed) B.stiffness();
  };
  /** Takes a cable off: the load leaves it over about half a second while it falls. */
  C.off = (s, h = 1 / 120) => { if (!s.on) return; B.hook(s, false); if (s.rope && s.rope.seat.x === 0) s.rope.draw = null; else loosen(s, h); };
  /** Puts it back: the end is drawn in along a curve, seats, and is tightened. */
  C.on = (s, h = 1 / 120) => { if (s.on) return; B.hook(s, true); const r = s.rope, e = LAST * 3, f = [s.x, FOOT + road(s.x), 13], p = f.map((v, c) => r.p[e + c] - v), v = f.map((_, c) => (r.p[e + c] - r.o[e + c]) / (h / 2)), far = Math.hypot(...p); r.draw = { t: 0, T: Math.min(4.6, .5 + far / 8), p, v, lift: Math.min(2.5, far * .08) }; };
  /** A push at the middle, in metres of swing. Up to 3 numbers for the direction. */
  C.pluck = (s, by) => { if (s.rope) return; const w = TAU * B.note(s); by.forEach((v, c) => { s.speed[c] += v * w; s.speed[c + 3] += v * w * .5; }); };
  /** Where a cable is drawn. side: 1 near, -1 far. k: 0 at the tower, 1 at the road. */
  C.point = (s, side, k) => { const f = Math.min(LAST - 1e-6, Math.max(0, k * LAST)), i = Math.floor(f), q = f - i, r = row(s) + i * 3, a = C.out; return [a[r] + (a[r + 3] - a[r]) * q, a[r + 1] + (a[r + 4] - a[r + 1]) * q, side * (a[r + 2] + (a[r + 5] - a[r + 2]) * q)]; };
  /** Straight to the end of every movement, for a page that is asked to keep still. */
  C.settle = () => { for (const s of B.stays) { s.hold = s.on; s.tight = { x: s.on, v: 0 }; if (s.on) { s.rope = null; s.ring.fill(0); s.speed.fill(0); } else if (!s.rope) loosen(s, 1 / 120); } B.stiffness(); if (B.stays.some((s) => s.rope)) for (let i = 0; i < 2400; i++) C.step(1 / 120); else C.step(1 / 120); before.set(at); };
  C.step(1 / 120); before.set(at); return C;
}
