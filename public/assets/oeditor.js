'use strict';
/* Onota-Editor: ein schlichter Blockeditor. Gespeichert wird immer normales Markdown.
   Teil 1 ist reine Logik (Markdown <-> Blöcke) ohne Browser und wird separat getestet.
   Teil 2 ist der Editor selbst: Blöcke, "/"-Menü, Markdown-Kürzel, Auswahlleiste, Rückgängig. */
(function (root) {
  // ---------------------------------------------------------------- Teil 1: Markdown <-> Blöcke
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const SAFE_URL = u => /^(https?:\/\/|mailto:|tel:|#|\/|\.{1,2}\/)/i.test(u) || !/^[a-z][a-z0-9+.-]*:/i.test(u);

  function emphasis(t) {
    t = t.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>');
    t = t.replace(/(^|[^\w])__(?=\S)([\s\S]*?\S)__(?!\w)/g, '$1<strong>$2</strong>');
    t = t.replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<s>$1</s>');
    t = t.replace(/(^|[^*\w])\*(?=[^\s*])([\s\S]*?[^\s*])\*(?!\*)/g, '$1<em>$2</em>');
    t = t.replace(/(^|[^\w])_(?=[^\s_])([\s\S]*?[^\s_])_(?!\w)/g, '$1<em>$2</em>');
    return t;
  }

  // Inline-Markdown -> sicheres HTML (nur strong, em, s, code, a, br).
  function inlineToHtml(src) {
    const holds = [], hold = h => '\u0000' + (holds.push(h) - 1) + '\u0000';
    let s = String(src);
    s = s.replace(/\\([!-\/:-@\[-`{-~])/g, (m, c) => hold(esc(c)));
    s = s.replace(/(`+)(?!`)([\s\S]*?[^`])\1(?!`)/g, (m, t, c) => hold('<code>' + esc(/^ [\s\S]*[^ ][\s\S]* $/.test(c) ? c.slice(1, -1) : c) + '</code>'));
    s = esc(s);
    s = s.replace(/\[((?:[^\[\]]|\[[^\]]*\])*)\]\(([^()\s]*(?:\([^()]*\)[^()\s]*)*)(?:\s+&quot;[^&]*&quot;)?\)/g, (m, text, url) => {
      if (!SAFE_URL(url.replace(/&amp;/g, '&'))) return m;
      return hold('<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + emphasis(text) + '</a>');
    });
    s = emphasis(s);
    for (let i = 0; i < 4 && /\u0000\d+\u0000/.test(s); i++) s = s.replace(/\u0000(\d+)\u0000/g, (m, n) => holds[n]);
    return s.replace(/\n/g, '<br>');
  }

  const RE = {
    fence: /^ {0,3}(`{3,}|~{3,})\s*([^`\s]*)\s*$/,
    hr: /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/,
    heading: /^ {0,3}(#{1,6})(?:\s+(.*?))?(?:\s+#+)?\s*$/,
    quote: /^ {0,3}>/,
    item: /^(\s*)([-*+]|\d+[.)])(?:\s+(.*))?$/,
    table: /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/,
    html: /^ {0,3}<(?:[A-Za-z][\w-]*[\s>\/]|\/[A-Za-z]|!--)/,
    ref: /^ {0,3}(!\[.*\]\(.*\)|\[[^\]]+\]:\s+\S+)\s*$/,
    img: /^ {0,3}!\[([^\]]*)\]\((api\.php\?action=download&id=\d+(?:&inline=1)?)\)\s*$/,
    indented: /^( {4}|\t)\S/,
    setext: /^ {0,3}(=+|-+)\s*$/
  };
  const width = s => s.replace(/\t/g, '    ').length;
  function startsBlock(line, next) {
    return RE.fence.test(line) || RE.heading.test(line) || RE.hr.test(line) || RE.quote.test(line) || RE.item.test(line) ||
      (line.includes('|') && next !== undefined && next.includes('|') && RE.table.test(next));
  }

  function parseMarkdown(md) {
    const lines = String(md == null ? '' : md).replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n');
    const out = []; let stack = []; let i = 0;
    const rawUntilBlank = (first) => { const r = [first]; while (i < lines.length && lines[i].trim() !== '') r.push(lines[i++]); out.push({ t: 'raw', text: r.join('\n') }); };
    while (i < lines.length) {
      const line = lines[i];
      if (line.trim() === '') { i++; continue; }
      let m;
      if ((m = line.match(RE.fence))) {
        i++; const body = [];
        while (i < lines.length && !(lines[i].trim().startsWith(m[1][0].repeat(m[1].length)) && /^\s*[`~]+\s*$/.test(lines[i]))) body.push(lines[i++]);
        i++; stack = []; out.push({ t: 'code', text: body.join('\n'), lang: m[2] || '' }); continue;
      }
      if (RE.hr.test(line)) { i++; stack = []; out.push({ t: 'hr' }); continue; }
      if ((m = line.match(RE.heading))) { i++; stack = []; out.push({ t: 'h', lv: m[1].length, text: m[2] || '' }); continue; }
      if (line.includes('|') && i + 1 < lines.length && lines[i + 1].includes('|') && RE.table.test(lines[i + 1])) { stack = []; i++; rawUntilBlank(line); continue; }
      if ((m = line.match(RE.img))) { stack = []; i++; out.push({ t: 'img', alt: m[1], src: m[2] }); continue; }
      if (RE.html.test(line) || RE.ref.test(line)) { stack = []; i++; rawUntilBlank(line); continue; }
      if (RE.indented.test(line) && !stack.length) { stack = []; i++; rawUntilBlank(line); continue; }
      if (RE.quote.test(line)) {
        const q = [], orig = [];
        while (i < lines.length && RE.quote.test(lines[i])) { orig.push(lines[i]); q.push(lines[i].replace(/^ {0,3}> ?/, '')); i++; }
        stack = [];
        if (q.some(l => /^\s*(#{1,6}\s|[-*+]\s|\d+[.)]\s|>|```|~~~)/.test(l))) out.push({ t: 'raw', text: orig.join('\n') });
        else out.push({ t: 'quote', text: q.join('\n') });
        continue;
      }
      if ((m = line.match(RE.item))) {
        i++;
        const w = width(m[1]);
        while (stack.length && stack[stack.length - 1] > w) stack.pop();
        if (!stack.length || w > stack[stack.length - 1]) stack.push(w);
        const ind = Math.min(4, stack.length - 1);
        let text = m[3] || '', t = /^\d/.test(m[2]) ? 'ol' : 'ul', ck = false, tm;
        if (t === 'ul' && (tm = text.match(/^\[([ xX])\](?:\s+([\s\S]*))?$/))) { t = 'task'; ck = tm[1] !== ' '; text = tm[2] || ''; }
        while (i < lines.length && lines[i].trim() !== '' && !RE.item.test(lines[i]) && !RE.fence.test(lines[i]) && !RE.heading.test(lines[i]) && !RE.quote.test(lines[i]) && !RE.hr.test(lines[i])) text += '\n' + lines[i++].trim();
        out.push(t === 'task' ? { t, ind, ck, text } : { t, ind, text });
        continue;
      }
      // Absatz
      stack = [];
      const p = [line]; i++;
      let setext = null;
      while (i < lines.length && lines[i].trim() !== '') {
        if (RE.setext.test(lines[i]) && p.length) { setext = lines[i++]; break; }
        if (startsBlock(lines[i], lines[i + 1])) break;
        p.push(lines[i++]);
      }
      if (setext !== null) out.push({ t: 'raw', text: p.concat(setext).join('\n') });
      else {
        const text = p.join('\n'); let lm;
        // Ein Absatz, der nur aus einer Webadresse besteht, wird als Link-Karte gezeigt (Markdown bleibt unverändert).
        if (p.length === 1 && (lm = text.match(/^(<?)(https?:\/\/[^\s<>()\[\]]+)>?$/))) out.push({ t: 'link', url: lm[2], text: '', form: lm[1] ? 'angle' : 'bare' });
        else if (p.length === 1 && (lm = text.match(/^\[([^\]\n]*)\]\((https?:\/\/[^\s)]+)\)$/))) out.push({ t: 'link', url: lm[2], text: lm[1], form: lm[1] ? 'md' : 'bare' });
        else out.push({ t: 'p', text });
      }
    }
    return out;
  }

  const escLead = t => t.replace(/^(\s*)(#{1,6}(?=\s|$)|>|[-+*](?=\s)|`{3,}|~{3,}|(?:-{3,}|\*{3,}|_{3,})\s*$)/, '$1\\$2').replace(/^(\s*\d+)([.)])(\s)/, '$1\\$2$3');

  function serializeBlocks(blocks) {
    const parts = []; let counters = {}, prevList = false;
    for (const b of blocks) {
      let s = null, list = false;
      const ind = '    '.repeat(b.ind || 0);
      const cont = (txt, pad) => txt.replace(/\n/g, '\n' + pad);
      if (b.t === 'ul' || b.t === 'ol' || b.t === 'task') {
        list = true;
        for (const k of Object.keys(counters)) if (+k > (b.ind || 0)) delete counters[k];
        if (b.t === 'ol') { counters[b.ind || 0] = (counters[b.ind || 0] || 0) + 1; s = ind + counters[b.ind || 0] + '. ' + cont(b.text, ind + '   '); }
        else { delete counters[b.ind || 0]; s = ind + (b.t === 'task' ? (b.ck ? '- [x]' : '- [ ]') : '-') + ' ' + cont(b.text, ind + '  '); }
        s = s.replace(/ $/, '');
      } else {
        counters = {};
        if (b.t === 'p') { if (b.text.trim() === '') continue; s = escLead(b.text); }
        else if (b.t === 'h') s = ('#'.repeat(b.lv || 1) + ' ' + b.text.replace(/\n/g, ' ')).replace(/ $/, '');
        else if (b.t === 'quote') s = b.text.split('\n').map(l => ('> ' + l).replace(/ $/, '')).join('\n');
        else if (b.t === 'code') { let f = '```'; while (b.text.includes(f)) f += '`'; s = f + (b.lang || '') + '\n' + b.text + '\n' + f; }
        else if (b.t === 'hr') s = '---';
        else if (b.t === 'img') s = '![' + (b.alt || '').replace(/[\[\]\n]/g, ' ') + '](' + b.src + ')';
        else if (b.t === 'link') s = b.form === 'md' && b.text ? '[' + b.text + '](' + b.url + ')' : b.form === 'angle' ? '<' + b.url + '>' : b.url;
        else s = b.text;
      }
      parts.push({ s, list, kind: b.t === 'ol' ? 'ol' : 'ul', ind: b.ind || 0 });
      prevList = list;
    }
    let md = '';
    parts.forEach((p, i) => { const q = parts[i - 1]; md += (i ? (p.list && q.list && !(p.ind === q.ind && p.kind !== q.kind) ? '\n' : '\n\n') : '') + p.s; });
    return md;
  }

  const pure = { parseMarkdown, serializeBlocks, inlineToHtml, esc };
  if (typeof module !== 'undefined' && module.exports) module.exports = pure;
  if (typeof document === 'undefined') return;

  // ---------------------------------------------------------------- Teil 2: Editor im Browser
  const TEXT = new Set(['p', 'h', 'ul', 'ol', 'task', 'quote']);
  const LISTY = new Set(['ul', 'ol', 'task']);
  const isPlain = t => t === 'code' || t === 'raw';
  const ATOMIC = new Set(['hr', 'img', 'link']);   // Blöcke ohne eigenen Text: Trennlinie, Bild, Link-Karte
  const IMG_RE = /^api\.php\?action=download&id=\d+(?:&inline=1)?$/;
  const URL_RE = /^https?:\/\/[^\s<>()\[\]]+$/;
  const ALLOWED = { STRONG: 1, EM: 1, S: 1, CODE: 1, A: 1, BR: 1 };
  const RENAME = { B: 'STRONG', I: 'EM', STRIKE: 'S', DEL: 'S' };
  const COMMANDS = [
    { id: 'p', label: 'Text', hint: 'Plain paragraph', keys: 'text paragraph' },
    { id: 'h1', label: 'Heading 1', hint: 'Large heading', keys: 'heading title h1' },
    { id: 'h2', label: 'Heading 2', hint: 'Medium heading', keys: 'heading h2' },
    { id: 'h3', label: 'Heading 3', hint: 'Small heading', keys: 'heading h3' },
    { id: 'ul', label: 'Bulleted list', hint: 'Simple list', keys: 'bullet list ul' },
    { id: 'ol', label: 'Numbered list', hint: 'Ordered list', keys: 'numbered ordered list ol' },
    { id: 'task', label: 'To-do list', hint: 'Checklist', keys: 'todo task check checkbox' },
    { id: 'quote', label: 'Quote', hint: 'Highlighted note', keys: 'quote callout note' },
    { id: 'code', label: 'Code', hint: 'Monospaced block', keys: 'code snippet' },
    { id: 'image', label: 'Image', hint: 'Upload a picture', keys: 'image picture photo upload' },
    { id: 'hr', label: 'Divider', hint: 'Horizontal line', keys: 'divider line hr rule' }
  ];

  function create(host, opts = {}) {
    const onChange = opts.onChange || (() => {});
    const rootEl = document.createElement('div');
    rootEl.className = 'oe-root'; rootEl.contentEditable = 'true'; rootEl.spellcheck = true;
    rootEl.setAttribute('role', 'textbox'); rootEl.setAttribute('aria-multiline', 'true'); rootEl.setAttribute('aria-label', 'Note text');
    host.replaceChildren(rootEl);
    host.classList.add('oe-host');
    let readOnly = false, silent = false, hist = [], hi = -1, histTimer = null, menu = null, bar = null, lastMd = '';

    // ---- Hilfen für Blöcke
    const blocks = () => [...rootEl.children].filter(c => c.classList.contains('oe-b'));
    const blockOf = n => { while (n && n !== rootEl) { if (n.nodeType === 1 && n.classList.contains('oe-b') && n.parentNode === rootEl) return n; n = n.parentNode; } return null; };
    const typeOf = b => b.dataset.t || 'p';
    function richHtml(text) { let h = inlineToHtml(text); if (h === '' || h.endsWith('<br>')) h += '<br>'; return h; }
    function plainHtml(text) { let h = esc(text).replace(/\n/g, '<br>'); if (h === '' || h.endsWith('<br>')) h += '<br>'; return h; }
    function plainOf(b) {
      let s = ''; const walk = n => { for (const c of n.childNodes) { if (c.nodeType === 3) s += c.nodeValue.replace(/​/g, ''); else if (c.tagName === 'BR') s += '\n'; else walk(c); } };
      walk(b); return trimPh(b, s);
    }
    // Ein Zeilenumbruch am Ende ist nur ein Platzhalter, damit die letzte Zeile sichtbar ist.
    function trimPh(b, s) { const l = b.lastChild; return s.endsWith('\n') && l && (l.tagName === 'BR' || (l.nodeType === 3 && l.nodeValue.endsWith('\n'))) ? s.slice(0, -1) : s; }
    function needsEsc(text) { return /<(strong|em|s|code|a)[ >]/.test(inlineToHtml(text)); }
    function inlineOf(node) {
      let out = '';
      for (const c of node.childNodes) {
        if (c.nodeType === 3) { let t = c.nodeValue.replace(/​/g, ''); if (/[\\`*_~\[\]]/.test(t) && needsEsc(t)) t = t.replace(/([\\`*_~\[\]])/g, '\\$1'); out += t; continue; }
        if (c.nodeType !== 1) continue;
        const tag = RENAME[c.tagName] || c.tagName;
        if (tag === 'BR') { out += '\n'; continue; }
        const inner = inlineOf(c);
        if (inner === '') continue;
        const wrap = mark => { const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/); return m[2] === '' ? inner : m[1] + mark + m[2] + mark + m[3]; };
        if (tag === 'STRONG') out += wrap('**');
        else if (tag === 'EM') out += wrap('*');
        else if (tag === 'S') out += wrap('~~');
        else if (tag === 'CODE') { const txt = plainOf(c); let f = '`'; while (txt.includes(f)) f += '`'; out += f + (/^`|`$/.test(txt) ? ' ' + txt + ' ' : txt) + f; }
        else if (tag === 'A') out += '[' + inner + '](' + (c.getAttribute('href') || '').replace(/\)/g, '%29').replace(/\s/g, '%20') + ')';
        else out += inner;
      }
      return out;
    }
    function blockText(b) {
      const t = typeOf(b);
      if (ATOMIC.has(t)) return '';
      if (isPlain(t)) return plainOf(b);
      return trimPh(b, inlineOf(b));
    }
    function toData(b) {
      const t = typeOf(b), d = { t, text: blockText(b) };
      if (t === 'h') d.lv = +b.dataset.lv || 1;
      if (LISTY.has(t)) d.ind = +b.dataset.ind || 0;
      if (t === 'task') d.ck = b.dataset.ck === '1';
      if (t === 'code') d.lang = b.dataset.lang || '';
      if (t === 'img') { d.src = b.dataset.src || ''; d.alt = b.dataset.alt || ''; }
      if (t === 'link') { d.url = b.dataset.url || ''; d.text = b.dataset.ltext || ''; d.form = b.dataset.form || 'bare'; }
      return d;
    }
    function setAttrs(d, b) {
      d.dataset.t = b.t;
      const put = (k, v) => { if (v != null && v !== '' && v !== false) d.dataset[k] = v === true ? '1' : v; else delete d.dataset[k]; };
      put('lv', b.t === 'h' ? b.lv : null); put('ind', LISTY.has(b.t) && b.ind ? b.ind : null);
      put('ck', b.t === 'task' ? !!b.ck : null); put('lang', b.t === 'code' ? b.lang : null);
      put('src', b.t === 'img' ? b.src : null); put('alt', b.t === 'img' ? b.alt : null);
      put('url', b.t === 'link' ? b.url : null); put('ltext', b.t === 'link' ? b.text : null); put('form', b.t === 'link' ? b.form : null);
      if (ATOMIC.has(b.t)) d.contentEditable = 'false'; else d.removeAttribute('contenteditable');
    }
    function makeBlock(b) {
      const d = document.createElement('div'); d.className = 'oe-b'; setAttrs(d, b);
      if (b.t === 'hr') d.innerHTML = '<hr>';
      else if (b.t === 'img') fillImage(d, b);
      else if (b.t === 'link') fillLink(d, b);
      else d.innerHTML = isPlain(b.t) ? plainHtml(b.text || '') : richHtml(b.text || '');
      return d;
    }
    // ---- Bild und Link-Karte (nicht direkt bearbeitbar, mit Entfernen-Knopf)
    function removeButton() { const x = document.createElement('button'); x.type = 'button'; x.className = 'oe-rm'; x.tabIndex = -1; x.setAttribute('aria-label', 'Remove'); x.title = 'Remove'; x.textContent = '×'; return x; }
    function fillImage(d, b) {
      d.textContent = '';
      const fig = document.createElement('figure');
      if (IMG_RE.test(b.src || '')) { const img = document.createElement('img'); img.src = b.src; img.alt = b.alt || ''; img.loading = 'lazy'; img.draggable = false; fig.append(img); }
      else fig.textContent = b.alt || 'Image';
      d.append(fig, removeButton());
    }
    const previews = new Map();
    function fillLink(d, b) {
      d.textContent = '';
      let host = ''; try { host = new URL(b.url).hostname.replace(/^www\./, ''); } catch { /* ungültig */ }
      const a = document.createElement('a'); a.className = 'oe-card'; a.href = b.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.draggable = false;
      const pic = document.createElement('span'); pic.className = 'oe-card-img'; pic.textContent = host.slice(0, 1).toUpperCase();
      const body = document.createElement('span'); body.className = 'oe-card-body';
      const title = document.createElement('b'); title.className = 'oe-card-title'; title.textContent = b.text || host || b.url;
      const desc = document.createElement('span'); desc.className = 'oe-card-desc';
      const site = document.createElement('span'); site.className = 'oe-card-site'; site.textContent = host || b.url;
      body.append(title, desc, site); a.append(pic, body); d.append(a, removeButton());
      const apply = p => {
        if (!p) return;
        if (p.title && !b.text) title.textContent = p.title;
        if (p.description) desc.textContent = p.description;
        if (p.site) site.textContent = p.site;
        if (p.image && /^api\.php\?action=link_image&k=[a-f0-9]{40}$/.test(p.image)) { const img = document.createElement('img'); img.alt = ''; img.onload = () => { pic.textContent = ''; pic.append(img); pic.classList.add('has'); }; img.src = p.image; }
        d.classList.add('oe-loaded');
      };
      if (!opts.linkPreview) return;
      if (!previews.has(b.url)) previews.set(b.url, Promise.resolve(opts.linkPreview(b.url)).catch(() => null));
      previews.get(b.url).then(apply);
    }
    function render(data) {
      const frag = document.createDocumentFragment();
      (data.length ? data : [{ t: 'p', text: '' }]).forEach(b => frag.appendChild(makeBlock(b)));
      rootEl.replaceChildren(frag); renumber();
    }
    function renumber() {
      let counters = {};
      for (const b of blocks()) {
        const t = typeOf(b), ind = +b.dataset.ind || 0;
        if (t === 'ol') { for (const k of Object.keys(counters)) if (+k > ind) delete counters[k]; counters[ind] = (counters[ind] || 0) + 1; b.dataset.n = counters[ind]; }
        else if (t === 'ul' || t === 'task') { for (const k of Object.keys(counters)) if (+k >= ind) delete counters[k]; delete b.dataset.n; }
        else { counters = {}; delete b.dataset.n; }
        const empty = !isPlain(t) && !ATOMIC.has(t) && blockText(b) === '';
        b.classList.toggle('oe-empty', empty || (isPlain(t) && plainOf(b) === ''));
        if (t === 'p') b.dataset.ph = blocks().length === 1 ? 'Write something, or type / for commands …' : 'Type / for commands'; else delete b.dataset.ph;
      }
    }

    // ---- Auswahl / Caret
    const sel = () => window.getSelection();
    function range() { const s = sel(); if (!s.rangeCount) return null; const r = s.getRangeAt(0); return rootEl.contains(r.startContainer) ? r : null; }
    function lenOf(frag) { let n = 0; const w = x => { for (const c of x.childNodes) { if (c.nodeType === 3) n += c.nodeValue.replace(/​/g, '').length; else if (c.tagName === 'BR') n += 1; else w(c); } }; w(frag); return n; }
    function offsetIn(b, node, off) { const r = document.createRange(); r.selectNodeContents(b); r.setEnd(node, off); return lenOf(r.cloneContents()); }
    function locate(b, off) {
      let found = null;
      const walk = n => {
        for (const c of n.childNodes) {
          if (found) return;
          if (c.nodeType === 3) { const l = c.nodeValue.replace(/​/g, '').length; if (off <= l) { found = { node: c, offset: Math.min(off, c.nodeValue.length) }; return; } off -= l; }
          else if (c.tagName === 'BR') { if (off === 0) { found = { node: n, offset: [...n.childNodes].indexOf(c) }; return; } off -= 1; }
          else { walk(c); }
        }
      };
      walk(b);
      return found || { node: b, offset: b.childNodes.length };
    }
    function setCaret(b, off) {
      if (!b) return; const p = ATOMIC.has(typeOf(b)) ? { node: rootEl, offset: [...rootEl.childNodes].indexOf(b) } : locate(b, off);
      const r = document.createRange(); r.setStart(p.node, p.offset); r.collapse(true); const s = sel(); s.removeAllRanges(); s.addRange(r);
    }
    function caretPos() { const r = range(); if (!r) return null; const b = blockOf(r.startContainer); return b ? { b, off: offsetIn(b, r.startContainer, r.startOffset), collapsed: r.collapsed } : null; }
    const atStart = () => { const c = caretPos(); return c && c.collapsed && c.off === 0 ? c : null; };

    // ---- Aufräumen nach nativen Änderungen
    function cleanInline(node) {
      for (const c of [...node.childNodes]) {
        if (c.nodeType === 3) continue;
        if (c.nodeType !== 1) { c.remove(); continue; }
        if (/^(SCRIPT|STYLE)$/.test(c.tagName)) { c.remove(); continue; }
        const name = RENAME[c.tagName] || c.tagName;
        if (!ALLOWED[name]) { cleanInline(c); while (c.firstChild) node.insertBefore(c.firstChild, c); c.remove(); continue; }
        let el = c;
        if (name !== c.tagName) { el = document.createElement(name.toLowerCase()); while (c.firstChild) el.appendChild(c.firstChild); c.replaceWith(el); }
        const href = name === 'A' ? el.getAttribute('href') : null;
        for (const a of [...el.attributes]) el.removeAttribute(a.name);
        if (name === 'A') { if (href && SAFE_URL(href)) { el.setAttribute('href', href); el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); } else { while (el.firstChild) node.insertBefore(el.firstChild, el); el.remove(); continue; } }
        if (name !== 'BR') { cleanInline(el); if (!el.textContent && !el.querySelector('br')) el.remove(); }
      }
    }
    function cleanBlock(b) {
      const t = typeOf(b);
      if (ATOMIC.has(t)) { if (!b.firstChild) { if (t === 'hr') b.innerHTML = '<hr>'; else if (t === 'img') fillImage(b, { src: b.dataset.src, alt: b.dataset.alt }); else fillLink(b, { url: b.dataset.url, text: b.dataset.ltext }); } return; }
      if (isPlain(t)) { if (b.querySelector('*:not(br)')) { const txt = plainOf(b); b.innerHTML = plainHtml(txt); } }
      else if (/<(?!\/?(strong|em|s|code|a|br)\b)[^>]/i.test(b.innerHTML) || / (style|class|face|color)=/i.test(b.innerHTML)) cleanInline(b);
      if (!b.firstChild || (!b.textContent && !b.querySelector('br'))) b.innerHTML = '<br>';
      else if (b.lastChild && b.lastChild.nodeType === 3 && b.lastChild.nodeValue === '') b.lastChild.remove();
    }
    function ensureStructure() {
      for (const n of [...rootEl.childNodes]) {
        if (n.nodeType === 1 && n.classList.contains('oe-b')) { if (!n.dataset.t) n.dataset.t = 'p'; continue; }
        if (n.nodeType === 3 && !n.nodeValue.trim()) { n.remove(); continue; }
        const d = document.createElement('div'); d.className = 'oe-b'; d.dataset.t = 'p';
        if (n.nodeType === 1 && /^(DIV|P|H[1-6]|LI|BLOCKQUOTE|PRE)$/.test(n.tagName)) { while (n.firstChild) d.appendChild(n.firstChild); n.replaceWith(d); }
        else { n.replaceWith(d); d.appendChild(n); }
      }
      if (!blocks().length) rootEl.appendChild(makeBlock({ t: 'p', text: '' }));
      blocks().forEach(cleanBlock);
    }

    // ---- Änderungen melden, Verlauf
    const markdown = () => serializeBlocks(blocks().map(toData));
    function snap() { const c = caretPos(); return { md: markdown(), i: c ? blocks().indexOf(c.b) : -1, o: c ? c.off : 0 }; }
    function pushHistory() { const s = snap(); if (hist[hi] && hist[hi].md === s.md) { hist[hi].i = s.i; hist[hi].o = s.o; return; } hist = hist.slice(0, hi + 1); hist.push(s); if (hist.length > 200) hist.shift(); hi = hist.length - 1; }
    function emit(structural) {
      renumber();
      const md = markdown(); if (md === lastMd) return; lastMd = md;
      if (structural) { clearTimeout(histTimer); pushHistory(); } else { clearTimeout(histTimer); histTimer = setTimeout(pushHistory, 500); }
      if (!silent) onChange(md);
    }
    function restore(s) {
      silent = true; render(parseMarkdown(s.md)); lastMd = s.md; silent = false;
      const bl = blocks(); if (s.i >= 0 && bl[s.i]) setCaret(bl[s.i], s.o);
      onChange(s.md);
    }
    function undo() { clearTimeout(histTimer); pushHistory(); if (hi > 0) { hi--; restore(hist[hi]); } }
    function redo() { clearTimeout(histTimer); if (hi < hist.length - 1) { hi++; restore(hist[hi]); } }

    // ---- Block-Umwandlungen
    function convert(b, to) {
      const was = typeOf(b), off = (caretPos() || { off: 0 }).off;
      if (to.t === 'hr') { setAttrs(b, { t: 'hr' }); b.innerHTML = '<hr>'; return; }
      if (isPlain(was) !== isPlain(to.t)) b.innerHTML = plainHtml(isPlain(was) ? plainOf(b) : blockText(b));
      setAttrs(b, to);
      setCaret(b, Math.min(off, plainOf(b).length));
    }
    function newBlockAfter(b, data) { const nb = makeBlock(data); b.after(nb); return nb; }
    function splitAt(b, r) {
      const tail = document.createRange(); tail.selectNodeContents(b); tail.setStart(r.startContainer, r.startOffset);
      const frag = tail.extractContents(); const t = typeOf(b);
      const nt = t === 'h' ? 'p' : t;
      const nb = makeBlock({ t: nt, ind: +b.dataset.ind || 0, ck: false, lang: b.dataset.lang, text: '' });
      nb.innerHTML = ''; nb.appendChild(frag); cleanBlock(nb); cleanBlock(b); b.after(nb); return nb;
    }
    function mergeInto(prev, b) {
      const pos = plainOf(prev).length; const wasEmptyPrev = prev.innerHTML === '<br>';
      if (wasEmptyPrev) prev.innerHTML = '';
      else if (prev.lastChild && prev.lastChild.tagName === 'BR' && !(prev.lastChild.previousSibling && prev.lastChild.previousSibling.tagName === 'BR')) prev.lastChild.remove();
      if (b.innerHTML !== '<br>') while (b.firstChild) prev.appendChild(b.firstChild);
      b.remove(); cleanBlock(prev); setCaret(prev, pos);
    }
    function shortcutConvert(c) {
      const b = c.b, t = typeOf(b); if (!(t === 'p' || t === 'ul')) return false;
      const txt = plainOf(b).replace(/ /g, ' ');
      let to = null, m;
      if (t === 'p') {
        if ((m = txt.match(/^(#{1,3}) $/))) to = { t: 'h', lv: m[1].length };
        else if (/^[-*+] $/.test(txt)) to = { t: 'ul' };
        else if (/^\d+[.)] $/.test(txt)) to = { t: 'ol' };
        else if (/^\[( |x)?\] $/.test(txt)) to = { t: 'task', ck: txt.includes('x') };
        else if (txt === '> ') to = { t: 'quote' };
      } else if (/^\[( |x)?\] $/.test(txt)) to = { t: 'task', ck: txt.includes('x') };
      if (!to) return false;
      b.innerHTML = '<br>'; convert(b, { ...to, ind: +b.dataset.ind || 0 }); setCaret(b, 0); return true;
    }
    function inlineShortcut() {
      const r = range(); if (!r || !r.collapsed || r.startContainer.nodeType !== 3) return false;
      const b = blockOf(r.startContainer); if (!b || isPlain(typeOf(b))) return false;
      const node = r.startContainer; if (node.parentNode.closest('code')) return false;
      const before = node.nodeValue.slice(0, r.startOffset);
      const rules = [[/`([^`]+)`$/, 'code', 0], [/\*\*([^*\s][^*]*?)\*\*$/, 'strong', 0], [/(^|[^*])\*([^*\s][^*]*?)\*$/, 'em', 1], [/~~([^~\s][^~]*?)~~$/, 's', 0]];
      for (const [re, tag, lead] of rules) {
        const m = before.match(re); if (!m) continue;
        const content = m[lead ? 2 : 1], startIdx = before.length - (m[0].length - (lead ? m[1].length : 0));
        const el = document.createElement(tag); el.textContent = content;
        const tailNode = document.createTextNode('\u200b' + node.nodeValue.slice(before.length));  // unsichtbares Zeichen: der Cursor bleibt außerhalb des Formats
        node.nodeValue = node.nodeValue.slice(0, startIdx);
        node.after(el); el.after(tailNode);
        const nr = document.createRange(); nr.setStart(tailNode, 1); nr.collapse(true); const s = sel(); s.removeAllRanges(); s.addRange(nr);
        return true;
      }
      return false;
    }

    // ---- Bilder einfügen (Upload als Anhang, im Text als Markdown-Bild)
    const isImg = f => /^image\/(png|jpe?g|gif|webp)$/i.test(f.type);
    async function prepareImage(file) {
      if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) return file;
      try {
        const bmp = await createImageBitmap(file), max = 2000, longest = Math.max(bmp.width, bmp.height);
        if (longest <= max && file.size < 1.5e6) { bmp.close(); return file; }
        const k = Math.min(1, max / longest), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k), c = document.createElement('canvas'); c.width = w; c.height = h;
        const ctx = c.getContext('2d'), png = /png/i.test(file.type); if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); }
        ctx.drawImage(bmp, 0, 0, w, h); bmp.close();
        const type = png && file.size < 3e6 ? 'image/png' : 'image/jpeg', blob = await new Promise(r => c.toBlob(r, type, .86));
        if (!blob || blob.size >= file.size) return file;
        return new File([blob], file.name.replace(/\.\w+$/, type === 'image/png' ? '.png' : '.jpg'), { type });
      } catch { return file; }
    }
    async function insertImages(files, after) {
      const list = [...files].filter(isImg); if (!list.length || !opts.uploadImage) return false;
      let ref = after || (caretPos() || {}).b || blocks().pop(); pushHistory();
      if (opts.onInfo) opts.onInfo(list.length === 1 ? 'Uploading image …' : 'Uploading ' + list.length + ' images …');
      for (const f of list) {
        try {
          const r = await opts.uploadImage(await prepareImage(f)), blk = makeBlock({ t: 'img', src: r.src, alt: r.alt || '' });
          if (ref && ref.isConnected && typeOf(ref) === 'p' && blockText(ref) === '') ref.replaceWith(blk); else if (ref && ref.isConnected) ref.after(blk); else rootEl.append(blk);
          ref = blk;
        } catch (e) { if (opts.onError) opts.onError(e.message || 'Upload failed'); }
      }
      if (ref && ref.isConnected && typeOf(ref) === 'img') { let nx = ref.nextElementSibling; if (!nx) { nx = makeBlock({ t: 'p', text: '' }); ref.after(nx); } setCaret(nx, 0); }
      ensureStructure(); emit(true); return true;
    }
    function removeBlock(blk) {
      pushHistory(); const next = blk.nextElementSibling || blk.previousElementSibling; blk.remove(); ensureStructure();
      const t = next && next.isConnected ? next : blocks()[0]; if (t) setCaret(t, 0); emit(true);
    }
    let selAtomic = null;
    const clearSel = () => { if (selAtomic) { selAtomic.classList.remove('oe-sel'); selAtomic = null; } };
    // ---- Aufgaben: abgehakte nach unten, wieder geöffnete an das Ende der offenen
    function moveChecked(b) {
      if (!opts.sortChecked || !opts.sortChecked()) return;
      const level = +b.dataset.ind || 0, inRun = x => x && LISTY.has(typeOf(x)) && (+x.dataset.ind || 0) >= level;
      let first = b; while (inRun(first.previousElementSibling)) first = first.previousElementSibling;
      const region = []; for (let x = first; inRun(x); x = x.nextElementSibling) region.push(x);
      const groups = []; for (const x of region) { if ((+x.dataset.ind || 0) === level) groups.push([x]); else if (groups.length) groups[groups.length - 1].push(x); }
      const mine = groups.find(g => g[0] === b); if (!mine) return;
      const isDone = g => typeOf(g[0]) === 'task' && g[0].dataset.ck === '1', others = groups.filter(g => g !== mine);
      if (isDone(mine)) { const last = region[region.length - 1], tail = mine[mine.length - 1]; if (last !== tail) mine.slice().reverse().forEach(x => last.after(x)); }
      else { const firstDone = others.find(isDone); if (firstDone && region.indexOf(firstDone[0]) < region.indexOf(mine[0])) mine.forEach(x => firstDone[0].before(x)); }
    }

    // ---- Befehlsmenü "/"
    function closeMenu() { if (menu) { menu.el.remove(); menu = null; } }
    function menuItems(q) { q = q.toLowerCase(); return COMMANDS.filter(c => !q || c.label.toLowerCase().includes(q) || c.keys.includes(q)); }
    function menuRect() { const r = range(); if (!r) return null; let rect = r.getBoundingClientRect(); if (!rect.width && !rect.height) { const b = blockOf(r.startContainer); rect = b ? b.getBoundingClientRect() : rect; } return rect; }
    function openMenu(block, startOff) {
      closeMenu();
      const el = document.createElement('div'); el.className = 'oe-menu'; el.setAttribute('role', 'listbox');
      document.body.appendChild(el); menu = { el, block, startOff, index: 0, items: COMMANDS };
      el.addEventListener('mousedown', e => { e.preventDefault(); const it = e.target.closest('[data-id]'); if (it) applyCommand(it.dataset.id); });
      drawMenu('');
    }
    function drawMenu(q) {
      menu.items = menuItems(q); if (!menu.items.length) { closeMenu(); return; }
      menu.index = Math.min(menu.index, menu.items.length - 1);
      menu.el.innerHTML = menu.items.map((c, i) => '<div role="option" class="oe-item' + (i === menu.index ? ' on' : '') + '" data-id="' + c.id + '"><b>' + esc(c.label) + '</b><span>' + esc(c.hint) + '</span></div>').join('');
      const rect = menuRect(); if (!rect) return;
      const h = menu.el.offsetHeight, w = menu.el.offsetWidth;
      let top = rect.bottom + 6, left = rect.left;
      if (top + h > innerHeight - 8) top = Math.max(8, rect.top - h - 6);
      if (left + w > innerWidth - 8) left = Math.max(8, innerWidth - w - 8);
      menu.el.style.top = top + 'px'; menu.el.style.left = left + 'px';
      menu.el.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
    }
    function menuQuery() {
      const c = caretPos(); if (!menu || !c || c.b !== menu.block || !c.collapsed) return null;
      const txt = plainOf(c.b).slice(menu.startOff, c.off);
      return txt.startsWith('/') ? txt.slice(1) : null;
    }
    function applyCommand(id) {
      if (!menu) return; const b = menu.block, start = menu.startOff, c = caretPos(); closeMenu();
      if (c && c.b === b) { const a = locate(b, start), z = locate(b, c.off); const r = document.createRange(); r.setStart(a.node, a.offset); r.setEnd(z.node, z.offset); r.deleteContents(); cleanBlock(b); }
      setCaret(b, start);
      pushHistory();
      if (id === 'image') {
        const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/png,image/jpeg,image/gif,image/webp'; input.multiple = true;
        input.onchange = () => insertImages(input.files, b); input.click(); emit(true); return;
      }
      if (id === 'hr') {
        const empty = blockText(b) === '';
        const hr = makeBlock({ t: 'hr' });
        if (empty) { b.replaceWith(hr); } else b.after(hr);
        let nxt = hr.nextElementSibling; if (!nxt) { nxt = makeBlock({ t: 'p', text: '' }); hr.after(nxt); }
        setCaret(nxt, 0);
      } else {
        const map = { p: { t: 'p' }, h1: { t: 'h', lv: 1 }, h2: { t: 'h', lv: 2 }, h3: { t: 'h', lv: 3 }, ul: { t: 'ul' }, ol: { t: 'ol' }, task: { t: 'task' }, quote: { t: 'quote' }, code: { t: 'code' } };
        convert(b, { ...map[id], ind: +b.dataset.ind || 0 }); setCaret(b, 0);
      }
      emit(true);
    }

    // ---- Auswahlleiste
    function ensureBar() {
      if (bar) return bar;
      bar = document.createElement('div'); bar.className = 'oe-bar'; bar.hidden = true; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Text formatting');
      bar.innerHTML = '<button type="button" data-f="bold" title="Bold (Ctrl+B)" aria-label="Bold"><b>B</b></button><button type="button" data-f="italic" title="Italic (Ctrl+I)" aria-label="Italic"><i>I</i></button><button type="button" data-f="strike" title="Strikethrough" aria-label="Strikethrough"><s>S</s></button><button type="button" data-f="code" title="Code (Ctrl+E)" aria-label="Code">&lt;/&gt;</button><button type="button" data-f="link" title="Link (Ctrl+K)" aria-label="Link" data-icon="link-2"></button>';
      let touched = 0;
      bar.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; e.preventDefault(); touched = Date.now(); const b = e.target.closest('button'); if (b) format(b.dataset.f); });
      bar.addEventListener('mousedown', e => { e.preventDefault(); if (Date.now() - touched < 700) return; const b = e.target.closest('button'); if (b) format(b.dataset.f); });
      document.body.appendChild(bar); return bar;
    }
    function updateBar() {
      const r = range(), s = sel();
      if (readOnly || !r || r.collapsed || !s.rangeCount || menu) { if (bar) bar.hidden = true; return; }
      const b = blockOf(r.startContainer), e = blockOf(r.endContainer);
      if (!b || b !== e || isPlain(typeOf(b)) || ATOMIC.has(typeOf(b))) { if (bar) bar.hidden = true; return; }
      ensureBar(); bar.hidden = false;
      const rect = r.getBoundingClientRect(), w = bar.offsetWidth, h = bar.offsetHeight;
      if (matchMedia('(pointer: coarse)').matches) {
        // Touch: Android zeigt sein eigenes Menü (Ausschneiden/Kopieren) über der Auswahl. Die Leiste liegt deshalb fest über der Tastatur.
        const vv = window.visualViewport, vh = vv ? vv.height : innerHeight, off = vv ? vv.offsetTop : 0, vl = vv ? vv.offsetLeft : 0, vw = vv ? vv.width : innerWidth;
        bar.classList.add('oe-dock');
        bar.style.top = 'auto'; bar.style.bottom = Math.max(8, innerHeight - (off + vh) + 8) + 'px'; bar.style.left = Math.max(8, vl + (vw - w) / 2) + 'px';
      } else {
        bar.classList.remove('oe-dock'); bar.style.bottom = 'auto';
        let top = rect.top - h - 8; if (top < 8) top = rect.bottom + 8;
        bar.style.top = top + 'px'; bar.style.left = Math.max(8, Math.min(innerWidth - w - 8, rect.left + rect.width / 2 - w / 2)) + 'px';
      }
      const q = c => { try { return document.queryCommandState(c); } catch { return false; } };
      bar.querySelector('[data-f=bold]').classList.toggle('on', q('bold'));
      bar.querySelector('[data-f=italic]').classList.toggle('on', q('italic'));
      bar.querySelector('[data-f=strike]').classList.toggle('on', q('strikeThrough'));
      bar.querySelector('[data-f=code]').classList.toggle('on', !!(r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer).closest('code'));
      bar.querySelector('[data-f=link]').classList.toggle('on', !!(r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer).closest('a'));
    }
    async function format(kind) {
      if (readOnly) return;
      const r = range(); if (!r) return; const b = blockOf(r.startContainer); if (!b || isPlain(typeOf(b)) || ATOMIC.has(typeOf(b))) return;
      pushHistory();
      if (kind === 'bold') document.execCommand('bold');
      else if (kind === 'italic') document.execCommand('italic');
      else if (kind === 'strike') document.execCommand('strikeThrough');
      else if (kind === 'code') {
        const anc = (r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer).closest('code');
        if (anc && rootEl.contains(anc)) { const p = anc.parentNode; while (anc.firstChild) p.insertBefore(anc.firstChild, anc); anc.remove(); }
        else if (!r.collapsed) { const code = document.createElement('code'); code.textContent = r.toString(); r.deleteContents(); r.insertNode(code); const nr = document.createRange(); nr.selectNodeContents(code); const s = sel(); s.removeAllRanges(); s.addRange(nr); }
      } else if (kind === 'link') {
        const saved = r.cloneRange();
        const a = (r.commonAncestorContainer.nodeType === 3 ? r.commonAncestorContainer.parentNode : r.commonAncestorContainer).closest('a');
        const ask = typeof uiPrompt === 'function' ? uiPrompt('Link address (https://…). Leave empty to remove the link.', a ? a.getAttribute('href') : 'https://') : Promise.resolve(window.prompt('Link address', a ? a.getAttribute('href') : 'https://'));
        const url = await ask; rootEl.focus(); const s = sel(); s.removeAllRanges(); s.addRange(saved);
        if (url === null || url === undefined) return;
        if (!url.trim() || url.trim() === 'https://') document.execCommand('unlink');
        else if (SAFE_URL(url.trim())) document.execCommand('createLink', false, url.trim());
      }
      ensureStructure(); emit(true); updateBar();
    }

    // ---- Eingabe-Ereignisse
    function coversAll(r) {
      const bl = blocks(), sb = blockOf(r.startContainer), eb = blockOf(r.endContainer);
      return !!sb && !!eb && sb === bl[0] && eb === bl[bl.length - 1] && offsetIn(sb, r.startContainer, r.startOffset) === 0 && offsetIn(eb, r.endContainer, r.endOffset) >= plainOf(eb).length;
    }
    function onBeforeInput(e) {
      if (readOnly) { e.preventDefault(); return; }
      const it = e.inputType;
      if (it === 'historyUndo') { e.preventDefault(); undo(); return; }
      if (it === 'historyRedo') { e.preventDefault(); redo(); return; }
      if (it === 'insertFromDrop') { e.preventDefault(); return; }
      if (it === 'insertFromPaste' || it === 'insertFromPasteAsQuotation') { e.preventDefault(); const t = (e.dataTransfer && e.dataTransfer.getData('text/plain')) || ''; if (t) pasteText(t); return; }
      // Alles markiert und ersetzt oder gelöscht: neu mit einem einfachen Absatz beginnen
      const all = range();
      if (all && !all.collapsed && coversAll(all)) {
        pushHistory(); render([{ t: 'p', text: '' }]); setCaret(blocks()[0], 0);
        if (it.startsWith('delete')) { e.preventDefault(); emit(true); return; }
      }
      const c = caretPos();
      if (it === 'insertParagraph') { e.preventDefault(); enter(false); return; }
      if (it === 'insertLineBreak') { e.preventDefault(); enter(true); return; }
      if (!c) return;
      if ((it === 'deleteContentBackward' || it === 'deleteWordBackward') && c.collapsed && c.off === 0) { e.preventDefault(); backspace(c); return; }
      if ((it === 'deleteContentForward' || it === 'deleteWordForward') && c.collapsed && c.off === plainOf(c.b).length) { e.preventDefault(); forwardDelete(c); return; }
    }
    function onInput(e) {
      if (readOnly) return;
      ensureStructure();
      let structural = false;
      const c = caretPos();
      if (c && e.inputType === 'insertText') {
        if (e.data === ' ' && shortcutConvert(c)) structural = true;
        else if (e.data && /[*`~]/.test(e.data) && inlineShortcut()) structural = true;
        else if (e.data === '/') {
          const t = plainOf(c.b); const prev = t[c.off - 2];
          if (!ATOMIC.has(typeOf(c.b)) && !isPlain(typeOf(c.b)) && (prev === undefined || /\s/.test(prev))) openMenu(c.b, c.off - 1);
        }
      }
      if (menu) { const q = menuQuery(); if (q === null || /\s/.test(q) || q.length > 16) closeMenu(); else { menu.index = 0; drawMenu(q); } }
      emit(structural); updateBar();
    }
    function enter(soft) {
      const c = caretPos(); if (!c) return;
      const r = range(); if (!r.collapsed) { document.execCommand('delete'); }
      const pos = caretPos(); if (!pos) return; const b = pos.b, t = typeOf(b), txt = plainOf(b);
      pushHistory();
      if (isPlain(t)) {
        if (!soft && txt.endsWith('\n') && pos.off === txt.length) { b.innerHTML = plainHtml(txt.slice(0, -1)); const nb = newBlockAfter(b, { t: 'p', text: '' }); setCaret(nb, 0); emit(true); return; }
        document.execCommand('insertLineBreak'); ensureStructure(); emit(false); return;
      }
      if (soft) { document.execCommand('insertLineBreak'); ensureStructure(); emit(false); return; }
      if (t === 'p') {
        let m;
        if ((m = txt.match(/^(`{3}|~{3})([\w-]*)$/))) { b.innerHTML = '<br>'; convert(b, { t: 'code', lang: m[2] }); setAttrs(b, { t: 'code', lang: m[2] }); setCaret(b, 0); emit(true); return; }
        if (URL_RE.test(txt.trim()) && pos.off === txt.length) { const lb = makeBlock({ t: 'link', url: txt.trim(), text: '', form: 'bare' }); b.replaceWith(lb); const nb = makeBlock({ t: 'p', text: '' }); lb.after(nb); setCaret(nb, 0); emit(true); return; }
        if (/^(---|\*\*\*|___)$/.test(txt)) { const hr = makeBlock({ t: 'hr' }); b.replaceWith(hr); const nb = makeBlock({ t: 'p', text: '' }); hr.after(nb); setCaret(nb, 0); emit(true); return; }
      }
      if (txt === '' && t !== 'p') {
        if (LISTY.has(t) && (+b.dataset.ind || 0) > 0) b.dataset.ind = (+b.dataset.ind) - 1 || '';
        else convert(b, { t: 'p' });
        if (b.dataset.ind === '') delete b.dataset.ind;
        setCaret(b, 0); emit(true); return;
      }
      const nb = splitAt(b, range());
      if (t === 'task') delete nb.dataset.ck;
      setCaret(nb, 0); emit(true);
    }
    function backspace(c) {
      const b = c.b, t = typeOf(b);
      pushHistory();
      if (t !== 'p') {
        if (LISTY.has(t) && (+b.dataset.ind || 0) > 0) { b.dataset.ind = (+b.dataset.ind) - 1 || ''; if (b.dataset.ind === '') delete b.dataset.ind; }
        else { const off = 0; convert(b, { t: 'p' }); setCaret(b, off); }
        emit(true); return;
      }
      const prev = b.previousElementSibling; if (!prev) return;
      const pt = typeOf(prev);
      if (ATOMIC.has(pt)) { prev.remove(); setCaret(b, 0); }
      else if (isPlain(pt)) { if (blockText(b) === '') { b.remove(); setCaret(prev, plainOf(prev).length); } else setCaret(prev, plainOf(prev).length); }
      else mergeInto(prev, b);
      emit(true);
    }
    function forwardDelete(c) {
      const b = c.b, next = b.nextElementSibling; if (!next) return; pushHistory();
      const nt = typeOf(next);
      if (ATOMIC.has(nt)) next.remove();
      else if (TEXT.has(nt) && TEXT.has(typeOf(b))) { const pos = plainOf(b).length; mergeInto(b, next); setCaret(b, pos); }
      else return;
      emit(true);
    }
    function pasteText(text) {
      pushHistory();
      const r = range(); if (!r) return;
      if (!r.collapsed) document.execCommand('delete');
      text = text.replace(/\r\n?/g, '\n');
      if (!text.includes('\n')) {
        const cur = caretPos();
        if (cur && typeOf(cur.b) === 'p' && blockText(cur.b) === '' && URL_RE.test(text.trim())) { const lb = makeBlock({ t: 'link', url: text.trim(), text: '', form: 'bare' }); cur.b.replaceWith(lb); let nx = lb.nextElementSibling; if (!nx) { nx = makeBlock({ t: 'p', text: '' }); lb.after(nx); } setCaret(nx, 0); emit(true); return; }
        document.execCommand('insertText', false, text); ensureStructure(); emit(false); return;
      }
      const c = caretPos(); if (!c) return; const b = c.b;
      const data = parseMarkdown(text); if (!data.length) return;
      if (isPlain(typeOf(b))) { document.execCommand('insertText', false, text); ensureStructure(); emit(false); return; }
      const tail = ATOMIC.has(typeOf(b)) ? null : splitAt(b, range());
      const newOnes = data.map(makeBlock); let ref = b; newOnes.forEach(n => { ref.after(n); ref = n; });
      if (tail) { if (blockText(tail) === '') tail.remove(); }
      if (blockText(b) === '' && typeOf(b) === 'p') b.remove();
      ensureStructure(); const last = newOnes[newOnes.length - 1]; setCaret(last, plainOf(last).length); emit(true);
    }
    function onKeyDown(e) {
      e.stopPropagation();
      if (e.isComposing) return;
      if (selAtomic) {
        if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); const blk = selAtomic; clearSel(); if (!readOnly) removeBlock(blk); return; }
        if (!(e.ctrlKey || e.metaKey) && e.key !== 'Shift') clearSel();
      }
      const mod = e.ctrlKey || e.metaKey, k = (e.key || '').toLowerCase();
      if (menu) {
        if (e.key === 'ArrowDown') { e.preventDefault(); menu.index = (menu.index + 1) % menu.items.length; drawMenu(menuQuery() || ''); return; }
        if (e.key === 'ArrowUp') { e.preventDefault(); menu.index = (menu.index - 1 + menu.items.length) % menu.items.length; drawMenu(menuQuery() || ''); return; }
        if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); applyCommand(menu.items[menu.index].id); return; }
        if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return; }
      }
      if (readOnly) return;
      if (mod && !e.altKey) {
        if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return; }
        if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); return; }
        if (k === 'b') { e.preventDefault(); format('bold'); return; }
        if (k === 'i') { e.preventDefault(); format('italic'); return; }
        if (k === 'e') { e.preventDefault(); format('code'); return; }
        if (k === 'k') { e.preventDefault(); format('link'); return; }
        if (k === 'x' && e.shiftKey) { e.preventDefault(); format('strike'); return; }
        return;
      }
      if (e.key === 'Tab') {
        const c = caretPos(); if (!c) return; const t = typeOf(c.b);
        if (isPlain(t)) { e.preventDefault(); document.execCommand('insertText', false, '  '); ensureStructure(); emit(false); return; }
        if (LISTY.has(t)) {
          e.preventDefault(); pushHistory();
          const cur = +c.b.dataset.ind || 0, prev = c.b.previousElementSibling;
          const max = prev && LISTY.has(typeOf(prev)) ? (+prev.dataset.ind || 0) + 1 : 0;
          const nx = e.shiftKey ? Math.max(0, cur - 1) : Math.min(4, max, cur + 1);
          if (nx) c.b.dataset.ind = nx; else delete c.b.dataset.ind;
          emit(true);
        }
      }
      if (e.key === 'Escape') { if (bar) bar.hidden = true; }
    }
    function onClick(e) {
      const rm = e.target.closest && e.target.closest('.oe-rm');
      if (rm && !readOnly) { e.preventDefault(); const blk = blockOf(rm); if (blk) removeBlock(blk); return; }
      clearSel();
      const fig = e.target.closest && e.target.closest('figure');
      if (fig && !readOnly) { selAtomic = blockOf(fig); if (selAtomic) { selAtomic.classList.add('oe-sel'); rootEl.focus({ preventScroll: true }); } return; }
      const a = e.target.closest && e.target.closest('a');
      if (a && rootEl.contains(a) && (readOnly || e.ctrlKey || e.metaKey)) { e.preventDefault(); window.open(a.href, '_blank', 'noopener'); return; }
      if (e.target === rootEl && !readOnly) {
        const last = blocks().pop();
        if (last && (typeOf(last) !== 'p' || blockText(last) !== '')) { const nb = makeBlock({ t: 'p', text: '' }); rootEl.appendChild(nb); setCaret(nb, 0); } else if (last) setCaret(last, 0);
        return;
      }
      const b = blockOf(e.target);
      if (b && typeOf(b) === 'task' && e.target === b && !readOnly) {
        const k = +b.dataset.ind || 0, x = e.clientX - b.getBoundingClientRect().left;
        if (x >= k * 28 && x <= k * 28 + 30) { e.preventDefault(); pushHistory(); if (b.dataset.ck === '1') delete b.dataset.ck; else b.dataset.ck = '1'; moveChecked(b); emit(true); }
      }
    }
    rootEl.addEventListener('beforeinput', onBeforeInput);
    rootEl.addEventListener('input', onInput);
    rootEl.addEventListener('keydown', onKeyDown);
    rootEl.addEventListener('click', onClick);
    rootEl.addEventListener('paste', e => { if (readOnly) return; const imgs = [...((e.clipboardData && e.clipboardData.files) || [])].filter(isImg); if (imgs.length) { e.preventDefault(); insertImages(imgs); return; } e.preventDefault(); const t = e.clipboardData && e.clipboardData.getData('text/plain'); if (t) pasteText(t); });
    rootEl.addEventListener('dragover', e => { if (!readOnly && e.dataTransfer && [...e.dataTransfer.types].includes('Files') && [...(e.dataTransfer.items || [])].some(i => /^image\//.test(i.type))) e.preventDefault(); });
    rootEl.addEventListener('drop', e => {
      const files = e.dataTransfer && e.dataTransfer.files ? [...e.dataTransfer.files] : [];
      const imgs = files.filter(isImg);
      if (imgs.length && !readOnly) { e.preventDefault(); e.stopPropagation(); const under = document.elementFromPoint(e.clientX, e.clientY), blk = under && blockOf(under); insertImages(imgs, blk || null); return; }
      if (!files.length) e.preventDefault();
    });
    rootEl.addEventListener('focus', () => rootEl.classList.add('oe-focus'));
    rootEl.addEventListener('blur', () => { rootEl.classList.remove('oe-focus'); setTimeout(() => { if (menu && !rootEl.contains(document.activeElement)) closeMenu(); }, 120); });
    let cur = null;
    const markCur = () => { const c = caretPos(), b = c ? c.b : null; if (cur && cur !== b) cur.classList.remove('oe-cur'); if (b) b.classList.add('oe-cur'); cur = b; };
    document.addEventListener('selectionchange', () => { if (!rootEl.isConnected) return; markCur(); if (menu) { const q = menuQuery(); if (q === null) closeMenu(); } requestAnimationFrame(updateBar); });
    if (window.visualViewport) for (const ev of ['resize', 'scroll']) visualViewport.addEventListener(ev, () => { if (rootEl.isConnected && bar && !bar.hidden) updateBar(); });
    document.addEventListener('mousedown', e => { if (menu && !menu.el.contains(e.target)) closeMenu(); });
    addEventListener('scroll', () => { if (bar && !bar.hidden) updateBar(); }, true);

    // ---- Öffentliche Schnittstelle
    const api = {
      el: rootEl,
      setMarkdown(md) { silent = true; closeMenu(); render(parseMarkdown(md)); lastMd = markdown(); hist = [{ md: lastMd, i: -1, o: 0 }]; hi = 0; silent = false; if (bar) bar.hidden = true; },
      getMarkdown: markdown,
      setReadOnly(v) { readOnly = !!v; rootEl.contentEditable = v ? 'false' : 'true'; rootEl.classList.toggle('oe-ro', !!v); if (v) { closeMenu(); if (bar) bar.hidden = true; } },
      focus() { rootEl.focus(); const b = blocks().pop(); if (b) setCaret(b, plainOf(b).length); },
      destroy() { closeMenu(); if (bar) bar.remove(); rootEl.remove(); }
    };
    api.setMarkdown('');
    return api;
  }

  root.OEditor = { create, parseMarkdown, serializeBlocks, inlineToHtml };
})(typeof window !== 'undefined' ? window : globalThis);
