'use strict';
// Gemeinsame Tastatur- und Fokus-Logik für Popup-Menüs (Sortierung, Notizbuch-Auswahl, Notizbuch-Optionen)
window.OnotaMenu = {
  enhance(pop, trigger, close) {
    const items = () => [...pop.querySelectorAll('[role^=menuitem], [role=option]')];
    items().forEach(i => { i.tabIndex = -1; });
    trigger.setAttribute('aria-haspopup', 'menu'); trigger.setAttribute('aria-expanded', 'true');
    pop.addEventListener('click', () => { pop._ret = true; }, true);
    const watch = new MutationObserver(() => { if (!pop.isConnected) { watch.disconnect(); trigger.setAttribute('aria-expanded', 'false'); if (pop._ret && trigger.isConnected) trigger.focus({ preventScroll: true }); } });
    watch.observe(document.body, { childList: true });
    pop.addEventListener('keydown', e => {
      const list = items(), i = list.indexOf(document.activeElement);
      const go = n => { e.preventDefault(); list[(n + list.length) % list.length]?.focus(); };
      const grid = pop.querySelector('.sw-grid'); const cols = grid ? Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(' ').length) : 1;
      if (grid && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); const j = i + (e.key === 'ArrowDown' ? cols : -cols); list[Math.min(Math.max(j, 0), list.length - 1)]?.focus(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') go(i < 0 ? -1 : i - 1);
      else if (e.key === 'Home') go(0); else if (e.key === 'End') go(-1);
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pop._ret = true; close(); }
      else if (e.key === 'Tab') { e.preventDefault(); pop._ret = true; close(); }
      else if (e.key.length === 1 && /\S/.test(e.key)) { const k = e.key.toLowerCase(), order = [...list.slice(i + 1), ...list.slice(0, i + 1)]; const hit = order.find(x => x.textContent.trim().toLowerCase().startsWith(k)); if (hit) { e.preventDefault(); hit.focus(); } }
    });
    (pop.querySelector('[aria-checked=true], [aria-selected=true], .on') || items()[0])?.focus({ preventScroll: true });
  }
};
// Notizbücher (Menü, Farbe, Löschen), Erinnerung "erledigt" im Editor, Versionsverlauf mit Vergleich, Startseite.
(() => {
  const $ = id => document.getElementById(id);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const store = { get: (k, d) => { try { const v = localStorage.getItem('onota.' + k); return v == null ? d : v; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('onota.' + k, v); } catch { /* gesperrt */ } } };

  // ---------------------------------------------------------------- Menü an einem Notizbuch
  let pop = null;
  const closePop = () => { if (pop) { pop.remove(); pop = null; } };
  document.addEventListener('click', e => { if (pop && !pop.contains(e.target)) closePop(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });
  addEventListener('resize', closePop);
  function place(el, anchor) {
    document.body.append(el); const r = anchor.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
    let left = r.left; if (left + w > innerWidth - 8) left = innerWidth - w - 8;
    let top = r.bottom + 6; if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 6);
    el.style.left = Math.max(8, left) + 'px'; el.style.top = top + 'px';
  }
  // Mobile: Notizbuch lange drücken (oder Rechtsklick) öffnet dieselben Optionen wie der Drei-Punkte-Knopf
  (() => {
    let timer = null, fired = false, sx = 0, sy = 0;
    const target = e => { const btn = e.target.closest('#books .nb-row .nav-item'); if (!btn) return null; const row = btn.closest('.nb-row'); const b = books[[...row.parentNode.children].indexOf(row)]; return b && b.role === 'owner' ? { b, btn } : null; };
    const open = t => window.notebookMenu(t.b, t.btn);
    document.addEventListener('pointerdown', e => { const t = e.pointerType === 'mouse' ? null : target(e); if (!t) return; fired = false; sx = e.clientX; sy = e.clientY; clearTimeout(timer); timer = setTimeout(() => { fired = true; open(t); }, 550); }, true);
    document.addEventListener('pointermove', e => { if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) { clearTimeout(timer); timer = null; } }, true);
    for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => { clearTimeout(timer); timer = null; }, true);
    document.addEventListener('click', e => { if (fired && target(e)) { fired = false; e.preventDefault(); e.stopPropagation(); } }, true);
    document.addEventListener('contextmenu', e => { const t = target(e); if (t) { e.preventDefault(); open(t); } }, true);
  })();
  window.notebookMenu = (b, anchor) => {
    closePop();
    pop = mk('div', 'menu pop'); pop.setAttribute('role', 'menu');
    // fn läuft erst nach diesem Klick, sonst schließt der Dokument-Klick das neue Fenster sofort wieder
    const item = (icon, label, fn, cls) => { const x = mk('button', cls || '', label); x.type = 'button'; x.setAttribute('role', 'menuitem'); x.dataset.icon = icon; x.onclick = () => { closePop(); setTimeout(fn, 0); }; pop.append(x); };
    item('pencil', 'Rename …', () => renameBook(b));
    item('palette', 'Change color …', () => colorBook(b, anchor));
    pop.append(mk('hr'));
    item('trash', 'Delete …', () => deleteBook(b), 'danger');
    place(pop, anchor); OnotaMenu.enhance(pop, anchor, closePop);
  };
  async function renameBook(b) {
    const name = await uiPrompt('Rename notebook', b.name); if (name == null || !name.trim() || name.trim() === b.name) return;
    try { await api('notebook_update', { id: b.id, name: name.trim() }); await refreshAll(); toast('Notebook renamed.'); } catch (e) { toast(e.message); }
  }
  function colorBook(b, anchor) {
    closePop();
    pop = mk('div', 'menu pop swatches'); pop.setAttribute('role', 'listbox'); pop.setAttribute('aria-label', 'Notebook color');
    pop.append(mk('div', 'menu-label', 'Color'));
    const grid = mk('div', 'sw-grid'); pop.append(grid);
    const cur = OnotaColors.of(b);
    for (const [key, label] of [['', 'Default (gray)'], ...OnotaColors.list]) {
      const s = mk('button', 'sw' + ((b.color || '') === key ? ' on' : '')); s.type = 'button'; s.title = label; s.setAttribute('aria-label', label); s.setAttribute('role', 'option'); s.setAttribute('aria-selected', String((b.color || '') === key));
      s.dataset.color = key || OnotaColors.of({ name: b.name }); if (!key) s.classList.add('auto');
      s.onclick = async () => { closePop(); try { await api('notebook_update', { id: b.id, color: key }); await refreshAll(); } catch (e) { toast(e.message); } };
      grid.append(s);
    }
    void cur; place(pop, anchor); OnotaMenu.enhance(pop, anchor, closePop); anchor.setAttribute('aria-haspopup', 'listbox');
  }
  async function deleteBook(b) {
    const others = books.filter(x => x.id !== b.id && x.role === 'owner');
    if (!others.length) { toast('You need at least one notebook.'); return; }
    const count = Number(b.note_count || 0);
    if (!count) { if (!(await uiConfirm('Delete the empty notebook “' + b.name + '”?', { confirmLabel: 'Delete', danger: true }))) return; return doDelete(b); }
    const root = featureDialog('Delete notebook');
    root.append(mk('p', '', '“' + b.name + '” contains ' + count + (count === 1 ? ' note.' : ' notes.') + ' Choose where they should go. Nothing is deleted.'));
    const label = mk('label', '', 'Move notes to'); const sel = mk('select'); sel.id = 'del-target';
    for (const o of others) { const op = mk('option', '', o.name); op.value = o.id; sel.append(op); }
    label.append(sel); root.append(label);
    const row = mk('div', 'dlg-actions'); const cancel = mk('button', 'button', 'Cancel'); cancel.type = 'button'; const ok = mk('button', 'primary danger-fill', 'Delete notebook'); ok.type = 'button';
    cancel.onclick = () => $('feature-dialog').close(); ok.onclick = () => { $('feature-dialog').close(); doDelete(b, Number(sel.value)); };
    row.append(cancel, ok); root.append(row);
  }
  async function doDelete(b, target) {
    try {
      if (selected && Number(selected.notebook_id) === Number(b.id)) { if (!(await leave())) return; }
      const r = await api('notebook_delete', { id: b.id, target: target || 0 });
      toast('Notebook deleted' + (r.moved ? ', ' + r.moved + ' notes moved.' : '.'));
      if (book === b.id) await changeFilter('all'); else await refreshAll();
    } catch (e) { toast(e.message); }
  }
  async function refreshAll() { await loadBooks(); await loadList(); window.dispatchEvent(new Event('onota-books')); }

  // "+" neben "Notebooks": Name und Farbe in einem Schritt
  const newBook = $('new-book');
  if (newBook) newBook.onclick = guarded(async () => {
    const name = await uiPrompt('What is the new notebook called?'); if (!name || !name.trim()) return;
    const r = await api('notebook', { name: name.trim() }); await loadBooks();
    const nb = books.find(b => b.id === r.id); const anchor = document.querySelector('#books .nb-row:last-child .nb-more'); if (nb && anchor) colorBook(nb, anchor);
    if (selected) $('edit-book').value = selected.notebook_id;
  });

  // ---------------------------------------------------------------- Farbe des aktuellen Notizbuchs am Auswahlfeld
  const bookSel = $('edit-book');
  const paintBookSel = () => { const b = books.find(x => String(x.id) === String(bookSel.value)); bookSel.dataset.color = b ? OnotaColors.of(b) : 'gray'; };
  bookSel.addEventListener('change', paintBookSel); addEventListener('onota-books', paintBookSel);

  // ---------------------------------------------------------------- Erinnerung erledigt (im Editor)
  const done = $('due-done');
  const syncDone = () => { if (!selected) return; const has = !!$('edit-due').value; done.disabled = !has; done.checked = has && !!Number(selected.due_done); document.querySelector('.note-extras')?.classList.toggle('is-done', done.checked); };
  $('edit-due').addEventListener('input', syncDone); $('edit-due').addEventListener('change', syncDone);
  // Beim Füllen des Editors aktualisieren (statt per Timer)
  { const fill = fillEditor; fillEditor = function () { const r = fill.apply(this, arguments); paintBookSel(); syncDone(); return r; }; }
  done.addEventListener('change', guarded(async () => {
    if (!selected) return; const want = done.checked;
    if (dirty && !(await save())) { done.checked = !want; return; }
    await api('reminder_done', { id: selected.id, done: want }); selected.due_done = want ? 1 : 0;
    toast(want ? 'Reminder marked as done.' : 'Reminder reopened.');
    refreshDue().catch(() => {}); await loadList(); window.dispatchEvent(new Event('onota-reminders'));
  }));

  // ---------------------------------------------------------------- Versionsverlauf mit Vergleich
  function lineDiff(a, b) {
    const A = a.split('\n'), B = b.split('\n'); if (A.length * B.length > 4e6) return null;
    const n = A.length, m = B.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n && j < m) { if (A[i] === B[j]) { out.push([' ', A[i]]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push(['-', A[i++]]); else out.push(['+', B[j++]]); }
    while (i < n) out.push(['-', A[i++]]); while (j < m) out.push(['+', B[j++]]);
    return out;
  }
  const clean = s => cleanPreview(s);
  $('history-open').onclick = guarded(async () => {
    if (!selected) return;
    const n = selected, root = featureDialog('Version history'); root.classList.add('history');
    root.append(mk('p', 'hint2', 'The last 50 saved versions. “Compare” shows what changed against the text in the editor. Restoring replaces text, tags, reminder and checklist; attachments stay as they are.'));
    const d = await api('history', undefined, { id: n.id });
    if (!d.versions.length) root.append(mk('p', '', 'No earlier version yet.'));
    for (const v of d.versions) {
      const row = mk('div', 'ver'); const head = mk('div', 'ver-head');
      const when = new Date(v.created_at);
      head.append(mk('b', '', when.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })), mk('span', 'muted', (v.editor ? v.editor + ' · ' : '') + v.chars + ' characters'));
      const body = mk('div', 'ver-body'); body.append(mk('span', 'ver-title', v.title || 'Untitled'), mk('span', 'ver-prev', clean(v.preview).slice(0, 140)));
      const act = mk('div', 'ver-actions'); const cmp = mk('button', 'button', 'Compare'); cmp.type = 'button'; const rs = mk('button', 'button', 'Restore'); rs.type = 'button'; rs.disabled = n.role === 'read';
      const diff = mk('pre', 'ver-diff'); diff.hidden = true;
      cmp.onclick = guarded(async () => {
        if (!diff.hidden) { diff.hidden = true; cmp.textContent = 'Compare'; return; }
        const full = await api('history_get', undefined, { id: n.id, version_id: v.id });
        const cur = $('edit-content').value, res = lineDiff(full.content, cur); diff.replaceChildren();
        if (full.content === cur) diff.append(mk('span', 'same', 'Identical to the current text.'));
        else if (!res) diff.append(document.createTextNode(full.content.slice(0, 4000)));
        else {
          // Gezeigt wird die Änderung von dieser Version zum aktuellen Text: + neu, − entfernt
          let shown = 0, skipped = 0;
          for (const [t, s] of res) { if (t === ' ') { skipped++; continue; } if (skipped) { diff.append(mk('span', 'gap', '… ' + skipped + ' unchanged line' + (skipped === 1 ? '' : 's') + ' …\n')); skipped = 0; } if (shown++ > 400) break; diff.append(mk('span', t === '+' ? 'add' : 'del', (t === '+' ? '+ ' : '− ') + (s || ' ') + '\n')); }
          if (skipped) diff.append(mk('span', 'gap', '… ' + skipped + ' unchanged line' + (skipped === 1 ? '' : 's') + ' …\n'));
        }
        diff.hidden = false; cmp.textContent = 'Hide';
      });
      rs.onclick = guarded(async () => {
        if (!(await uiConfirm('Restore this version? Unsaved input will be discarded.'))) return;
        await api('restore_version', { id: n.id, version_id: v.id, version: n.version }); $('feature-dialog').close(); await openNote(n.id, true); await loadList(); toast('Version restored.');
      });
      act.append(cmp, rs); row.append(head, body, act, diff); root.append(row);
    }
  });

  // Zähler "heute fällig" nach jeder Listenaktualisierung (z. B. nach dem Speichern) nachführen, höchstens alle 1,5 s
  { const orig = loadList; let last = 0; loadList = async function (...a) { const r = await orig.apply(this, a); if (Date.now() - last > 1500) { last = Date.now(); refreshDue().catch(() => {}); } return r; }; }

  // ---------------------------------------------------------------- Neue Liste (Aufgabenliste wie bei Google Keep)
  window.createList = guarded(async () => { window.hideDashboard?.(); await newNote(); setTimeout(() => window.startList?.(), 120); });
  $('new-list')?.addEventListener('click', () => window.createList());

  // ---------------------------------------------------------------- Startseite wählen
  const sc = $('sort-checked'); if (sc) { sc.checked = store.get('sortChecked', '1') !== '0'; sc.onchange = () => store.set('sortChecked', sc.checked ? '1' : '0'); }
  const start = $('start-page'); if (start) { start.value = store.get('start', 'all'); start.onchange = () => store.set('start', start.value); }
})();
// Beschriftung für Screenreader, wenn der Text mobil ausgeblendet ist (manche Knöpfe entstehen erst später)
(() => { const list = [['#dash-open', 'Dashboard'], ['#due-filter', 'Reminders'], ['.sidebar .nav-item.trash', 'Trash']]; let n = 0;
  const run = () => { let left = 0; for (const [sel, label] of list) { const b = document.querySelector(sel); if (!b) { left++; continue; } if (!b.getAttribute('aria-label')) { b.setAttribute('aria-label', label); b.title = label; } } if (left && ++n < 40) setTimeout(run, 250); };
  run(); })();

