// Baut die Brötchenkarte (A4-PDF) aus den Belägen in src/Main.dc.html.
// Aufruf: node tools/karte/broetchenkarte.js  → public/assets/pdf/broetchenkarte.pdf
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HIER = __dirname;
const ROOT = path.join(HIER, '..', '..');
const src = fs.readFileSync(path.join(ROOT, 'src/Main.dc.html'), 'utf8');
const roh = src.match(/const BELAEGE = (\[[\s\S]*?\n    \])\.map/)[1];
const BELAEGE = new Function('return ' + roh)();
const logo = fs.readFileSync(path.join(ROOT, 'public/assets/img/logo.svg'), 'utf8').trim();
const pik = fs.readFileSync(path.join(ROOT, 'public/assets/img/piktogramm.svg'), 'utf8').trim();

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const gruppen = [];
BELAEGE.forEach(([g, name, detail, preis, veg, neu]) => {
  let x = gruppen.find((y) => y.name === g);
  if (!x) gruppen.push(x = { name: g, items: [] });
  x.items.push({ name, detail, preis, veg, neu });
});
const links = ['Fleisch & Wurst', 'Ei, Käse & Frisches'];
const spalte = (namen) => gruppen.filter((g) => namen.includes(g.name)).map((g) => `<section><h3>${esc(g.name)}</h3>${g.items.map((i) =>
  `<div class="r"><div><div class="g">${esc(i.name)}${i.veg ? ' <span class="v">' + (i.veg === 2 ? 'vegan' : 'vegetarisch') + '</span>' : ''}${i.neu ? ' <span class="n">Neu</span>' : ''}</div>${i.detail ? `<div class="b">${esc(i.detail)}</div>` : ''}</div><div class="p">${i.preis} €</div></div>`).join('')}</section>`).join('');
const rechts = gruppen.map((g) => g.name).filter((n) => !links.includes(n));

const html = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><style>
@font-face{font-family:Figtree;src:url(Figtree.ttf);font-weight:300 900}@font-face{font-family:Zilla;src:url(ZillaSlab-Bold.ttf);font-weight:700}
@page{size:A4;margin:0}*{box-sizing:border-box;margin:0}
body{font-family:Figtree;color:#2A1A10;background:#FBF6EC;width:210mm;height:297mm;padding:13mm 14mm 10mm;display:flex;flex-direction:column}
.top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1.5px solid #2A1A10;padding-bottom:5mm}
.top svg{width:44mm;height:auto}.adr{text-align:right;font-size:8.5pt;line-height:1.5}.adr b{font-weight:800}
.k{margin-top:6mm;font-size:8pt;font-weight:700;letter-spacing:.14em;color:#B23A26;text-transform:uppercase}
h1{font-family:Zilla;font-size:34pt;font-weight:700;line-height:1.05}h1 i{font-style:normal;color:#E8B872}
.lead{font-size:9.5pt;color:#5A4636;margin-top:1.5mm}
.grid{display:grid;grid-template-columns:1fr 1fr;column-gap:9mm;margin-top:5mm}
section{margin-bottom:4.5mm}
h3{font-family:Zilla;font-size:14.5pt;font-weight:700;color:#B23A26;border-bottom:1.6px solid #B23A26;padding-bottom:1.3mm;margin-bottom:.5mm}
.r{display:flex;justify-content:space-between;gap:4mm;padding:1.35mm 0;border-bottom:1px solid #EADBC2}
.g{font-family:Zilla;font-size:10.5pt;font-weight:700;line-height:1.2}.b{font-size:7.8pt;color:#5A4636;margin-top:.3mm}
.v{font-family:Figtree;font-size:6.5pt;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#5E8C3A;margin-left:1mm}
.n{font-family:Figtree;font-size:6.5pt;font-weight:800;letter-spacing:.08em;line-height:1;text-transform:uppercase;color:#FBF6EC;background:#B23A26;border-radius:1mm;padding:.5mm 1.3mm;margin-left:1mm;display:inline-block;vertical-align:.3mm}
.p{font-size:10pt;font-weight:700;white-space:nowrap}
.box{margin-top:auto;background:#6B3416;color:#FBF6EC;border-radius:4mm;padding:5mm 6mm;display:grid;grid-template-columns:auto 1fr;gap:7mm;font-size:9pt;line-height:1.45}
.box b{color:#E8B872;font-weight:800;display:block;font-size:10pt}
.angebot{display:flex;gap:4mm;align-items:center;margin-top:3.5mm;font-size:8.5pt;color:#5A4636}
.angebot svg{width:9mm;height:auto}
.foot{display:flex;justify-content:space-between;font-size:7.5pt;color:#5A4636;border-top:1px solid #EADBC2;margin-top:3mm;padding-top:2mm}
</style></head><body>
<div class="top">${logo}<div class="adr"><b>Brötchenservice Rude</b><br>Belegte Brötchen &amp; Mehr<br>Rude 36 · 24941 Flensburg<br>0461 96582 · info@broetchen-service-rude.de</div></div>
<div class="k">Belegte Brötchen &amp; Schnitten</div><h1>Brötchenkarte<i>.</i></h1>
<p class="lead">Halbe Brötchen, jeden Morgen ab 5 Uhr frisch und von Hand belegt. <br>Mo–Fr 5–11 Uhr – im Laden, zum Mitnehmen oder geliefert.</p>
<div class="grid"><div>${spalte(links)}</div><div>${spalte(rechts)}</div></div>
<div class="box"><div><b>Brötchensorte</b>Weizenbrötchen · Bauernbrötchen&nbsp;+0,10&nbsp;€ · Mehrkornbrötchen&nbsp;+0,20&nbsp;€<br>Gern auch ohne Zwiebeln oder ohne Butter.</div><div><b>Vorbestellen</b>Online, per E-Mail oder ab 4 Uhr unter 0461&nbsp;96582.<br>Ab 15&nbsp;Brötchen bitte am Vortag.</div></div>
<div class="angebot">${pik}<span>Außerdem: Mittagstisch Mo–Fr 11–13 Uhr · Platten &amp; Catering · Lieferung in Flensburg und Umland</span></div>
<div class="foot"><span>broetchen-service-rude.de</span><span>Preise inkl. MwSt.</span></div>
</body></html>`;
const htmlDatei = path.join(HIER, 'broetchenkarte.html');
fs.writeFileSync(htmlDatei, html);
const ziel = path.join(ROOT, 'public/assets/pdf/broetchenkarte.pdf');
execFileSync('google-chrome', ['--headless', '--no-sandbox', '--disable-gpu', '--no-pdf-header-footer', '--print-to-pdf=' + ziel, htmlDatei], { stdio: 'ignore' });
console.log('Fertig: ' + ziel);
