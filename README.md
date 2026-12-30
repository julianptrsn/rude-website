# broetchen-service-rude.de

Website von **Brötchenservice Rude** (Rude 36, 24941 Flensburg).

## So funktioniert's

- `src/Main.dc.html` ist die Startseite – dieselbe Datei wie im Claude-Design-Canvas „rude. – Website-Entwurf“.
  Hier stehen Brötchenkarte, Monatskarte Mittagstisch (`const MT = [...]`), Preise, Lieferzonen und alle Texte.
- `src/seiten/*.md` sind Impressum und Datenschutz.
- `public/` enthält alles, was auf den Server kommt (Bilder, PDFs, `bestellen.php`, `.htaccess`, …).
  `public/index.html` und `public/assets/js/app.js` werden beim Bauen erzeugt.
- `tools/build.js` baut aus `src/` die fertige Seite: `npm ci && node tools/build.js`.
- Jeder Push auf `main` baut die Seite und lädt sie per SFTP in den Ordner `/rude-site` auf dem IONOS-Webspace
  (`.github/workflows/deploy.yml`). Nach ca. 1–2 Minuten ist die Änderung live.

## Einmalig einrichten (GitHub › Settings › Secrets and variables › Actions)

| Secret | Wert |
| --- | --- |
| `SFTP_HOST` | `access1011685995.webspace-data.io` |
| `SFTP_USER` | SFTP-Benutzer aus IONOS (Hosting › SFTP & SSH) |
| `SFTP_PASSWORD` | Passwort dieses Benutzers |

Optional als *Variable* `SFTP_ZIEL`, falls nicht `/rude-site` (z. B. `/` bei einem SFTP-Benutzer, der nur diesen Ordner sieht).

## Monatskarte wechseln

1. In `src/Main.dc.html` das Array `MT` mit den neuen Gerichten füllen (Preis-Ausnahmen als 6. Wert, z. B. `null, 7`).
2. Neue PDF nach `public/assets/pdf/mittagstisch.pdf` legen (Vorlage: `tools/karte/karte.html`, Druck mit Chrome als A4).
3. Pushen – fertig.

## Bestellungen

`public/bestellen.php` schickt Online-Bestellungen per E-Mail an `info@broetchen-service-rude.de`.
Klappt der Versand nicht, bietet die Seite automatisch den Versand übers eigene E-Mail-Programm an.

## Livegang (31.12.2026, 14:00)

1. IONOS › Domains & SSL › broetchen-service-rude.de › Webspace-Verzeichnis anpassen: `/wordpress` → `/rude-site`.
2. Nach 1–2 Minuten https://broetchen-service-rude.de im privaten Fenster prüfen; eine Testbestellung schicken (kommt an info@).
3. GitHub › Settings › Secrets and variables › Actions › Variables: `VORSCHAU` = `aus`.
4. Zurück zur alten Seite: Webspace-Verzeichnis wieder auf `/wordpress` stellen.