// Tools und Filters in eine gemeinsame Zeile
(() => { const tools = document.querySelector('.list-tools'), filters = document.querySelector('.search-filters'); if (!tools || !filters || tools.parentNode.classList.contains('list-toolrow')) return;
  const row = document.createElement('div'); row.className = 'list-toolrow'; tools.before(row); row.append(tools, filters);
  // Auf dem Desktop öffnet sich immer nur ein Bereich; ein Klick daneben schließt ihn
  for (const d of [tools, filters]) d.addEventListener('toggle', () => { if (d.open && matchMedia('(min-width: 801px)').matches) (d === tools ? filters : tools).open = false; });
  document.addEventListener('click', e => { if (!matchMedia('(min-width: 801px)').matches) return; for (const d of [tools, filters]) if (d.open && !d.contains(e.target) && !e.target.closest('.sort-menu, .oe-menu')) d.open = false; }); })();

// Leerer Editor: direkt eine Notiz anlegen
(() => { const b = document.getElementById('ph-new'); if (b) b.onclick = () => document.getElementById('new-note').click(); })();

// Kopfbereich der Liste (mobil): Suche mit Knöpfen für Filter und Werkzeuge in einer Zeile
(() => { const heading = document.querySelector('.page-heading'), search = heading && heading.querySelector('label.search'), tools = document.querySelector('.list-tools'), filters = document.querySelector('.search-filters');
  if (!search || !tools || !filters || document.querySelector('.list-bar')) return;
  const bar = document.createElement('div'); bar.className = 'list-bar'; heading.append(bar); bar.append(search);
  const mkBtn = (icon, label, det) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'lb-btn'; b.dataset.icon = icon; b.setAttribute('aria-label', label); b.title = label; b.setAttribute('aria-expanded', 'false');
    b.onclick = () => { det.open = !det.open; if (det.open) det.scrollIntoView({ block: 'nearest' }); };
    const sync = () => { b.classList.toggle('on', det.open || det.classList.contains('active')); b.setAttribute('aria-expanded', String(det.open)); };
    new MutationObserver(sync).observe(det, { attributes: true, attributeFilter: ['open', 'class'] }); det.addEventListener('toggle', sync); sync(); bar.append(b); return b; };
  mkBtn('sliders-horizontal', 'Filters', filters); mkBtn('ellipsis', 'Tools', tools); })();
