/* Venivi — ouverture à la première visite : on touche le billet, « cling », le talon se déchire et la page s'ouvre.
   Une seule fois par appareil ; jamais si le téléphone demande de réduire les animations.
   Le son ne peut partir qu'après un geste de la personne (règle des navigateurs) : c'est ce toucher qui le déclenche. */
(function () {
  var KEY = 'venivi-intro';
  try {
    if (localStorage.getItem(KEY) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  } catch (e) { return; }
  var done = function () { try { localStorage.setItem(KEY, '1'); } catch (e) {} };
  var svg = '<svg viewBox="0 0 300 240" aria-hidden="true">'
    + '<defs><mask id="vvl"><rect width="300" height="240" fill="#fff"/><polygon points="60,84 106,84 116,114 126,84 172,84 116,176" fill="#000"/></mask>'
    + '<mask id="vvr"><rect width="300" height="240" fill="#fff"/><circle cx="251" cy="88" r="14" fill="#000"/><rect x="240" y="112" width="22" height="66" rx="11" fill="#000"/></mask></defs>'
    + '<g class="vv-l"><path d="M38 10H196A16 16 0 0 0 212 26V214A16 16 0 0 0 196 230H38A28 28 0 0 1 10 202V38A28 28 0 0 1 38 10Z" mask="url(#vvl)"/></g>'
    + '<g class="vv-r"><path d="M228 10H262A28 28 0 0 1 290 38V202A28 28 0 0 1 262 230H228A16 16 0 0 0 212 214V26A16 16 0 0 0 228 10Z" mask="url(#vvr)"/></g>'
    + '<line class="vv-p" x1="212" y1="34" x2="212" y2="206"/></svg>';
  function sound() {
    try {
      var A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      var ac = new A(), t = ac.currentTime;
      [[1568, .35], [2093, .28], [3136, .12]].forEach(function (x, i) {
        var o = ac.createOscillator(), v = ac.createGain(), s = t + i * .03;
        o.type = 'sine'; o.frequency.value = x[0]; v.gain.setValueAtTime(.0001, s);
        v.gain.exponentialRampToValueAtTime(x[1], s + .01); v.gain.exponentialRampToValueAtTime(.0001, t + 1.3);
        o.connect(v); v.connect(ac.destination); o.start(s); o.stop(t + 1.4);
      });
      var n = ac.createBuffer(1, Math.floor(ac.sampleRate * .28), ac.sampleRate), d = n.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) * (Math.random() < .35 ? 1 : .25);
      var b = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      b.buffer = n; f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = .8; g.gain.value = .5;
      b.connect(f); f.connect(g); g.connect(ac.destination); b.start(t + .12);
      setTimeout(function () { try { ac.close(); } catch (e) {} }, 2000);
    } catch (e) {}
  }
  function mount() {
    var o = document.createElement('div');
    o.className = 'vv-intro';
    o.innerHTML = '<button type="button" class="vv-ticket" aria-label="Entrer dans Venivi : déchirer le billet">' + svg + '</button>'
      + '<p class="vv-hint">Touchez le billet pour entrer</p>';
    document.body.appendChild(o);
    var btn = o.querySelector('button');
    var key;
    var open = function () {
      document.removeEventListener('keydown', key);
      if (o.classList.contains('torn')) return;
      sound(); done(); o.classList.add('torn');
      setTimeout(function () { o.remove(); }, 1000);
    };
    btn.addEventListener('click', open);
    key = function (e) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
    document.addEventListener('keydown', key);
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
