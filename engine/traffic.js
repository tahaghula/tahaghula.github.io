// Traffic. Each driver watches the vehicle ahead, the speed limit and the barrier, and leaves room to stop. This is the Intelligent Driver Model of
// Treiber, Hennecke and Helbing (2000), a standard in traffic research. The bodies ride on springs, the wheels turn at road speed and steer.
import { clamp } from './gl.js';
export const EAST = 405, WEST = -455, END = -445, TURN = 8.6;                                                     // the road's far ends, and how wide they turn at the unfinished one
const LANE = 5.6, bell = (u) => (Math.abs(u) < 1 ? (1 - u * u) ** 3 : 0), smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
// accel and brake in m/s2, gap in seconds, body: spring note in turns a second. Weight in kN. wheels: along, across, front ones steer.
export const KINDS = {
  car: { kN: 15, long: 4.4, top: [17, 23], accel: 1.7, brake: 2.3, gap: 1.3, body: 1.35, sway: 1.8, r: .34, wheels: [[-1.34, .82], [1.36, .82, 1]], base: 2.7 },
  lorry: { kN: 320, long: 12.6, top: [13.5, 16], accel: .75, brake: 1.7, gap: 1.9, body: 1.0, sway: 1.1, r: .52, wheels: [[-5.3, 1.06], [-4.05, 1.06], [2.25, 1.06], [4.75, 1.06, 1]], base: 9.4 },
  bus: { kN: 180, long: 11.4, top: [15, 18], accel: .95, brake: 1.6, gap: 1.6, body: 1.1, sway: 1.2, r: .52, wheels: [[-3.7, 1.12], [3.7, 1.12, 1]], base: 7.4 },
};
/** The road as one closed line, a point each metre: out along one side, round at the unfinished end, back along the other. */
function route(gate) {
  const P = [], side = (x) => LANE + 1.5 * bell(x / 34) - .8 * bell((x - gate) / 30) + (TURN - LANE) * smooth((x - EAST + 34) / 34);
  for (let x = WEST; x < EAST; x++) P.push([x, -side(x)]); const n = Math.round(Math.PI * TURN); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; P.push([EAST + Math.sin(a) * TURN, -Math.cos(a) * TURN]); } for (let x = EAST - 1; x >= WEST; x--) P.push([x, side(x)]);
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const long = S.at(-1), N = Math.floor(long), Q = [], yaw = []; for (let i = 0, j = 0; i < N; i++) { while (S[j + 1] < i) j++; const t = (i - S[j]) / (S[j + 1] - S[j]); Q.push([P[j][0] + (P[j + 1][0] - P[j][0]) * t, P[j][1] + (P[j + 1][1] - P[j][1]) * t]); }
  for (let i = 0; i < N; i++) { const a = Q[Math.max(0, i - 2)], b = Q[Math.min(N - 1, i + 2)]; let y = Math.atan2(a[1] - b[1], b[0] - a[0]); while (i && y - yaw[i - 1] > 3) y -= 2 * Math.PI; while (i && y - yaw[i - 1] < -3) y += 2 * Math.PI; yaw.push(y); }
  const bend = yaw.map((_, i) => (yaw[Math.min(N - 1, i + 2)] - yaw[Math.max(0, i - 2)]) / 4), read = (A, s) => { const i = Math.min(N - 2, Math.floor(s)), t = s - i; return A[i] + (A[i + 1] - A[i]) * t; }, X = Q.map((q) => q[0]), Z = Q.map((q) => q[1]);
  // how fast each place may be taken: slow in bends and at the checkpoint, and slowing in good time before them
  const limit = bend.map((b, i) => Math.min(40, Math.sqrt(1.5 / Math.max(1e-4, Math.abs(b))), Math.abs(X[i] - gate) < 26 ? 8 : 40)); for (let i = N - 2; i >= 0; i--) limit[i] = Math.min(limit[i], Math.sqrt(limit[i + 1] ** 2 + 2 * 1.3));
  const find = (x, back) => { let i = back ? N - 1 : 0; while (back ? X[i] < x : X[i] < x) i += back ? -1 : 1; return i; };
  return { long: N - 1, x: (s) => read(X, s), z: (s) => read(Z, s), yaw: (s) => read(yaw, s), bend: (s) => read(bend, s), limit: (s) => read(limit, s), find };
}
export const SIZE = 9;                                                                                            // numbers kept for each vehicle: x, z, yaw, pitch, roll, rise, steer, rolled, brake lights

