// Baut einfache Unterseiten (Impressum, Datenschutz, 404) aus src/seiten/*.md
const fs = require('fs');
const path = require('path');

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function inline(s) {
  return esc(s).replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, t, u) => '<a href="' + u.replace(/"/g, '&quot;') + '">' + t + '</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}
function md(text) {
  const bloecke = text.trim().split(/\n\s*\n/);
  return bloecke.map((b) => {
    const h = b.match(/^(#{1,4})\s+(.*)$/);
    if (h) return '<h' + h[1].length + '>' + inline(h[2]) + '</h' + h[1].length + '>';
    if (/^- /.test(b)) return '<ul>' + b.split(/\n(?=- )/).map((li) => '<li>' + inline(li.replace(/^- /, '')) + '</li>').join('') + '</ul>';
    return '<p>' + b.split('\n').map(inline).join('<br>') + '</p>';
  }).join('\n');
}

function seite(titel, beschreibung, inhalt, tiefe, extraHead) {
  const vor = tiefe ? '../' : '';
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titel)} · Brötchenservice Rude Flensburg</title>
<meta name="description" content="${esc(beschreibung)}">
${extraHead || ''}
<link rel="icon" href="${vor}assets/img/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${vor}apple-touch-icon.png">
<style>
@font-face{font-family:'Outfit';font-style:normal;font-weight:100 900;font-display:swap;src:url(${vor}assets/fonts/outfit.woff2) format('woff2')}
body{margin:0;background:#FAF6EF;color:#13294B;font-family:'Outfit',system-ui,sans-serif;font-size:17px;line-height:1.6}
a{color:#13294B}a:hover{color:#0B1A33}
header{border-bottom:1px solid #E4DCCD;background:#FAF6EF}
.innen{max-width:820px;margin:0 auto;padding:0 24px}
header .innen{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:72px}
header img{width:120px;height:42px;display:block}
.zurueck{font-weight:600;text-decoration:none;border:2px solid #13294B;border-radius:8px;padding:8px 14px}
.zurueck:hover{background:#13294B;color:#FAF6EF}
main{padding:56px 0 80px}
h1{font-size:clamp(34px,7vw,52px);line-height:1;font-weight:800;letter-spacing:-.035em;margin:0 0 32px}
h1::after{content:'.';color:#E8892B}
h2{font-size:24px;font-weight:800;letter-spacing:-.01em;margin:40px 0 8px}
h3{font-size:19px;font-weight:600;margin:28px 0 6px}
h4{font-size:17px;font-weight:600;margin:20px 0 4px}
p,ul{margin:0 0 14px;color:#2D3748}
li{margin-bottom:6px}
footer{background:#13294B;color:#FAF6EF;padding:32px 0;font-size:15px}
footer a{color:#FAF6EF}
footer .innen{display:flex;gap:20px;flex-wrap:wrap;justify-content:space-between}
</style>
</head>
<body>
<header><div class="innen"><a href="${vor || './'}" aria-label="Zur Startseite"><img src="${vor}assets/img/logo.svg" alt="rude. – Brötchenservice Rude"></a><a class="zurueck" href="${vor || './'}">Zur Startseite</a></div></header>
<main><div class="innen">
${inhalt}
</div></main>
<footer><div class="innen"><span>Brötchenservice Rude · Rude 36 · 24941 Flensburg · <a href="tel:+4946196582">0461 96582</a></span><span><a href="${vor}impressum/">Impressum</a> · <a href="${vor}datenschutz/">Datenschutz</a></span></div></footer>
</body>
</html>
`;
}

module.exports = function (PUB) {
  const dir = path.join(__dirname, '..', 'src', 'seiten');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md'))) {
    const roh = fs.readFileSync(path.join(dir, f), 'utf8');
    const fm = roh.match(/^---\n([\s\S]*?)\n---\n/);
    const meta = {};
    if (fm) fm[1].split('\n').forEach((z) => { const i = z.indexOf(':'); meta[z.slice(0, i).trim()] = z.slice(i + 1).trim(); });
    const text = fm ? roh.slice(fm[0].length) : roh;
    const name = f.replace(/\.md$/, '');
    const ziel = path.join(PUB, name);
    fs.mkdirSync(ziel, { recursive: true });
    fs.writeFileSync(path.join(ziel, 'index.html'), seite(meta.titel || name, meta.beschreibung || '', md(text), 1,
      '<link rel="canonical" href="https://broetchen-service-rude.de/' + name + '/">'));
  }
  // 404-Seite mit absoluten Pfaden (wird von jeder Adresse aus angezeigt)
  const nf = seite('Seite nicht gefunden', 'Diese Seite gibt es nicht (mehr).',
    '<h1>hoppla</h1><p>Diese Seite gibt es nicht mehr. Unsere Brötchenkarte, den Mittagstisch und die Vorbestellung findest du auf der Startseite.</p><p><a href="/">Zur Startseite</a> · <a href="/#karte">Brötchenkarte</a> · <a href="/#mittagstisch">Mittagstisch</a> · <a href="/#bestellen">Vorbestellen</a></p>',
    0, '<meta name="robots" content="noindex">').replace(/(href|src)="(?:\.\/)?(assets|impressum|datenschutz|apple)/g, '$1="/$2').replace('href="./"', 'href="/"').replace(/href="\.\/"/g, 'href="/"');
  fs.writeFileSync(path.join(PUB, '404.html'), nf);
};