// Tooltips für die Symbolknöpfe im Editorkopf (mobil ohne Text)
for (const [sel, label] of [['#back-to-list', 'Back to note list'], ['#favorite', 'Favorite'], ['.editor-top .upload-label', 'Attachment'], ['.editor-top .more-actions>summary', 'More']]) { const b = document.querySelector(sel); if (b) { b.title = label; if (!b.getAttribute('aria-label') && sel !== '.editor-top .upload-label') b.setAttribute('aria-label', label); } }

// Notiz teilen: Gerät, kopieren, herunterladen oder eine Kopie an eine Person auf diesem Onota senden
(() => { const btn = document.getElementById('share-note'); if (!btn) return;
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  btn.onclick = guarded(async () => { if (!selected) return; const n = selected, title = document.getElementById('edit-title').value.trim() || 'Untitled', text = document.getElementById('edit-content').value;
    document.querySelector('.more-actions')?.removeAttribute('open');
    const root = featureDialog('Share note'), row = (label, icon, fn) => { const b = mk('button', 'button', label); b.type = 'button'; b.dataset.icon = icon; b.onclick = guarded(fn); root.append(b); return b; };
    root.append(mk('p', 'small', '“' + title + '” – text only, attachments are not included.'));
    if (navigator.share) row('Share via device …', 'share-2', async () => { try { await navigator.share({ title, text: title + '\n\n' + text }); } catch (e) { if (e.name !== 'AbortError') throw e; } });
    row('Copy as text', 'copy', async () => { await navigator.clipboard.writeText(title + '\n\n' + text); toast('Copied.'); });
    row('Download as Markdown', 'file-down', async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['# ' + title + '\n\n' + text], { type: 'text/markdown' })); a.download = (title.replace(/[^\p{L}\p{N}_ -]+/gu, '').trim().slice(0, 60) || 'note') + '.md'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
    const form = mk('form', 'share-send'), h = mk('h3', '', 'Send a copy to another Onota user'), email = mk('input'), go = mk('button', 'primary', 'Send copy');
    email.type = 'email'; email.required = true; email.placeholder = 'Login email of the other person'; email.setAttribute('aria-label', 'Login email of the other person'); go.type = 'submit';
    form.append(h, email, go, mk('p', 'small', 'They get their own copy in their first notebook. Later changes are not synced.'));
    form.onsubmit = guarded(async e => { e.preventDefault(); go.disabled = true; try { await api('note_send', { id: n.id, email: email.value }); email.value = ''; toast('Copy sent.'); } finally { go.disabled = false; } });
    root.append(form); }); })();
