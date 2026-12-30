// Kleiner Renderer für das .dc.html-Format (Design-Canvas) auf Basis von Preact.
// Wird beim Bauen (Node, für fertiges HTML) und im Browser (für die Interaktion) genutzt.
// Unterstützt: {{pfad}}-Platzhalter, <sc-for list as>, <sc-if value>, on*-Ereignisse.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.DC = factory;
})(typeof self !== 'undefined' ? self : this, function (preact) {
  const h = preact.h;
  const Fragment = preact.Fragment;
  const LOCH = /\{\{\s*([^}]+?)\s*\}\}/g;
  const GANZ = /^\{\{\s*([^}]+?)\s*\}\}$/;

  function wert(pfad, scope) {
    if (pfad === 'true') return true;
    if (pfad === 'false') return false;
    if (pfad === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(pfad)) return Number(pfad);
    if (/^'.*'$|^".*"$/.test(pfad)) return pfad.slice(1, -1);
    const teile = pfad.split('.');
    let v = scope;
    for (const t of teile) {
      if (v == null) return undefined;
      v = v[t];
    }
    return v;
  }

  function text(v) {
    return v === undefined || v === null || v === false ? '' : String(v);
  }

  function einsetzen(str, scope) {
    const g = str.match(GANZ);
    if (g) return wert(g[1], scope);
    return str.replace(LOCH, (_, p) => text(wert(p, scope)));
  }

  function attrs(a, scope) {
    const out = {};
    for (const k in a) {
      if (k.indexOf('hint-') === 0) continue;
      const v = a[k].indexOf('{{') >= 0 ? einsetzen(a[k], scope) : a[k];
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') out.class = v;
      else out[k] = v;
    }
    return out;
  }

  function kinder(liste, scope) {
    const out = [];
    for (let i = 0; i < liste.length; i++) {
      const r = knoten(liste[i], scope);
      if (r !== null && r !== undefined) out.push(r);
    }
    return out;
  }

  function knoten(n, scope) {
    if (typeof n === 'string') {
      if (n.indexOf('{{') < 0) return n;
      const g = n.match(GANZ);
      return g ? text(wert(g[1], scope)) : einsetzen(n, scope);
    }
    const tag = n[0], a = n[1], c = n[2];
    if (tag === 'sc-if') {
      const v = einsetzen(a.value || '', scope);
      return v ? h(Fragment, null, kinder(c, scope)) : null;
    }
    if (tag === 'sc-for') {
      const liste = einsetzen(a.list || '', scope) || [];
      const als = a.as || 'item';
      return h(Fragment, null, liste.map((item, i) => {
        const s = Object.create(scope);
        s[als] = item;
        s.$index = i;
        return h(Fragment, { key: i }, kinder(c, s));
      }));
    }
    return h(tag, attrs(a, scope), kinder(c, scope));
  }

  // Basisklasse, wie sie der Canvas bereitstellt
  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(o) {
      const neu = typeof o === 'function' ? o(this.state, this.props) : o;
      this.state = Object.assign({}, this.state, neu);
      if (this.__neu) this.__neu();
    }
    forceUpdate() { if (this.__neu) this.__neu(); }
  }

  function baum(ast, logik) {
    return h(Fragment, null, kinder(ast, logik.renderVals()));
  }

  // Im Browser: rendert und hält die Seite bei jeder Änderung aktuell
  function starten(ast, Klasse, ziel) {
    const logik = new Klasse({});
    let laeuft = false, nochmal = false;
    logik.__neu = function () {
      if (laeuft) { nochmal = true; return; }
      laeuft = true;
      try {
        do { nochmal = false; preact.render(baum(ast, logik), ziel); } while (nochmal);
      } finally { laeuft = false; }
    };
    logik.__neu();
    if (typeof logik.componentDidMount === 'function') logik.componentDidMount();
    return logik;
  }

  return { DCLogic, baum, starten };
});
