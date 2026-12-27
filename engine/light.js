// Six lights. Each starts from a measured sky (skies.js) and says where its sun stands to the bridge, how the sea behaves and how the film is exposed.
import { SKIES } from './skies.js';
import { mix } from './gl.js';
const rad = Math.PI / 180;
// az: where the sun is put, in degrees round from the road's own direction. boost: extra sun, because the sun is partly behind cloud in some of the pictures.
export const LIGHTS = {
  day: { sky: 'day', az: 66, el: 40, boost: [1.9, 1.75, 1.55], haze: [.00030, .010, .01, 1], hazeC: [1, 1, 1.02], sea: [.004, .10, .155, .10], deep: [.010, .052, .066], film: [1.95, 1.62, 1.42, .012], lamps: 0 },
  late: { sky: 'day', az: 63, el: 11, sun: [4.8, 3.6, 2.4], dim: .82, tone: [.95, 1.03, 1.12], haze: [.00008, .010, 0, 1], hazeC: [.95, 1, 1.08], sea: [.004, .05, .18, .10], deep: [.02, .055, .07], film: [3.2, 1.3, 1.15, .013], lamps: 0 },                  // set by eye and by numbers to agree with the first screen's picture
  dawn: { sky: 'dawn', az: -34, el: 6.5, sun: [3.4, 1.75, .72], haze: [.0011, .016, .07, 1], hazeC: [1.05, 1, .98], sea: [.003, .02, .10, .11], deep: [.010, .038, .046], film: [1.8, 1.56, 1.36, .014], lamps: .22 },
  dusk: { sky: 'dusk', az: -6, el: 3.4, sun: [2.3, .86, .26], haze: [.00036, .012, .03, 1], hazeC: [1, .80, .76], sea: [.003, .02, .085, .11], deep: [.009, .012, .022], film: [1.12, 1.56, 1.38, .016], lamps: .85 },
  storm: { sky: 'storm', az: 150, el: 40, sun: [.16, .17, .19], tone: [.92, 1, 1.12], haze: [.0016, .008, 0, 1], hazeC: [.95, 1, 1.05], sea: [.006, .62, .32, .07], deep: [.014, .056, .062], film: [3.3, 1.8, 1.3, .02], lamps: .6, rain: 1 },
  night: { sky: 'night', az: -150, el: 38, sun: [.42, .48, .62], dim: .11, tone: [.62, .80, 1.25], haze: [.0007, .012, 0, 1], hazeC: [1, 1, 1], sea: [.0022, .0, .075, .15], deep: [.004, .012, .018], film: [3.4, 1.7, 1.25, .018], lamps: 1 },
};
const K = [.282095, .325735, .325735, .325735, .273137, .273137, .078848, .273137, .136569];                          // soft light on a face from the nine numbers of the sky
function ready(name) {
  const L = LIGHTS[name]; if (L.done) return L.done; const S = SKIES[L.sky], az = L.az * rad, el = (L.el ?? S.el) * rad, turn = (L.az - S.az) * rad, c = Math.cos(turn), s = Math.sin(turn), c2 = Math.cos(2 * turn), s2 = Math.sin(2 * turn), dim = L.dim ?? 1, tone = L.tone ?? [1, 1, 1];
  const h = S.sh.map((r) => r.map((v, k) => v * dim * tone[k])), sh = h.map((r) => [...r]); for (let k = 0; k < 3; k++) { const x = h[3][k], z = h[2][k]; sh[3][k] = x * c - z * s; sh[2][k] = x * s + z * c; const xy = h[4][k], yz = h[5][k]; sh[4][k] = xy * c - yz * s; sh[5][k] = xy * s + yz * c; const a = h[8][k], b = h[7][k]; sh[8][k] = a * c2 - b * s2; sh[7][k] = a * s2 + b * c2; }
  const sunE = L.sun ?? S.sunE.map((v, k) => v * L.boost[k]), all = sh.map((r, i) => r.map((v) => v * K[i])), top = [0, 1, 2].map((k) => all[0][k] + all[1][k] + 2 * all[6][k]), sun = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
  return (L.done = { turn, dim, tone, sun, sunE, sh: all, bounce: top.map((v, k) => v * .26 + sunE[k] * sun[1] * .055), haze: L.haze, hazeC: L.hazeC, sea: L.sea, deep: L.deep, film: L.film, lamps: L.lamps, rain: L.rain ?? 0 });
}
const m3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
export function blend(a, b, t) {
  const A = ready(a), B = ready(b), first = t < .5, D = first ? A : B, fade = a === b ? 1 : first ? 1 - 2 * t : 2 * t - 1, lamps = mix(A.lamps, B.lamps, t);
  return { turnA: A.turn, turnB: B.turn, sun: D.sun, sunE: D.sunE.map((v) => v * fade), sh: new Float32Array(A.sh.flatMap((r, i) => m3(r, B.sh[i], t))), bounce: m3(A.bounce, B.bounce, t), haze: m3(A.haze, B.haze, t), hazeC: m3(A.hazeC, B.hazeC, t), sea: m3(A.sea, B.sea, t), deep: m3(A.deep, B.deep, t), film: A.film.map((v, i) => (i ? mix(v, B.film[i], t) : Math.exp(mix(Math.log(v), Math.log(B.film[0]), t)))), lamps, glow: lamps, rain: mix(A.rain, B.rain, t), lampC: [1, .66, .34], toneA: A.tone.map((v) => v * A.dim), toneB: B.tone.map((v) => v * B.dim) };
}
/** The light at a given hour of the visitor's own day. */
export const lightAt = (h) => (h >= 5 && h < 8.5 ? 'dawn' : h >= 8.5 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night');