// Beschriftungen als Tooltips für die Symbolleiste (eingeklappte Seitenleiste)
(() => { const side = document.querySelector('.sidebar'); if (!side) return;
  const run = () => { for (const b of side.querySelectorAll('.nav-item, #new-note, .nav-heading button')) { if (b.title) continue; const t = (b.getAttribute('aria-label') || b.textContent || '').replace(/\s+N$/, '').replace(/\d+$/, '').trim(); if (t) b.title = t; } };
  run(); new MutationObserver(run).observe(side, { childList: true, subtree: true }); })();
// Schmale Leiste: ein Notizbuch-Symbol; ein Klick öffnet die Auswahl
(() => { const nav = document.querySelector('.sidebar nav'), anchor = document.getElementById('due-filter'); if (!nav || !anchor || document.getElementById('rail-books')) return;
  const btn = document.createElement('button'); btn.type = 'button'; btn.id = 'rail-books'; btn.className = 'nav-item rail-books'; btn.dataset.icon = 'notebook'; btn.textContent = 'Notebooks'; btn.title = 'Notebooks'; btn.setAttribute('aria-haspopup', 'menu'); anchor.after(btn);
  let pop = null; const close = () => { if (pop) { pop.remove(); pop = null; } };
  const sync = () => btn.classList.toggle('active', !!document.querySelector('#books .nav-item.active')); new MutationObserver(sync).observe(document.getElementById('books'), { subtree: true, attributes: true, attributeFilter: ['class'], childList: true }); sync();
  document.addEventListener('click', e => { if (pop && !pop.contains(e.target) && !btn.contains(e.target)) close(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); }); addEventListener('resize', close);
  btn.onclick = () => { if (pop) return close();
    pop = document.createElement('div'); pop.className = 'menu pop rail-menu'; pop.setAttribute('role', 'menu');
    for (const b of books) { const x = document.createElement('button'); x.type = 'button'; x.setAttribute('role', 'menuitem'); x.dataset.icon = 'notebook'; x.dataset.color = OnotaColors.of(b); x.dataset.id = b.id; if (filter === 'book' && book === b.id) x.classList.add('on');
      const t = document.createElement('span'); t.textContent = b.name; const n = document.createElement('span'); n.className = 'rm-n'; n.textContent = b.note_count ?? ''; x.append(t, n);
      x.onclick = async () => { close(); window.hideDashboard?.(); try { await changeFilter('book', b.id); } catch (err) { toast(err.message); } }; pop.append(x); }
    document.body.append(pop); const r = btn.getBoundingClientRect(); pop.style.left = (r.right + 8) + 'px'; pop.style.top = Math.max(8, Math.min(r.top, innerHeight - pop.offsetHeight - 8)) + 'px'; OnotaMenu.enhance(pop, btn, close); }; })();

