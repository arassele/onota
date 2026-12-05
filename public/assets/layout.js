'use strict';
// Oberfläche: Spaltenbreite, einklappbare Seitenleiste, obere Leiste, "More"-Menü, kompakter Notizfuß, Thema.
(() => {
  const $ = id => document.getElementById(id);
  const mk = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const store = {
    get: (k, d) => { try { const v = localStorage.getItem('onota.' + k); return v == null ? d : v; } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem('onota.' + k, v); } catch { /* Speicher gesperrt */ } }
  };
  const ws = $('workspace'), grid = document.querySelector('.content-grid'), col = document.querySelector('.note-column');
  const desktop = () => matchMedia('(min-width: 801px)').matches;

  // ---------------------------------------------------------------- Seitenleiste einklappen
  const setSide = off => { ws.classList.toggle('side-off', off); store.set('side', off ? '1' : '0'); const b = $('side-toggle'); if (b) { b.setAttribute('aria-expanded', String(!off)); b.setAttribute('aria-label', off ? 'Show sidebar' : 'Hide sidebar'); b.title = (off ? 'Show' : 'Hide') + ' sidebar (Ctrl+\\)'; b.dataset.icon = off ? 'panel-left-open' : 'panel-left-close'; } };

  // ---------------------------------------------------------------- Obere Leiste
  const top = document.querySelector('.topbar'), topRight = top.querySelector(':scope > div');
  const toggle = mk('button', 'icon-btn'); toggle.id = 'side-toggle'; toggle.type = 'button';
  const crumb = mk('nav', 'crumb', '<span id="crumb-a"></span><span class="crumb-sep" aria-hidden="true">/</span><strong id="crumb-b"></strong>'); crumb.setAttribute('aria-label', 'Location');
  top.prepend(crumb); top.prepend(toggle);
  const status = mk('span', 'top-status'); status.id = 'top-status'; status.setAttribute('aria-hidden', 'true');
  const newBtn = mk('button', 'top-new', '<span data-icon="plus" aria-hidden="true"></span><span class="lbl">New note</span>'); newBtn.id = 'top-new'; newBtn.type = 'button';
  newBtn.addEventListener('click', () => $('new-note').click());
  const user = mk('div', 'user-menu', '<button type="button" class="user-btn" id="user-btn" aria-haspopup="true" aria-expanded="false" aria-label="Account menu"><span class="avatar" id="top-avatar">A</span><span data-icon="chevron-down" aria-hidden="true"></span></button>' +
    '<div class="menu" id="user-pop" role="menu" hidden><div class="who"><b id="menu-name"></b></div>' +
    '<button type="button" role="menuitem" data-go="settings" data-icon="sliders-horizontal">Settings</button>' +
    '<div class="menu-label">Appearance</div><div class="seg" role="radiogroup" aria-label="Appearance"><button type="button" role="radio" data-theme-choice="system" data-icon="monitor" title="System"></button><button type="button" role="radio" data-theme-choice="light" data-icon="sun" title="Light"></button><button type="button" role="radio" data-theme-choice="dark" data-icon="moon" title="Dark"></button></div>' +
    '<hr><button type="button" role="menuitem" data-go="logout" data-icon="log-out">Sign out</button></div>');
  const listBtn = mk('button', 'icon-btn'); listBtn.id = 'top-list'; listBtn.type = 'button'; listBtn.dataset.icon = 'list-checks'; listBtn.title = 'New list'; listBtn.setAttribute('aria-label', 'New list'); listBtn.addEventListener('click', () => window.createList && window.createList());
  topRight.prepend(user); topRight.prepend(listBtn); topRight.prepend(newBtn); topRight.prepend(status);
  const userBtn = $('user-btn'), pop = $('user-pop');
  const closePop = () => { pop.hidden = true; userBtn.setAttribute('aria-expanded', 'false'); };
  userBtn.addEventListener('click', e => { e.stopPropagation(); const open = pop.hidden; pop.hidden = !open; userBtn.setAttribute('aria-expanded', String(open)); });
  pop.addEventListener('click', e => {
    const b = e.target.closest('[data-go]'); if (!b) return;
    closePop(); if (b.dataset.go === 'settings') $('settings-button').click(); else $('logout').click();
  });
  document.addEventListener('click', e => { if (!pop.hidden && !user.contains(e.target)) closePop(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { closePop(); userBtn.focus(); } });

  // Name und Avatar aus der Seitenleiste übernehmen, Speicherstatus spiegeln, Pfad nachführen
  const view = $('view-title'), book = $('edit-book'), title = $('edit-title'), ed = $('editor');
  function sync() {
    const n = ($('username')?.textContent || '').trim(); if ($('menu-name').textContent !== n) $('menu-name').textContent = n;
    const av = ($('avatar')?.textContent || 'A').trim(); if ($('top-avatar').textContent !== av) $('top-avatar').textContent = av;
    const s = $('save-status'); if (s && (status.textContent !== s.textContent || status.dataset.state !== s.dataset.state)) { status.textContent = s.textContent; status.dataset.state = s.dataset.state || ''; }
    const a = ed.hidden ? '' : (book.selectedOptions[0]?.textContent || '');
    const b = ed.hidden ? (ws.classList.contains('dash') ? 'Dashboard' : (view.firstChild?.textContent || view.textContent || '').replace(/\.$/, '')) : (title.value.trim() || 'Untitled');
    if ($('crumb-a').textContent !== a) $('crumb-a').textContent = a; if ($('crumb-b').textContent !== b) $('crumb-b').textContent = b;
    crumb.classList.toggle('has-a', !!a);
    const due = $('edit-due'), sum = document.querySelector('.note-extras > summary');
    if (due && sum) { const label = due.value ? formatDue(due.value) : 'Reminder'; const t = sum.querySelector('.sum-text'); if (t && t.textContent !== label) t.textContent = label; sum.parentElement.classList.toggle('has-due', !!due.value); }
  }
  function formatDue(v) { const d = new Date(v); if (isNaN(d)) return 'Reminder'; return d.toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  sync();
  // Statt zu pollen: bei Änderungen der gespiegelten Elemente und bei Eingaben nachführen
  { const mo = new MutationObserver(() => requestAnimationFrame(sync));
    for (const el of [$('username'), $('avatar'), $('save-status'), $('view-title'), $('edit-book'), ed, ws]) if (el) mo.observe(el, { childList: true, characterData: true, subtree: true, attributes: true });
    for (const el of [title, $('edit-due')]) el && el.addEventListener('input', sync); book.addEventListener('change', sync);
    const fill = fillEditor; fillEditor = function () { const r = fill.apply(this, arguments); sync(); return r; }; }

  // ---------------------------------------------------------------- Spaltenbreite per Maus
  const handle = mk('div', 'col-resizer'); handle.setAttribute('role', 'separator'); handle.setAttribute('aria-orientation', 'vertical'); handle.setAttribute('aria-label', 'Resize note list'); handle.tabIndex = 0; handle.title = 'Drag to resize · double-click to reset';
  col.append(handle);
  const MIN = 260, DEFAULT = 380;
  const maxW = () => grid.clientWidth ? Math.max(MIN, Math.min(760, grid.clientWidth - 380)) : 760;   // versteckt: nicht begrenzen
  const setW = (w, save) => { w = Math.round(Math.max(MIN, Math.min(maxW(), w))); grid.style.setProperty('--list-w', w + 'px'); handle.setAttribute('aria-valuenow', String(w)); handle.setAttribute('aria-valuemin', String(MIN)); handle.setAttribute('aria-valuemax', String(maxW())); if (save) store.set('listw', String(w)); return w; };
  setW(+store.get('listw', DEFAULT) || DEFAULT);
  let lastClick = 0;
  handle.addEventListener('pointerdown', e => {
    if (!desktop()) return; e.preventDefault(); handle.setPointerCapture(e.pointerId); document.body.classList.add('resizing');
    const left = col.getBoundingClientRect().left, startX = e.clientX;
    const move = ev => { if (Math.abs(ev.clientX - startX) > 3) setW(ev.clientX - left, false); };
    const up = ev => {
      handle.releasePointerCapture(e.pointerId); handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); document.body.classList.remove('resizing');
      if (Math.abs(ev.clientX - startX) <= 3) { const now = ev.timeStamp; if (now - lastClick < 450) { lastClick = 0; setW(DEFAULT, true); } else lastClick = now; return; }   // zweimal klicken: zurücksetzen
      lastClick = 0; setW(ev.clientX - left, true);
    };
    handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', up);
  });
  handle.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setW((+handle.getAttribute('aria-valuenow') || DEFAULT) + (e.key === 'ArrowRight' ? 16 : -16), true); } if (e.key === 'Home') { e.preventDefault(); setW(DEFAULT, true); } });
  addEventListener('resize', () => setW(+handle.getAttribute('aria-valuenow') || DEFAULT, false));

  toggle.addEventListener('click', () => setSide(!ws.classList.contains('side-off')));
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === '\\' && desktop()) { e.preventDefault(); toggle.click(); } });
  setSide(store.get('side', '0') === '1');

  // ---------------------------------------------------------------- "More" neben "Attachment"
  const group = document.querySelector('.editor-top > div'), more = document.querySelector('.more-actions');
  if (group && more) {
    const sum = more.querySelector('summary'); sum.dataset.icon = 'ellipsis'; sum.setAttribute('aria-label', 'More actions');
    group.append(more);
    const close = () => { more.open = false; };
    document.addEventListener('click', e => { if (more.open && !more.contains(e.target)) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && more.open) { close(); sum.focus(); } });
    more.querySelector('.advanced-actions').addEventListener('click', e => { if (e.target.closest('button')) setTimeout(close, 0); });
  }
  const up = document.querySelector('.upload-label'); if (up) up.title = 'PDF, images or text, up to 10 MB each';

  // ---------------------------------------------------------------- Kompakter Notizfuß
  const extras = document.querySelector('.note-extras'), linked = $('linked-notes'), tagsLabel = document.querySelector('.tags-label'), srcLink = $('source-link');
  if (extras && linked && tagsLabel) {
    const sum = extras.querySelector('summary'); sum.dataset.icon = 'bell'; sum.innerHTML = '<span class="sum-text">Reminder</span>';
    const foot = mk('div', 'note-foot'); foot.append(tagsLabel, extras); if (srcLink) foot.append(srcLink);
    linked.before(foot);
    tagsLabel.dataset.icon = 'tag';
    document.addEventListener('click', e => { if (extras.open && !extras.contains(e.target)) extras.open = false; });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && extras.open) { extras.open = false; sum.focus(); } });
  }

  // ---------------------------------------------------------------- Anhänge: eingeklappt, nur bei Bedarf sichtbar
  const att = document.querySelector('.top-attachments'), attList = $('attachments');
  if (att && attList) {
    const det = mk('details', 'attach-det'), sum = mk('summary'); sum.dataset.icon = 'paperclip'; det.append(sum);
    while (att.firstChild) det.append(att.firstChild); att.append(det);
    const upd = () => { const n = attList.children.length; sum.textContent = 'Attachments · ' + n; att.hidden = n === 0 && !ed.classList.contains('drag-files'); if (n === 0) det.open = false; };
    new MutationObserver(upd).observe(attList, { childList: true }); new MutationObserver(upd).observe(ed, { attributes: true, attributeFilter: ['class'] }); upd();
  }

  // ---------------------------------------------------------------- Thema (Einstellungen und Benutzermenü)
  const paintTheme = () => {
    const cur = window.OnotaTheme ? OnotaTheme.get() : 'system';
    document.querySelectorAll('[data-theme-choice]').forEach(b => { const on = b.dataset.themeChoice === cur; b.setAttribute('aria-checked', String(on)); b.classList.toggle('on', on); });
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-theme-choice]'); if (b && window.OnotaTheme) { OnotaTheme.set(b.dataset.themeChoice); paintTheme(); } });
  document.addEventListener('onota-theme', paintTheme); paintTheme();
})();
