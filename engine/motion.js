// Two small helpers that everything which moves is built on.

/**
 * Brings s.x to a new place the way a heavy thing on a damped spring gets there. It never overshoots from rest, and it keeps its speed when the
 * target changes halfway, so it can be sent somewhere else at any moment without a jolt. Exact for any dt: the same at every frame rate.
 */
export function follow(s, to, speed, dt) {
  const d = s.x - to, j = s.v + speed * d, e = Math.exp(-speed * dt);
  s.v = (s.v - speed * j * dt) * e;
  s.x = to + (d + j * dt) * e;
  return s.x;
}

/**
 * Time in equal steps of h seconds, whatever the screen does. Numbers that are drawn live in tracked arrays: each picture shows them part of the
 * way between the last two steps, so 30, 60 and 144 pictures a second show the same movement.
 */
export function clock(h) {
  const kept = []; let owed = 0;
  return {
    /** Returns the array to draw from. `now` is the one to work in. */
    track(now) { const out = now.slice(); kept.push({ now, was: now.slice(), out }); return out; },
    run(dt, step) {
      owed += dt; let n = Math.floor(owed / h + 1e-7); owed = Math.max(0, owed - n * h);
      while (n-- > 0) { if (n === 0) for (const k of kept) k.was.set(k.now); step(h); }
      const q = owed / h; for (const { now, was, out } of kept) for (let i = 0; i < now.length; i++) out[i] = was[i] + (now[i] - was[i]) * q;
    },
    /** Shows the last step as it is. */
    still() { for (const { now, was, out } of kept) { was.set(now); out.set(now); } },
  };
}

/** Where the wind blows to, as a turn about the upright axis. The waves, rain, flags, sails, gulls and turbines all use this one. */
export const WIND = .5;
