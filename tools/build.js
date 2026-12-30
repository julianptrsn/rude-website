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
  'ed1ea12fbe17eee918579e4bbd7faec8': 'assets/img/logo.svg',
  'd54e5c5f8a812584e082aed387ccc43a': 'assets/img/logo-negativ.svg',
  '2d271774c34d7d75ed7312f6debf7710': 'assets/img/hero.webp',
  'b6f65e57249b2da374961dc573fc5584': 'assets/img/catering-platte-1.webp',
  '8257749f42e8a0a7dd0e87da2836c883': 'assets/img/catering-platte-2.webp',
  'd4adac8db4da003007cc6257d8c4099f': 'assets/pdf/broetchenkarte.pdf',
};
// PDFs der Monatskarte wechseln: jede /_blob/-PDF, die nicht oben steht, gilt als Mittagstisch
function assetsErsetzen(t) {
  return t.replace(/\/_blob\/([a-f0-9]{32})/g, (m, id) => {
    if (ASSETS[id]) return ASSETS[id];
    return 'assets/pdf/mittagstisch.pdf';
  });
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
const beschreibung = 'Belegte Brötchen ab 5 Uhr, Mittagstisch Mo–Fr 11–13 Uhr und Catering in Flensburg. Abholen in Rude 36 oder liefern lassen. Jetzt online vorbestellen.';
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
  priceRange: '€',
  servesCuisine: ['Belegte Brötchen', 'Hausmannskost', 'Smørrebrød'],
  address: { '@type': 'PostalAddress', streetAddress: 'Rude 36', postalCode: '24941', addressLocality: 'Flensburg', addressRegion: 'Schleswig-Holstein', addressCountry: 'DE' },
  geo: { '@type': 'GeoCoordinates', latitude: 54.7726847, longitude: 9.4296847 },
  openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '05:00', closes: '13:00' }],
  areaServed: ['Flensburg', 'Harrislee', 'Glücksburg', 'Handewitt', 'Hürup', 'Wees', 'Jarplund-Weding', 'Großenwiehe', 'Wanderup', 'Tarp'],
  hasMenu: SITE + '/#karte',
  acceptsReservations: false,
  parentOrganization: { '@type': 'Organization', name: 'Schlemmergrill GmbH' },
  sameAs: ['https://www.google.com/maps/place/Br%C3%B6tchenservice+Rude/@54.7726847,9.4296847,17z/data=!4m6!3m5!1s0x47b343a08142e347:0x88af1a67ebc323f7'],
};

const FONT = "@font-face{font-family:'Outfit';font-style:normal;font-weight:100 900;font-display:swap;src:url(assets/fonts/outfit.woff2) format('woff2')}";

const html = `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titel}</title>
<meta name="description" content="${beschreibung}">
<link rel="canonical" href="${SITE}/">
<meta property="og:type" content="website">
<meta property="og:title" content="Brötchenservice Rude – frisch belegt in Flensburg">
<meta property="og:description" content="Belegte Brötchen, Mittagstisch und Catering aus Flensburg-Rude. Abholen oder liefern lassen.">
<meta property="og:url" content="${SITE}/">
<meta property="og:image" content="${SITE}/assets/img/belegte-broetchen-flensburg.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="de_DE">
<meta name="geo.region" content="DE-SH">
<meta name="geo.placename" content="Flensburg">
<meta name="theme-color" content="#13294B">
<link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="preload" href="assets/fonts/outfit.woff2" as="font" type="font/woff2" crossorigin>
<style>
${FONT}
${styles.trim()}
html{scroll-behavior:smooth}
@media (prefers-reduced-motion: reduce){html{scroll-behavior:auto}}
</style>
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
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
