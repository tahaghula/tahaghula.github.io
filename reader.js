// An opened piece of work: words on one side, the thing itself on the other, doing what the words say.
import { clamp } from '../engine/gl.js'; import { pose, FOV, STOPS } from './poses.js'; import { figures, rules, judge } from './figures.js';
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; }, fmt = (n) => Math.round(n).toLocaleString('en-GB');
export function reader(S, { $, $$ }) {
  const dialog = $('#reader'), slot = $('.slot', dialog), pen = $('.items'), itemEl = {}, base = document.title; $$('.item', pen).forEach((e) => (itemEl[e.id] = e)); let back = null, pressed = null, went = 0, chain = 0, hang = null, tag = null, order = null;
  document.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="#"]'); if (a && !dialog.contains(a)) {
    if (a.closest('.signs') && (S.open || S.G.going || S.G.leaving || !a.closest('.on'))) { e.preventDefault(); return; }
    pressed = a;
  } }, true);
  const hasStop = (id) => id in STOPS;
  const R = {
    /** The camera while something is open: its own place if it has one, otherwise beside its piece of road. */
    pose(tall) { const id = S.open; if (!id || !S.A) return null; const wide = innerWidth, high = innerHeight, off = tall ? [0, .30] : [-(dialog.offsetWidth || wide * .56) / 2 / high, .02]; if (hasStop(id)) { const p = pose(id, S.data.length, tall), k = tall ? 1 : 1.16, up = id === 'activity-recognition' ? 5 : id === 'assistant' || tall ? 0 : 2; return { light: p.light, eye: p.eye.map((v, i) => p.at[i] + (v - p.at[i]) * k + (i === 1 ? up : 0)), at: p.at, off, fov: tall ? .98 : FOV }; } const i = S.byId[id].i, a = S.A.along((i + .5) * 12, 26), b = S.A.along((i + 1.2) * 12, 0); return { eye: [a[0] - 6, 9, a[2]], at: [b[0], 1.5, b[2]], off, fov: tall ? .98 : FOV }; },
    show(id, part) { if (S.open === id) return; const fresh = !S.open; if (!fresh) R.hide(true); else back = pressed?.isConnected ? pressed : document.activeElement; S.open = id; S.root.classList.add('open'); const a = itemEl[id]; slot.replaceChildren(a); dialog.setAttribute('aria-labelledby', id + '-t'); if (!dialog.open) dialog.showModal(); slot.scrollTop = 0; hang = hanging(a, S.byId[id], S); figures(a, S); tries(a, id); const heading = (part && $('h3', part)) || $('h2', a);
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      if (part) slot.scrollTop = heading.getBoundingClientRect().top - slot.getBoundingClientRect().top - 80;
      document.title = S.byId[id].title + ', Taha Ghula'; S.dirty = 60; },
    hide(swap) { if (!S.open) return; hang?.stop(); hang = null; order?.end?.(); order = null; pen.append(itemEl[S.open]); S.open = null; S.dirty = 60; if (swap) return; if (dialog.open) dialog.close(); S.root.classList.remove('open'); document.title = base; const origin = back; pressed = null;
      // The paper is hidden for the first frame after the modal is dismissed.
      const until = performance.now() + 500;
      requestAnimationFrame(function restore() {
        if (S.open || !origin?.isConnected || document.activeElement !== document.body) return;
        if (getComputedStyle(origin).visibility === 'hidden' && performance.now() < until) requestAnimationFrame(restore);
        else origin.focus({ preventScroll: true });
      }); },
    route() { let id = location.hash.slice(1);
      try { id = decodeURIComponent(id); } catch { R.hide(); return; }
      // Old Everything links used a stop name even for projects without a stop.
      if (id === 'at-rest') { R.hide(); document.getElementById('end')?.scrollIntoView({ behavior: 'instant' }); return; }
      if (id.startsWith('at-') && !document.getElementById(id)) id = id.slice(3);
      // an address of an older version (a renamed part of an article) opens the piece it begins with
      if (id && !document.getElementById(id)) id = Object.keys(S.byId).filter((k) => id.startsWith(k + '-')).sort((a, b) => b.length - a.length)[0] ?? id;
      const part = document.getElementById(id);
      if (part?.matches('.item section.part')) R.show(part.closest('.item').id, part);
      else if (Object.hasOwn(S.byId, id)) R.show(id); else { R.hide(); if (id.startsWith('at-')) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' }); } },
    close() { if (went > 0 && !chain) history.back(); else { history.replaceState(null, '', location.pathname + location.search); R.hide(); } chain = 0; }, scene() { order?.scene?.(); }, frame(dt) { hang?.frame(dt); order?.frame?.(dt); },
  };
  // A cold fragment navigation can reset focus after the dialog has opened.
  addEventListener('pageshow', () => requestAnimationFrame(() => {
    if (dialog.open && document.activeElement === document.body) $('h2', slot)?.focus({ preventScroll: true });
  }));
  addEventListener('hashchange', () => { went++; R.route(); }); $('.close').onclick = R.close; dialog.addEventListener('cancel', (e) => { e.preventDefault(); R.close(); });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) { if (e.detail < 2) R.close(); return; } const a = e.target.closest('a[href^="#"]'); if (!a) return; const h = a.getAttribute('href').slice(1); if (h === 'taha-hq') { e.preventDefault(); history.replaceState(null, '', '#taha-hq'); R.hide(); $('#taha-hq').scrollIntoView({ behavior: 'instant' }); } else if (S.byId[h]) chain = 1; else { e.preventDefault(); const t = document.getElementById(h); t?.scrollIntoView({ behavior: S.calm ? 'instant' : 'smooth', block: t.classList.contains('note') ? 'center' : 'start' }); if (t?.classList.contains('note')) { t.classList.add('lit'); setTimeout(() => t.classList.remove('lit'), 1800); } } });

  // what each piece lets you do
  function tries(a, id) { const t = $('.try', a), say = t && $('.verdict', t); order = null; if (id === 'cited-cv') { const ci = $('[data-fig=cite]', a), show = (text) => { const l = text.split('\n').filter((x) => x.trim().startsWith('- ')).slice(0, 3).map((x) => { const m = x.match(/\{([^}]+)\}/); return [x.replace(/^\s*-\s*/, '').replace(/\{[^}]*\}/, '').trim() || 'An empty line', m ? 'Proof' : 'No proof', m ? '#0b3a66' : '#7c2413', m ? m[1].split(',')[0] : '']; }); if (!S.A) return; S.A.sign([...l, ...Array(3 - l.length).fill(['', '', '#0b3a66'])]); S.A.signs.forEach((s, i) => { const was = s.ok; s.ok = !l[i] || l[i][1] === 'Proof'; if (was && !s.ok) S.sound.clank(); }); S.dirty = 60; }; ci?.addEventListener('check', (e) => show(e.detail)); return; } if (!t) return;
    const pushes = $$('button', t);
    if (t.dataset.try === 'gate') {
      const box = $('input', t);
      let pending;
      const clear = () => {
        pending?.abort();
        pending = null;
        say.textContent = '';
        say.classList.remove('no');
        order?.end?.();
        order = null;
      };
      box.oninput = clear;
      const ask = async () => {
        clear();
        const cmd = box.value.trim();
        if (!cmd) { say.textContent = 'Please type a command first.'; return; }
        if (box.value.length > 4096) { say.textContent = 'This demo checks up to 4,096 characters. Shorten the command and try again.'; return; }
        const check = pending = new AbortController();
        const cancel = el('<button type="button" class="yes">Cancel</button>');
        cancel.onclick = () => { clear(); say.textContent = 'Check cancelled. Nothing ran.'; box.focus(); };
        say.append('Checking… ', cancel);
        order = { end: () => check.abort() };
        const timeout = setTimeout(() => check.abort(), 8000);
        let r;
        try {
          const decide = await Promise.race([rules(), new Promise((_, reject) => check.signal.onabort = reject)]);
          if (pending !== check) return;
          r = judge(decide, cmd);
        } catch {
          if (pending === check && S.open === id) say.textContent = 'Could not check this command. Try again.';
          return;
        } finally { clearTimeout(timeout); }
        const ok = r.verdict === 'allow'; const A = S.film ? null : S.A; say.innerHTML = '<b></b> <span></span>'; $('b', say).textContent = ok ? 'Safe. It goes through.' : 'Risky. It waits for you.'; $('span', say).textContent = r.reason.charAt(0).toUpperCase() + r.reason.slice(1).replace(/\.?$/, '.'); say.classList.toggle('no', !ok); S.sound.tick(ok); if (!ok) { const y = el('<button type="button" class="yes">Say yes and let it through</button>'); y.onclick = () => { if (order?.v) order.v.ok = true; y.replaceWith(' You said yes, so the barrier went up.'); }; say.append(' ', y); }
        if (A) { const v = A.send(ok); tag ??= $('.view').appendChild(el('<span class="cargo" aria-hidden="true"></span>')); tag.textContent = cmd.length > 34 ? cmd.slice(0, 33) + '…' : cmd; order = { v, frame() { const p = S.W?.project([...A.place(v).slice(0, 1), 5.6, A.place(v)[1]]); tag.hidden = !p || p[2] < 1 || p[0] > innerWidth - (S.tall ? 0 : dialog.offsetWidth); if (p) tag.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)`; }, scene() { tag.hidden = true; order = null; }, end() { v.ok = true; tag.hidden = true; } }; } };
      t.onsubmit = (e) => { e.preventDefault(); ask(); }; $$('.picks button', t).forEach((b) => (b.onclick = () => { box.value = b.textContent; ask(); })); clear(); }
    if (t.dataset.try === 'twice') { let sent = 0, key = true; const set = () => { const kept = sent ? (key ? 1 : sent) : 0; say.textContent = sent ? `You sent it ${sent === 1 ? 'once' : sent === 2 ? 'twice' : sent + ' times'}. The office has ${kept === 1 ? 'one report' : kept + ' reports'}${sent > 1 ? (key ? ', because the key was the same each time.' : ', and they’re all the same one.') : '.'}` : 'Nothing sent yet.'; if (S.A) S.A.report = { sent, key, lost: 0 }; S.dirty = 60; }; pushes.forEach((b) => (b.onclick = () => { if (b.dataset.do === 'send') { sent++; b.textContent = 'No signal. Send it again'; } else if (b.dataset.do === 'clear') { sent = 0; pushes[0].textContent = 'Send the report'; } else { key = !key; b.setAttribute('aria-pressed', key); b.textContent = key ? 'Key is on' : 'Key is off'; } set(); })); order = { end: () => { if (S.A) S.A.report = null; } }; }
    if (t.dataset.try === 'people') { const C = JSON.parse($('script', t).textContent), N = ['walking', 'going upstairs', 'going downstairs', 'sitting', 'standing', 'lying down']; pushes.forEach((b) => (b.onclick = () => { pushes.forEach((x) => x.setAttribute('aria-pressed', x === b)); const r = C[+b.dataset.row], all = r.reduce((x, y) => x + y), top = r.map((v, i) => [v, i]).filter(([, i]) => i !== +b.dataset.row).sort((x, y) => y[0] - x[0])[0]; say.innerHTML = '<b></b> <span></span>'; $('b', say).textContent = `Right ${fmt(r[+b.dataset.row] / all * 100)}% of the time.`; $('span', say).textContent = `${fmt(r[+b.dataset.row])} of ${fmt(all)} readings.${top[0] ? ` The most common mistake was ${N[top[1]]}, ${top[0]} times.` : ' It got every one of these right.'}`; S.A?.crowdAt(b.dataset.do, S.calm); S.dirty = 60; })); pushes[0].click(); order = { scene: () => {}, end: () => S.A?.crowdAt('walk') }; }
    if (t.dataset.try === 'fall') { const b = pushes[0], up = () => { if (S.A) { S.A.fall = 0; S.A.want = 0; } }; up(); say.textContent = ''; b.textContent = 'Start the attack'; let down = false; b.onclick = () => { down = !down; if (down) { if (S.A) S.A.want = 1; setTimeout(() => S.sound.clank(), 500); b.textContent = 'Put it back up'; say.textContent = 'They got past it in dozens of ways, so I took it down and started again.'; } else { up(); b.textContent = 'Start the attack'; say.textContent = ''; } S.dirty = 120; }; order = { scene: up, end: () => { if (S.A) S.A.want = 1; } }; }
    if (t.dataset.try === 'cable') { const F = $('[data-fig=forces]', a), put = (k, v) => ($(`[data-n=${k}]`, F).textContent = v), b = pushes[0]; let off = false, due = 0, last = ''; const read = () => { const B = S.B, on = S.A.fleet.filter((v) => { const x = S.A.place(v)[0]; return x > B.X[0] && x < B.X.at(-1); }).length, kN = B.roll.reduce((x, y) => x + y, 0), dip = -Math.min(...B.u.filter((_, i) => i % 2 === 0)) * 1000, up = Math.max(...B.stays.map((s) => (s.on ? s.T / s.own - 1 : 0))) * 100; put('load', `${fmt(kN / 9.81)} tonnes`); $('dt', F).textContent = `Weight of the ${on} vehicles on it now`; put('dip', `${dip.toFixed(1)} mm`); put('pull', `${up.toFixed(1)}%`); }; say.textContent = ''; b.textContent = 'Take it off';
      b.onclick = () => { if (!S.B || S.calm) { say.textContent = S.B ? 'Let the scene move first, then try again.' : 'This computer is showing photographs, so there’s no live cable to take off.'; return; } off = !off; off ? S.unhook() : S.rehook(); last = ''; say.textContent = ''; b.textContent = off ? 'Put it back' : 'Take it off'; S.dirty = 60; };
      order = { scene: () => { F.hidden = !S.B; if (S.B) read(); }, frame(dt) { if (!S.B) return; if ((due -= dt) < 0) { due = .4; F.hidden = false; read(); if (off) { const q = S.said(); if (q !== last) say.textContent = last = q; } } }, end() { if (off) S.rehook(); } }; order.scene(); }
    if (t.dataset.try === 'light') pushes.forEach((b) => (b.onclick = () => { say.textContent = b.dataset.say; const ok = b.dataset.say.startsWith('Yes'); S.sound.tick(ok); if (S.A) S.A.answer = { ok, t: 1 }; S.dirty = 60; })); }
  return R;
}

// The claim of a piece, hung from the evidence for it: a stiff plate on cables that can only pull. Unhook one and see. From plan v4, unchanged in its mechanics.
function hanging(a, d, S) {
  const $ = (s, r) => r.querySelector(s); if (!d.source.length) return null; $('.hang', a)?.remove(); const box = el(`<div class="hang"><div class="holds" role="group" aria-label="Evidence for this line. Press one to take it away."></div><svg aria-hidden="true"></svg><p class="claimed"></p><p class="tell" role="status">This line hangs from the evidence above it. Press one to take it away.</p></div>`), holds = $('.holds', box), plate = $('.claimed', box), svg = $('svg', box), say = $('.tell', box); plate.textContent = d.claim.replace(/(\w)'(\w)/g, '$1’$2'); const bs = d.source.map(([n, t]) => { const b = el('<button type="button" aria-pressed="true"><b></b><span></span></button>'); $('b', b).textContent = n; $('span', b).textContent = t; holds.append(b); return b; }); $('.head', a).after(box);
  const n = bs.length, on = bs.map(() => 1), T = bs.map(() => 0); let W, H, y0, x = 0, y = 0, th = 0, vx = 0, vy = 0, w = 0, anchors, L, awake = 6; const f = (i) => (n === 1 ? .5 : .5 + (.8 * i / (n - 1) - .4));
  function measure() { const r = box.getBoundingClientRect(); W = plate.offsetWidth; H = plate.offsetHeight; anchors = bs.map((b) => { const q = b.getBoundingClientRect(); return [q.left - r.left + q.width / 2, q.bottom - r.top + 2]; }); y0 = plate.offsetTop; L = anchors.map((c, i) => Math.hypot(plate.offsetLeft + W * f(i) - c[0], y0 - c[1]) * .9985); svg.setAttribute('viewBox', `0 0 ${r.width} ${r.height + 300}`); svg.style.height = r.height + 300 + 'px'; }
  const pt = (i) => { const lx = (f(i) - .5) * W, ly = -H / 2, c = Math.cos(th), s = Math.sin(th); return [plate.offsetLeft + W / 2 + x + lx * c - ly * s, y0 + H / 2 + y + lx * s + ly * c, lx * c - ly * s, lx * s + ly * c]; };
  function step(dt) { const I = (W * W + H * H) / 12, k = 5200, c = 34; let fx = 0, fy = 1500, mo = 0; for (let i = 0; i < n; i++) { T[i] = 0; if (!on[i]) continue; const [px, py, rx, ry] = pt(i), dx = anchors[i][0] - px, dy = anchors[i][1] - py, l = Math.hypot(dx, dy), nx = dx / l, ny = dy / l, vrel = (vx - w * ry) * nx + (vy + w * rx) * ny, t = Math.max(0, k * (l - L[i]) - c * vrel); if (l <= L[i]) continue; T[i] = t; fx += t * nx; fy += t * ny; mo += rx * t * ny - ry * t * nx; } vx += (fx - vx * .7) * dt; vy += (fy - vy * .7) * dt; w += (mo / I - w * 1.1) * dt; x += vx * dt; y += vy * dt; th += w * dt; }
  function paint() { plate.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${th.toFixed(5)}rad)`; svg.innerHTML = anchors.map((c, i) => { if (!on[i]) return `<path class="loose" d="M${c[0]} ${c[1]}q6 14 -2 30"/>`; const p = pt(i), hot = clamp(T[i] / 1500 * n / 2.2, 0, 1); return `<path style="stroke-width:${(2 + hot * 2.4).toFixed(1)}" d="M${c[0].toFixed(1)} ${c[1].toFixed(1)}L${p[0].toFixed(1)} ${p[1].toFixed(1)}"/><circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4.5"/>`; }).join(''); }
  const toggle = (i) => { on[i] = on[i] ? 0 : 1; bs[i].setAttribute('aria-pressed', !!on[i]); awake = 8; const left = on.filter(Boolean).length; S.sound[on[i] ? 'pluck' : 'clank'](1.1, .6); if (on[i] && left === 1 && y > innerHeight * .4) { x = 0; y = 30; th = 0; vx = vy = w = 0; } say.textContent = left === n ? 'Everything is back in place.' : left ? `That was “${d.source[i][0].toLowerCase()}”. The others have to hold it now.` : 'There’s no evidence left, so nothing is holding it up.'; if (S.calm) { x = y = th = vx = vy = w = 0; plate.classList.toggle('unsupported', !left); paint(); } }; bs.forEach((b, i) => (b.onclick = () => toggle(i)));
  measure(); paint();
  document.fonts.ready.then(() => { if (!box.isConnected) return; measure(); if (!S.calm) { y = -26; th = .02; } paint(); }); const again = () => { const k = plate.style.transform; plate.style.transform = ''; measure(); plate.style.transform = k; awake = 3; }; addEventListener('resize', again);
  return { frame(dt) { if (S.calm || awake <= 0 || !anchors) return; awake -= dt; for (let q = 0; q < 8; q++) step(Math.min(dt, .02) / 8); if (y > 1600) { y = 1600; vy = 0; } paint(); }, stop() { removeEventListener('resize', again); box.remove(); } };
}
