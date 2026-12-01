/* Ancienne adresse (sorties-test-laure….pages.dev) : on emmène le profil vers venivi.fr, puis on redirige.
   Sur venivi.fr, le profil reçu est enregistré s'il n'y en a pas déjà un, puis l'adresse est nettoyée. */
(function () {
  var KEYS = ['venivi-v19', 'entracte2', 'mekoikonfe-v4', 'mekoikonfe-v6'];
  var clean = function () { try { history.replaceState(null, '', location.pathname + location.search); } catch (_) {} };
  try {
    if (/\.pages\.dev$/.test(location.hostname) && location.hostname.indexOf('sorties-test-laure') === 0) {
      var d = {}; KEYS.forEach(function (k) { var v = localStorage.getItem(k); if (v) d[k] = v; });
      var h = Object.keys(d).length ? '#migrer=' + encodeURIComponent(JSON.stringify(d)) : location.hash;
      location.replace('https://venivi.fr/' + location.search + h); return;
    }
    if (location.hash.indexOf('#migrer=') === 0) {
      var x = JSON.parse(decodeURIComponent(location.hash.slice(8)));
      if (x && typeof x === 'object' && !localStorage.getItem('venivi-v19') && !localStorage.getItem('entracte2'))
        KEYS.forEach(function (k) { if (typeof x[k] === 'string' && x[k].length < 60000) { JSON.parse(x[k]); localStorage.setItem(k, x[k]); } });
      clean();
    }
  } catch (e) { clean(); }
})();
