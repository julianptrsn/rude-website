// Baut die fertige Website aus src/Main.dc.html (Canvas-Format) nach public/.
// Aufruf: node tools/build.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const preact = require('preact');
const renderToString = require('preact-render-to-string').default || require('preact-render-to-string');
const { parseDocument } = require('htmlparser2');
const DC = require('./dc-runtime.js')(preact);

const ROOT = path.join(__dirname, '..');
const PUB = path.join(ROOT, 'public');
const SITE = 'https://broetchen-service-rude.de';
const src = fs.readFileSync(path.join(ROOT, 'src/Main.dc.html'), 'utf8');

// Dateien aus dem Canvas → Dateien der Website
const ASSETS = {
  'da14ae27d24289ed4c28880229b7f6b6': 'assets/img/logo.svg',
  '113dd4eecca47e085cb2d9928d7af066': 'assets/img/logo-negativ.svg',
  '83dd6010c90daf3ed9428678b5d92ba3': 'assets/img/hero-broetchen.webp',
  '0d970d572215ab56a541313425fd8c0b': 'assets/img/piktogramm.svg',
  'f70c7abef97e1b67fbb65a2fdb68e76e': 'assets/img/piktogramm-hell.svg',
  'b6f65e57249b2da374961dc573fc5584': 'assets/img/catering-platte-1.webp',
  '8257749f42e8a0a7dd0e87da2836c883': 'assets/img/catering-platte-2.webp',
  '4eee1a3f45fbd280f486c4c4deca0389': 'assets/pdf/broetchenkarte.pdf',
};
// PDFs der Monatskarte wechseln: jede /_blob/-PDF, die nicht oben steht, gilt als Mittagstisch
// Dateiversion anhängen, damit Browser nach Änderungen nicht die alte Datei aus dem Cache zeigen
function mitVersion(datei) {
  const voll = path.join(__dirname, '..', 'public', datei);
  const h = require('crypto').createHash('md5').update(require('fs').readFileSync(voll)).digest('hex').slice(0, 8);
  return datei + '?v=' + h;
}
function assetsErsetzen(t) {
  return t.replace(/\/_blob\/([a-f0-9]{32})/g, (m, id) => mitVersion(ASSETS[id] || 'assets/pdf/mittagstisch.pdf'));
}

const zwischen = (a, b) => {
  const i = src.indexOf(a);
  const j = src.indexOf(b, i + a.length);
  if (i < 0 || j < 0) throw new Error('Nicht gefunden: ' + a);
  return src.slice(i + a.length, j);
};

const helmet = zwischen('<helmet>', '</helmet>');
const xdc = zwischen('</helmet>', '</x-dc>');
const skriptStart = src.indexOf('<script type="text/x-dc"');
const skript = src.slice(src.indexOf('>', skriptStart) + 1, src.indexOf('</script>', skriptStart));

// Styles aus dem Canvas (ohne Google-Fonts-Links)
const styles = [...helmet.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');

// Vorlage: Links zu Impressum/Datenschutz als echte Seiten
let vorlage = assetsErsetzen(xdc)
  .replace(/href="#impressum"/g, 'href="impressum/"')
  .replace(/href="#datenschutz"/g, 'href="datenschutz/"');

// HTML → kompakter Baum
const dom = parseDocument(vorlage, { lowerCaseAttributeNames: false, lowerCaseTags: false, recognizeSelfClosing: true, decodeEntities: true });
function zuBaum(n) {
  if (n.type === 'text') {
    if (/^\s+$/.test(n.data)) return n.data.indexOf('\n') >= 0 ? ' ' : n.data;
    return n.data;
  }
  if (n.type === 'comment' || n.type === 'directive') return null;
  if (n.type === 'tag' || n.type === 'script' || n.type === 'style') {
    return [n.name, n.attribs || {}, (n.children || []).map(zuBaum).filter((x) => x !== null)];
  }
  return null;
}
const ast = dom.children.map(zuBaum).filter((x) => x !== null);

// Logik-Klasse
const logikCode = assetsErsetzen(skript);
const Klasse = new Function('DCLogic', logikCode + '\n;return Component;')(DC.DCLogic);

// Fertiges HTML vorab erzeugen (für Google, KI-Suche und schnelles erstes Bild)
const vorab = renderToString(DC.baum(ast, new Klasse({})));

// app.js: Preact + Renderer + Logik + Start
const preactUmd = fs.readFileSync(path.join(ROOT, 'node_modules/preact/dist/preact.min.umd.js'), 'utf8');
const runtime = fs.readFileSync(path.join(__dirname, 'dc-runtime.js'), 'utf8');
const versand = fs.readFileSync(path.join(__dirname, 'versand.js'), 'utf8');
const app = [
  preactUmd,
  runtime,
  versand,
  '(function(){var D=DC(preact);',
  'var Component=(function(DCLogic){' + logikCode + '\n;return Component;})(D.DCLogic);',
  'var AST=' + JSON.stringify(ast) + ';',
  'D.starten(AST,Component,document.getElementById("app"));',
  '})();',
].join('\n');
fs.mkdirSync(path.join(PUB, 'assets/js'), { recursive: true });
fs.writeFileSync(path.join(PUB, 'assets/js/app.js'), app);
const v = (f) => crypto.createHash('md5').update(fs.readFileSync(path.join(PUB, f))).digest('hex').slice(0, 8);

const titel = (src.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || 'Brötchenservice Rude';
const beschreibung = 'Brötchenservice Rude – Belegte Brötchen & Mehr: belegte Brötchen ab 5 Uhr, Mittagstisch Mo–Fr 11–13 Uhr, Platten und Catering in Flensburg. Abholen in Rude 36 oder liefern lassen. Jetzt online vorbestellen.';
const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FoodEstablishment',
  '@id': SITE + '/#betrieb',
  name: 'Brötchenservice Rude',
  alternateName: 'rude.',
  description: 'Brötchenservice in Flensburg-Südstadt für belegte Brötchen, belegte Schnitten, Mittagstisch und Catering. Keine Bäckerei – wir belegen.',
  url: SITE + '/',
  telephone: '+49 461 96582',
  email: 'info@broetchen-service-rude.de',
  image: SITE + '/assets/img/belegte-broetchen-flensburg.jpg',
  logo: SITE + '/assets/img/logo.svg',
  slogan: 'Belegte Brötchen & Mehr',
  priceRange: '€',
  servesCuisine: ['Belegte Brötchen', 'Hausmannskost', 'Smørrebrød'],
  address: { '@type': 'PostalAddress', streetAddress: 'Rude 36', postalCode: '24941', addressLocality: 'Flensburg', addressRegion: 'Schleswig-Holstein', addressCountry: 'DE' },
  geo: { '@type': 'GeoCoordinates', latitude: 54.7726847, longitude: 9.4296847 },
  openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '05:00', closes: '13:00' }],
  areaServed: ['Flensburg', 'Harrislee', 'Glücksburg', 'Handewitt', 'Hürup', 'Wees', 'Jarplund-Weding', 'Großenwiehe', 'Wanderup', 'Tarp'],
  hasMenu: SITE + '/#karte',
  hasMap: 'https://www.google.com/maps/place/Br%C3%B6tchenservice+Rude/@54.7726847,9.4296847,17z',
  currenciesAccepted: 'EUR',
  keywords: 'belegte Brötchen Flensburg, Brötchenservice Flensburg, Mittagstisch Flensburg, Catering Flensburg, Frühstück Büro Flensburg',
  acceptsReservations: false,
  parentOrganization: { '@type': 'Organization', name: 'Schlemmergrill GmbH' },
  sameAs: ['https://www.google.com/maps/place/Br%C3%B6tchenservice+Rude/@54.7726847,9.4296847,17z/data=!4m6!3m5!1s0x47b343a08142e347:0x88af1a67ebc323f7'],
};

