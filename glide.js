// The glide: between the first stops the camera moves as a film, forwards when you go on and backwards when you go back, and it rests on a full-size picture.
// Nothing waits for a film. Where one isn't there in time, or isn't wanted (less motion, saving data, a tall window), the picture of the next stop fades in instead.
import { clamp, ease } from '../engine/gl.js';
/** What one film shows is 1920 by 1230; it covers the window, and leans to the side where the thing to look at stands. */
export const FILM = { w: 1920, h: 1230, lean: .62 };
/** Tall windows get pictures of their own, taken from places where everything fits, and no films. Pictures says which shapes exist. */
export const UPRIGHT = { w: 1170, h: 2340, lean: .5 }, PICTURES = ['wide', 'tall'];
const upright = () => PICTURES.includes('tall') && innerWidth / innerHeight < .8;
const margin = 1.015;
export const cover = (w = innerWidth, h = innerHeight) => { const P = upright() ? UPRIGHT : FILM, k = Math.max(w / P.w, h / P.h); return { k, x: (w - P.w * k) * P.lean - P.w * k * (margin - 1) / 2, y: (h - P.h * k * margin) / 2, w: P.w * k * margin, h: P.h * k * margin }; };
/** Whether this connection is a slow one: by the browser's own word, or by how long the largest picture took (a film is fetched in slices, so its time says nothing). The page sees about half the real speed: 9500 is a line of 15 to 25 Mbit/s, below which the sharp films, 11 Mbit/s, would come too late (checks/slow.mjs). */
/** A computer with few cores or little memory gets the light films as well: less to store and to unpack. */
const weak = navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4;
export const slow = () => { const c = navigator.connection, e = performance.getEntriesByType('resource').filter((r) => r.initiatorType !== 'video' && r.transferSize > 1e5).sort((a, b) => b.transferSize - a.transferSize)[0]; return (c && c.effectiveType && c.effectiveType !== '4g') || (!!e && e.transferSize * 8 / Math.max(1, e.responseEnd - e.responseStart) < 9500); };
/** How far the camera has come after the share t of its time: film/arcs.py uses the same swell for the first way. */
const CLOCK = (() => { const n = 240, c = [0]; let v0 = 0; for (let i = 1; i <= n; i++) { const x = i / n, v = ease(clamp(x / .5)) * ease(clamp((1 - x) / .5)); c.push(c[i - 1] + (v0 + v) / 2); v0 = v; } return c.map((v) => v / c[n]); })(), clock = (t) => { const x = clamp(t) * 240, i = Math.min(239, Math.floor(x)); return CLOCK[i] + (CLOCK[i + 1] - CLOCK[i]) * (x - i); };
/** box: the layer. legs: [{ id, secs }], in order, the first one starting from the first screen. start: where the first screen's own picture lies in the window. settle: moves the page to a stop. */
export function createGlide(box, legs, { start, settle, media, sharp = () => innerHeight * devicePixelRatio > 1300 }) {
  const last = legs.length, films = {}, G = { at: 0, going: null, last, lit: 0 };
  const stills = legs.map((_, i) => { const p = new Image(); p.alt = ''; p.className = 'rest'; p.dataset.i = i + 1; box.append(p); return p; });
  const fetchStill = (i) => {
    const p = stills[i - 1], tall = upright(), shape = tall ? '-tall' : '';
    if (p && p.dataset.shape !== shape) {
      p.dataset.shape = shape;
      const name = 'at-' + legs[i - 1].id + shape;
      const files = [!tall && sharp() && name + '-2x.avif', name + '.avif', name + '.jpg'].filter(f => media.pictures.includes(f));
      files.sort((a,b) => media.legacy.includes(a) - media.legacy.includes(b));
      const load = () => {
        p.mapped = !media.legacy.includes(files[0]);
        if (files.length) p.src = 'pictures/' + files.shift();
        else { p.onerror = null; p.removeAttribute('src'); p.failed = true; }
      };
      p.onerror = load;
      load();
    }
    return p;
  };
  const unpack = (p) => (p.decode ? p.decode().catch(() => {}) : Promise.resolve());
  /** The film of a leg, one way or the other. It is fetched once, when somebody is likely to need it. */
  const film = (leg, back) => { const key = (back ? 'from-' : 'to-') + legs[leg - 1].id; if (!media.films.includes(key + '.mp4')) return null;
    if (!films[key]) { const v = document.createElement('video'); v.muted = v.playsInline = true; v.preload = 'auto'; v.src = `films/${key}${media.films.includes(key + '-light.mp4') && (weak || slow() || innerHeight * devicePixelRatio < 640) ? '-light' : ''}.mp4`; v.leg = leg; v.onerror = () => { v.failed = true; }; box.append(v); films[key] = v; } return films[key]; };
  // a film sets off only when the browser expects to get to the end without a pause
  const ready = (v) => v && !v.failed && (v.readyState === 4 || (v.readyState === 3 && v.buffered.length && v.buffered.end(v.buffered.length - 1) > v.duration - .2));
  // two films each way are enough to keep: the others give their memory and their decoder back
  const tidy = () => { for (const [k, v] of Object.entries(films)) if (v !== G.going?.v && (v.leg < G.at - 1 || v.leg > G.at + 2)) { v.removeAttribute('src'); v.load(); v.remove(); delete films[k]; } };
  // pictures lie under the films. So a picture is put in place first, and only then the film above it is taken away; and a film only comes on when its first frame is there
  const opening = box.nextElementSibling;
  let idleFrame = 0, slowFrames = 0;
  const resetOpening = () => { box.classList.remove('depart'); opening?.finish?.(); };
  let turnNo = 0; const only = (el) => { for (const e of box.querySelectorAll(':scope > img, :scope > video')) e.classList.toggle('on', e === el); };
  const rest = (i, how) => {
    if (i !== 1) resetOpening();
    G.leaving = false; strength = 0; drift = ''; G.going = null; G.pending = null; G.at = i; G.since = performance.now(); const no = ++turnNo; box.classList.toggle('soft', how === 'soft'); for (const v of Object.values(films)) if (!v.paused) v.pause();
    if (!i) { G.picture = null; document.documentElement.classList.remove('gliding'); setTimeout(() => { if (no === turnNo) only(null); }, how === 'soft' ? 0 : 520); G.place(); return; }
    const p = fetchStill(i); G.pending = p; const reveal = () => {
      if (no !== turnNo || !p.naturalWidth) return;
      G.picture = p; G.pending = null; document.documentElement.classList.add('gliding'); if (how === 'soft') return only(p); p.classList.add('on'); box.classList.add('melt'); requestAnimationFrame(() => requestAnimationFrame(() => { if (no === turnNo) only(p); })); };
    // unpacked first, shown then: unpacking a large picture in the very frame in which it appears makes the page stand still for a moment
    const show = () => unpack(p).then(reveal); p.onload = show; if (p.complete && p.naturalWidth) show(); G.place();
  };
  /** The window has another shape: the picture of this stop in that shape. */
  G.turned = () => { if (G.at && !G.going) fetchStill(G.at); };
  /** Lays every picture and film over the window. The first screen shows its picture enlarged, so that the letters stand clear of the words. The first film begins in exactly that enlargement and lets go of it
   *  on the way, by the camera's own clock and while the letters grow anyway: they never get smaller, and nothing jumps. */
  G.place = () => { const c = cover(), s = start();
    if (s) { s.x -= s.w * (margin - 1) / 2; s.y -= s.h * (margin - 1) / 2; s.w *= margin; s.h *= margin; } c.x -= G.aside * innerWidth; const g = G.going?.leg === 1 && s ? ease(clamp(clock(G.time / G.going.secs) / .6)) : 1, r = g < 1 ? { x: s.x + (c.x - s.x) * g, y: s.y + (c.y - s.y) * g, w: s.w * (c.w / s.w) ** g, h: s.h * (c.h / s.h) ** g } : c;
    if (G.going?.leg === 1 && !G.going.back && G.time < 2.4 && opening?.camera) {
      const z = 1 + (opening.camera() - 1) * (1 - ease(clamp((G.time - .88) / 1.52)));
      r.x = innerWidth + (r.x - innerWidth) * z;
      r.y = innerHeight * .44 + (r.y - innerHeight * .44) * z;
      r.w *= z; r.h *= z;
    }
    Object.assign(box.style, { width: c.w + 'px', height: c.h + 'px', transform: `translate(${r.x}px, ${r.y}px) scale(${r.w / c.w}, ${r.h / c.h}) ${drift}` }); };
  let drift = '', phase = 0, strength = 0;
  // Keep the film, its still and the hit areas on one transform. Ease back
  // to the centre before playing the next film, even after a long pause.
  G.hover = (dt, pause, still) => {
    if (pause && !still && !G.leaving) return;
    strength = still || G.going || !G.at ? 0 : clamp(strength + (G.leaving ? -dt / .2 : dt / 1.1));
    if (!strength && !drift) return;
    phase += dt;
    const wave = (a, b) => .65 * Math.sin(phase * a) + .35 * Math.sin(phase * b);
    const k = ease(strength);
    drift = k ? `translate(${50 + .20 * k * wave(.81, 1.17)}%, ${50 + .23 * k * wave(.54, .93)}%) rotate(${.09 * k * wave(.67, 1.09)}deg) translate(-50%, -50%)` : '';
    G.place();
  };
  G.time = 0; G.aside = 0;                                                                         // aside: how far it has moved over for an open page, in window widths
  /** Fetches what the visitor is likely to need next: the way on at once, the way back a little later. */
  G.ahead = (moving) => { if (performance.now() - G.since < 450) return; const n = fetchStill(Math.min(last, G.at + 1)); if (n && n.warm !== n.src && n.complete && n.naturalWidth) { n.warm = n.src; unpack(n).then(() => { for (const s of stills) s.classList.toggle('armed', s === n); }); } if (!moving) return; tidy(); const next = G.at < last ? film(G.at + 1, false) : null; for (const v of Object.values(films)) v.classList.toggle('armed', v === next && v.readyState >= 2); if (G.at && performance.now() - G.since > 1200) film(G.at, true); };
  const home = (d) => !G.at && d > 0 && d < 1.5 && !document.documentElement.matches('.calm, .flow') && (innerWidth > 600 || innerWidth >= 16 * parseFloat(getComputedStyle(document.body).fontSize));
  const leave = (want, near, d = want - G.at, far = Math.abs(d)) => far <= (home(d) ? (G.moving ? .035 : .08) : G.moving ? .12 : .5) ? G.at : home(d) ? 1 : far > 1.5 || !G.moving ? near : clamp(G.at + Math.sign(d), 0, last);
  /** Where the visitor is going, by where the page is now: from rest what sets off, on the way the end of this ride, or another stop when the page has clearly gone back or past the end. */
  G.goal = (want) => { const near = clamp(Math.round(want), 0, last), g = G.going; if (!g) return leave(want, near); const to = g.back ? g.leg - 1 : g.leg; return (g.back ? want > G.far + .1 || want < to - .6 : want < G.far - .1 || want > to + .6) ? near : to; };
  /** One moment. want: where the page has been scrolled to, as a number between two stops. Returns where the camera is, the same way.
   *  A small scroll is enough to set off. On arrival the page itself is moved to the stop (settle), which nobody sees, because the words stand still. */
  G.step = (want, moving) => {
    const near = clamp(Math.round(want), 0, last), d = want - G.at; G.moving = moving;
    // If the opening itself is already updating at under 24 fps, prefer
    // the decoded still to six seconds of visibly uneven video.
    if (!G.at && !G.going && d === 0) {
      const stamp = performance.now(), gap = stamp - idleFrame;
      if (idleFrame && gap < 400 && !document.hidden) slowFrames = clamp(slowFrames + (gap > 42 ? 1 : -1), 0, 6);
      idleFrame = stamp;
    }
    const threshold = moving ? .035 : .08;
    const leavingHome = !G.going && home(d);
    const first = leavingHome && d > threshold;
    if (!G.at && !G.going && !first && d !== G.lastDrag) {
      G.lastDrag = d;
      opening?.follow?.(leavingHome ? d / threshold : 0);
    }
    if (!G.going) {
      const go = leave(want, near); G.leaving = go !== G.at;
      if (G.leaving && moving && strength && Math.abs(d) <= 1.5) return G.at;
      if (go === G.at) { if (!G.at && !d && G.waits != null) resetOpening(); G.waits = null; return G.at; }
      if (first) { box.classList.add('depart'); opening?.begin?.(); }
      else if (G.at === 1) resetOpening();
      const back = go < G.at, leg = Math.max(G.at, go), v = moving && !(first && slowFrames >= 3) && Math.abs(go - G.at) === 1 ? film(leg, back) : null;
      if (v && !v.failed) { if (ready(v)) {
        // Let the still carry the first part of the move. Avoid starting
        // video decode and promoting the camera layer on the same frame.
        if (first && opening?.camera) {
          G.waits ??= performance.now();
          if (performance.now() - G.waits < 210) return G.at;
        }
        G.waits = null; G.far = want; run(v, leg, back, 0); return G.at; } G.waits ??= performance.now(); if (performance.now() - G.waits < (first ? 140 : 180)) return G.at; }
      G.waits = null; rest(go, 'soft'); if (moving || (first && d < .5)) settle(go); return go;
    }
    const { v, leg, back, secs } = G.going, to = back ? leg - 1 : leg; if (!moving) { rest(near, 'soft'); return G.at; }
    if (leg === 1 && !back && G.far > .035 && G.far < .12 && want < .012 && box.classList.contains('depart')) {
      rest(0, 'soft'); settle(0); return 0;
    }
    const t = v.currentTime, now = performance.now();
    // it has run dry: half a second of standing still, and the picture of the stop comes in its place
    G.dry = t === G.was && !v.ended ? (G.dry ?? 0) + Math.min(50, now - (G.saw ?? now)) : 0; G.was = t; G.saw = now; const goal = G.goal(want), show = (how = 'soft') => { rest(goal, how); if (want !== goal) settle(goal); return goal; }; if (v.failed || G.dry > 500) return show();
    G.time = back ? secs - t : t; if (leg === 1) G.place(); G.far = back ? Math.min(G.far, want) : Math.max(G.far, want);
    // a change of mind on the way. Back to where the ride began: the other film goes on from the same place, if it finds that place in time. Anywhere else, or too late: the picture comes at once
    if (goal === to) G.turn = null; else {
      const o = goal === (back ? leg : leg - 1) ? film(leg, !back) : null, turn = G.turn ??= { since: now };
      if (!o || o.failed || now - turn.since > 600) return show();
      if (!turn.asked && o.readyState >= 1) { turn.asked = true; o.currentTime = clamp(secs - t, 0, secs - .05); o.addEventListener('seeked', () => { turn.found = true; }, { once: true }); }
      if (turn.found) { v.pause(); G.far = want; run(o, leg, !back, o.currentTime); return leg - 1 + clamp(G.time / secs); }
    }
    if (v.ended || t > secs - .03) return show(goal === to ? '' : 'soft');
    return leg - 1 + clamp(G.time / secs);
  };
  function run(v, leg, back, t) { const secs = v.duration || legs[leg - 1].secs; if (!t && v.currentTime) { try { v.currentTime = 0; } catch { /* it is at its start already */ } } G.going = { v, leg, back, secs }; G.turn = null; G.dry = 0; G.was = -1; G.time = back ? secs - t : t; box.classList.remove('soft', 'melt'); G.place(); const no = ++turnNo, come = () => { if (no !== turnNo) return; v.classList.add('on'); document.documentElement.classList.add('gliding'); setTimeout(() => { if (no === turnNo) only(v); }, 200); }; v.requestVideoFrameCallback ? v.requestVideoFrameCallback(come) : v.addEventListener('playing', come, { once: true }); v.play().catch(() => { v.failed = true; }); }
  /** Whether the way on can start at once: the sea on the first screen waits for that, so that two films never compete for the line. */
  G.primed = () => { const v = G.at < last && films['to-' + legs[G.at].id]; return !!v && (v.failed || ready(v)); };
  /** Enough of the ride: the stop it was going to, now. */
  G.skip = () => { if (!G.going) return; const { leg, back } = G.going, to = back ? leg - 1 : leg; rest(to, 'soft'); settle(to); };
  /** Straight to a stop, without a film. */
  G.jump = (i) => rest(clamp(i, 0, last), 'soft');
  /** After a crash of the browser's graphics a film can turn the page black: from then on, pictures only. */
  G.drop = () => { for (const v of Object.values(films)) { v.failed = true; v.remove(); } if (G.going) rest(G.at, 'soft'); };
  return G;
}