// "Last edited" ist ein Knopf: Auswahl der Sortierung (nutzt dasselbe Feld wie im Filter-Bereich)
(() => { const meta = document.querySelector('.list-meta'), old = meta && meta.querySelector(':scope > span[data-icon]'), sel = document.querySelector('.search-filters select[name=sort]'); if (!old || !sel) return;
  const OPTS = [['', 'Last edited', 'Favorites first, then last edited'], ['recent', 'Recently edited', 'Last edited, favorites not first'], ['created', 'Newest created', 'Newest first'], ['title', 'Title A–Z', 'Alphabetical'], ['due', 'Reminder date', 'Soonest first']];
  const btn = document.createElement('button'); btn.type = 'button'; btn.id = 'sort-btn'; btn.className = 'sort-btn'; btn.dataset.icon = 'arrow-down-wide-narrow'; btn.setAttribute('aria-haspopup', 'menu'); old.replaceWith(btn);
  // Desktop: "Last edited" steht auf einer Ebene mit Tools und Filters; mobil bleibt es in der Zeile mit der Anzahl
  const row = document.querySelector('.list-toolrow'), mq = matchMedia('(min-width: 801px)');
  const home = () => { if (row && mq.matches) { if (btn.parentNode !== row) row.append(btn); } else if (btn.parentNode !== meta) meta.append(btn); }; home(); mq.addEventListener('change', home);
  const label = () => { const o = OPTS.find(x => x[0] === sel.value) || OPTS[0]; btn.textContent = o[1]; btn.title = 'Sort: ' + o[2]; }; label();
  let pop = null; const close = () => { if (pop) { pop.remove(); pop = null; } };
  document.addEventListener('click', e => { if (pop && !pop.contains(e.target) && !btn.contains(e.target)) close(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); }); addEventListener('resize', close);
  sel.addEventListener('change', label);
  btn.onclick = () => { if (pop) return close(); pop = document.createElement('div'); pop.className = 'menu pop sort-menu'; pop.setAttribute('role', 'menu');
    for (const [v, name, hint] of OPTS) { const x = document.createElement('button'); x.type = 'button'; x.setAttribute('role', 'menuitemradio'); x.setAttribute('aria-checked', String(sel.value === v)); if (sel.value === v) x.classList.add('on');
      const t = document.createElement('span'); t.textContent = name; const h = document.createElement('span'); h.className = 'rm-n'; h.textContent = hint; x.append(t, h);
      x.onclick = () => { close(); sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true })); label(); }; pop.append(x); }
    document.body.append(pop); const r = btn.getBoundingClientRect(); pop.style.top = (r.bottom + 6) + 'px'; pop.style.left = Math.max(8, Math.min(r.right - pop.offsetWidth, innerWidth - pop.offsetWidth - 8)) + 'px'; OnotaMenu.enhance(pop, btn, close); }; })();

