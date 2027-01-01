// Schickt die Online-Bestellung an bestellen.php. Klappt das nicht, zeigt die Seite
// automatisch den Weg per E-Mail-Programm an (wie im Entwurf).
(function () {
  var start = Date.now();
  window.rudeSenden = function (daten) {
    var nutzlast = {
      betreff: daten.betreff,
      text: daten.text,
      name: daten.name,
      mail: daten.mail,
      tel: daten.tel,
      t: Date.now() - start,
      bestellung: daten.bestellung || null
    };
    return fetch('bestellen.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nutzlast)
    })
      .then(function (r) { return r.ok ? r.json() : { ok: false }; })
      .then(function (j) { return !!(j && j.ok); })
      .catch(function () { return false; });
  };
})();
