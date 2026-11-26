'use strict';
// Darstellung "Lumen": Begrüßung und mobiles Dock. Nutzt nur vorhandene Bedienelemente.
(() => {
  const $ = id => document.getElementById(id);
  const greeting = $('greeting'), username = $('username');
  const greet = () => {
    const name = (username.textContent || '').trim().split(/\s+/)[0];
    greeting.textContent = name ? 'Hello, ' + name : 'Hello';
  };
  // Mobile Kopfzeile: Profil und Begrüßung in einer Zeile.
  const mhGreet = $('mh-greet'), mhAvatar = $('mh-avatar');
  const greetAll = () => { greet(); if (mhGreet) mhGreet.textContent = greeting.textContent; if (mhAvatar) mhAvatar.textContent = ($('avatar').textContent || 'A').trim(); };
  new MutationObserver(greetAll).observe(username, {childList: true, characterData: true, subtree: true});
  greetAll();
  $('profile-open')?.addEventListener('click', () => $('settings-button').click());
  // Abmelden in den Einstellungen nutzt den bestehenden Ablauf.
  $('settings-logout')?.addEventListener('click', () => { $('settings').close?.(); $('logout').click(); });
  // Leere Anhang-Box ist eingeklappt; beim Ziehen von Dateien über den Editor erscheint sie als Ablagefläche.
  const editorEl = $('editor'); let dragDepth = 0;
  const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
  editorEl.addEventListener('dragenter', e => { if (hasFiles(e)) { dragDepth++; editorEl.classList.add('drag-files'); } });
  editorEl.addEventListener('dragleave', e => { if (hasFiles(e) && --dragDepth <= 0) { dragDepth = 0; editorEl.classList.remove('drag-files'); } });
  editorEl.addEventListener('drop', () => { dragDepth = 0; editorEl.classList.remove('drag-files'); });

  // Dynamisch erzeugter Einstellungen-Knopf in der Kopfzeile bekommt ein Icon.
  const topSettings = document.querySelector('.topbar>div>button:not([id])');
  if (topSettings) topSettings.dataset.icon = 'sliders-horizontal';

  // Einstellungen in Reiter gliedern (Abschnitte werden nach ihrer Überschrift zugeordnet).
  const settings = $('settings');
  const TABS = [
    ['account', 'Account', /password|google|account/i],
    ['capture', 'Capture', /email|clipper|obsidian|text recognition/i],
    ['data', 'Data', /backup|data/i],
    ['ai', 'AI', /claude|\bai\b/i]
  ];
  const tabOf = sec => { const t = sec.querySelector('h3')?.textContent || ''; return (TABS.find(([, , re]) => re.test(t)) || TABS[0])[0]; };
  const bar = document.createElement('div'); bar.className = 'settings-tabs'; bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', 'Settings sections');
  let current = 'account';
  const show = id => {
    current = id;
    for (const b of bar.children) { const on = b.dataset.tab === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }
    for (const sec of settings.querySelectorAll(':scope > section')) { sec.dataset.tab = tabOf(sec); sec.hidden = sec.dataset.tab !== id; }
    // "Konto" mit Abmelden immer als letzter Abschnitt seines Reiters
    const acc = settings.querySelector(':scope > .account-section'); if (acc && settings.lastElementChild !== acc) settings.append(acc);
  };
  for (const [id, label] of TABS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'settings-tab'; b.setAttribute('role', 'tab'); b.dataset.tab = id; b.textContent = label; b.onclick = () => show(id); bar.append(b); }
  bar.addEventListener('keydown', e => { if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return; e.preventDefault(); const ids = TABS.map(t => t[0]); let i = ids.indexOf(current); i = e.key === 'Home' ? 0 : e.key === 'End' ? ids.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length; show(ids[i]); bar.children[i].focus(); });
  settings.querySelector('.dialog-heading')?.after(bar);
  new MutationObserver(() => show(current)).observe(settings, { childList: true });
  new MutationObserver(() => { if (settings.open) show(current); }).observe(settings, { attributes: true, attributeFilter: ['open'] });
  show('account');

  // "Suche speichern" erscheint nur, wenn tatsächlich gesucht wird.
  const searchInput = $('search'), saveSearch = $('save-search');
  const syncSave = () => { if (saveSearch) saveSearch.hidden = !searchInput.value.trim(); };
  searchInput.addEventListener('input', syncSave); syncSave();

  const actionsBox = document.querySelector('.advanced-actions');

  // Etiketten bekommen je nach Name eine feste Farbe (sechs Töne), nur zur Darstellung.
  const hueOf = text => { let h = 0; for (const c of text.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 6; };
  const paintTags = root => root.querySelectorAll('.tag:not([data-hue])').forEach(t => { t.dataset.hue = hueOf(t.textContent.trim()); });
  const listEl = $('note-list');
  if (listEl) { paintTags(listEl); new MutationObserver(() => paintTags(listEl)).observe(listEl, { childList: true, subtree: true }); }
  const keepTrashLast = () => { const sep = actionsBox.querySelector('.more-sep'), trash = $('trash-note'); if (sep && trash && actionsBox.lastElementChild !== trash) actionsBox.append(sep, trash); };
  if (actionsBox) { new MutationObserver(keepTrashLast).observe(actionsBox, { childList: true }); keepTrashLast(); }
  // Sprunglink: Fokus in die Liste
  document.querySelector('.skip-link')?.addEventListener('click', e => { e.preventDefault(); const l = $('note-list'); (l.querySelector('.note-card') || l).focus(); });

  const dock = document.querySelector('.dock');
  if (!dock) return;
  const filterButton = f => document.querySelector('.sidebar [data-filter="' + f + '"]');
  const leaveEditor = async () => { if ($('editor').hidden) return true; if (!(await leave())) return false; dirty = false; $('editor').hidden = true; $('editor-placeholder').hidden = false; return true; };
  const actions = {
    new: () => $('new-note').click(),
    all: async () => { if (await leaveEditor()) filterButton('all').click(); },
    favorite: async () => { if (await leaveEditor()) filterButton('favorite').click(); },
    search: async () => { if (!(await leaveEditor())) return; const s = $('search'); s.scrollIntoView({block: 'center'}); s.focus(); },
    settings: () => $('settings-button').click()
  };
  dock.addEventListener('click', e => { const b = e.target.closest('[data-dock]'); if (b) actions[b.dataset.dock]?.(); });

  // Aktiven Bereich im Dock anzeigen (gleiche Quelle wie die Seitenleiste).
  const sync = () => {
    const active = document.querySelector('.sidebar .nav-item.active');
    const f = active?.dataset.filter;
    for (const b of dock.querySelectorAll('[data-dock]')) {
      if ((b.dataset.dock === 'all' && f === 'all') || (b.dataset.dock === 'favorite' && f === 'favorite')) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    }
  };
  new MutationObserver(sync).observe(document.querySelector('.sidebar nav'), {attributes: true, attributeFilter: ['class'], subtree: true, childList: true});
  sync();
})();
