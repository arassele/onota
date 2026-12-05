'use strict';
// Demo-Modus: ersetzt den Server durch Beispieldaten im Browser. Änderungen bleiben nur bis zum Neuladen erhalten.
(() => {
  const now = new Date(), iso = d => d.toISOString(), at = (days, h = 9, m = 0) => { const d = new Date(now); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return iso(d); };
  const ago = (min) => iso(new Date(now.getTime() - min * 60000));
  const svg = (a, b, label) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="420" viewBox="0 0 900 420"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="900" height="420" fill="url(#g)"/><circle cx="700" cy="120" r="54" fill="#fff" opacity=".55"/><path d="M0 330 L180 210 L330 300 L520 150 L720 290 L900 220 V420 H0Z" fill="#fff" opacity=".35"/><text x="36" y="386" font-family="Inter,Arial" font-size="30" font-weight="600" fill="#fff" opacity=".9">${label}</text></svg>`);
  const pics = { 901: svg('#f59e0b', '#ef4444', 'Alfama, Lisbon') };
  const fixImg = img => { const m = /action=download&id=(\d+)/.exec(img.getAttribute('src') || ''); if (m && pics[m[1]]) img.src = pics[m[1]]; };
  new MutationObserver(ms => ms.forEach(m => { m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.tagName === 'IMG') fixImg(n); n.querySelectorAll?.('img').forEach(fixImg); } }); if (m.type === 'attributes' && m.target.tagName === 'IMG') fixImg(m.target); })).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  const loggedIn = () => { try { return sessionStorage.getItem('onota.demo.in') === '1'; } catch { return true; } };
  const user = { id: 1, name: 'Alex Morgan', email: 'alex@example.com', admin: true };
  let books = [
    { id: 1, name: 'Inbox', color: '', user_id: 1, role: 'owner' }, { id: 2, name: 'Work', color: 'blue', user_id: 1, role: 'owner' },
    { id: 3, name: 'Travel', color: 'teal', user_id: 1, role: 'owner' }, { id: 4, name: 'Recipes', color: 'peach', user_id: 1, role: 'owner' },
    { id: 5, name: 'Ideas', color: 'lilac', user_id: 1, role: 'owner' }, { id: 6, name: 'Reading', color: 'green', user_id: 1, role: 'owner' }];
  let nextBook = 7, nextNote = 100, searches = [];
  const N = (id, book, title, content, o = {}) => ({ id, user_id: 1, notebook_id: book, title, content, tags: o.tags || '', source: o.source || 'manual', source_url: o.url || '', favorite: o.fav ? 1 : 0, deleted: o.deleted ? 1 : 0, version: 1, created_at: o.created || ago((o.age || 60) + 600), updated_at: ago(o.age || 60), role: 'owner', attachments: [], due_at: o.due || null, due_done: o.done ? 1 : 0, checklist: [] });
  let notes = [
    N(1, 1, 'Welcome to Onota', `# Welcome to Onota\n\nBig ideas have small beginnings. This is a quiet place for notes, lists and finds.\n\n## Try these\n\n- [x] Open this note\n- [ ] Type **/** on an empty line to insert a heading, list, image or divider\n- [ ] Select some text to make it **bold** or *italic*\n- [ ] Press **N** to start a new note\n\n> Everything saves automatically. Nothing to remember.\n\n## Your notebooks\n\nNotebooks keep things apart. Give each one a color from the ⋯ menu next to its name. Reminders show up in the calendar, and the dashboard shows what needs your attention right now.`, { fav: 1, age: 5, tags: 'start' }),
    N(2, 2, 'Weekly planning', `# Week 48\n\n## Priorities\n\n- [x] Send the project brief to the design team\n- [x] Book the quarterly review room\n- [ ] Finalize the Q1 budget draft\n- [ ] Review pull requests for Atlas\n- [ ] Prepare slides for Friday's demo\n\n## Notes\n\nKeep mornings free for deep work. Meetings after 1 pm only.\n\n1. Monday: planning and inbox zero\n2. Wednesday: design review\n3. Friday: demo and retrospective`, { fav: 1, age: 22, tags: 'planning' }),
    N(3, 3, 'Lisbon trip', `# Lisbon, 4 days\n\n![Tram in Alfama](api.php?action=download&id=901&inline=1)\n\n## Itinerary\n\n- Day 1: Alfama and the castle\n- Day 2: Belém, pastéis de nata\n- Day 3: day trip to Sintra\n- Day 4: LX Factory and the river\n\n## Packing\n\n- [x] Passport\n- [x] Travel adapter\n- [ ] Comfortable walking shoes\n- [ ] Sunscreen\n- [ ] Offline maps\n\n> Tip: book the Sintra tickets online to skip the queue.\n\nhttps://www.visitlisboa.com/en`, { fav: 1, age: 90, tags: 'travel, spring', due: at(3, 8, 30) }),
    N(4, 4, 'Pasta al limone', `# Pasta al limone\n\nSimple, bright, ready in 15 minutes.\n\n## Ingredients\n\n- 400 g spaghetti\n- 2 unwaxed lemons\n- 60 g Parmesan, grated\n- 50 g butter\n- Black pepper and salt\n\n## Method\n\n1. Boil the pasta in well-salted water.\n2. Melt the butter, add lemon zest and juice.\n3. Toss the pasta with a splash of pasta water.\n4. Finish with Parmesan and plenty of pepper.\n\n> Use the pasta water. It makes the sauce silky.`, { age: 180, tags: 'dinner' }),
    N(5, 2, 'Project Atlas: kickoff notes', `# Project Atlas, kickoff\n\n**Date:** last Tuesday · **Attendees:** Sam, Priya, Jo, Alex\n\n## Goals\n\n- Ship the public beta by end of Q1\n- Cut onboarding time in half\n- Keep the API backwards compatible\n\n## Decisions\n\n- Weekly sync on Wednesdays, 10:00\n- Priya owns the API, Jo owns onboarding\n\n## Open questions\n\n- [ ] Which analytics tool do we use?\n- [ ] Who writes the migration guide?\n\n\`\`\`bash\nnpm run build && npm run test\n\`\`\`\n\n| Milestone | Owner | Due |\n|-----------|-------|-----|\n| API freeze | Priya | Jan 15 |\n| Beta | Jo | Mar 1 |`, { age: 300, tags: 'atlas, meeting' }),
    N(6, 5, 'Product ideas', `# Product ideas\n\n- A quiet mode that hides everything except the note\n- Share a note as a small web page\n- Voice capture that turns into a checklist\n- Weekly digest of notes you have not opened\n- Templates for meetings and trips\n\n## Maybe later\n\n- Handwriting import\n- A tiny browser extension for clipping`, { fav: 1, age: 420, tags: 'ideas' }),
    N(7, 1, 'Groceries', `- [x] Oat milk\n- [x] Bananas\n- [ ] Sourdough bread\n- [ ] Lemons\n- [ ] Parmesan\n- [ ] Coffee beans\n- [ ] Dish soap`, { age: 35 }),
    N(8, 1, 'Call the dentist', `Ask for a check-up in the next two weeks. Mornings are best.\n\nPhone: 555 0142`, { age: 700, due: at(0, 16, 0) }),
    N(9, 2, 'Quarterly review draft', `# Q4 review\n\n## Highlights\n\n- Launched the new onboarding flow\n- Support response time down 28%\n- Two new team members onboarded\n\n## To improve\n\n- Documentation is still scattered\n- Release notes are late\n\n- [ ] Add numbers from the dashboard\n- [ ] Ask Priya for the API stats`, { age: 1300, tags: 'review', due: at(1, 9, 0) }),
    N(10, 4, 'Sourdough starter', `# Sourdough starter\n\nFeed every 12 hours with equal parts flour and water by weight.\n\n- Day 1–3: mix, rest, discard half\n- Day 4–7: look for bubbles and a pleasant sour smell\n- Day 8: ready to bake\n\nKeep it warm, around 24 °C.`, { age: 2100 }),
    N(11, 6, 'Reading: Deep Work', `# Deep Work, Cal Newport\n\n> Clarity about what matters provides clarity about what does not.\n\n## Takeaways\n\n- Schedule deep work blocks like meetings\n- Embrace boredom, resist constant stimulation\n- End the workday with a shutdown ritual\n\nhttps://www.calnewport.com/books/deep-work/`, { age: 3000, tags: 'books' }),
    N(12, 6, 'Book list 2026', `# Reading list\n\n- [x] Deep Work\n- [x] The Pragmatic Programmer\n- [ ] Four Thousand Weeks\n- [ ] A Pattern Language\n- [ ] The Design of Everyday Things\n- [ ] Atomic Habits`, { age: 4000 }),
    N(13, 1, 'Gift ideas', `- [ ] Mum: ceramic planter\n- [ ] Dad: good pocket knife\n- [x] Sam: concert tickets\n- [ ] Jo: cookbook`, { age: 5000, due: at(9, 12, 0) }),
    N(14, 5, 'Keyboard shortcuts', `# Shortcuts I keep forgetting\n\n- **Ctrl + K**: open the command palette\n- **Ctrl + Shift + V**: paste without formatting\n- **Alt + ←**: go back\n\n\`\`\`js\n// quick sort of an array of numbers\n[3, 1, 2].sort((a, b) => a - b);\n\`\`\``, { age: 6000, tags: 'tools' }),
    N(15, 2, 'Meeting with Sam', `# 1:1 with Sam\n\n- Career goals for next year\n- Feedback on the Atlas kickoff\n- Vacation plans\n\n- [ ] Follow up on the training budget`, { age: 2600, due: at(-1, 14, 0) }),
    N(16, 1, 'Old shopping list', 'Nothing here anymore.', { age: 9000, deleted: 1 })];
  const byId = id => notes.find(n => n.id === id);
  const todo = c => { const o = (c.match(/^\s*[-*] \[ \]/gm) || []).length, d = (c.match(/^\s*[-*] \[[xX]\]/gm) || []).length; return [o, d]; };
  const prev = c => c.replace(/\s+/g, ' ').slice(0, 160);
  const row = n => { const [o, d] = todo(n.content); return { id: n.id, notebook_id: n.notebook_id, title: n.title, preview: n.content.slice(0, 160), tags: n.tags, source: n.source, favorite: n.favorite, deleted: n.deleted, version: n.version, created_at: n.created_at, updated_at: n.updated_at, due_at: n.due_at, due_done: n.due_done, todo_open: o, todo_done: d }; };
  const bookRow = b => ({ ...b, note_count: notes.filter(n => n.notebook_id === b.id && !n.deleted).length });
  const live = () => notes.filter(n => !n.deleted);
  const sorted = list => [...list].sort((a, b) => b.favorite - a.favorite || (b.updated_at > a.updated_at ? 1 : -1));
  const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
  const body = async o => { try { if (typeof o?.body === 'string') return JSON.parse(o.body); } catch {} return {}; };
  const handle = async (action, p, opt) => {
    const b = await body(opt);
    switch (action) {
      case 'me': return loggedIn() ? { user, csrf: 'demo', mail_key: 'demo-code', has_clip_token: false } : { user: null, csrf: 'demo' };
      case 'login': try { sessionStorage.setItem('onota.demo.in', '1'); } catch {} return { ok: true };
      case 'logout': try { sessionStorage.removeItem('onota.demo.in'); } catch {} return { ok: true };
      case 'google_status': return { enabled: false, linked_email: null, notice: '', csrf: 'demo' };
      case 'claude_status': return { configured: false, model: '' };
      case 'notebooks': return { notebooks: books.map(bookRow) };
      case 'list': {
        let l = notes.filter(n => p.get('trash') === '1' ? n.deleted : !n.deleted);
        const q = (p.get('q') || '').toLowerCase().trim(); if (q) l = l.filter(n => (n.title + ' ' + n.content + ' ' + n.tags).toLowerCase().includes(q));
        const book = Number(p.get('book') || 0); if (book) l = l.filter(n => n.notebook_id === book);
        if (p.get('favorite') === '1') l = l.filter(n => n.favorite);
        if (p.get('due') === '1') l = l.filter(n => n.due_at);
        if (p.get('todo') === 'open') l = l.filter(n => todo(n.content)[0] > 0);
        if (p.get('reminder') === 'open') l = l.filter(n => n.due_at && !n.due_done);
        const tag = (p.get('tag') || '').toLowerCase(); if (tag) l = l.filter(n => n.tags.toLowerCase().includes(tag));
        return { notes: sorted(l).map(row) };
      }
      case 'get': { const n = byId(Number(p.get('id'))); if (!n) throw Object.assign(Error('Note not found.'), { status: 404 }); return { note: { ...n } }; }
      case 'create': { const n = N(nextNote++, b.notebook_id || 1, b.title || 'New note', b.content || '', { age: 0, tags: b.tags || '' }); notes.unshift(n); return { ok: true, id: n.id }; }
      case 'save': { const n = byId(b.id); if (!n) throw Object.assign(Error('Note not found.'), { status: 404 }); Object.assign(n, { title: b.title || 'Untitled', content: b.content ?? n.content, tags: b.tags ?? n.tags, notebook_id: b.notebook_id || n.notebook_id, favorite: b.favorite ?? n.favorite, deleted: b.deleted ?? n.deleted, due_at: b.due_at ?? null, updated_at: iso(new Date()), version: n.version + 1 }); return { ok: true, version: n.version }; }
      case 'favorite': { const n = byId(b.id); if (n) { n.favorite = b.favorite; n.version++; } return { ok: true, version: n?.version, favorite: b.favorite }; }
      case 'notebook': { const x = { id: nextBook++, name: b.name, color: '', user_id: 1, role: 'owner' }; books.push(x); return { ok: true, id: x.id }; }
      case 'notebook_update': { const x = books.find(v => v.id === b.id); if (x) { if (b.name != null) x.name = b.name; if (b.color != null) x.color = b.color; } return { ok: true }; }
      case 'notebook_delete': { books = books.filter(v => v.id !== b.id); notes.forEach(n => { if (n.notebook_id === b.id) n.deleted = 1; }); return { ok: true }; }
      case 'reminder_done': { const n = byId(b.id); if (n) n.due_done = b.done ? 1 : 0; return { ok: true }; }
      case 'reminders': {
        const from = p.get('from'), to = p.get('to'), all = p.get('done') === '1';
        return { reminders: live().filter(n => n.due_at && (all || !n.due_done) && (!from || n.due_at >= from) && (!to || n.due_at < to)).sort((a, c) => a.due_at > c.due_at ? 1 : -1).map(n => ({ id: n.id, notebook_id: n.notebook_id, title: n.title, due_at: n.due_at, due_done: n.due_done })) };
      }
      case 'dashboard': {
        const l = live(), due = l.filter(n => n.due_at && !n.due_done).sort((a, c) => a.due_at > c.due_at ? 1 : -1);
        const todos = l.map(n => { const [o, d] = todo(n.content); return { id: n.id, notebook_id: n.notebook_id, title: n.title, open: o, done: d }; }).filter(t => t.open > 0).slice(0, 6);
        const rec = r => ({ id: r.id, notebook_id: r.notebook_id, title: r.title, preview: r.content.slice(0, 160), tags: r.tags, favorite: r.favorite, updated_at: r.updated_at });
        return { counts: { notes: l.length, favorites: l.filter(n => n.favorite).length, reminders: due.length, overdue: due.filter(n => new Date(n.due_at) < new Date()).length, trash: notes.length - l.length, open_todos: todos.reduce((s, t) => s + t.open, 0) },
          notebooks: books.map(x => ({ ...bookRow(x), last_edit: sorted(l.filter(n => n.notebook_id === x.id))[0]?.updated_at || null })), due: due.slice(0, 5).map(n => ({ id: n.id, notebook_id: n.notebook_id, title: n.title, due_at: n.due_at })), todos,
          recent: [...l].sort((a, c) => c.updated_at > a.updated_at ? 1 : -1).slice(0, 6).map(rec), favorites: l.filter(n => n.favorite).slice(0, 5).map(rec) };
      }
      case 'history': return { versions: [] };
      case 'linked_notes': return { links: [] };
      case 'feature_settings': return { mail_address: '', rules: [], auto_backup: false, mail_nocode: false, mail_require_auth: true, mail_key: 'demo-code', searches, backups: [], assigned_aliases: [] };
      case 'mail_senders': return { addresses: ['alex@example.com'], source: 'settings', mailbox_count: 0, login_email: user.email, max_addresses: 20 };
      case 'obs_tokens': return { tokens: [], session_version: 1 };
      case 'mailbox_get': return { mailbox: null, config_mailbox: null, cron: { imap: true, last_cron: ago(3), is_admin: true, cron_url: 'https://notes.example.com/cron.php?key=YOUR_SECRET_KEY', cron_command: 'curl -fsS -H "X-Chang-Cron-Key: YOUR_SECRET_KEY" https://notes.example.com/cron.php' } };
      case 'link_preview': { const u = p.get('url') || b.url || ''; const host = (() => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } })();
        return { ok: true, url: u, title: u.includes('visitlisboa') ? 'Visit Lisboa – the official tourism guide' : 'Deep Work – Cal Newport', description: u.includes('visitlisboa') ? 'Plan your stay in Lisbon: sights, food, neighbourhoods and day trips from the Portuguese capital.' : 'Rules for focused success in a distracted world. Why deep work is rare, valuable and trainable.', site: host, image: svg(u.includes('visitlisboa') ? '#38bdf8' : '#6366f1', u.includes('visitlisboa') ? '#0ea5e9' : '#8b5cf6', host) }; }
      case 'notes_bulk': { let done = 0; for (const id of (b.ids || [])) { const n = byId(id); if (!n) continue; if (b.op === 'trash') n.deleted = 1; else if (b.op === 'restore') n.deleted = 0; else if (b.op === 'move') n.notebook_id = b.notebook_id; else if (b.op === 'favorite') n.favorite = 1; else if (b.op === 'unfavorite') n.favorite = 0; n.updated_at = iso(new Date()); n.version++; done++; } return { ok: true, done, skipped: (b.ids || []).length - done }; }
      case 'notes_export': return { notes: (b.ids || []).map(byId).filter(Boolean).map(n => ({ id: n.id, title: n.title, content: n.content, tags: n.tags, notebook: (books.find(x => x.id === n.notebook_id) || {}).name || '', created_at: n.created_at, updated_at: n.updated_at })) };
      case 'search_save': searches.push({ id: Date.now(), name: b.name, query: b.query }); return { ok: true };
      case 'search_delete': searches = searches.filter(s => s.id !== b.id); return { ok: true };
      case 'discard_draft': case 'purge_note': { const id = b.id; notes = notes.filter(n => n.id !== id); return { ok: true }; }
      case 'empty_trash': notes = notes.filter(n => !n.deleted); return { ok: true };
      default: return { ok: true };
    }
  };
  const real = window.fetch.bind(window);
  window.fetch = async (url, opt = {}) => {
    const s = String(url);
    if (!/(^|\/)api\.php\?/.test(s)) return real(url, opt);
    const params = new URLSearchParams(s.split('?')[1] || '');
    try { return json(await handle(params.get('action'), params, opt)); }
    catch (e) { return json({ error: e.message }, e.status || 400); }
  };
  // Hinweisband
  document.addEventListener('DOMContentLoaded', () => {
    const em = document.getElementById('email'), pw = document.getElementById('password'), btn = document.querySelector('#login-form button.primary');
    if (em && pw) { em.value = 'alex@example.com'; pw.value = 'demo-password'; const h = document.createElement('p'); h.className = 'small'; h.textContent = 'Demo: any email and password work. Just press Sign in.'; btn?.after(h); } const b = document.createElement('div'); b.id = 'demo-banner'; b.textContent = 'Demo · sample data only. Changes stay in this browser tab until you reload.'; document.body.append(b); b.style.transition = 'opacity .6s'; setTimeout(() => { b.style.opacity = '0'; setTimeout(() => b.remove(), 700); }, 5000); });
})();
