// The search on a long list: it narrows as you type, or by kind. onchange hears which pieces are left, or null for all of them.
export function finder(root, onchange = () => {}) {
  const form = root.querySelector('.find'); if (!form) return null; const box = form.querySelector('#q'), rows = [...root.querySelectorAll('[data-find]')], count = form.querySelector('.count'), kinds = [...form.querySelectorAll('.kinds button')]; let kind = '', part = ''; form.hidden = false;
  const filter = () => { const words = box.value.trim().toLowerCase().split(/\s+/).filter(Boolean), left = new Set(); for (const r of rows) { const ok = (!kind || r.dataset.kind === kind) && (!part || r.dataset.part.split(' ').includes(part)) && words.every((w) => r.dataset.find.includes(w)); r.hidden = !ok; if (ok) left.add(r.dataset.id); } const on = words.length || kind || part; count.textContent = on ? (left.size ? `${left.size} of ${rows.length}` : 'Nothing by that name. Try a kind, such as notes, or a year.') : ''; onchange(on ? left : null); };
  form.only = (p) => { part = p; kind = ''; box.value = ''; kinds.forEach((x) => x.setAttribute('aria-pressed', false)); filter(); }; box.oninput = filter; for (const b of kinds) b.onclick = () => { kind = b.dataset.kind; part = ''; kinds.forEach((x) => x.setAttribute('aria-pressed', x === b)); filter(); }; form.onsubmit = (e) => { e.preventDefault(); const r = rows.find((x) => !x.hidden); if (r && box.value) r.querySelector('a')?.click(); };
  addEventListener('keydown', (e) => { if (e.key === '/' && !document.querySelector('dialog[open]') && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); form.scrollIntoView({ behavior: 'instant', block: 'center' }); box.focus({ preventScroll: true }); } }); return form;
}
if (document.body.classList.contains('page')) {
  finder(document);
  // A cross-page Back may rebuild the list instead of restoring the old DOM.
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href*="#"]'), row = a?.closest('[data-id]');
    if (row && a.hash === '#' + row.dataset.id)
      history.replaceState({ ...history.state, project: row.dataset.id }, '');
  });
  addEventListener('pageshow', () => {
    const id = history.state?.project;
    if (!id) return;
    const a = [...document.querySelectorAll('[data-id] a')].find(link => link.hash === '#' + id);
    requestAnimationFrame(() => { if (document.activeElement === document.body) a?.focus(); });
  });
}
