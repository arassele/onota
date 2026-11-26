# Erzeugt alle Onota-Logo-Dateien (SVG). Die Buchstaben sind aus Strichen mit runden Enden
# konstruiert; die Maße wurden an onota-logo-source.png (Vorlage) gemessen.
# Aufruf: python3 -I entwickler/logo/trace-logo.py
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
A = HERE.parents[1] / 'public' / 'assets'
INK, LIGHT = '#141416', '#F4F4F5'
W, WA = 72, 32                  # Strichstärke Buchstaben / Fühler
BASE_C, TOP_C = 392, 208        # Mittellinie unten (Grundlinie 428 - W/2) und oben (x-Höhe 172 + W/2)
CY = (BASE_C + TOP_C) / 2       # 300
R = (BASE_C - TOP_C) / 2        # Mittellinien-Radius der runden Formen (92)

def ring(cx, r=R, cy=CY):
    return f'M{cx - r:g} {cy:g}a{r:g} {r:g} 0 1 0 {2 * r:g} 0a{r:g} {r:g} 0 1 0 {-2 * r:g} 0'
def arch(x1, x2):
    r = (x2 - x1) / 2
    return f'M{x1:g} {BASE_C}V{TOP_C + r:g}A{r:g} {r:g} 0 0 1 {x2:g} {TOP_C + r:g}V{BASE_C}'

# Maße der Vorlage (x-Mittellinien)
O1, O2 = 500, 1044
N = arch(695.5, 857.5)
T_STEM = 'M1254.5 146V318C1254.5 366 1276 392 1312 392'
T_BAR = 'M1212 210H1320'
A_STEM = 'M1595 216V392'
ANT_L = 'M402 102C432.8 97.8 463.9 114.8 470 145'
ANT_R = 'M598 102C567.2 97.8 536.1 114.8 530 145'
O1_RING = ring(O1, 96, 296)                  # erstes o ist etwas größer
RINGS = ring(O2) + ring(1495)               # o und Ring des a: Strich 70
STEMS = ' '.join([O1_RING, N, T_STEM, T_BAR, A_STEM])  # Strich 72
X0, X1, Y0, Y1 = 368, 1631, 86, 428      # Außenkanten des Schriftzugs
MX0, MX1 = 368, 632                      # Bildzeichen = erstes o mit Fühlern

def vb(x0, y0, x1, y1, pad): return f'{x0 - pad:g} {y0 - pad:g} {x1 - x0 + 2 * pad:g} {y1 - y0 + 2 * pad:g}'
def stroke(d, w, col): return f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'
def word(col): return stroke(STEMS, W, col) + stroke(RINGS, 70, col) + stroke(ANT_L + ANT_R, WA, col)
def mark(col): return stroke(O1_RING, W, col) + stroke(ANT_L + ANT_R, WA, col)
def svg(v, body): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{v}"><title>Onota</title>{body}</svg>'

WV = vb(X0, Y0, X1, Y1, 6)
for name, col in (('wordmark.svg', INK), ('wordmark-light.svg', LIGHT), ('logo-full.svg', INK)):
    (A / name).write_text(svg(WV, word(col)))
(HERE / 'wordmark-inline.svg').write_text(
    f'<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="{WV}">' + word('currentColor') + '</svg>')
MV = vb(MX0, Y0, MX1, Y1, 4)
(A / 'logo.svg').write_text(svg(MV, mark(INK)))
(A / 'logo-light.svg').write_text(svg(MV, mark(LIGHT)))

def tile(size, radius, fill=.58):
    mw, mh = MX1 - MX0, Y1 - Y0
    sc = size * fill / max(mw, mh)
    tx = (size - mw * sc) / 2 - MX0 * sc; ty = (size - mh * sc) / 2 - Y0 * sc
    return (f'<rect width="{size}" height="{size}" rx="{radius}" fill="{INK}"/>'
            f'<g transform="translate({tx:.2f} {ty:.2f}) scale({sc:.4f})">{mark(LIGHT)}</g>')
(A / 'favicon.svg').write_text(svg('0 0 96 96', tile(96, 22)))
(A / 'icon-tile.svg').write_text(svg('0 0 512 512', tile(512, 0)))
(A / 'icon-tile-round.svg').write_text(svg('0 0 512 512', tile(512, 112)))
(A / 'icon-maskable.svg').write_text(svg('0 0 512 512', tile(512, 0, .44)))   # Sicherheitszone für Android-Formen
print('ok', WV)
