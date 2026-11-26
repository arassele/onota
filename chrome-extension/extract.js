// Liest markierten Text und Artikeltext der aktuellen Seite (nach Readability.js eingefügt).
// Das Ergebnis des letzten Ausdrucks wird an die Erweiterung zurückgegeben.
(() => {
  const node = (document.querySelector('article') || document.querySelector('main') || document.body).cloneNode(true);
  node.querySelectorAll('script,style,nav,header,footer,aside,form,button,input,textarea,[hidden],[aria-hidden="true"]').forEach(e => e.remove());
  let parsed = null;
  try { parsed = typeof Readability === 'function' ? new Readability(document.cloneNode(true)).parse() : null; } catch { parsed = null; }
  const article = (parsed?.textContent || node.innerText || node.textContent || '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 250000);
  return { selection: window.getSelection()?.toString().slice(0, 250000) || '', article };
})();
