"""Erzeugt alle Logo-Dateien von Brötchenservice Rude (Schrift als Pfade).
Aufruf: python3 tools/marke.py  (braucht fontTools und die Schriften in tools/karte/)"""
import re, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.varLib import instancer

HIER = os.path.dirname(os.path.abspath(__file__))
ZIEL = os.path.join(HIER, '..', 'src', 'marke', 'dateien')
os.makedirs(ZIEL, exist_ok=True)
KRUSTE, WEIZEN, MEHL, ESPRESSO, TOMATE = '#6B3416', '#E8B872', '#FBF6EC', '#2A1A10', '#C8402A'

zilla = TTFont(os.path.join(HIER, 'karte', 'ZillaSlab-Bold.ttf'))
fig = instancer.instantiateVariableFont(TTFont(os.path.join(HIER, 'karte', 'Figtree.ttf')), {'wght': 700})
PIK = re.search(r'd="([^"]+)"', open(os.path.join(HIER, '..', 'src', 'marke', 'broetchen-piktogramm.svg')).read()).group(1)

def text(font, s, track=0.0):
    """Pfad-Daten für Text, Grundlinie y=0, Einheiten = Font-Einheiten. Gibt (Pfade je Zeichen, Breite, oben, unten)."""
    gs = font.getGlyphSet(); cmap = font.getBestCmap(); hm = font['hmtx']; upm = font['head'].unitsPerEm
    teile, x, oben, unten = [], 0, 0, 0
    for ch in s:
        g = cmap[ord(ch)]
        pen = SVGPathPen(gs); gs[g].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
        bp = BoundsPen(gs); gs[g].draw(bp)
        if bp.bounds: oben = max(oben, bp.bounds[3]); unten = min(unten, bp.bounds[1])
        teile.append((ch, pen.getCommands()))
        x += hm[g][0] + track * upm
    return teile, x - track * upm, oben, unten

RUDE = text(zilla, 'rude.', -0.02)
def wortmarke(x, y, h, c, cp):
    """'rude.' mit Grundlinie bei y, Höhe der Oberlänge h."""
    teile, w, oben, _ = RUDE; s = h / oben
    p = ''.join(f'<path fill="{cp if ch == "." else c}" d="{d}"/>' for ch, d in teile)
    return f'<g transform="translate({x:.2f} {y:.2f}) scale({s:.5f})">{p}</g>', w * s

def pikto(x, y, w, c):
    s = w / 76
    return f'<g transform="translate({x:.2f} {y:.2f}) scale({s:.5f}) translate(-115.7 0)"><path fill="{c}" d="{PIK}"/></g>', 51 * s

def zeile(font, s, x, y, cap, c, track):
    teile, w, oben, _ = text(font, s, track)
    sc = cap / font['OS/2'].sCapHeight
    return f'<g transform="translate({x:.2f} {y:.2f}) scale({sc:.5f})"><path fill="{c}" d="{" ".join(d for _, d in teile)}"/></g>', w * sc

def svg(name, w, h, inhalt, label='rude. – Brötchenservice Rude', bg=None, rx=0):
    hg = f'<rect width="{w:.1f}" height="{h:.1f}" rx="{rx}" fill="{bg}"/>' if bg else ''
    open(os.path.join(ZIEL, name), 'w').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.1f} {h:.1f}" width="{w:.0f}" height="{h:.0f}" role="img" aria-label="{label.replace('&', '&amp;')}">{hg}{inhalt}</svg>\n')

# Hauptlogo: Piktogramm + rude.
def logo(name, c, cp, cpik, claim=None, cclaim=None):
    H = 70; pw = 76
    xh = H * zilla['OS/2'].sxHeight / RUDE[2]
    pk, ph = pikto(0, H - xh / 2 - 25.5, pw, cpik)
    wm, ww = wortmarke(pw + 16, H, H, c, cp)
    W = pw + 16 + ww; Hges = H + 3
    inhalt = pk + wm
    if claim:
        cl, cw = zeile(fig, claim, pw + 18, H + 26, 11, cclaim, 0.16)
        inhalt += cl; Hges = H + 30; W = max(W, pw + 18 + cw)
    svg(name, W, Hges, inhalt)

logo('rude-logo.svg', KRUSTE, WEIZEN, KRUSTE)
logo('rude-logo-negativ.svg', MEHL, WEIZEN, MEHL)
logo('rude-logo-claim.svg', KRUSTE, WEIZEN, KRUSTE, 'BELEGTE BRÖTCHEN & MEHR', '#5A4636')
logo('rude-logo-claim-negativ.svg', MEHL, WEIZEN, MEHL, 'BELEGTE BRÖTCHEN & MEHR', '#F2DFBF')
logo('rude-logo-einfarbig.svg', ESPRESSO, ESPRESSO, ESPRESSO)

# Voller Name: Piktogramm + Brötchenservice Rude + Slogan
def name_logo(datei, c, cs, cpik):
    pk, ph = pikto(0, 6, 74, cpik)
    nm, nw = zeile(zilla, 'Brötchenservice Rude', 92, 36, 30, c, 0)
    cl, cw = zeile(fig, 'BELEGTE BRÖTCHEN & MEHR', 93, 58, 10, cs, 0.16)
    svg(datei, 92 + max(nw, cw) + 2, 62, pk + nm + cl, 'Brötchenservice Rude – Belegte Brötchen & Mehr')
name_logo('rude-name.svg', KRUSTE, '#5A4636', KRUSTE)
name_logo('rude-name-negativ.svg', MEHL, WEIZEN, MEHL)

# Wortmarke allein
wm, ww = wortmarke(0, 70, 70, KRUSTE, WEIZEN); svg('rude-wortmarke.svg', ww, 73, wm, 'rude.')
wm, ww = wortmarke(0, 70, 70, MEHL, WEIZEN); svg('rude-wortmarke-negativ.svg', ww, 73, wm, 'rude.')

# Piktogramm
for datei, c in [('rude-piktogramm.svg', KRUSTE), ('rude-piktogramm-hell.svg', MEHL), ('rude-piktogramm-einfarbig.svg', ESPRESSO)]:
    pk, ph = pikto(0, 0, 76, c); svg(datei, 76, 51, pk, 'Brötchen-Piktogramm')

# Profilbild rund, App-Icon, Favicon
pk, _ = pikto(56, 46, 88, MEHL); _, ww0 = wortmarke(0, 0, 34, MEHL, WEIZEN); wm, ww = wortmarke(100 - ww0 / 2, 150, 34, MEHL, WEIZEN)
svg('rude-profilbild.svg', 200, 200, f'<circle cx="100" cy="100" r="100" fill="{KRUSTE}"/>' + pk + wm)
pk, _ = pikto(36, 64, 108, MEHL); svg('rude-app-icon.svg', 180, 180, pk, bg=KRUSTE, rx=42)
pk, _ = pikto(10, 32 - 51 * 44 / 76 / 2, 44, MEHL); svg('rude-favicon.svg', 64, 64, pk, bg=KRUSTE, rx=14)
print('fertig:', sorted(os.listdir(ZIEL)))
