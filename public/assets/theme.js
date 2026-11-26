// Thema: "system" (Standard), "light" oder "dark". Läuft im <head>, bevor die Seite gezeichnet wird,
// und setzt <html data-theme="light|dark">. Alle dunklen Stile hängen an diesem Attribut.
(function () {
  var KEY = 'onota.theme', mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  function pref() { try { var v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'system'; } catch (e) { return 'system'; } }
  function resolved(p) { return p === 'system' ? (mq && mq.matches ? 'dark' : 'light') : p; }
  function apply() {
    var t = resolved(pref()), h = document.documentElement;
    h.setAttribute('data-theme', t); h.style.colorScheme = t;
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', t === 'dark' ? '#121214' : '#ffffff');
  }
  window.OnotaTheme = {
    get: pref,
    set: function (p) { try { if (p === 'system') localStorage.removeItem(KEY); else localStorage.setItem(KEY, p); } catch (e) {} apply(); document.dispatchEvent(new CustomEvent('onota-theme')); },
    resolved: function () { return document.documentElement.getAttribute('data-theme'); }
  };
  if (mq && mq.addEventListener) mq.addEventListener('change', function () { if (pref() === 'system') apply(); });
  apply();
})();
