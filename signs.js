/** The matrix that lays a flat w by h picture on four corners: left top, right top, right bottom, left bottom. */
export function onto(w, h, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, D = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / D, i = (dx1 * sy - sx * dy1) / D;
  return [(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + i * x3) / h, (y3 - y0 + i * y3) / h, 0, i / h, 0, 0, 1, 0, x0, y0, 0, 1];
}
// Every board has an ordinary text link. Keep that single keyboard path and
// mirror its focus here, including when two boards lead to the same piece.
export function createSigns(box, places) {
  const groups = new Map();
  for (const [stop, boards] of Object.entries(places)) {
    const row = document.createElement('div');
    row.className = 'signs';
    const links = [];
    for (const { id, corners } of boards) {
      const text = document.querySelector(`[data-stop="${stop}"] .picks-list a[href="#${id}"]`);
      if (!text) continue;
      const a = document.createElement('a');
      a.href = '#' + id;
      a.tabIndex = -1;
      a.title = 'Open ' + text.querySelector('b').textContent;
      a.setAttribute('aria-label', a.title);
      if (id === 'beat-the-planner' || id === 'sold-twice') a.className = 'strip';
      text.addEventListener('focus', () => a.classList.add('lit'));
      text.addEventListener('blur', () => a.classList.remove('lit'));
      row.append(a);
      links.push({ a, corners, text });
    }
    box.append(row);
    groups.set(stop, { row, links });
  }
  let current;
  return {
    place({ w, h, x, y }) {
      for (const { links } of groups.values()) for (const { a, corners, text } of links) {
        const points = corners.map(([u, v]) => [u * w, v * h]);
        const [p, q, , r] = points, width = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1])), height = Math.round(Math.hypot(r[0] - p[0], r[1] - p[1]));
        const edge = text.getBoundingClientRect().right + 5;
        a.hidden = height < 24 || points.some(([u, v]) => x + u < edge || x + u > innerWidth || y + v < 0 || y + v > innerHeight);
        Object.assign(a.style, { width: width + 'px', height: height + 'px', transform: `matrix3d(${onto(width, height, points)})` });
      }
    },
    show(id) {
      const row = groups.get(id)?.row;
      if (row !== current) {
        current?.classList.remove('on');
        current = row;
        current?.classList.add('on');
      }
      return !!current?.querySelector('a:hover, a:focus, .lit');
    }
  };
}
