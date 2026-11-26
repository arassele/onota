'use strict';
// Onota Webclipper: Rechtsklick-Menü, Tastenkürzel und Bildschirmausschnitt.
// Seiten werden nur gelesen, wenn du eine dieser Aktionen auslöst.

const MENU = [
  ['clip-selection', 'Save selection to Onota', ['selection']],
  ['clip-page', 'Save page to Onota', ['page']],
  ['clip-link', 'Save link to Onota', ['link']],
  ['clip-image', 'Save image to Onota', ['image']],
  ['clip-region', 'Select an area and save to Onota …', ['page', 'selection', 'image', 'link']]
];

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    for (const [id, title, contexts] of MENU) chrome.contextMenus.create({ id, title, contexts });
  });
});

async function config() {
  const c = await chrome.storage.local.get(['url', 'token', 'defaultBook']);
  if (!c.url || !c.token) throw Error('Onota is not connected yet. Please connect it in the extension settings.');
  return c;
}

async function api(c, action, body) {
  const r = await fetch(c.url + '/api.php?action=' + action, {
    method: body ? 'POST' : 'GET', credentials: 'omit', redirect: 'error',
    headers: body ? { 'Content-Type': 'application/json', 'X-Chang-Token': c.token } : { 'X-Chang-Token': c.token },
    body: body ? JSON.stringify(body) : undefined
  });
  let j = {};
  try { j = await r.json(); } catch { /* keine JSON-Antwort */ }
  if (!r.ok && !(r.status === 409 && j.duplicate)) throw Error(j.error || 'Onota not reachable. Check the connection and key.');
  return j;
}

async function notebookId(c) {
  const j = await api(c, 'notebooks');
  const writable = (j.notebooks || []).filter(b => b.role !== 'read');
  if (!writable.length) throw Error('No writable notebook found.');
  const chosen = writable.find(b => String(b.id) === String(c.defaultBook));
  return Number((chosen || writable[0]).id);
}

// Kurze Rückmeldung direkt auf der Seite (Shadow DOM, verschwindet nach 3,5 s).
async function toast(tabId, message, ok = true) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      args: [message, ok],
      func: (text, success) => {
        const host = document.createElement('div');
        host.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147483647';
        const root = host.attachShadow({ mode: 'closed' });
        root.innerHTML = '<style>div{font:500 14px/1.4 system-ui,sans-serif;color:#fff;background:#111;padding:12px 16px;border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.3);max-width:340px}div.err{background:#b42318}</style>';
        const box = document.createElement('div'); box.textContent = text; if (!success) box.className = 'err'; box.setAttribute('role', 'status');
        root.append(box); (document.body || document.documentElement).append(host);
        setTimeout(() => host.remove(), 3500);
      }
    });
  } catch { /* geschützte Seite: keine Rückmeldung möglich */ }
}

async function save(tab, payload) {
  const c = await config();
  const body = { notebook_id: await notebookId(c), tags: '', ...payload };
  const j = await api(c, 'clip', body);
  await toast(tab.id, j.duplicate ? 'This link is already saved in Onota.' : 'Saved to Onota.');
  return j;
}

async function readPage(tabId) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ['Readability.js'] });
  const [res] = await chrome.scripting.executeScript({ target: { tabId }, files: ['extract.js'] });
  return res?.result || { selection: '', article: '' };
}

async function toJpegDataUrl(blob, crop) {
  const image = await createImageBitmap(blob);
  const sx = crop ? crop.x : 0, sy = crop ? crop.y : 0, sw = crop ? crop.w : image.width, sh = crop ? crop.h : image.height;
  const scale = Math.min(1, 1600 / sw);
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(sw * scale)), Math.max(1, Math.round(sh * scale)));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  image.close();
  // Qualität schrittweise senken, bis das Bild unter die Grenze des Servers passt.
  for (const quality of [0.75, 0.6, 0.45, 0.3]) {
    const out = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    const bytes = new Uint8Array(await out.arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const url = 'data:image/jpeg;base64,' + btoa(binary);
    if (url.length <= 790000) return url;
  }
  throw Error('The section is too large. Please choose a smaller area.');
}

