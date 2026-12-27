// Builds solid shapes out of flat faces, in metres. No graphics code here, so the baking tools can use the same shapes in Node.
// A vertex is 12 numbers: position 3, normal 3, place on its face in metres 2, size of the face 2, material, lift order (0 to 1, for building).
export const FLOATS = 12;
export const MAT = { paint: 0, concrete: 1, road: 2, steel: 3, white: 4, dark: 5, warm: 6, red: 7, green: 8, rust: 9, sign: 10, yellow: 11, tint: 12, glass: 13, rock: 14, old: 15, stone: 16, gloss: 17, copper: 18, screen: 19, mark: 20, core1: 21, core2: 22, core3: 23, flag: 24 };
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export class Mesh {
  constructor() { this.v = []; this.mat = 0; this.lift = 0; this.m = null; }
  get count() { return this.v.length / FLOATS; }
  data() { return new Float32Array(this.v); }
  /** Everything added inside fn is moved by at, turned by yaw about the upright axis and scaled by k. */
  place(at, yaw, k, fn) { const was = this.m, c = Math.cos(yaw) * k, s = Math.sin(yaw) * k; this.m = { at, c, s, k }; fn(); this.m = was; return this; }
  put(p) { const m = this.m; return m ? [m.at[0] + p[0] * m.c + p[2] * m.s, m.at[1] + p[1] * m.k, m.at[2] - p[0] * m.s + p[2] * m.c] : p; }
  /** A flat face, corners in order seen from outside, against the clock. */
  quad(a, b, c, d, mat = this.mat) {
    a = this.put(a); b = this.put(b); c = this.put(c); d = this.put(d);
    let n = cross(sub(c, a), sub(d, b)); if (Math.hypot(...n) < 1e-9) return; n = unit(n); const w = dist(a, b), h = dist(a, d);
    for (const [p, s, t] of [[a, 0, 0], [b, w, 0], [c, w, h], [a, 0, 0], [c, w, h], [d, 0, h]]) this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], s, t, w, h, mat, this.lift);
  }
  tri(a, b, c, mat) { this.quad(a, b, c, c, mat); }
  box(x0, x1, y0, y1, z0, z1, mat, faces = 63) {
    const P = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0];
    if (faces & 1) this.quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1), mat); if (faces & 2) this.quad(P(1, 0, 0), P(0, 0, 0), P(0, 1, 0), P(1, 1, 0), mat);
    if (faces & 4) this.quad(P(0, 1, 1), P(1, 1, 1), P(1, 1, 0), P(0, 1, 0), mat); if (faces & 8) this.quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1), mat);
    if (faces & 16) this.quad(P(1, 0, 1), P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), mat); if (faces & 32) this.quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0), mat);
  }
  /** Pushes an outline from a to b. The outline is points [p, q]: p along `across`, q along the third axis. k0, k1 scale it at the two ends. */
  prism(line, a, b, across, { mat, k0 = [1, 1], k1 = k0, caps = 3, cuts = 1 } = {}) {
    const d = unit(sub(b, a)), x = unit(sub(across, mul3(d, dot(across, d)))); let y = cross(d, x); if (y[1] < -.5) { y = mul3(y, -1); line = line.slice().reverse(); } const at = (o, q, k) => add(o, add(mul3(x, q[0] * k[0]), mul3(y, q[1] * k[1])));
    for (let c = 0; c < cuts; c++) {
      const t0 = c / cuts, t1 = (c + 1) / cuts, o0 = lerp3(a, b, t0), o1 = lerp3(a, b, t1), s0 = [k0[0] + (k1[0] - k0[0]) * t0, k0[1] + (k1[1] - k0[1]) * t0], s1 = [k0[0] + (k1[0] - k0[0]) * t1, k0[1] + (k1[1] - k0[1]) * t1];
      const A = line.map((q) => at(o0, q, s0)), B = line.map((q) => at(o1, q, s1)); for (let i = 0, n = line.length; i < n; i++) { const j = (i + 1) % n; this.quad(A[i], A[j], B[j], B[i], mat); }
      if (c === 0 && caps & 1) this.fan(A.slice().reverse(), mat); if (c === cuts - 1 && caps & 2) this.fan(B, mat);
    }
  }
  /** A round, smooth body: rows of [height, half width, half depth, forward]. Its axis is upright unless turned by `to`. */
  lathe(rows, n = 14, mat = this.mat, to = (p) => p) {
    const P = rows.map(([y, a, b, f = 0]) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 6.283185; return to([Math.cos(t) * a, y, Math.sin(t) * b + f]); })), N = P.map((r, j) => r.map((_, i) => { const u = sub(P[j][(i + 1) % n], P[j][(i + n - 1) % n]), v = sub(P[Math.min(P.length - 1, j + 1)][i], P[Math.max(0, j - 1)][i]); return unit(cross(v, u)); }));
    for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < n; i++) this.smooth([P[j][i], P[j][i + 1], P[j + 1][i + 1], P[j + 1][i]], [N[j][i], N[j][i + 1], N[j + 1][i + 1], N[j + 1][i]], mat, [i, j]);
  }
  smooth(p, n, mat, at = [0, 0]) { const m = this.m, q = p.map((v) => this.put(v)), k = m ? n.map((v) => unit([v[0] * m.c + v[2] * m.s, v[1] * m.k, -v[0] * m.s + v[2] * m.c])) : n, w = .3, h = .3, uv = [[at[0] * w, at[1] * h], [(at[0] + 1) * w, at[1] * h], [(at[0] + 1) * w, (at[1] + 1) * h], [at[0] * w, (at[1] + 1) * h]]; for (const i of [0, 1, 2, 0, 2, 3]) this.v.push(...q[i], ...k[i], ...uv[i], w, h, mat, this.lift); }
  /** Closes an outline. Its surface has no plate seams: the size it reports is small. */
  fan(P, mat) { const c = mul3(P.reduce(add), 1 / P.length), from = this.v.length; for (let i = 0; i < P.length; i++) this.tri(c, P[i], P[(i + 1) % P.length], mat); for (let i = from; i < this.v.length; i += FLOATS) { this.v[i + 8] = .3; this.v[i + 9] = .3; } }
  /** A rolled steel beam between two points: two flanges w wide, a web, h high in all. up: which way the web stands. */
  beam(a, b, w, h, up = [0, 1, 0], mat = this.mat, f = Math.min(w, h) * .13) { const W = w / 2, H = h / 2, t = f * .45; this.prism([[-H, -W], [-H + f, -W], [-H + f, -t], [H - f, -t], [H - f, -W], [H, -W], [H, W], [H - f, W], [H - f, t], [-H + f, t], [-H + f, W], [-H, W]], a, b, up, { mat, caps: 0 }); }
  /** A box with its edges cut off by r, as cast concrete and folded plate have. */
  block(x0, x1, y0, y1, z0, z1, r, mat = this.mat) {
    const X = [x0, x1], Y = [y0, y1], Z = [z0, z1], c = (i, j, k, n) => [X[i] + (n === 0 ? 0 : i ? -r : r), Y[j] + (n === 1 ? 0 : j ? -r : r), Z[k] + (n === 2 ? 0 : k ? -r : r)], face = (P, out) => { const n = cross(sub(P[1], P[0]), sub(P[2], P[0])); this[P.length === 3 ? 'tri' : 'quad'](...(dot(n, out) < 0 ? P.reverse() : P), mat); };
    for (const n of [0, 1, 2]) for (const e of [0, 1]) { const at = (a, b) => (n === 0 ? c(e, a, b, 0) : n === 1 ? c(a, e, b, 1) : c(a, b, e, 2)), o = [0, 0, 0]; o[n] = e ? 1 : -1; face([at(0, 0), at(1, 0), at(1, 1), at(0, 1)], o); }
    for (const [n, m, q] of [[0, 1, 2], [1, 2, 0], [0, 2, 1]]) for (const e of [0, 1]) for (const g of [0, 1]) { const at = (k, which) => { const i = [0, 0, 0]; i[n] = e; i[m] = g; i[q] = k; return c(...i, which); }, o = [0, 0, 0]; o[n] = e ? 1 : -1; o[m] = g ? 1 : -1; face([at(0, n), at(1, n), at(1, m), at(0, m)], o); }
    for (const i of [0, 1]) for (const j of [0, 1]) for (const k of [0, 1]) face([c(i, j, k, 0), c(i, j, k, 1), c(i, j, k, 2)], [i ? 1 : -1, j ? 1 : -1, k ? 1 : -1]);
  }
  /** A plain square bar between two points. */
  bar(a, b, w, t = w, mat = this.mat, caps = 0) { const d = unit(sub(b, a)); this.prism([[-w / 2, -t / 2], [w / 2, -t / 2], [w / 2, t / 2], [-w / 2, t / 2]], a, b, Math.abs(d[0]) > .9 ? [0, 0, 1] : [1, 0, 0], { mat, caps }); }
  tube(a, b, r0, r1 = r0, n = 8, mat = this.mat, caps = 0) { if (n > 7 && Math.abs(b[1] - a[1]) <= .99 * dist(a, b)) { const d = unit(sub(b, a)), u = unit(cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), w = cross(d, u), L = dist(a, b), to = (p) => [0, 1, 2].map((k) => a[k] + d[k] * p[1] + u[k] * p[0] + w[k] * p[2]); this.lathe([[0, r0, r0], [L, r1, r1]], n, mat, to); for (const [q, y, r] of [[1, 0, r0], [2, L, r1]]) if (caps & q) this.fan(ring(n).map(([x, z]) => to([x * r, y, z * r])), mat); return; } if (n > 7) { this.lathe([[a[1], r0, r0], [b[1], r1, r1]], n, mat, (p) => [p[0] + a[0], p[1], p[2] + a[2]]); if (caps & 2) this.fan(ring(n).map(([x, z]) => [a[0] + x * r1, b[1], a[2] + z * r1]), mat); if (caps & 1) this.fan(ring(n).map(([x, z]) => [a[0] + x * r0, a[1], a[2] + z * r0]), mat); return; } const d = unit(sub(b, a)); this.prism(ring(n), a, b, Math.abs(d[0]) > .9 ? [0, 0, 1] : [1, 0, 0], { mat, k0: [r0, r0], k1: [r1, r1], caps }); }
}
export const ring = (n) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 2 * Math.PI), Math.sin(i / n * 2 * Math.PI)]);
/** The outline of a plated steel box: corners folded at 45 degrees, and a wide panel set back a little between two flanges on each face. */
export const plated = (w, t, s = .11) => { const c = Math.min(w, t) * s, W = w / 2, T = t / 2, d = Math.min(.14, c * .3), f = (a) => Math.max(a * .16, c * .9), p = []; for (const [x, y, u] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 0], [1, -1, 1]]) { const q = [[W - d, T - c - f(t)], [W, T - c - f(t) + d], [W, T - c], [W - c, T], [W - c - f(w) + d, T], [W - c - f(w), T - d]].map(([a, b]) => [a * x, b * y]); p.push(...(u ? q.reverse() : q)); } return p; };
/** The outline of a cast concrete column: corners rounded by r. */
export const rounded = (w, t, r = .35, n = 4) => { const p = []; r = Math.min(r, w * .3, t * .3); for (let k = 0; k < 4; k++) for (let i = 0; i <= n; i++) { const a = (k + i / n) * Math.PI / 2, x = k === 0 || k === 3 ? 1 : -1, y = k < 2 ? 1 : -1; p.push([x * (w / 2 - r) + Math.cos(a) * r, y * (t / 2 - r) + Math.sin(a) * r]); } return p; };
