// Where the camera stands at each stop, what the light is, and what a picture of that place shows. Used by the page, the picture maker and the builder.
import { X1, SEA, TOWERS, TOP, FEET, WIDE, DEEP } from '../engine/structure.js';
const ROUND = 900, SEG = 12, road = (s) => { const a = s / ROUND; return [X1 + ROUND * Math.sin(a), ROUND * (1 - Math.cos(a)), a]; };
// off: how far the scene is pushed to the side (right, up), in heights of the screen, to leave room for the words. tall: the phone's own view.
export const STOPS = {
  hero: { eye: [170 + 2600 * Math.cos(Math.PI / 6), SEA + 16, 1300], at: [170, SEA + 16, 0], word: true, alt: 'A red cable-stayed bridge over open water. Its four towers are the letters T, A, H and A.' },
  'hold-my-push': { eye: [92, 5.0, -10.9], at: [46, 5.8, -3.8], via: [262, 44, -72], light: 'dawn', alt: 'A checkpoint on the bridge. Its barrier is down in front of a lorry.', tall: { eye: [90, 5.4, -10.6], at: [44, 3.6, -5] } },
  internship: { eye: [166, -13.5, -58], at: [231, -14.2, -119], via: [62, -24, 10], light: 'day', alt: 'A work platform at sea beside three wind turbines. It carries a drum of electrical cable and three big screens: a table of numbers with every one checked, a report that was sent twice and kept once, and a website that took 6.6 seconds to load and now takes 1.6.', tall: { eye: [172, -13, -64], at: [228, -13, -122] } },
  'activity-recognition': { eye: [157, 5.4, 22], at: [194, 3.6, 7], via: [34, 34, 116], light: 'dusk', alt: 'Nine lights crossing the bridge at sunset, each leaving a wavy line of light behind it.', tall: { eye: [146, 9, 27], at: [184, 3.2, 8] } },
  rest: { eye: [-150, -8, 192], at: [128, 22, 0], via: [52, 58, 74], light: 'dusk', alt: 'The whole bridge from the water at sunset, its towers spelling TAHA.', tall: { eye: [-196, 4, 170], at: [110, 14, -2] } },
  'this-bridge': { eye: [34, -18, 138], at: [102, 23, 0], via: [110, 14, 108], light: 'night', alt: 'The cables of one tower at night. The ones nearest a lorry glow, because they are pulling harder.', tall: { eye: [18, -14, 176], at: [100, 10, 0] } },
  'first-version': { eye: [214, -16, 156], at: [330, -20, 100], via: [128, 2, 168], light: 'storm', alt: 'The broken remains of an older bridge standing in the rain beside the new one.', tall: { eye: [196, -14, 190], at: [322, -30, 96] } },
  'cited-cv': { eye: [271, 6.2, -7.5], at: [306, 8.2, 1.5], via: [246, 24, 60], light: 'day', alt: 'Road signs on a gantry, each with a line of a CV. The one without proof hangs loose.', tall: { eye: [262, 6.5, -2], at: [306, 6.2, 0] } },
  assistant: { eye: [445, -17, -87], at: [522, -20, -160], tall: { eye: [397, -17, -42], at: [526, -26, -158] }, via: [318, 26, -118], light: 'night', alt: 'A phone, a control tower and four small platforms at sea at night, joined by lines with lights running along them. Three platforms are at work. The fourth stands at red: a risky step that waits for a yes on the phone.' },
  how: { eye: [252, -30, 74], at: [364, -2, -14], via: [296, 12, 56], light: 'dusk', alt: 'The underside of the bridge at dusk: steel framing, and the legs of the last tower standing on concrete.', tall: { eye: [242, -32, 84], at: [346, -8, -8] } },
  work: { light: 'night', alt: 'The road beyond the last tower at night. Every lamp on it is a piece of work.' },
  end: { light: 'dawn', alt: 'The open end of the bridge at dawn. A crane holds the next section over the water.' },
};
export const FOV = .80;
/** The first view is a photographer's: 2.6 kilometres off, sixteen metres above the water, with a very long lens. first.js says how much of it the picture shows. */
export const FIRST = STOPS.hero;
/** The same view from nearer, with a wider lens, so that the letters keep their size and place while the bridge opens up behind them. k: 0 far, 1 near. */
export const nearer = ({ eye, at }, k) => ({ eye: at.map((v, i) => v + (eye[i] - v) * .2 ** k), at });
/** Where the four letters may stand in the window: left, right, top and feet, as shares of it. The page measures its words, bar and buttons and corrects these. */
export const ROOM = { wide: [.40, .93, .20, .74], tall: [.05, .95, .14, .35] };
/** The four letters as slopes from a camera that is held level: left, right, feet and tops. */
export function word({ eye, at }) {
  const l = Math.hypot(at[0] - eye[0], at[2] - eye[2]), f = [(at[0] - eye[0]) / l, (at[2] - eye[2]) / l], X = [], Y = []; ['T', 'A', 'H', 'A'].forEach((c, i) => { for (const z of [-WIDE[c], WIDE[c]]) for (const y of [FEET, TOP]) for (const d of [-DEEP / 2, DEEP / 2]) { const p = [TOWERS[i] + d - eye[0], y - eye[1], z - eye[2]], far = p[0] * f[0] + p[2] * f[1]; X.push((p[2] * f[0] - p[0] * f[1]) / far); Y.push(p[1] / far); } });
  return [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)];
}
/** A lens and a shift that put the word TAHA there, whatever the window's shape. The camera is held level, so uprights stay upright. */
export function framed(s, [w, h], tall) {
  const [x0, x1, y0, y1] = word(s), [L, R, T, B] = tall ? ROOM.tall : ROOM.wide, k = Math.min((R - L) * w / (x1 - x0), (B - T) * h / (y1 - y0)); // pixels for each unit of slope
  return { fov: 2 * Math.atan(h / 2 / k), off: [((tall ? (L + R) / 2 : R) - .5) * w / h - (tall ? (x0 + x1) / 2 : x1) * k / h, .5 - (T + B) / 2 - (y0 + y1) / 2 * k / h] };
}
/** The view for a stop: eye, at, off, fov. n is how many pieces of work stand on the added road. sway: how much the view leans with the mouse. */
export function pose(id, n, tall, close = 0, size = globalThis.innerWidth ? [innerWidth, innerHeight] : tall ? [390, 844] : [1536, 730]) {
  const s = STOPS[id], L = n * SEG; let v;
  if (id === 'work') { const side = (q, d) => { const m = road(q); return [m[0] - Math.sin(m[2]) * d, m[1] + Math.cos(m[2]) * d]; }; if (L < 260) { const e = side(L + 46, 62), h = road(L * .45); v = { eye: [e[0], 17, e[1]], at: [h[0] - 50, 14, h[1] - 6] }; } else { const s = Math.min(L * .8, 760), e = side(s, 40), h = side(s - 190, 6); v = { eye: [e[0], 19, e[1]], at: [h[0], 5, h[1]] }; } }
  else if (id === 'end') { const m = road(L), c = Math.cos(m[2]), q = Math.sin(m[2]), P = (x, y, z) => [m[0] + x * c - z * q, y, m[1] + x * q + z * c]; v = tall ? { eye: P(-16, 11, 58), at: P(12, -14, 0) } : { eye: P(-34, 9, 46), at: P(16, -7, -3) }; }
  else if (s.word) { const c = nearer(s, close); return { ...c, ...framed(c, size, tall), light: s.light, sway: close }; }
  else v = { eye: s.eye, at: s.at, ...(tall ? s.tall : null) };
  return { ...v, via: s.via, fov: tall ? .98 : FOV, sway: 1, off: tall ? [0, .19] : [id === 'work' ? .40 : id === 'rest' ? .30 : id === 'cited-cv' ? .27 : id === 'activity-recognition' ? .20 : id === 'internship' ? .33 : id === 'hold-my-push' ? .16 : .20, .02], light: s.light };
}
