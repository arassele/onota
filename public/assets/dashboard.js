'use strict';
// Dashboard: Überblick über alle Notizen (Zahlen, Notizbücher, Fälligkeiten, offene Aufgaben, zuletzt, Favoriten).
(() => {
  const $ = id => document.getElementById(id);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const store = { get: (k, d) => { try { const v = localStorage.getItem('onota.' + k); return v == null ? d : v; } catch { return d; } } };
  const ws = $('workspace'), box = $('dashboard'), btn = $('dash-open');
  let on = false, timer = 0, autoOpened = false;
  const ago = iso => { const d = new Date(iso), s = (Date.now() - d) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' h ago'; if (s < 604800) return Math.floor(s / 86400) + ' d ago'; return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
  const colorOf = id => { const b = books.find(x => x.id == id); return b ? OnotaColors.of(b) : 'gray'; };

  const goNote = async id => { hide(); await changeFilter('all'); await openNote(id); };
  const goBook = async id => { hide(); await changeFilter('book', id); };
  const goFilter = async (f, extra) => { hide(); await changeFilter(f); if (extra && window.setSearchFilters) { window.setSearchFilters(extra); await loadList(); } };

  function stat(label, value, sub, icon, fn, warn) {
    const b = mk('button', 'stat' + (warn ? ' warn' : '')); b.type = 'button'; b.dataset.icon = icon;
    b.append(mk('span', 'stat-n', String(value)), mk('span', 'stat-l', label)); if (sub) b.append(mk('span', 'stat-s', sub)); b.onclick = fn; return b;
  }
  function box2(title, icon, extra) { const s = mk('section', 'dbox' + (extra ? ' ' + extra : '')); const h = mk('h2'); h.dataset.icon = icon; h.append(document.createTextNode(title)); s.append(h); return s; }
  function noteRow(n) {
    const b = mk('button', 'drow'); b.type = 'button'; b.dataset.color = colorOf(n.notebook_id);
    const t = mk('span', 'drow-main'); t.append(mk('span', 'drow-title', n.title || 'Untitled'), mk('span', 'drow-prev', cleanPreview(n.preview) || 'Just getting started.'));
    const bk = books.find(x => x.id == n.notebook_id); b.append(mk('i', 'dot'), t, mk('span', 'drow-date', (bk ? bk.name + ' · ' : '') + ago(n.updated_at))); b.onclick = () => goNote(n.id); return b;
  }

  let pendingDraw = false;
  async function draw(force) {
    let d; try { d = await api('dashboard'); } catch (e) { toast(e.message); return; }
    if (!on) return;
    if (!force && box.contains(document.activeElement)) { pendingDraw = true; return; }
    pendingDraw = false;
    const fa = document.activeElement; let fk = null; const allBtns = [...box.querySelectorAll('button')], gi = allBtns.indexOf(fa); if (box.contains(fa)) { const fb = fa.closest('.dbox'); fk = { cls: ['due', 'todos', 'favs', 'recent', 'books'].find(k => fb && fb.classList.contains(k)), i: fb ? [...fb.querySelectorAll('button')].indexOf(fa) : -1 }; if (!fk.cls) fk = null; } if (!fk && gi >= 0) fk = { gi };
    const c = d.counts, frag = document.createDocumentFragment();
    const head = mk('header', 'dash-head'); { const t = mk('div', 'dash-title'); t.append(mk('h1', '', 'Dashboard'), mk('p', 'dash-date', new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))); head.append(t); }
    const acts = mk('div', 'dash-actions'); const nn = mk('button', 'primary', 'New note'); nn.type = 'button'; nn.dataset.icon = 'plus'; nn.onclick = () => { hide(); $('new-note').click(); }; const nl = mk('button', 'button', 'New list'); nl.type = 'button'; nl.dataset.icon = 'list-checks'; nl.onclick = () => window.createList(); acts.append(nl, nn); head.append(acts); frag.append(head);
    const sum = mk('p', 'dsum');
    const link = (text, fn) => { const x = mk('button', 'dsum-link', text); x.type = 'button'; x.onclick = fn; return x; };
    const n = (v, one, many) => v + ' ' + (Number(v) === 1 ? one : many);
    const parts = [link(n(c.notes, 'note', 'notes'), () => goFilter('all')), link(n(c.open_todos, 'open to-do', 'open to-dos'), () => goFilter('all', { todo: 'open' })), link(n(c.reminders, 'reminder', 'reminders') + (c.overdue ? ' · ' + c.overdue + ' overdue' : ''), () => goFilter('due')), link(n(c.favorites, 'favorite', 'favorites'), () => goFilter('favorite'))];
    if (c.overdue > 0) parts[2].classList.add('warn');
    parts.forEach((x, i) => { if (i) sum.append(mk('span', 'dsum-sep', '·')); sum.append(x); });
    frag.append(sum);
    const grid = mk('div', 'dgrid');
    // Fällig
    const hasDue = d.due.length > 0; const due = box2('Due soon', 'clock', 'c4 due');
    for (const r of d.due) {
      const row = mk('div', 'drow drem'); row.dataset.color = colorOf(r.notebook_id); const late = new Date(r.due_at) < new Date(); if (late) row.classList.add('late');
      const cb = mk('button', 'rem-check'); cb.type = 'button'; cb.dataset.icon = 'circle'; cb.setAttribute('aria-label', 'Mark as done: ' + r.title);
      cb.onclick = async () => { try { await api('reminder_done', { id: r.id, done: true }); refreshDue().catch(() => {}); draw(true); } catch (e) { toast(e.message); } };
      const main = mk('button', 'drow-main'); main.type = 'button'; main.append(mk('span', 'drow-title', r.title || 'Untitled'), mk('span', 'drow-prev', OnotaColors.dueShort(r.due_at))); main.onclick = () => goNote(r.id);
      row.append(cb, main); due.append(row);
    }
    if (d.due.length) { const all = mk('button', 'link-action', 'Open calendar'); all.type = 'button'; all.onclick = () => goFilter('due'); due.append(all); }
    // Offene Aufgaben
    const td = box2('Open to-dos', 'list-todo', 'c4 todos');
    if (!d.todos.length) td.append(mk('p', 'dnone', 'No open to-dos. Create one with “/” → To-do list.'));
    for (const t of d.todos) {
      const b = mk('button', 'drow'); b.type = 'button'; b.dataset.color = colorOf(t.notebook_id); const total = t.open + t.done;
      const main = mk('span', 'drow-main'); main.append(mk('span', 'drow-title', t.title || 'Untitled'));
      const bar = mk('span', 'prog'); const fill = mk('i'); fill.style.width = Math.round(100 * t.done / total) + '%'; bar.append(fill); main.append(bar);
      b.append(mk('i', 'dot'), main, mk('span', 'drow-date', t.done + '/' + total)); b.onclick = () => goNote(t.id); td.append(b);
    }
    // Favoriten
    const fv = box2('Favorites', 'star', 'c4 favs'); if (!d.favorites.length) fv.append(mk('p', 'dnone', 'Star a note to keep it close.')); d.favorites.forEach(n => fv.append(noteRow(n)));
    // Zuletzt bearbeitet
    const rc = box2('Pick up where you left off', 'history', 'c8 recent'); if (!d.recent.length) rc.append(mk('p', 'dnone', 'No notes yet.')); d.recent.forEach(n => rc.append(noteRow(n)));
    // Notizbücher (kompakte Liste)
    const nb = box2('Notebooks', 'notebook', 'c4 books');
    for (const b of d.notebooks) { const r = mk('button', 'drow nbrow'); r.type = 'button'; r.dataset.color = OnotaColors.of(b); const t = mk('span', 'drow-main'); t.append(mk('span', 'drow-title', b.name), mk('span', 'drow-prev', b.last_edit ? 'Edited ' + ago(b.last_edit) : 'Empty')); r.append(mk('i', 'dot'), t, mk('span', 'drow-date', b.note_count + (Number(b.note_count) === 1 ? ' note' : ' notes'))); r.onclick = () => goBook(b.id); nb.append(r); }
    const add = mk('button', 'link-action', '+ New notebook'); add.type = 'button'; add.onclick = () => { hide(); $('new-book').click(); }; nb.append(add);
    const lead = [hasDue && due, td, fv].filter(Boolean); lead.forEach(b => { b.classList.remove('c4'); b.classList.add(lead.length === 3 ? 'c4' : 'c6'); }); grid.append(...lead, rc, nb);
    // Mehr-Links: erscheinen nur, wenn das Feld Zeilen ausblenden musste
    const more = (b, fn) => { const m = mk('button', 'dmore'); m.type = 'button'; m.hidden = true; m.onclick = fn; b.append(m); };
    if (hasDue) more(due, () => goFilter('due')); more(td, () => goFilter('all', { todo: 'open' })); more(fv, () => goFilter('favorite')); more(rc, () => goFilter('all'));
    frag.append(grid); box.replaceChildren(frag);
    requestAnimationFrame(() => { fit(); if (fk && fk.gi !== undefined) { const bs = [...box.querySelectorAll('button')].filter(x => !x.hidden); (bs[Math.min(fk.gi, bs.length - 1)] || box).focus?.({ preventScroll: true }); } else if (fk) { const nb2 = box.querySelector('.dbox.' + fk.cls); const els = nb2 ? [...nb2.querySelectorAll('button')].filter(x => !x.hidden) : []; (els[Math.min(Math.max(fk.i, 0), els.length - 1)] || nb2 || box).focus?.({ preventScroll: true }); } });
  }

  // Passt die Zeilen in jedem Feld an die verfügbare Höhe an (kein Scrollen am Desktop).
  const fitMode = () => matchMedia('(min-width: 1100px) and (min-height: 600px)').matches;
  function fit() {
    if (!on) return; const tb = document.querySelector('.topbar'); if (tb) box.style.setProperty('--tb', Math.round(tb.getBoundingClientRect().height) + 'px');
    box.querySelectorAll('.dbox').forEach(b => { b.querySelectorAll('[data-fit-hidden]').forEach(r => { r.hidden = false; r.removeAttribute('data-fit-hidden'); }); const m = b.querySelector('.dmore'); if (m) m.hidden = true; });
    if (!fitMode()) return;
    box.querySelectorAll('.dbox').forEach(b => { if (b.classList.contains('books')) return; const rowsOnly = [...b.querySelectorAll('.drow')]; const m = b.querySelector('.dmore'); let hidden = 0;
      while (b.scrollHeight > b.clientHeight + 1 && rowsOnly.length > 1) { const r = rowsOnly.pop(); r.hidden = true; r.setAttribute('data-fit-hidden', ''); hidden++; if (m && m.hidden) { m.hidden = false; m.textContent = '+' + hidden + ' more'; } }
      if (m && hidden) m.textContent = '+' + hidden + ' more'; });
  }
  let fitT = 0; addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(fit, 120); });
  box.addEventListener('focusout', e => { if (pendingDraw && on && !box.contains(e.relatedTarget)) draw(); });
  function show() {
    if (on) return; on = true; ws.classList.add('dash'); box.hidden = false; btn.classList.add('active'); btn.setAttribute('aria-current', 'page');
    document.querySelectorAll('.sidebar .nav-item.active').forEach(e => { if (e !== btn) e.classList.remove('active'); });
    $('editor').hidden = true; $('editor-placeholder').hidden = false;
    const crumb = $('crumb-b'); if (crumb) crumb.textContent = 'Dashboard';
    draw(); clearInterval(timer); timer = setInterval(() => { if (on && !document.hidden && !box.contains(document.activeElement)) draw(); }, 60000);
  }
  function hide() { if (!on) return; on = false; ws.classList.remove('dash'); box.hidden = true; btn.classList.remove('active'); btn.removeAttribute('aria-current'); clearInterval(timer); }
  window.showDashboard = show; window.hideDashboard = hide;
  btn.addEventListener('click', guarded(async () => { if (on) return; if (!(await leave())) return; dirty = false; show(); }));
  // Jede andere Navigation beendet das Dashboard (vor dem eigentlichen Klick-Handler)
  document.addEventListener('click', e => { if (on && e.target.closest('[data-filter], #due-filter, #due-count, #saved-open, #books .nb-row .nav-item, #new-note, .dock [data-dock="new"], .dock [data-dock="all"], .dock [data-dock="favorite"]')) hide(); }, true);
  window.addEventListener('onota-books', () => { if (on) draw(); });
  window.addEventListener('onota-reminders', () => { if (on) draw(); });
  // Startseite: nach der Anmeldung Dashboard öffnen, wenn so eingestellt (nur Desktop)
  const tryStart = () => { if (autoOpened || ws.hidden || !books.length) return; autoOpened = true; if (store.get('start', 'all') === 'dashboard' && matchMedia('(min-width: 801px)').matches) show(); };
  new MutationObserver(() => setTimeout(tryStart, 300)).observe(ws, { attributes: true, attributeFilter: ['hidden'] }); setTimeout(tryStart, 600);
})();
