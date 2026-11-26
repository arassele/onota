'use strict';
// Erinnerungen: Monatskalender mit Fälligkeiten, Liste nach Zeit, "erledigt" abhaken.
(() => {
  const $ = id => document.getElementById(id);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const sameDay = (a, b) => iso(a) === iso(b);
  const MONTH = d => d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const LONG = d => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const TIME = d => (d.getHours() === 0 && d.getMinutes() === 0) ? '' : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  let month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
  let pick = null, showDone = false, rows = [], token = 0;

  async function toggleDone(r, want) {
    try {
      await api('reminder_done', { id: r.id, done: want }); r.due_done = want ? 1 : 0;
      if (selected && Number(selected.id) === Number(r.id)) selected.due_done = r.due_done;
      refreshDue().catch(() => {}); draw();
    } catch (e) { toast(e.message); }
  }
  function row(r) {
    const d = new Date(r.due_at), done = !!Number(r.due_done), late = !done && d < new Date();
    const el = mk('div', 'rem-row' + (done ? ' done' : '') + (late ? ' late' : '')); const bk = books.find(b => b.id == r.notebook_id); el.dataset.color = bk ? OnotaColors.of(bk) : 'gray';
    const cb = mk('button', 'rem-check'); cb.type = 'button'; cb.dataset.icon = done ? 'circle-check' : 'circle'; cb.setAttribute('role', 'checkbox'); cb.setAttribute('aria-checked', String(done)); cb.setAttribute('aria-label', (done ? 'Reopen: ' : 'Mark as done: ') + r.title);
    cb.onclick = () => toggleDone(r, !done);
    const main = mk('button', 'rem-main'); main.type = 'button'; main.append(mk('span', 'rem-title', r.title || 'Untitled'), mk('span', 'rem-when', OnotaColors.dueShort(r.due_at) + (bk ? ' · ' + bk.name : '')));
    main.onclick = () => openNote(r.id);
    el.append(cb, main); return el;
  }
  function section(title, list, cls) {
    if (!list.length) return null; const s = mk('div', 'rem-sec' + (cls ? ' ' + cls : '')); s.append(mk('h3', '', title + ' · ' + list.length)); list.forEach(r => s.append(row(r))); return s;
  }
  function calendar() {
    const cal = mk('div', 'cal'); const head = mk('div', 'cal-head');
    const prev = mk('button', 'icon-btn', ''); prev.type = 'button'; prev.dataset.icon = 'chevron-left'; prev.setAttribute('aria-label', 'Previous month');
    const next = mk('button', 'icon-btn', ''); next.type = 'button'; next.dataset.icon = 'chevron-right'; next.setAttribute('aria-label', 'Next month');
    const today = mk('button', 'cal-today', 'Today'); today.type = 'button';
    prev.onclick = () => { month = new Date(month.getFullYear(), month.getMonth() - 1, 1); draw(); };
    next.onclick = () => { month = new Date(month.getFullYear(), month.getMonth() + 1, 1); draw(); };
    today.onclick = () => { const n = new Date(); month = new Date(n.getFullYear(), n.getMonth(), 1); pick = pick && sameDay(pick, n) ? null : n; draw(); };
    head.append(prev, mk('strong', 'cal-title', MONTH(month)), next, today); cal.append(head);
    const grid = mk('div', 'cal-grid'); grid.setAttribute('role', 'grid');
    for (const w of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) grid.append(mk('span', 'cal-wd', w));
    const first = new Date(month), offset = (first.getDay() + 6) % 7, start = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
    const by = {}; for (const r of rows) { const k = iso(new Date(r.due_at)); (by[k] = by[k] || []).push(r); }
    const now = new Date();
    for (let i = 0; i < 42; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), list = by[iso(d)] || [], open = list.filter(r => !Number(r.due_done));
      const b = mk('button', 'cal-day' + (d.getMonth() !== month.getMonth() ? ' out' : '') + (sameDay(d, now) ? ' today' : '') + (pick && sameDay(d, pick) ? ' on' : '') + (open.some(r => new Date(r.due_at) < now) ? ' late' : ''));
      b.type = 'button'; b.setAttribute('role', 'gridcell'); b.setAttribute('aria-label', LONG(d) + (open.length ? ', ' + open.length + ' reminder' + (open.length === 1 ? '' : 's') : ''));
      b.append(mk('span', 'n', String(d.getDate())));
      const dots = mk('span', 'dots'); open.slice(0, 3).forEach(r => { const dot = mk('i'); const bk = books.find(x => x.id == r.notebook_id); dot.dataset.color = bk ? OnotaColors.of(bk) : 'gray'; dots.append(dot); }); if (!open.length && list.length) dots.append(mk('i', 'ok')); b.append(dots);
      b.onclick = () => { pick = pick && sameDay(pick, d) ? null : d; if (d.getMonth() !== month.getMonth()) month = new Date(d.getFullYear(), d.getMonth(), 1); draw(); };
      grid.append(b);
    }
    cal.append(grid); return cal;
  }
  function draw() {
    const box = $('note-list'); box.replaceChildren(); box.classList.add('rem-view');
    const open = rows.filter(r => !Number(r.due_done)), doneRows = rows.filter(r => Number(r.due_done));
    $('note-count').textContent = open.length + (open.length === 1 ? ' open reminder' : ' open reminders'); $('empty').hidden = true; $('empty-trash').hidden = true;
    const wrap = mk('div', 'rem'); wrap.append(calendar());
    const list = mk('div', 'rem-list');
    const t0 = OnotaColors.dayStart(new Date()), t1 = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + 1), t7 = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + 8);
    if (pick) {
      const day = rows.filter(r => sameDay(new Date(r.due_at), pick));
      const head = mk('div', 'rem-day'); head.append(mk('h3', '', LONG(pick)), (() => { const c = mk('button', 'link-action', 'Show all'); c.type = 'button'; c.onclick = () => { pick = null; draw(); }; return c; })());
      list.append(head); if (!day.length) list.append(mk('p', 'rem-none', 'No reminders on this day.')); day.forEach(r => list.append(row(r)));
    } else if (!rows.length) {
      list.append(mk('p', 'rem-none', 'No reminders yet. Open a note and set one with the “Reminder” button at the bottom.'));
    } else {
      const late = open.filter(r => new Date(r.due_at) < t0), today = open.filter(r => { const d = new Date(r.due_at); return d >= t0 && d < t1; }), week = open.filter(r => { const d = new Date(r.due_at); return d >= t1 && d < t7; }), later = open.filter(r => new Date(r.due_at) >= t7);
      for (const s of [section('Overdue', late, 'late'), section('Today', today), section('Next 7 days', week), section('Later', later)]) if (s) list.append(s);
      if (!open.length) { const none = mk('p', 'rem-none'); const bug = document.createElement('img'); bug.src = 'assets/logo.svg?v=10.0'; bug.alt = ''; bug.width = 18; bug.height = 23; bug.className = 'rem-bug for-light'; const bug2 = bug.cloneNode(); bug2.src = 'assets/logo-light.svg?v=10.0'; bug2.className = 'rem-bug for-dark'; none.append(bug, bug2, document.createTextNode('Nothing open. Well done.')); list.append(none); }
    }
    if (doneRows.length) {
      const t = mk('button', 'link-action rem-done-toggle', (showDone ? 'Hide' : 'Show') + ' completed (' + doneRows.length + ')'); t.type = 'button'; t.onclick = () => { showDone = !showDone; draw(); };
      list.append(t); if (showDone) { const s = mk('div', 'rem-sec'); doneRows.slice().reverse().forEach(r => s.append(row(r))); list.append(s); }
    }
    wrap.append(list); box.append(wrap);
  }
  window.renderReminders = async function () {
    const my = ++token; const d = await api('reminders', undefined, { done: '1' }); if (my !== token) return;
    rows = d.reminders; draw();
  };
  // Beim Verlassen der Ansicht Zustand der Liste zurücksetzen
  new MutationObserver(() => { if (filter !== 'due') $('note-list').classList.remove('rem-view'); }).observe($('note-list'), { childList: true });
  window.addEventListener('onota-reminders', () => { if (filter === 'due') window.renderReminders(); });
  window.addEventListener('onota-books', () => { if (filter === 'due') draw(); });
})();
