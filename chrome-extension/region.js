// Auswahlfläche für einen Bildschirmausschnitt. Wird nur auf Wunsch eingefügt
// (Rechtsklick, Tastenkürzel oder Popup) und entfernt sich nach der Auswahl selbst.
(() => {
  if (window.__onotaRegion) return;
  window.__onotaRegion = true;
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `<style>
    .layer{position:fixed;inset:0;cursor:crosshair;background:rgba(17,17,17,.35)}
    .box{position:fixed;border:2px solid #fff;box-shadow:0 0 0 9999px rgba(17,17,17,.35);background:transparent;display:none}
    .hint{position:fixed;left:50%;top:16px;transform:translateX(-50%);background:#111;color:#fff;font:500 14px/1.4 system-ui,sans-serif;padding:10px 16px;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.3);pointer-events:none}
  </style><div class="layer"></div><div class="box"></div><div class="hint">Drag a rectangle with the mouse · Esc cancels</div>`;
  const layer = root.querySelector('.layer'), box = root.querySelector('.box'), hint = root.querySelector('.hint');
  let start = null;
  const finish = (rect) => {
    document.removeEventListener('keydown', onKey, true);
    host.remove();
    window.__onotaRegion = false;
    // Zwei Frames warten, damit die Auswahlfläche nicht im Bild landet.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      chrome.runtime.sendMessage(rect ? { type: 'onota-region', rect, dpr: window.devicePixelRatio || 1, viewport: { w: innerWidth, h: innerHeight } } : { type: 'onota-region-cancel' });
    }));
  };
  const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(null); } };
  document.addEventListener('keydown', onKey, true);
  layer.addEventListener('pointerdown', e => {
    e.preventDefault(); start = { x: e.clientX, y: e.clientY };
    layer.setPointerCapture(e.pointerId); layer.style.background = 'transparent';
    Object.assign(box.style, { display: 'block', left: start.x + 'px', top: start.y + 'px', width: '0px', height: '0px' });
    hint.style.display = 'none';
  });
  layer.addEventListener('pointermove', e => {
    if (!start) return;
    const x = Math.min(start.x, e.clientX), y = Math.min(start.y, e.clientY);
    Object.assign(box.style, { left: x + 'px', top: y + 'px', width: Math.abs(e.clientX - start.x) + 'px', height: Math.abs(e.clientY - start.y) + 'px' });
  });
  layer.addEventListener('pointerup', e => {
    if (!start) return;
    const rect = { x: Math.min(start.x, e.clientX), y: Math.min(start.y, e.clientY), w: Math.abs(e.clientX - start.x), h: Math.abs(e.clientY - start.y) };
    start = null;
    if (rect.w < 8 || rect.h < 8) { finish(null); return; }
    finish(rect);
  });
  (document.body || document.documentElement).append(host);
})();