// Einstellungen als Seite statt als Fenster
(() => { const s = document.getElementById('settings'), side = document.querySelector('.sidebar'); if (!s) return;
  s.showModal = function () { if (!this.open) this.show(); };
  const place = () => { s.style.setProperty('--side-w', matchMedia('(min-width: 801px)').matches && side ? Math.round(side.getBoundingClientRect().width) + 'px' : '0px'); };
  let pushed = false;
  const onOpen = () => { if (!s.open) { if (pushed && location.hash === '#settings') { pushed = false; history.back(); } return; } place(); if (!pushed && location.hash !== '#settings') { try { history.pushState({ settings: 1 }, '', '#settings'); pushed = true; } catch {} } s.scrollTop = 0; };
  new MutationObserver(onOpen).observe(s, { attributes: true, attributeFilter: ['open'] });
  addEventListener('popstate', () => { if (s.open && location.hash !== '#settings') { pushed = false; s.close(); } });
  addEventListener('resize', () => { if (s.open) place(); });
  document.addEventListener('click', e => { if (s.open && e.target.closest('.sidebar button, .sidebar a, .dock button:not([data-dock=settings]), #top-new, .topbar #side-toggle') && !e.target.closest('#settings-button, #profile-open')) s.close(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && s.open && !document.querySelector('dialog[open]:not(#settings)') && !document.querySelector('.menu.pop') && !e.defaultPrevented) s.close(); });
  if (location.hash === '#settings') history.replaceState(null, '', location.pathname + location.search); })();