const webseite = { '@context': 'https://schema.org', '@type': 'WebSite', '@id': SITE + '/#website', name: 'Brötchenservice Rude', alternateName: ['rude.', 'Brötchen-Service Rude'], url: SITE + '/', inLanguage: 'de-DE', publisher: { '@id': SITE + '/#betrieb' } };

const FONT = "@font-face{font-family:'Figtree';font-style:normal;font-weight:300 900;font-display:swap;src:url(" + mitVersion('assets/fonts/figtree.woff2') + ") format('woff2')}@font-face{font-family:'Zilla Slab';font-style:normal;font-weight:600 700;font-display:swap;src:url(" + mitVersion('assets/fonts/zilla-slab-700.woff2') + ") format('woff2')}";

const html = `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titel}</title>
<meta name="description" content="${beschreibung}">
<link rel="canonical" href="${SITE}/">
<meta property="og:type" content="website">
<meta property="og:title" content="Brötchenservice Rude – Belegte Brötchen &amp; Mehr in Flensburg">
<meta property="og:description" content="Belegte Brötchen, Mittagstisch und Catering aus Flensburg-Rude. Abholen oder liefern lassen.">
<meta property="og:url" content="${SITE}/">
<meta property="og:image" content="${SITE}/assets/img/belegte-broetchen-flensburg.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="de_DE">
<meta name="geo.region" content="DE-SH">
<meta name="geo.placename" content="Flensburg">
<meta name="geo.position" content="54.7726847;9.4296847">
<meta name="ICBM" content="54.7726847, 9.4296847">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#6B3416">
<link rel="icon" href="${mitVersion('assets/img/favicon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="preload" href="${mitVersion('assets/fonts/zilla-slab-700.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${mitVersion('assets/fonts/figtree.woff2')}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${mitVersion('assets/img/hero-broetchen.webp')}" as="image" fetchpriority="high">
<style>
${FONT}
${styles.trim()}
html{scroll-behavior:smooth}
@media (prefers-reduced-motion: reduce){html{scroll-behavior:auto}}
</style>
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
<script type="application/ld+json">${JSON.stringify(webseite)}</script>
</head>
<body>
<div id="app">${vorab}</div>
<noscript><p style="font-family:system-ui,sans-serif;text-align:center;padding:16px">Für die Online-Vorbestellung bitte JavaScript einschalten – oder einfach anrufen: <a href="tel:+4946196582">0461 96582</a>.</p></noscript>
<script src="assets/js/app.js?v=${v('assets/js/app.js')}" defer></script>
</body>
</html>
`;
fs.writeFileSync(path.join(PUB, 'index.html'), html);

// Rechtliche Seiten aus src/seiten/*.md
require('./seiten.js')(PUB, FONT);

console.log('Fertig: public/index.html (' + Math.round(html.length / 1024) + ' KB), app.js (' + Math.round(app.length / 1024) + ' KB)');
