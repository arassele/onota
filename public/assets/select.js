'use strict';
// Notizliste: Mehrfachauswahl (Strg/Umschalt-Klick, Häkchen, langes Drücken), Aktionen für mehrere Notizen,
// Ziehen mit der Maus in ein Notizbuch, Entf/Rücktaste legt Notizen in den Papierkorb (mit Rückfrage bei vielen, Strg+Z macht es rückgängig).
(() => {
  const $ = id => document.getElementById(id);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const col = document.querySelector('.note-column'), list = $('note-list');
  if (!col || !list) return;
  const sel = new Set(); let anchor = 0, forced = false, undo = null;
  const cards = () => [...list.querySelectorAll('.note-card')];
  const idOf = c => Number(c && c.dataset.id) || 0;
  const noteOf = id => notes.find(n => n.id === id);
  const active = () => forced || sel.size > 0;
  const inTrash = () => filter === 'trash';
  const word = n => n + (n === 1 ? ' note' : ' notes');

  // ---------------------------------------------------------------- Leiste: oben Auswahl, darunter Aktionen mit Text
  const bar = mk('div', 'sel-bar'); bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Selected notes'); bar.hidden = true;
  const btn = (id, icon, label, cls) => { const b = mk('button', 'sel-btn' + (cls ? ' ' + cls : '')); b.type = 'button'; b.id = id; b.dataset.icon = icon; b.title = label; b.append(mk('span', 'sel-l', label)); return b; };
  const count = mk('span', 'sel-count'); count.setAttribute('role', 'status'); count.setAttribute('aria-live', 'polite');
  const bClose = btn('sel-close', 'x', 'Done'), bAll = btn('sel-all', 'check-check', 'Select all'),
    bMove = btn('sel-move', 'folder', 'Move'), bFav = btn('sel-fav', 'star', 'Favorite'), bExp = btn('sel-export', 'download', 'Export'), bTrash = btn('sel-trash', 'trash-2', 'Trash', 'danger'),
    bRestore = btn('sel-restore', 'rotate-ccw', 'Restore'), bPurge = btn('sel-purge', 'x', 'Delete forever', 'danger');
  bMove.setAttribute('aria-haspopup', 'menu');
  const top = mk('div', 'sel-top'); top.append(bClose, count, bAll);
  const acts = mk('div', 'sel-acts'); acts.append(bMove, bFav, bExp, bTrash, bRestore, bPurge);
  bar.append(top, acts); col.prepend(bar);
  const toolbarBtns = () => [...bar.querySelectorAll('.sel-btn')].filter(b => !b.hidden && !b.disabled);
  const rove = at => { const bs = toolbarBtns(); const t = at && bs.includes(at) ? at : (bs.find(b => !b.disabled) || bs[0]); bs.forEach(b => { b.tabIndex = b === t ? 0 : -1; }); };
  bar.addEventListener('keydown', e => { const bs = toolbarBtns(), i = bs.indexOf(document.activeElement); if (i < 0) return; let n = -1;
    if (e.key === 'ArrowRight') n = (i + 1) % bs.length; else if (e.key === 'ArrowLeft') n = (i - 1 + bs.length) % bs.length; else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = bs.length - 1;
    if (n >= 0) { e.preventDefault(); rove(bs[n]); bs[n].focus(); } });
  bar.addEventListener('focusin', e => { if (e.target.classList?.contains('sel-btn')) rove(e.target); });

  const selectBtn = mk('button', 'select-btn'); selectBtn.type = 'button'; selectBtn.id = 'select-btn'; selectBtn.dataset.icon = 'square-check-big';
  selectBtn.append(mk('span', 'sl', 'Select')); selectBtn.title = 'Select notes. Shortcuts: Ctrl+click or x on a note, Ctrl+A for all, Delete to trash, Ctrl+Z to undo';
  const row = document.querySelector('.list-toolrow'), meta = col.querySelector('.list-meta'), mq = matchMedia('(min-width: 801px)');
  const home = () => { const sortB = $('sort-btn'); if (mq.matches && row) { if (selectBtn.parentNode !== row) (sortB && sortB.parentNode === row ? row.insertBefore(selectBtn, sortB) : row.append(selectBtn)); } else if (meta && selectBtn.parentNode !== meta) { meta.insertBefore(selectBtn, $('sort-btn') || null); } };
  home(); mq.addEventListener('change', home); setTimeout(home, 400);

  // ---------------------------------------------------------------- Darstellung
  function paint() {
    const cs = cards(); const ids = new Set(notes.map(n => n.id));
    for (const id of [...sel]) if (!ids.has(id)) sel.delete(id);
    const act = active();
    for (const c of cs) {
      const id = idOf(c); let k = c.querySelector(':scope > .card-check');
      if (!k) { k = mk('span', 'card-check'); k.setAttribute('aria-hidden', 'true'); c.prepend(k); }
      const on = sel.has(id); c.classList.toggle('is-sel', on);
      if (act) c.setAttribute('aria-pressed', String(on)); else c.removeAttribute('aria-pressed');
    }
    if (act && bar.hidden) { const h = col.querySelector('.page-heading'); if (h) col.style.setProperty('--sel-h', Math.max(96, Math.round(h.getBoundingClientRect().height)) + 'px'); }
    col.classList.toggle('selecting', act); bar.hidden = !act;
    if (act) requestAnimationFrame(() => { const hd = col.querySelector('.page-heading'), tr = col.querySelector('.list-toolrow'); col.style.setProperty('--bar-h', bar.offsetHeight + 'px');
      if (hd) { const top = hd.getBoundingClientRect().top, bottom = (tr && tr.offsetHeight ? tr : hd).getBoundingClientRect().bottom; col.style.setProperty('--sel-gap', Math.max(0, bar.offsetHeight - (bottom - top)) + 'px'); } });
    count.textContent = sel.size ? sel.size + ' selected' : 'Pick notes · Shift-click for a range';
    const tr = inTrash(); bMove.hidden = bFav.hidden = bTrash.hidden = tr; bRestore.hidden = bPurge.hidden = !tr;
    for (const b of [bMove, bFav, bExp, bTrash, bRestore, bPurge]) b.disabled = sel.size === 0;
    bAll.querySelector('.sel-l').textContent = sel.size && sel.size === cs.length ? 'Select none' : 'Select all';
    const chosen = notes.filter(n => sel.has(n.id)); const allFav = chosen.length > 0 && chosen.every(n => Number(n.favorite)); bFav.classList.toggle('on', allFav); bFav.querySelector('.sel-l').textContent = allFav ? 'Unfavorite' : 'Favorite';
    selectBtn.setAttribute('aria-pressed', String(act)); rove(null);
  }
  new MutationObserver(paint).observe(list, { childList: true }); paint();
  addEventListener('onota-books', paint);

  function toggle(card, range) {
    const cs = cards(), id = idOf(card); if (!id) return;
    if (range && anchor) { const a = cs.findIndex(c => idOf(c) === anchor), b = cs.indexOf(card); if (a >= 0 && b >= 0) for (let j = Math.min(a, b); j <= Math.max(a, b); j++) sel.add(idOf(cs[j])); }
    else { if (sel.has(id)) sel.delete(id); else sel.add(id); anchor = id; }
    if (!sel.size && !forced) anchor = 0; paint();
  }
  function exit() { const had = anchor; sel.clear(); forced = false; anchor = 0; paint(); (list.querySelector(`.note-card[data-id="${had}"]`) || selectBtn).focus?.({ preventScroll: true }); }

  // Klicks: Strg/Umschalt oder im Auswahlmodus wählen aus statt zu öffnen
  list.addEventListener('click', e => {
    const card = e.target.closest('.note-card'); if (!card) return;
    if (card._lp) { card._lp = false; e.preventDefault(); e.stopPropagation(); return; }
    if (e.target.closest('.card-check')) { e.preventDefault(); e.stopPropagation(); toggle(card, e.shiftKey); return; }
    if (active() || e.ctrlKey || e.metaKey || e.shiftKey) { e.preventDefault(); e.stopPropagation(); toggle(card, e.shiftKey); }
  }, true);
  list.addEventListener('keydown', e => {
    const card = e.target.closest?.('.note-card'); if (!card) return;
    if (e.key === 'x' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); toggle(card, false); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); notes.forEach(n => sel.add(n.id)); paint(); }
  });
  // Langes Drücken (Touch, Stift) startet die Auswahl
  let lp = null, sx = 0, sy = 0;
  list.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; const card = e.target.closest('.note-card'); if (!card) return; sx = e.clientX; sy = e.clientY; clearTimeout(lp);
    lp = setTimeout(() => { card._lp = true; toggle(card, false); navigator.vibrate?.(15); }, 550); });
  list.addEventListener('pointermove', e => { if (lp && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) { clearTimeout(lp); lp = null; } });
  for (const ev of ['pointerup', 'pointercancel']) list.addEventListener(ev, () => { clearTimeout(lp); lp = null; });
  list.addEventListener('contextmenu', e => { if (e.target.closest('.note-card') && e.pointerType !== 'mouse' && matchMedia('(pointer: coarse)').matches) e.preventDefault(); });

  selectBtn.onclick = () => { if (active()) exit(); else { forced = true; paint(); } };
  bClose.onclick = exit;
  bAll.onclick = () => { if (sel.size && sel.size === cards().length) sel.clear(); else notes.forEach(n => sel.add(n.id)); paint(); };

  // ---------------------------------------------------------------- Aktionen
  async function guardOpen(ids) { if (selected && ids.includes(selected.id) && dirty) { if (!(await save())) throw Error('Please save or resolve your open note first.'); } }
  function closeEditorIfAmong(ids) { if (selected && ids.includes(selected.id)) { selected = null; dirty = false; $('editor').hidden = true; $('editor-placeholder').hidden = false; } }
  const bulk = (op, ids, extra) => api('notes_bulk', { op, ids, ...extra });
  async function refresh(focusIndex) {
    await loadBooks(); await loadList(); paint();
    const cs = cards(); const target = cs[Math.min(Math.max(focusIndex ?? 0, 0), cs.length - 1)];
    (target || (active() ? bar.querySelector('.sel-btn:not([hidden])') : null) || selectBtn).focus?.({ preventScroll: true });
  }
  const firstIndex = ids => { const i = cards().findIndex(c => ids.includes(idOf(c))); return i < 0 ? 0 : i; };
  // Rückgängig: Hinweis mit Knopf und Strg+Z, 15 Sekunden lang
  function offerUndo(message, run) {
    const mine = { run, until: Date.now() + 15000 }; undo = mine;
    toast(message + (matchMedia('(hover: hover) and (pointer: fine)').matches ? ' (Ctrl+Z)' : ''), { label: 'Undo', ms: 15000, run: async () => { if (undo === mine) undo = null; await run(); } });
  }
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || e.shiftKey || !undo || Date.now() > undo.until) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable="true"], [contenteditable=""], .oe-root') || document.querySelector('dialog[open]:not(#settings)')) return;
    e.preventDefault(); const u = undo; undo = null; $('toast').hidden = true; guarded(u.run)(e);
  });

  async function trash(ids) {
    ids = ids.filter(Boolean); if (!ids.length) return; await guardOpen(ids); const at = firstIndex(ids);
    const r = await bulk('trash', ids); closeEditorIfAmong(ids); sel.clear(); forced = false; anchor = 0; await refresh(at);
    offerUndo(word(r.done) + ' moved to trash.', async () => { await bulk('restore', ids); await refresh(at); toast(word(r.done) + ' restored.'); });
  }
  async function move(ids, target) {
    ids = ids.filter(Boolean); if (!ids.length) return; await guardOpen(ids); const at = firstIndex(ids);
    const prev = new Map(); for (const n of notes) if (ids.includes(n.id)) prev.set(n.id, n.notebook_id);
    const r = await bulk('move', ids, { notebook_id: target }); const reopen = selected && ids.includes(selected.id) ? selected.id : 0;
    sel.clear(); forced = false; anchor = 0; await refresh(at); if (reopen) await openNote(reopen, true);
    const name = books.find(b => b.id == target)?.name || 'notebook';
    offerUndo(word(r.done) + ' moved to ' + name + (r.skipped ? ' (' + r.skipped + ' skipped)' : '') + '.', async () => { const groups = {}; for (const [id, b] of prev) (groups[b] ||= []).push(id); for (const b of Object.keys(groups)) await bulk('move', groups[b], { notebook_id: Number(b) }); await refresh(at); toast('Move undone.'); });
  }
  window.onotaTrashNotes = trash; window.onotaMoveNotes = move;

  bTrash.onclick = guarded(() => trash([...sel]));
  bRestore.onclick = guarded(async () => { const ids = [...sel], at = firstIndex(ids); const r = await bulk('restore', ids); closeEditorIfAmong(ids); sel.clear(); forced = false; await refresh(at); toast(word(r.done) + ' restored.'); });
  bPurge.onclick = guarded(async () => { const ids = [...sel], at = firstIndex(ids); if (!(await uiConfirm('Delete ' + word(ids.length) + ' forever? This cannot be undone, attachments included.'))) return; for (const id of ids) await api('purge_note', { id }); closeEditorIfAmong(ids); sel.clear(); forced = false; await refresh(at); toast(word(ids.length) + ' deleted.'); });
  bFav.onclick = guarded(async () => { const ids = [...sel], all = notes.filter(n => sel.has(n.id)).every(n => Number(n.favorite)); await bulk(all ? 'unfavorite' : 'favorite', ids); await refresh(firstIndex(ids)); toast(all ? 'Removed from favorites.' : 'Added to favorites.'); });

  // Verschieben-Menü: mit Notizbuchfarbe, Anzahl und Häkchen beim gemeinsamen Notizbuch
  let pop = null; const closePop = () => { if (pop) { pop.remove(); pop = null; } };
  document.addEventListener('click', e => { if (pop && !pop.contains(e.target) && !bMove.contains(e.target)) closePop(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });
  bMove.onclick = () => { if (pop) return closePop(); pop = mk('div', 'menu pop move-menu'); pop.setAttribute('role', 'menu');
    const common = new Set(notes.filter(n => sel.has(n.id)).map(n => String(n.notebook_id))); const shared = common.size === 1 ? [...common][0] : null;
    for (const b of books.filter(x => x.role === 'owner')) { const x = mk('button'); x.type = 'button'; x.setAttribute('role', 'menuitem'); x.dataset.icon = 'notebook'; x.dataset.color = OnotaColors.of(b);
      x.append(mk('span', 'mv-name', b.name), mk('span', 'rm-n', String(shared === String(b.id) ? 'current' : (b.note_count ?? '')))); if (shared === String(b.id)) { x.classList.add('on'); x.setAttribute('aria-current', 'true'); }
      x.onclick = guarded(async () => { closePop(); if (shared === String(b.id)) return; await move([...sel], b.id); }); pop.append(x); }
    document.body.append(pop); const r = bMove.getBoundingClientRect(); pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + 'px'; pop.style.top = Math.min(r.bottom + 6, innerHeight - pop.offsetHeight - 8) + 'px'; OnotaMenu.enhance(pop, bMove, closePop); };

  // Export: eine Notiz als .md, mehrere als .zip (Ordner pro Notizbuch, mit Kopfzeilen für Obsidian)
  const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = crcT[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) {
    const enc = new TextEncoder(), parts = [], central = []; let off = 0; const d = new Date();
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const f of files) {
      const name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30)); lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(10, time, true); lh.setUint16(12, date, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
      parts.push(lh, name, data);
      const ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(12, time, true); ch.setUint16(14, date, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
      central.push(ch, name); off += 30 + name.length + data.length;
    }
    let cl = 0; for (const c of central) cl += c.byteLength !== undefined ? c.byteLength : c.length;
    const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cl, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...central, end], { type: 'application/zip' });
  }
  const safe = (t, fallback) => (String(t || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80)) || fallback;
  const md = n => '---\ntitle: ' + JSON.stringify(n.title || 'Untitled') + '\n' + (n.tags ? 'tags: [' + n.tags.split(',').map(t => JSON.stringify(t.trim())).filter(t => t !== '""').join(', ') + ']\n' : '') + 'notebook: ' + JSON.stringify(n.notebook) + '\ncreated: ' + n.created_at + '\nupdated: ' + n.updated_at + '\n---\n\n' + (n.content || '') + '\n';
  const save2 = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); };
  bExp.onclick = guarded(async () => {
    const ids = [...sel]; const r = await api('notes_export', { ids }); if (!r.notes.length) throw Error('Nothing to export.');
    if (r.notes.length === 1) { const n = r.notes[0]; save2(new Blob([md(n)], { type: 'text/markdown' }), safe(n.title, 'note') + '.md'); toast('Exported 1 note.'); return; }
    const used = new Set(); const files = r.notes.map(n => { const dir = safe(n.notebook, 'Notebook'); let base = dir + '/' + safe(n.title, 'Untitled'), name = base + '.md', k = 2; while (used.has(name.toLowerCase())) name = base + ' (' + k++ + ').md'; used.add(name.toLowerCase()); return { name, text: md(n) }; });
    save2(zip(files), 'onota-export-' + new Date().toISOString().slice(0, 10) + '.zip'); toast('Exported ' + word(files.length) + ' as a zip file.');
  });

  // ---------------------------------------------------------------- Tastatur: Entf / Rücktaste legt in den Papierkorb
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && active() && !document.querySelector('.menu.pop') && !document.querySelector('dialog[open]')) { exit(); return; }
    if ((e.key !== 'Delete' && e.key !== 'Backspace') || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.defaultPrevented) return;
    if (document.querySelector('dialog[open]') || document.querySelector('.menu.pop') || inTrash()) return;
    const t = e.target; if (t.closest?.('input, textarea, select, [contenteditable="true"], [contenteditable=""], .oe-root, #settings, .sel-bar, .dock')) return;
    let ids = [...sel];
    if (!ids.length) { const c = t.closest?.('.note-card'); const id = idOf(c); if (id) ids = [id]; else if (selected && !$('editor').hidden && (t === document.body || t.id === 'editor' || t.closest?.('#editor'))) ids = [selected.id]; }
    if (!ids.length) return; e.preventDefault();
    guarded(async () => { if (ids.length > 3 && !(await uiConfirm('Move ' + word(ids.length) + ' to the trash? ' + (matchMedia('(hover: hover) and (pointer: fine)').matches ? 'You can undo this with Ctrl+Z for a few seconds, or restore them from the trash.' : 'You can undo this right afterwards, or restore them from the trash.'), { confirmLabel: 'Move to trash', danger: true }))) return; await trash(ids); })(e);
  });

  // ---------------------------------------------------------------- Ziehen mit der Maus
  list.addEventListener('dragstart', e => {
    const card = e.target.closest?.('.note-card'); if (!card || !e.dataTransfer) return; const id = idOf(card);
    const ids = sel.has(id) && sel.size > 1 ? [...sel] : [id]; e.dataTransfer.setData('application/x-chang-notes', JSON.stringify(ids)); e.dataTransfer.setData('application/x-chang-note', String(id)); e.dataTransfer.effectAllowed = 'move';
    document.body.classList.add('dragging-notes'); if (ids.length > 1) { const g = mk('div', 'drag-ghost', ids.length + ' notes'); document.body.append(g); e.dataTransfer.setDragImage(g, 12, 12); setTimeout(() => g.remove(), 0); }
  }, true);
  document.addEventListener('dragend', () => { document.body.classList.remove('dragging-notes'); document.querySelectorAll('.drop-target').forEach(x => x.classList.remove('drop-target')); });
  const idsFrom = e => { try { const j = JSON.parse(e.dataTransfer.getData('application/x-chang-notes') || 'null'); if (Array.isArray(j)) return j.map(Number); } catch {} const one = Number(e.dataTransfer.getData('application/x-chang-note')); return one ? [one] : []; };
  window.changMoveNote = (e, b) => { e.preventDefault(); document.querySelectorAll('.drop-target').forEach(x => x.classList.remove('drop-target')); if (b.role !== 'owner') return toast('Notes can only be moved into your own notebooks.'); const ids = idsFrom(e); if (ids.length) guarded(() => move(ids, b.id))(e); };
  const isNoteDrag = e => [...(e.dataTransfer?.types || [])].includes('application/x-chang-note');
  document.addEventListener('dragenter', e => { if (!isNoteDrag(e)) return; const t = e.target.closest?.('#books .nav-item, .rail-menu button[data-id]'); if (t) t.classList.add('drop-target');
    if (e.target.closest?.('#rail-books') && !document.querySelector('.rail-menu')) setTimeout(() => { if (!document.querySelector('.rail-menu') && document.body.classList.contains('dragging-notes')) $('rail-books').click(); }, 250); }, true);
  document.addEventListener('dragleave', e => { const t = e.target.closest?.('#books .nav-item, .rail-menu button[data-id]'); if (t && !t.contains(e.relatedTarget)) t.classList.remove('drop-target'); }, true);
  document.addEventListener('dragover', e => { if (isNoteDrag(e) && e.target.closest?.('.rail-menu button[data-id]')) e.preventDefault(); }, true);
  document.addEventListener('drop', e => { const t = e.target.closest?.('.rail-menu button[data-id]'); if (!t || !isNoteDrag(e)) return; e.preventDefault(); const ids = idsFrom(e), id = Number(t.dataset.id), b = books.find(x => x.id == id); document.querySelector('.rail-menu')?.remove(); if (b && ids.length) window.changMoveNote(e, b); }, true);
})();
