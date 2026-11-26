// Testet Markdown <-> Blöcke des Onota-Editors (ohne Browser): node entwickler/editor/md-test.cjs
const E = require('../../public/assets/oeditor.js');
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail = 1; };
const rt = md => E.serializeBlocks(E.parseMarkdown(md));
// 1) Kanonische Texte bleiben Zeichen für Zeichen gleich
const same = {
  'Überschriften': '# One\n\n## Two\n\n### Three\n\n#### Four\n\n###### Six',
  'Absatz mit weichem Umbruch': 'First line\nsecond line\n\nNext paragraph',
  'Aufzählung': '- a\n- b\n- c',
  'Verschachtelt': '- a\n    - b\n        - c\n- d',
  'Nummeriert': '1. one\n2. two\n3. three',
  'Gemischt verschachtelt': '1. one\n    - sub\n    - sub2\n2. two',
  'Aufgaben': '- [ ] open\n- [x] done\n- [ ] empty later',
  'Zitat': '> a quote\n> second line',
  'Code': '```js\nconst a = 1;\n\nconst b = 2;\n```',
  'Code ohne Sprache': '```\nplain\n```',
  'Trennlinie': 'above\n\n---\n\nbelow',
  'Tabelle bleibt erhalten': '| a | b |\n|---|---|\n| 1 | 2 |\n\nafter',
  'HTML bleibt erhalten': '<div class="x">\n  <b>hi</b>\n</div>\n\nafter',
  'Bild bleibt erhalten': '![alt](img.png)\n\ntext',
  'Einrückungs-Code': 'text\n\n    indented code\n    more',
  'Setext-Überschrift bleibt': 'Title\n=====\n\ntext',
  'Inline': '**bold** and *italic* and `code` and ~~gone~~ and [link](https://example.com/a?b=1)',
  'Liste mit Fortsetzungszeile': '- item one\n  continued\n- item two',
  'Zitat mit Liste (roh)': '> - a\n> - b',
  'Leere Überschrift': '#\n\ntext'
};
for (const [name, md] of Object.entries(same)) { const out = rt(md); ok(out === md, 'Rundlauf: ' + name + (out === md ? '' : '\n--- erwartet\n' + md + '\n--- erhalten\n' + out)); }
// 2) Normalisierung (Ergebnis ist stabil)
const norm = {
  '* a\n* b\n': '- a\n- b', '+ a': '- a', '\n\n\ntext\n\n\n\nmore\n\n': 'text\n\nmore', '1) a\n2) b': '1. a\n2. b',
  '- a\n\n- b': '- a\n- b', '***': '---', '___': '---', '# T #': '# T', '~~~\ncode\n~~~': '```\ncode\n```', '5. five\n9. nine': '1. five\n2. nine'
};
for (const [src, want] of Object.entries(norm)) { const out = rt(src); ok(out === want, 'Normalisiert: ' + JSON.stringify(src) + ' -> ' + JSON.stringify(out)); ok(rt(out) === out, '  stabil'); }
// 3) Typen
const types = md => E.parseMarkdown(md).map(b => b.t + (b.lv ? b.lv : '') + (b.ind ? '/' + b.ind : '')).join(' ');
ok(types('# a\n\ntext\n\n- x\n    - y\n- [ ] t\n\n1. n\n\n> q\n\n```\nc\n```\n\n---') === 'h1 p ul ul/1 task ol quote code hr', 'Blocktypen erkannt');
ok(types('| a |\n|---|\n| 1 |') === 'raw', 'Tabelle = raw');
ok(types('x\n---') === 'raw', 'Setext = raw');
ok(E.parseMarkdown('- [x] done')[0].ck === true, 'Aufgabe abgehakt');
// 4) Inline-HTML
const h = E.inlineToHtml;
ok(h('**b** *i* ~~s~~ `c`') === '<strong>b</strong> <em>i</em> <s>s</s> <code>c</code>', 'Inline-Formate');
ok(h('[x](https://a.b/c)') === '<a href="https://a.b/c" target="_blank" rel="noopener noreferrer">x</a>', 'Link');
ok(!h('[x](javascript:alert(1))').includes('<a '), 'javascript:-Links werden nicht zu Links');
ok(h('<script>alert(1)</script>') === '&lt;script&gt;alert(1)&lt;/script&gt;', 'HTML wird maskiert');
ok(h('a<img src=x onerror=alert(1)>') === 'a&lt;img src=x onerror=alert(1)&gt;', 'img-Tag wird maskiert');
ok(h('snake_case_word and 2*3*4') === 'snake_case_word and 2*3*4', 'Unterstriche/Sterne im Wort bleiben Text');
ok(h('\\*not italic\\*') === '*not italic*', 'Escapes werden aufgelöst');
ok(h('`a*b*c`') === '<code>a*b*c</code>', 'Code ohne Formatierung');
ok(h('line1\nline2') === 'line1<br>line2', 'Zeilenumbruch');
ok(h('"quote" & <b>') === '&quot;quote&quot; &amp; &lt;b&gt;', 'Sonderzeichen');
// 5) Absatz, der wie Markdown aussieht, wird beim Speichern geschützt
const p = [{ t: 'p', text: '# not a heading' }, { t: 'p', text: '- not a list' }, { t: 'p', text: '1. not numbered' }, { t: 'p', text: '> not quote' }];
const out = E.serializeBlocks(p); const back = E.parseMarkdown(out);
ok(back.length === 4 && back.every(b => b.t === 'p'), 'Absätze mit Markdown-Anfang bleiben Absätze');
// 6) Leere Absätze verschwinden, Struktur bleibt
ok(E.serializeBlocks([{ t: 'p', text: 'a' }, { t: 'p', text: '' }, { t: 'p', text: 'b' }]) === 'a\n\nb', 'Leere Absätze werden übersprungen');
ok(E.serializeBlocks([{ t: 'code', text: 'x```y', lang: '' }]) === '````\nx```y\n````', 'Code mit Backticks nutzt längeren Zaun');
ok(E.serializeBlocks([{ t: 'ol', ind: 0, text: 'a' }, { t: 'ul', ind: 1, text: 'b' }, { t: 'ol', ind: 0, text: 'c' }]) === '1. a\n    - b\n2. c', 'Nummerierung läuft nach Unterliste weiter');
// 7) Große Notiz
const big = Array.from({ length: 3000 }, (_, i) => (i % 5 === 0 ? '## Part ' + i : '- item ' + i + ' **x**')).join('\n');
const t0 = Date.now(); const o = rt(big); ok(Date.now() - t0 < 500, 'Große Notiz (3000 Zeilen) in ' + (Date.now() - t0) + ' ms');
process.exit(fail);