/** gate: x of the checkpoint. tilt(x): how steep the road is drawn at x. */
export function traffic({ gate, count, tints, tilt = () => 0 }) {
  const R = route(gate), L = R.long, stop = [R.find(gate - 11), R.find(gate + 11, true)]; let seed = 9, time = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const used = { car: 0, lorry: 0, bus: 0 }, fleet = Array.from({ length: count }, (_, i) => { const kind = i % 5 === 1 ? 'lorry' : i % 9 === 4 ? 'bus' : 'car', K = KINDS[kind], c = tints[kind]; return { i, kind, K, s: (i / count * L + rnd() * 24) % L, v: 13, a: 0, top: K.top[0] + rnd() * (K.top[1] - K.top[0]), tint: c[used[kind]++ % c.length], kN: K.kN * (.8 + rnd() * .3), len: K.long, risky: kind === 'lorry' && i % 10 === 1, mean: kind === 'lorry' && i % 10 === 1, wait: 0, rolled: 0, light: 0, pitch: [0, 0], roll: [0, 0], rise: [0, 0] }; });
  const now = new Float64Array(count * SIZE), byPlace = [...fleet], G = { arm: [0, 1], speed: [0, 0], want: [0, 1], say: 'rest', yours: false };              // yours: a visitor is giving the commands, so the lane queues up for them
  let queue = 0; const cleared = (v) => (v.visitor ? v.ok : G.yours ? queue > 4 : !v.risky || v.wait > 6), nose = (v, g) => stop[g] - v.s - v.len / 2;     // nose: metres from its front to the line it stops at
  const spring = (p, to, note, damp, h, kick = 0) => { const w = 2 * Math.PI * note; p[1] += kick + (w * w * (to - p[0]) - 2 * damp * w * p[1]) * h; p[0] += p[1] * h; return p[0]; };
  function front() { let best = 60, first = null, through = null; for (const v of fleet) { const d = nose(v, 0); if (d <= -1.5 && d > -(v.len + 4)) through = v; else if (d > -1.5 && d < best) { best = d; first = v; } } return [first, through]; }
  function step(h) {
    time += h; byPlace.sort((a, b) => a.s - b.s); const [first, through] = front(); queue = fleet.filter((v) => v.v < .5 && nose(v, 0) > -1 && nose(v, 0) < 70).length;
    // only the first in line can open the barrier, and one that is passing keeps it open until its tail is clear
    G.want = [through || (first && nose(first, 0) < 34 && cleared(first)) ? 1 : 0, 1];
    byPlace.forEach((v, i) => {
      const { K } = v, lead = byPlace[(i + 1) % count], wrap = (lead.s - v.s + L) % L || L, d = nose(v, 0); let room = wrap - (lead.len + v.len) / 2, close = v.v - lead.v, keep = K.gap * v.v + 2.4;
      if (d > -1.5 && d < 3 && v.risky) v.wait += h; if (d < -30 && d > -60 && (v.wait || v.visitor)) { v.wait = 0; v.visitor = v.ok = false; v.risky = v.mean; }
      if (d > -1.5 && d < 90 && (G.arm[0] < .8 || !cleared(v) || (through && through !== v)) && d + 1 < room) { room = d + 1; close = v.v; keep = .7 * v.v + 1; }   // a closed barrier is something to stop for
      const most = Math.min(v.top * (1 + .05 * Math.sin(time * .07 + v.i * 2.4)), R.limit(v.s)), free = v.v < most ? K.accel * (1 - (v.v / Math.max(.1, most)) ** 4) : -clamp((v.v - most) * 1.4, 0, K.brake);
      const need = Math.max(0, keep + v.v * close / (2 * Math.sqrt(K.accel * K.brake))), want = clamp(free - K.accel * (need / Math.max(.2, room)) ** 2, -6.5, K.accel);
      const was = v.v; v.a += (want - v.a) * (1 - Math.exp(-h / (want < v.a ? .16 : .38))); v.v = Math.max(0, v.v + v.a * h); if (v.v === 0 && v.a < 0) v.a = 0; const go = v.v * h; v.s = (v.s + go) % L; v.rolled += go;
      // the body leans back when it pulls away, dips when it brakes, leans out in a bend, and feels the joint in the road every 35 metres
      const real = (v.v - was) / h, x = R.x(v.s), bend = R.bend(v.s), joint = Math.floor((x + 90) / 35) !== Math.floor((R.x((v.s - go + L) % L) + 90) / 35) && v.v > 2 ? v.v / 16 : 0;
      const pitch = spring(v.pitch, real * .0052, K.body, .32, h, joint * .012), roll = spring(v.roll, v.v * v.v * bend * .010, K.sway, .28, h), rise = spring(v.rise, 0, K.body, .30, h, -joint * .09);
      v.light += ((v.a < -.5 || v.v < .3 ? 1 : 0) - v.light) * (1 - Math.exp(-h / .05)); now.set([x, R.z(v.s), R.yaw(v.s), pitch + tilt(x) * Math.cos(R.yaw(v.s)), roll, rise, Math.atan(bend * K.base), v.rolled, v.light], v.i * SIZE);
    });
    // each arm is a weight on a motor: it gets going, slows before the top, and settles on its rest
    for (const g of [0, 1]) { const a = G.arm[g]; G.speed[g] += ((G.want[g] - a) * 13 - G.speed[g] * 5.2) * h; G.arm[g] = a + G.speed[g] * h; if (G.arm[g] < 0) { G.arm[g] = 0; G.speed[g] *= -.28; } }
    const v = through ?? first; G.say = !v || (G.yours && !v.visitor && v !== through) ? 'rest' : !v.risky ? 'safe' : cleared(v) ? 'yes' : 'risky';
  }
  /** Gives a command to the first vehicle that can still stop for it. ok: whether the rules let it through; if not it waits until ok is set. */
  function send(ok, from = -1.5) {
    const v = byPlace.filter((q) => { const d = nose(q, 0); return d > from && q.v * q.v / 6 < d + 1.5; }).sort((p, q) => nose(p, 0) - nose(q, 0))[0] ?? byPlace.at(-1);
    Object.assign(v, { risky: !ok, visitor: true, ok, wait: 0 }); return v;
  }
  for (let i = 0; i < 1200; i++) step(1 / 60);                                                                    // twenty seconds, so that they have found their places
  return { fleet, gate: G, now, step, send, stop, route: R, place: (v) => [now[v.i * SIZE], now[v.i * SIZE + 1], now[v.i * SIZE + 2]] };
}
