'use strict';
// Notizbuch-Farben (neun Töne). Ohne eigene Wahl ist ein Notizbuch grau.
(() => {
  const LIST = [['peach', 'Peach'], ['teal', 'Teal'], ['lilac', 'Lilac'], ['yellow', 'Yellow'], ['pink', 'Pink'], ['blue', 'Blue'], ['green', 'Green'], ['red', 'Red'], ['gray', 'Gray']];
  const hue = text => { let h = 0; for (const c of String(text || '').toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 6; };
  const dayStart = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const EN = { weekday: 'short', day: 'numeric', month: 'short' };
  window.OnotaColors = {
    list: LIST,
    of: b => (b && b.color) || 'gray',
    label: key => (LIST.find(c => c[0] === key) || [0, 'Gray'])[1],
    // Kurze, gut lesbare Fälligkeit: "Today 14:30", "Tomorrow", "Mon 3 Nov"
    dueShort(iso) {
      const d = new Date(iso); if (isNaN(d)) return '';
      const days = Math.round((dayStart(d) - dayStart(new Date())) / 864e5);
      const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      const hasTime = !(d.getHours() === 0 && d.getMinutes() === 0);
      const day = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days === -1 ? 'Yesterday' : d.toLocaleDateString('en-GB', EN);
      return day + (hasTime ? ' ' + time : '');
    },
    dayStart
  };
})();
