# Hinweise für Claude

- Sprache: Deutsch. Auftraggeber: Julian (Brötchenservice Rude, Schlemmergrill GmbH).
- Inhalte der Startseite ändern: nur `src/Main.dc.html` (Canvas-Format: `{{platzhalter}}`, `<sc-for>`, `<sc-if>`, Logik in `class Component`). Danach `node tools/build.js` laufen lassen und im Browser prüfen.
- Dieselbe Datei liegt im Claude-Design-Canvas „rude. – Website-Entwurf“ (`project/Main.dc.html`). Änderungen nach Möglichkeit an beiden Stellen gleich halten; `/_blob/…`-Adressen werden beim Bauen über `ASSETS` in `tools/build.js` auf Dateien in `public/assets/` umgebogen.
- Mittagstisch-Preis: `MT_PREIS`; Ausnahmen als 6. Wert im Tages-Array.
- Push auf `main` = live (GitHub Action lädt `public/` per SFTP nach `/rude-site`). Vorher immer bauen und testen.
- Keine Passwörter oder Zugangsdaten ins Repo – das Repo ist öffentlich.