// Einstellungsseite: Name für Screenreader, Fokus zurück an den Auslöser, Markierung des Profil-Knopfs
(() => { const s = document.getElementById('settings'); if (!s) return;
  const h = s.querySelector('.dialog-heading h2'); if (h) { h.id = h.id || 'settings-title'; s.setAttribute('aria-labelledby', h.id); }
  const show = s.showModal; let opener = null;
  s.showModal = function () { if (!this.open) { opener = document.activeElement; if (!opener || opener === document.body || !opener.offsetParent) { const u = document.getElementById('user-btn'); opener = u && u.offsetParent ? u : document.querySelector('.dock [data-dock=settings]'); } } show.call(this); };
  const profile = document.getElementById('settings-button');
  const mainPane = document.querySelector('.main');
  new MutationObserver(() => { if (mainPane) mainPane.inert = s.open; if (profile) { if (s.open) profile.setAttribute('aria-current', 'page'); else profile.removeAttribute('aria-current'); }
    if (!s.open && opener && opener.isConnected && opener !== document.body) { const o = opener; opener = null; setTimeout(() => o.focus({ preventScroll: true }), 30); } }).observe(s, { attributes: true, attributeFilter: ['open'] }); })();

// Fokus beim Wechsel zwischen Liste und Notiz (mobil immer, am Desktop bei Tastaturbedienung)
(() => { const ws = document.getElementById('workspace'), ed = document.getElementById('editor'); if (!ws || !ed) return;
  ed.tabIndex = -1; const mq = matchMedia('(max-width: 800px)'); let kb = false, last = ws.classList.contains('editing');
  document.addEventListener('click', e => { if (e.target.closest('.note-card')) kb = e.detail === 0; }, true);
  new MutationObserver(() => { const now = ws.classList.contains('editing'); if (now === last) return; last = now;
    if (now && (mq.matches || kb)) setTimeout(() => (kb ? document.getElementById('edit-title') : ed).focus({ preventScroll: true }), 80);
    else if (!now && mq.matches) setTimeout(() => (document.querySelector('.note-card.selected') || document.getElementById('note-list')).focus({ preventScroll: true }), 80); }).observe(ws, { attributes: true, attributeFilter: ['class'] }); })();