// Bereichsauswahl: Auswahlfläche einfügen, nach der Auswahl aufnehmen, zuschneiden und speichern.
// Die laufende Auswahl wird im Sitzungsspeicher gemerkt, weil Chrome das Hintergrundskript beenden kann.
async function startRegion(tab, options = {}) {
  await chrome.storage.session.set({ ['region:' + tab.id]: { options } });
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['region.js'] });
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type === 'onota-start-region') {
    chrome.tabs.get(msg.tabId).then(tab => startRegion(tab, msg.options || {})).then(() => reply({ ok: true }), e => reply({ ok: false, error: e.message }));
    return true;
  }
  const tabId = sender.tab?.id;
  if (!tabId || (msg?.type !== 'onota-region' && msg?.type !== 'onota-region-cancel')) return;
  (async () => {
    const key = 'region:' + tabId;
    const stored = (await chrome.storage.session.get(key))[key];
    await chrome.storage.session.remove(key);
    if (!stored || msg.type === 'onota-region-cancel') return;
    const options = stored.options || {};
    const tab = await chrome.tabs.get(tabId);
    try {
      const raw = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
      const blob = await (await fetch(raw)).blob();
      const probe = await createImageBitmap(blob);
      const k = probe.width / msg.viewport.w; probe.close();
      const crop = { x: Math.round(msg.rect.x * k), y: Math.round(msg.rect.y * k), w: Math.round(msg.rect.w * k), h: Math.round(msg.rect.h * k) };
      const screenshot = await toJpegDataUrl(blob, crop);
      await save(tab, {
        title: (options.title || (tab.title || 'Screenshot') + ' (Screenshot)').slice(0, 250),
        content: options.comment || '',
        tags: options.tags || '',
        ...(options.notebook_id ? { notebook_id: options.notebook_id } : {}),
        source_url: tab.url, screenshot, allow_duplicate: true
      });
    } catch (e) { await toast(tab.id, e.message, false); }
  })();
});

async function handle(action, tab, info = {}) {
  if (!tab?.id || !/^https?:\/\//.test(tab.url || '')) return;
  try {
    if (action === 'clip-region') return await startRegion(tab);
    if (action === 'clip-selection') {
      const page = await readPage(tab.id);
      const text = page.selection || info.selectionText || '';
      if (!text) throw Error('No text selected.');
      return await save(tab, { title: (tab.title || tab.url).slice(0, 250), content: text, source_url: tab.url, allow_duplicate: true });
    }
    if (action === 'clip-page') {
      const page = await readPage(tab.id);
      return await save(tab, { title: (tab.title || tab.url).slice(0, 250), content: page.article || '', source_url: tab.url });
    }
    if (action === 'clip-link') {
      const url = info.linkUrl;
      return await save(tab, { title: (info.selectionText || url).slice(0, 250), content: 'Found on: ' + (tab.title || tab.url) + '\n' + tab.url, source_url: url });
    }
    if (action === 'clip-image') {
      let screenshot = '';
      try { const r = await fetch(info.srcUrl, { credentials: 'omit' }); if (r.ok) screenshot = await toJpegDataUrl(await r.blob()); } catch { screenshot = ''; }
      return await save(tab, {
        title: ('Image from ' + (tab.title || new URL(tab.url).hostname)).slice(0, 250),
        content: (screenshot ? '' : 'Image address: ' + info.srcUrl + '\n(The image itself could not be loaded; tip: use “Select area”.)\n') + 'Found on: ' + tab.url,
        source_url: tab.url, screenshot, allow_duplicate: true
      });
    }
  } catch (e) { await toast(tab.id, e.message, false); }
}

chrome.contextMenus.onClicked.addListener((info, tab) => handle(info.menuItemId, tab, info));
chrome.commands.onCommand.addListener(async (command, tab) => {
  tab = tab || (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  handle(command, tab);
});
