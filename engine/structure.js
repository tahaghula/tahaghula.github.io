// The bridge as a structure. A continuous steel deck (beam elements, height and slope at each node), pinned at the four towers, at a
// pier beyond the last one and at the two ends, held between them by 64 pairs of stays that are tuned so the empty deck is level. The solver finds how far everything moves from there.
// Checked against a separate dense solution in Python (tools/test-bridge.py). Sizes are ordinary for spans of about 120 m:
//   deck 150 kN a metre, bending stiffness 3.0e8 kN m2, stays of 50 cm2 steel (E 195 GPa), one every 5.8 or 7 m.
// Each step solves (M/dt2 + C/dt + K) u = load, a symmetric band matrix, so the deck also swings and settles as it should.
// The towers stand where their letters read as one word from the first view: tools/blender/word.py finds the places and measures the gaps.
export const TOWERS = [0, 98, 222, 340], STEPS = [5.8, 5.8, 7, 7], PIER = 405, X0 = -90, X1 = 450, SEA = -44, NAME = 'TAHA', TOP = 78, HALF = 13, PAIRS = 8, FOOT = .35;
// One family of letters: as high as each other, the same stroke, the same bar. WIDE is half a letter's width at its feet.
export const FEET = -40.6, WIDE = { T: 34, A: 34, H: 25.5 }, STROKE = 8.4, DEEP = 6, BAR = 8, LEVEL = 20, NECK = 5.2;
export const edge = (y) => WIDE.A - (WIDE.A - NECK) * (y - FEET) / (TOP - FEET);                                  // the outer edge of an A at a height
const EI = 3.0e8, AREA = 50e-4, EA = 195e6 * AREA, DECK = 150, G = 9.81, MASS = AREA * 7850 * 1.15 / 1000;       // stay mass in tonnes a metre, with 15% for its sheath
/** Where stay k of tower p is held: its height, and how far from the middle of the road. The box that holds it stands OUT from the tower's middle, along the road. */
export const OUT = DEEP / 2 + .75, held = (p, k) => { const c = NAME[p], y = (c === 'T' ? 65.2 : 70) - (PAIRS - k) * 3.2; return [y, c === 'T' ? 2.3 : c === 'H' ? WIDE.H - STROKE / 2 : edge(y) - STROKE * .525]; };

