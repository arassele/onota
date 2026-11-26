#!/usr/bin/env python3
"""Baut aus public/ eine einzelne, ohne Server nutzbare Demo-Datei (demo/onota-demo.html) mit englischen Beispieldaten."""
import base64, re, sys, pathlib
root = pathlib.Path(__file__).resolve().parents[2]
pub = root / 'public'; out = root / 'demo' / 'onota-demo.html'
def b64(p, mime): return f'data:{mime};base64,' + base64.b64encode((pub / p).read_bytes()).decode()
shell = (pub / 'shell.html').read_text()
logo = b64('assets/logo.svg', 'image/svg+xml'); logo_l = b64('assets/logo-light.svg', 'image/svg+xml'); glogo = b64('assets/google-logo.png', 'image/png'); fav = b64('assets/favicon.svg', 'image/svg+xml')
def swap_assets(text):
    text = re.sub(r'assets/logo\.svg(\?v=[0-9.]+)?', lambda m: logo, text)
    text = re.sub(r'assets/logo-light\.svg(\?v=[0-9.]+)?', lambda m: logo_l, text)
    return text.replace('assets/google-logo.png', glogo)
def css_inline(m):
    path = m.group(1); css = (pub / path).read_text()
    css = re.sub(r'url\((?:"|\')?(fonts/[^)"\']+\.woff2)(?:"|\')?\)', lambda f: f'url({b64("assets/" + f.group(1), "font/woff2")})', css)
    return f'<style>/* {path} */\n{swap_assets(css)}\n</style>'
html = re.sub(r'<link rel="stylesheet" href="(assets/[^"?]+\.css)(?:\?[^"]*)?">', css_inline, shell)
scripts = re.findall(r'<script[^>]*src="(assets/[^"?]+\.js)[^"]*"[^>]*></script>', html)
html = re.sub(r'<script[^>]*src="assets/[^"]+"[^>]*></script>', lambda m: m.group(0) if 'theme.js' in m.group(0) else '', html)
theme = (pub / 'assets/theme.js').read_text()
html = re.sub(r'<script src="assets/theme\.js[^"]*"></script>', lambda m: f'<script>{theme}</script>', html)
html = re.sub(r'<link rel="(?:manifest|preload|apple-touch-icon)"[^>]*>', '', html)
html = re.sub(r'<link rel="icon" href="assets/favicon-32[^>]*>', '', html)
html = re.sub(r'<link rel="icon" href="assets/favicon\.svg[^>]*>', f'<link rel="icon" href="{fav}" type="image/svg+xml">', html)
html = html.replace('<title>Onota</title>', '<title>Onota · Demo</title>')
html = swap_assets(html)
order = ['assets/oeditor.js'] + [s for s in scripts if s not in ('assets/theme.js', 'assets/oeditor.js')]
blocks = [f'<script>/* demo-mock.js */\n{(root / "entwickler/demo/demo-mock.js").read_text()}\n</script>']
for s in order:
    js = swap_assets((pub / s).read_text())
    if s == 'assets/features.js': js = js.replace("navigator.serviceWorker.register('sw.js')", "Promise.resolve()")
    js = js.replace('document.currentScript.src', 'location.href')
    js = re.sub(r"const scope=new URL\('\.\./',[^;]*\.pathname;", "const scope='/onota-demo/';", js)
    blocks.append(f'<script>/* {s} */\n{js}\n</script>')
style = '<style>#demo-banner{position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:9000;font-size:12px;max-width:calc(100vw - 24px);padding:5px 12px;border-radius:999px;background:rgba(24,24,27,.86);color:#fff;font:500 12px/1.3 Inter,system-ui,sans-serif;pointer-events:none;text-align:center}</style>'
html = html.replace('</head>', style + '</head>', 1).replace('</body>', '\n'.join(blocks) + '\n</body>', 1)
out.parent.mkdir(exist_ok=True); out.write_text(html)
print(out, round(out.stat().st_size / 1024), 'KB;', len(order), 'scripts')
