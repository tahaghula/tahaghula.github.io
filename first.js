// The first screen's picture. The page is measured, and the picture is laid so that its four letters stand in the space that the words, the bar and the buttons leave free.
// tools/build.mjs writes room() and lay() into the page as well, so that the picture is in its place before any other script has arrived. So neither may use anything from outside.
/** The free part of the window: left, right, top and feet, as shares of it. */
export function room(tall) {
  const w = innerWidth, h = innerHeight, all = (s) => [...document.querySelectorAll(s)], words = all('.first .label h1, .first .label p').filter((e) => e.getClientRects().length).map((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }), bar = document.querySelector('.bar').getBoundingClientRect().bottom, list = all('.dock summary')[0]?.getBoundingClientRect().bottom || 108;
  if (!words.length) return tall ? [.05, .95, .14, .35] : [.40, .93, .20, .74];
  if (tall) { const from = Math.max(bar, list < h / 2 ? list : 0) + 14, top = Math.min(...words.map((r) => r.top)), to = Math.min(top - 16 - (top - from) * .1, h * .38); return [.05, .95, from / h, Math.max(from + 60, to) / h]; }
  return [Math.min(.5, Math.max(.36, Math.max(...words.filter((r) => r.top < h * .74).map((r) => r.right)) / w + .03)), .93, Math.max(.17, (bar + 40) / h), .74];
}
/** word: where the letters are in the view, and part: how much of the view the picture shows, both as slopes from the camera. Returns the letters' place in the window. */
export function lay(img, tall, [L, R, T, B], word, part) {
  const w = innerWidth, h = innerHeight, [x0, x1, y0, y1] = word, [l, r, t, b] = part[tall ? 'tall' : 'wide'], k = Math.max(Math.min((R - L) * w / (x1 - x0), (B - T) * h / (y1 - y0)), w / (r - l), h / (t - b)), inside = (v, low) => Math.min(0, Math.max(low, v));
  const x = inside((tall ? (L + R) / 2 * w - (x0 + x1) / 2 * k : R * w - x1 * k) + l * k, w - (r - l) * k), y = inside((T + B) / 2 * h + (y0 + y1) / 2 * k - t * k, h - (t - b) * k);
  Object.assign(img.style, { left: x + 'px', top: y + 'px', width: (r - l) * k + 'px', height: (t - b) * k + 'px' }); return [x + (x0 - l) * k, y + (t - y1) * k, x + (x1 - l) * k, y + (t - y0) * k];
}
/** Puts the picture, and on wide windows the shore in front of it, into its box: the sharp ones where the screen has more dots than the ordinary ones. */
export function load(box, tall) {
  const shape = tall ? 'tall' : 'wide'; if (box.dataset.shape === shape) return; box.dataset.shape = shape; const x = !tall && innerHeight * devicePixelRatio > 1300 ? '-2x' : '', i = new Image(), r = new Image(); i.alt = r.alt = ''; i.fetchPriority = 'high'; i.onerror = () => { i.onerror = null; i.src = 'pictures/first-' + shape + '.jpg'; }; i.src = 'pictures/first-' + shape + x + '.avif'; r.className = 'rocks'; if (!tall) r.src = 'pictures/rocks' + x + '.webp'; box.replaceChildren(i, ...(tall ? [] : [r]));
}
/** The sea in the picture, moving: a film of its lowest 618 rows of 1546, whose first moment is the picture itself, so that it can fade in unseen. Wide windows only. go: whether it may run now. */
export function swell(box, go) {
  const i = box.firstChild; let v = box.querySelector('video'); if (!v) { if (!go || box.dataset.shape !== 'wide' || !i?.complete || !i.naturalWidth || navigator.connection?.saveData) return; v = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.className = 'swell'; v.src = 'pictures/first-sea.mp4'; v.onplaying = () => v.classList.add('on'); v.onerror = () => { v.hidden = true; }; i.after(v); beside(box); }
  if (v.hidden || (go === !!v.going && (go || v.paused))) return; v.going = go; if (go) v.play().catch(() => {}); else v.pause();
}
/** Lays the film exactly over its part of the picture. */
export function beside(box) { const i = box.firstChild, v = box.querySelector('video'); if (!v) return; const h = parseFloat(i.style.height), part = 618 / 1546; Object.assign(v.style, { left: i.style.left, width: i.style.width, top: parseFloat(i.style.top) + h * (1 - part) + 'px', height: h * part + 'px' }); }
/** How much of the photographer's view the pictures show: left, right, top, bottom. */
export const PART = { wide: [-.150, .0625, .080, -.056], tall: [-.086, .0905, .100, -.262] };

/** Available with the opening picture, even before the tour module arrives.
 * The film starts almost stationary. Carry the same camera move across the cut. */
export function departure(box) {
  const root = document.documentElement;
  if (!root.classList.contains('js') || !box.firstElementChild) return;
  let move, following = false, frame;
  // Share one easing clock with the film. Scaling the already painted layer
  // here avoids rasterising it at the final zoom on the first gesture.
  function paint() {
    box.camera();
    if (move.playState === 'running') frame = requestAnimationFrame(paint);
  }
  box.begin = () => {
    if (following) { following = false; move.play(); paint(); return; }
    if (move || !box.animate || matchMedia('(prefers-reduced-motion: reduce)').matches ||
        navigator.connection?.saveData || window.visit?.calm || root.dataset.at !== 'hero') return;
    try { if (sessionStorage.still === '1') return; } catch {}
    move = box.animate([{}, {}],
      { duration: 2800, easing: 'cubic-bezier(.27,.65,.36,.95)', fill: 'forwards' });
    frame = requestAnimationFrame(paint);
    if (!window.visit) {
      const link = document.createElement('link');
      Object.assign(link, { rel: 'preload', as: 'image', type: 'image/avif', href: 'pictures/at-internship' + (innerWidth / innerHeight < .8 ? '-tall' : '') + '.avif' });
      document.head.append(link);
    }
  };
  // A finger can slide the picture a little and put it back without committing.
  box.follow = fraction => {
    if (!fraction) { if (following) box.finish(); return; }
    if (!move) box.begin();
    if (!move) return;
    if (!following) { cancelAnimationFrame(frame); move.pause(); following = true; }
    move.currentTime = fraction * 235; paint();
  };
  box.finish = () => {
    cancelAnimationFrame(frame);
    move?.cancel(); move = null; following = false;
    box.style.removeProperty('transform');
  };
  // Reading the animation clock avoids forcing a new layout on each frame.
  // The film can request a frame before paint runs. Update the still at
  // that instant too, so both layers use the same zoom even on a late frame.
  box.camera = () => {
    if (!move) return 1;
    const zoom = 1 + .082 * (move.effect.getComputedTiming().progress || 0);
    box.style.transform = 'scale(' + zoom + ')';
    return zoom;
  };
  function earlyClick(e) {
    if (window.visit || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (!e.target.closest('.first [href="#at-internship"], .trip .on')) return;
    box.begin();
    if (e.target.closest('.trip .on')) document.getElementById('at-internship')?.scrollIntoView({behavior:'instant'});
  }
  function earlyScroll() {
    if (!window.visit && scrollY > innerHeight * .16 && scrollY < innerHeight * 2.7) box.begin();
    if (!window.visit && scrollY === 0) box.finish();
  }
  addEventListener('click', earlyClick);
  addEventListener('scroll', earlyScroll, { passive: true });
  box.ready = () => { removeEventListener('click', earlyClick); removeEventListener('scroll', earlyScroll); };
}