export function structure() {
  const xs = new Set([X0, PIER, X1]), stays = [], place = (p, k, s) => +(TOWERS[p] + s * k * STEPS[p]).toFixed(3);
  for (let p = 0; p < 4; p++) { xs.add(TOWERS[p]); for (let k = 1; k <= PAIRS; k++) for (const s of [-1, 1]) xs.add(place(p, k, s)); }
  const X = [...xs].sort((a, b) => a - b), at = new Map(X.map((x, i) => [x, i])), n = X.length, D = n * 2, fixed = new Uint8Array(D);
  for (const x of [X0, PIER, X1, ...TOWERS]) fixed[at.get(x) * 2] = 1;
  const share = X.map((x, i) => ((X[i + 1] ?? x) - (X[i - 1] ?? x)) / 2 * DECK);                                     // the deck weight each node carries, kN
  for (let p = 0; p < 4; p++) for (let k = PAIRS; k >= 1; k--) for (const s of [-1, 1]) {
    const x = place(p, k, s), x0 = TOWERS[p] + s * OUT, [top, z] = held(p, k), len = Math.hypot(x - x0, top, z - HALF), sin = top / len, node = at.get(x), own = share[node] / 2 / sin;
    stays.push({ i: stays.length, p, k, s, x, x0, top, z, len, sin, node, own, stiff: 2 * EA / len * sin * sin, on: 1, hold: 1, T: own });
  }
  const u = new Float64Array(D), v = new Float64Array(D), load = new Float64Array(n), want = new Float64Array(n), roll = new Float64Array(n), B = 4, A = new Float64Array(D * B), K = new Float64Array(D * B), r = new Float64Array(D);
  const add = (M, i, j, q) => { const a = Math.max(i, j), b = Math.min(i, j); M[a * B + a - b] += q; };                // lower band: M[row, row - column]
  function stiffness() {
    K.fill(0);
    for (let e = 0; e < n - 1; e++) {
      const L = X[e + 1] - X[e], c = EI / L ** 3, k = [[12, 6 * L, -12, 6 * L], [6 * L, 4 * L * L, -6 * L, 2 * L * L], [-12, -6 * L, 12, -6 * L], [6 * L, 2 * L * L, -6 * L, 4 * L * L]];
      for (let i = 0; i < 4; i++) for (let j = 0; j <= i; j++) add(K, e * 2 + i, e * 2 + j, k[i][j] * c);
    }
    for (const s of stays) add(K, s.node * 2, s.node * 2, s.stiff * s.hold);                                          // hold: 1 when tight, 0 when off, between while it is loosened or tightened
  }
  function solve(b) { // LDL' on the band, in place
    for (let i = 0; i < D; i++) for (let j = Math.max(0, i - B + 1); j <= i; j++) {
      let q = A[i * B + i - j]; for (let k = Math.max(0, i - B + 1, j - B + 1); k < j; k++) q -= A[i * B + i - k] * A[j * B + j - k] * A[k * B];
      if (j < i) A[i * B + i - j] = q / A[j * B]; else A[i * B] = q;
    }
    for (let i = 0; i < D; i++) for (let k = Math.max(0, i - B + 1); k < i; k++) b[i] -= A[i * B + i - k] * b[k];
    for (let i = 0; i < D; i++) b[i] /= A[i * B];
    for (let i = D - 1; i >= 0; i--) for (let k = Math.max(0, i - B + 1); k < i; k++) b[k] -= A[i * B + i - k] * b[i];
  }
  function step(dt) {
    const moving = dt > 0, m = (i) => (i % 2 ? 1 : share[i >> 1] / G), beta = .010, alpha = .5;
    for (let i = 0; i < n; i++) load[i] += (want[i] - load[i]) * (moving ? Math.min(1, dt * 3) : 1);
    for (let i = 0; i < D * B; i++) A[i] = K[i] * (moving ? 1 + beta / dt : 1);
    r.fill(0); for (let i = 0; i < n; i++) r[i * 2] = -load[i] - roll[i];                                            // standing loads, and whatever is rolling across
    for (const s of stays) r[s.node * 2] -= (1 - s.hold) * s.own * 2 * s.sin;                                             // a lost stay no longer lifts its share
    if (moving) {
      for (let i = 0; i < D; i++) { const q = m(i); A[i * B] += q / dt / dt + alpha * q / dt; r[i] += q / dt / dt * (u[i] + dt * v[i]) + alpha * q / dt * u[i]; }
      for (let i = 0; i < D; i++) { let q = 0; for (let k = 0; k < B; k++) { if (i - k >= 0) q += K[i * B + k] * u[i - k]; if (k && i + k < D) q += K[(i + k) * B + k] * u[i + k]; } r[i] += beta / dt * q; }
    }
    for (let i = 0; i < D; i++) if (fixed[i]) { r[i] = 0; A[i * B] = 1e18; }
    solve(r); for (let i = 0; i < D; i++) { v[i] = moving ? (r[i] - u[i]) / dt : 0; u[i] = r[i]; }
    for (const s of stays) s.T = s.hold * Math.max(0, s.own - EA / s.len * s.sin * u[s.node * 2]);
  }
  stiffness();
  return {
    X, stays, u, load, want, roll, share, step, stiffness, settle() { for (const s of stays) s.hold = s.on; stiffness(); step(0); step(0); },
    /** Says whether a stay should hold. How it gets there is up to cables.js, or at once with settle(). */
    hook(s, on) { s.on = on ? 1 : 0; },
    /** A rolling load of kN at x, shared between the two nearest nodes. Call after roll.fill(0), once for each wheel or vehicle. */
    drive(x, kN) { if (x <= X0 || x >= X1) return; let i = 1; while (X[i] < x) i++; const t = (x - X[i - 1]) / (X[i] - X[i - 1]); roll[i - 1] += kN * (1 - t); roll[i] += kN * t; },
    /** Deck height at any place, with the beam's own cubic shape between nodes. Metres, up is positive. */
    sag(x, u = this.u) {
      if (x <= X0 || x >= X1) return 0; let i = 0; while (i < n - 2 && X[i + 1] <= x) i++;
      const L = X[i + 1] - X[i], t = (x - X[i]) / L, a = u[i * 2], b = u[i * 2 + 1] * L, c = u[i * 2 + 2], d = u[i * 2 + 3] * L;
      return (2 * t ** 3 - 3 * t * t + 1) * a + (t ** 3 - 2 * t * t + t) * b + (-2 * t ** 3 + 3 * t * t) * c + (t ** 3 - t * t) * d;
    },
    /** The note a stay really sounds, in hertz: a taut string, f = sqrt(T / m) / 2L. Engineers use the same formula backwards, to find T. */
    note: (s) => (s.T > 0 ? Math.sqrt(s.T / MASS) / 2 / s.len : 0),
    nodes: stays.map((s) => s.x).sort((a, b) => a - b),
  };
}
