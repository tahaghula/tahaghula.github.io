// One gesture, one stop. The stops are places on a film, so half a scroll means nothing here: the first clear movement of a wheel, a trackpad, a finger or a key goes to the next stop, and what follows of the same movement is ignored.
// claim(way, element): what this movement is going to do, decided where it begins (way: 1 is on, -1 is back), or null where it isn't the tour's to take (the long list, an open article, very large text): there the page scrolls as always.
// That answer waits in one place, next, until the movement is clear. Every newer input empties it or puts its own there, and only the movement that put it there carries it out.
// room(way): how many pixels of the long list are left that way, or Infinity outside it.
const CLEAR = 20, FINGER = 28;
export function createSteps({ claim, room }) {
  const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;
  // a movement that began inside the list ends at its edge, and a new one leaves it
  const edge = (e, dir, size) => { const left = room(dir); if (left < size) { e.preventDefault(); if (left > 0) scrollBy({ top: dir * left, behavior: 'instant' }); } };
  let next = null; const act = (go) => { if (next !== go) return; next = null; go?.(); };
  for (const e of ['click', 'keydown', 'touchstart', 'touchend', 'touchcancel']) addEventListener(e, (e) => { if (e.repeat || e.isTrusted === false) return; next = null; }, { capture: true, passive: true });      // not a key held down, nor a click by the page itself
  // A flick goes on for a second or two after the hand has left. Single events lie, so the middle one of the last three counts: peak is its strongest moment, ebb the weakest since.
  let last = -1e9, began = 0, way = 0, events = 0, recent = [], peak = 0, ebb = 0, sum = 0, against = 0, go = null;
  // A new movement begins after a pause, or when one that was dying away clearly picks up again. A trackpad sends something every few milliseconds, so a short pause ends its flick; the notches of a wheel lie further apart.
  const middle = (a) => { const s = a.sort((x, y) => x - y); return s[(s.length - 1) >> 1]; };
  const fresh = (now, m) =>
    now - last > (events > 2 && (last - began) / (events - 1) < 40 ? 160 : 250) || (now - began > 150 && ebb < peak / 3 && m > 30 && m > ebb * 3);
  addEventListener('wheel', (e) => {
    if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY) || zoomed() || e.target.closest?.('dialog')) return;
    const now = e.timeStamp, size = Math.abs(e.deltaY) * (e.deltaMode ? 40 : 1), dir = Math.sign(e.deltaY);
    // a flick often ends with a tiny movement the other way: only a clear one turns round
    against = dir === way || now - last > 250 ? 0 : against + size;
    if (against && against < CLEAR) { last = now; if (go) e.preventDefault(); return; }
    let m = middle([...recent, size]); if (dir !== way || fresh(now, m)) { began = now; way = dir; events = 0; recent = []; peak = ebb = m = size; sum = against; against = 0; go = next = claim(dir, e.target); }
    last = now; events++;
    recent = [...recent, size].slice(-2); if (m > peak) peak = ebb = m; else ebb = Math.min(ebb, m);
    if (!go) return edge(e, dir, size);
    e.preventDefault(); sum += size;
    if (sum >= CLEAR) act(go);
  }, { passive: false });
  let touch = null;
  addEventListener('touchstart', (e) => { const t = e.touches[0]; touch = e.touches.length > 1 || zoomed() ? null : { x: t.clientX, y: t.clientY }; }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (!touch || e.touches.length > 1 || e.target.closest?.('dialog')) { touch = null; return; }
    const dy = touch.y - e.touches[0].clientY, dx = touch.x - e.touches[0].clientX;
    // decided at the first movement: later a browser no longer lets go of its own scrolling
    if (!touch.way) { if (!dx && !dy) return; touch.way = Math.sign(dy) || 1; touch.go = next = Math.abs(dy) > Math.abs(dx) ? claim(touch.way, e.target) : null; }
    if (!touch.go) return;
    if (e.cancelable) e.preventDefault();
    if (dy * touch.way >= FINGER) act(touch.go);
  }, { passive: false });
  const KEYS = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': 1 };
  addEventListener('keydown', (e) => {
    const dir = e.key === ' ' && e.shiftKey ? -1 : KEYS[e.key];
    if (!dir || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('input, textarea, select, dialog, details, [tabindex="0"]' + (e.key === ' ' ? ', a, button' : ''))) return;
    const go = claim(dir, e.target); if (!go) return edge(e, dir, e.key.startsWith('Arrow') ? 40 : innerHeight);
    e.preventDefault(); if (!e.repeat) go();
  });
}