// Notizliste: ein Tab-Stopp, Pfeiltasten wandern durch die Karten
(() => { const list = document.getElementById('note-list'); if (!list) return;
  const cards = () => [...list.querySelectorAll('.note-card')];
  const rove = (to) => { const c = cards(); const t = to || list.querySelector('.note-card.selected') || c[0]; c.forEach(x => { x.tabIndex = x === t ? 0 : -1; }); return t; };
  new MutationObserver(() => rove(list.contains(document.activeElement) ? document.activeElement : null)).observe(list, { childList: true }); rove();
  list.addEventListener('focusin', e => { const c = e.target.closest('.note-card'); if (c) rove(c); });
  list.addEventListener('keydown', e => { const c = cards(), i = c.indexOf(document.activeElement); if (i < 0) return; let n = -1;
    if (e.key === 'ArrowDown') n = Math.min(c.length - 1, i + 1); else if (e.key === 'ArrowUp') n = Math.max(0, i - 1); else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = c.length - 1;
    if (n >= 0) { e.preventDefault(); rove(c[n]); c[n].focus(); } }); })();

// Schmale Leiste: das Notizbuch-Symbol übernimmt die Farbe des aktiven Notizbuchs
(() => { const btn = document.getElementById('rail-books'), books = document.getElementById('books'); if (!btn || !books) return;
  const sync = () => { const a = books.querySelector('.nav-item.active'); const c = a && a.closest('.nb-row') && a.closest('.nb-row').dataset.color; if (c) btn.dataset.color = c; else delete btn.dataset.color; };
  new MutationObserver(sync).observe(books, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true }); sync(); })();
