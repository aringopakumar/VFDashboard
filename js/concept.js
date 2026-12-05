/* Valley Fever Exposure Risk concept: the step-by-step explainer, the explainer graphics in the data
   sections, and the printable crew handout. Uses T() from js/i18n.js and VFGauge from
   js/address-search.js. Everything redraws when the language changes. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- explainer: six steps, about 5 seconds each when playing ---------- */
  var STEP_MS = 5200, P = { i: 0, playing: false, t0: 0, raf: 0 };
  function steps() { return document.querySelectorAll('#pSteps button[data-step]'); }
  function show(i) {
    var bs = steps(), n = bs.length;
    P.i = (i + n) % n;
    $('player').querySelector('.stage').setAttribute('data-s', String(P.i));
    bs.forEach(function (b, j) {
      b.parentNode.classList.toggle('on', j === P.i);
      if (j === P.i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    var b = bs[P.i], title = b.querySelector('b'), cap = b.querySelector('.cap');
    var vis = function (el) { var s = el.querySelector('[data-l="' + VFI18N.lang + '"]'); return (s || el).textContent; };
    $('pCap').textContent = T('Step ', 'Paso ') + (P.i + 1) + T(' of ', ' de ') + n + '. ' + vis(title) + '. ' + vis(cap);
  }
  function setPlaying(on) {
    P.playing = on;
    $('player').classList.toggle('playing', on);
    var b = $('pPlay');
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.querySelector('use').setAttribute('href', on ? '#i-pause' : '#i-play');
    cancelAnimationFrame(P.raf);
    if (on) { P.t0 = performance.now(); tick(); } else { $('pBar').style.width = (100 * P.i / (steps().length - 1)) + '%'; }
  }
  function tick() {
    var n = steps().length, el = performance.now() - P.t0, f = Math.min(1, el / STEP_MS);
    $('pBar').style.width = (100 * (P.i + f) / n) + '%';
    if (f >= 1) {
      if (P.i >= n - 1) { setPlaying(false); $('pBar').style.width = '100%'; return; }
      show(P.i + 1); P.t0 = performance.now();
    }
    P.raf = requestAnimationFrame(tick);
  }
  function playerInit() {
    if (!$('player')) return;
    steps().forEach(function (b) {
      b.addEventListener('click', function () { setPlaying(false); show(+b.getAttribute('data-step')); });
    });
    $('pPrev').onclick = function () { setPlaying(false); show(P.i - 1); };
    $('pNext').onclick = function () { setPlaying(false); show(P.i + 1); };
    $('pPlay').onclick = function () {
      if (P.playing) { setPlaying(false); return; }
      if (P.i >= steps().length - 1) show(0);
      setPlaying(true);
    };
    if (reduce) $('player').classList.add('still');
    show(0);
  }

  /* ---------- "per 100,000" as people: one square is 10,000 people ---------- */
  function stateRate() { var c = 0, p = 0; for (var n in CD) { c += CD[n].rateR * CD[n].pop; p += CD[n].pop; } return c / p; }
  function dotSquare(nOn, seed) {
    var s = '', x = seed, used = {};
    function rnd() { x = (x * 16807) % 2147483647; return x / 2147483647; }
    for (var k = 0; k < nOn; k++) {
      var c, r, key;
      do { c = Math.floor(rnd() * 100); r = Math.floor(rnd() * 100); key = c + ',' + r; } while (used[key]);
      used[key] = 1;
      s += '<circle cx="' + (c * 2 + 1) + '" cy="' + (r * 2 + 1) + '" r="3.4" fill="#c0392b" stroke="#fff" stroke-width="1"/>';
    }
    return '<svg viewBox="0 0 200 200" aria-hidden="true"><defs><pattern id="pp' + seed + '" width="2" height="2" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".62" fill="#bdb7ab"/></pattern></defs>' +
      '<rect width="200" height="200" fill="#f7f5f0"/><rect width="200" height="200" fill="url(#pp' + seed + ')"/>' + s + '</svg>';
  }
  function dots() {
    var host = $('dotsq'); if (!host) return;
    var ca = Math.round(stateRate() / 10), kern = Math.round(CD.Kern.rateR / 10);
    var about = function (n) { return n === 1 ? T('about one', 'alrededor de una') : T('about ', 'unas ') + NW(n, true); };
    host.innerHTML =
      '<figure>' + dotSquare(ca, 7) + '<figcaption><b>California</b>' + about(ca) + T(' in 10,000', ' de cada 10,000') + '</figcaption></figure>' +
      '<figure>' + dotSquare(kern, 11) + '<figcaption><b>' + T('Kern County', 'Condado de Kern') + '</b>' + about(kern) + T(' in 10,000', ' de cada 10,000') + '</figcaption></figure>';
    host.setAttribute('role', 'img');
    host.setAttribute('aria-label', T('Two squares of 10,000 people each. California: ', 'Dos cuadros de 10,000 personas cada uno. California: ') + about(ca) +
      T(' reported with Valley Fever a year. Kern County: ', ' reportadas con fiebre del valle al año. Condado de Kern: ') + about(kern) + '.');
  }

  /* ---------- climate match dial with its four bands ---------- */
  function gaugeDemo() {
    var host = $('gaugeDemo'); if (!host || !window.VFGauge) return;
    var w = [T('Much lower', 'Mucho más baja'), T('Lower', 'Más baja'), T('Higher', 'Más alta'), T('Much higher', 'Mucho más alta')];
    host.innerHTML = VFGauge(-1, 210) + '<ul class="gkey">' + w.map(function (t, i) {
      return '<li><i style="background:' + VFGaugeColors[i] + '"></i>' + t + '</li>';
    }).join('') + '</ul>';
  }

  /* ---------- out-of-time test, one bar per year ----------
     Yearly scores are read off the published validation chart (img/validation-by-year.png) to two
     decimals; their averages match the published 0.28 and 0.25 and 2011 matches 0.27. The page
     prints only the published figures, not the read-off yearly values. */
  var VAL = { 2001: .371, 2002: .224, 2003: .400, 2004: .269, 2005: .235, 2006: .413, 2007: .324, 2008: .196, 2009: .140, 2010: .263,
    2011: .265, 2012: .129, 2013: .374, 2014: .160, 2015: .138, 2016: .284, 2017: .314, 2018: .212, 2019: .419, 2020: .342, 2021: -.053, 2022: .148, 2023: .500 };
  function valChart() {
    var host = $('valChart'); if (!host) return;
    var W = Math.max(300, Math.round(host.clientWidth || 700)), nar = W < 560, H = nar ? 300 : 320;
    var L = nar ? 30 : 40, R = 10, top = 30, bot = nar ? 74 : 62, ymin = -0.1, ymax = 0.55;
    var yrs = Object.keys(VAL).map(Number), n = yrs.length, bw = (W - L - R) / n;
    var X = function (i) { return L + (i + 0.5) * bw; }, Y = function (v) { return top + (ymax - v) / (ymax - ymin) * (H - top - bot); };
    var BL = '#2a78d6', OR = '#eb6834', s = [];
    s.push('<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" style="font-family:inherit">');
    s.push('<rect x="' + L + '" y="' + top + '" width="' + (bw * 10).toFixed(1) + '" height="' + (H - top - bot) + '" fill="#eef4fc"/>');
    s.push('<rect x="' + (L + bw * 10).toFixed(1) + '" y="' + top + '" width="' + (bw * 13).toFixed(1) + '" height="' + (H - top - bot) + '" fill="#fdf1ec"/>');
    s.push('<text x="' + (L + bw * 5).toFixed(1) + '" y="' + (top - 10) + '" text-anchor="middle" font-size="' + (nar ? 11.5 : 13) + '" font-weight="750" fill="#1d5aa3">' + T('Learning years', 'Años de aprendizaje') + '</text>');
    s.push('<text x="' + (L + bw * 16.5).toFixed(1) + '" y="' + (top - 10) + '" text-anchor="middle" font-size="' + (nar ? 11.5 : 13) + '" font-weight="750" fill="#a8411a">' + T('Test years', 'Años de examen') + '</text>');
    [0, 0.25, 0.5].forEach(function (t) {
      var y = Y(t).toFixed(1);
      s.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="' + (t ? '#dcd8d0' : '#8f8c84') + '" stroke-width="1"/>');
      s.push('<text x="' + (L - 5) + '" y="' + (+y + 4) + '" text-anchor="end" font-size="11" fill="#5a5a5a">' + (t ? t.toFixed(2).replace(/0$/, '') : '0') + '</text>');
    });
    yrs.forEach(function (y, i) {
      var v = VAL[y], y0 = Y(0), y1 = Y(v), w = Math.max(3, bw * 0.66);
      s.push('<rect x="' + (X(i) - w / 2).toFixed(1) + '" y="' + Math.min(y0, y1).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + Math.abs(y1 - y0).toFixed(1) + '" fill="' + (i < 10 ? BL : OR) + '" rx="1.5"/>');
      if (!nar || i % 2 === 0 || y === 2011)
        s.push('<text x="' + X(i).toFixed(1) + '" y="' + (H - bot + 16) + '" text-anchor="middle" font-size="' + (nar ? 9.5 : 10.5) + '" fill="#5a5a5a"' + (y === 2011 ? ' font-weight="750"' : '') + '>' + (nar ? "'" + String(y).slice(2) : y) + '</text>');
    });
    function mean(a, b, v, col, lab) {
      var y = Y(v).toFixed(1);
      s.push('<line x1="' + (L + a * bw).toFixed(1) + '" x2="' + (L + b * bw).toFixed(1) + '" y1="' + y + '" y2="' + y + '" stroke="' + col + '" stroke-width="2.4" stroke-dasharray="6 4"/>');
      s.push('<text x="' + (L + (a + b) / 2 * bw).toFixed(1) + '" y="' + (+y - 7) + '" text-anchor="middle" font-size="' + (nar ? 11 : 12.5) + '" font-weight="800" fill="' + col + '" paint-order="stroke" stroke="#fff" stroke-width="4">' + lab + '</text>');
    }
    mean(0.2, 9.8, 0.283, '#1d5aa3', T('average 0.28', 'promedio 0.28'));
    mean(10.2, 22.8, 0.248, '#a8411a', T('average 0.25', 'promedio 0.25'));
    var zy = Y(0);
    s.push('<text x="' + (W - R) + '" y="' + (zy + 30).toFixed(1) + '" text-anchor="end" font-size="' + (nar ? 10 : 11) + '" fill="#5a5a5a">' + T('0 = same as guessing', '0 = igual que adivinar') + '</text>');
    s.push('<text x="' + X(10).toFixed(1) + '" y="' + (H - bot + 34) + '" text-anchor="middle" font-size="' + (nar ? 10 : 11) + '" font-weight="700" fill="#a8411a">' + T('first test year', 'primer año de examen') + '</text>');
    var cap = T('Score for each year: how well the map ordered the 51 test counties', 'Puntaje de cada año: qué tan bien ordenó el mapa los 51 condados del examen');
    if (!nar) s.push('<text x="' + L + '" y="' + (H - 6) + '" font-size="12" fill="#3a3a3a">' + cap + '</text>');
    else {
      /* on a phone the caption is too long for one line, so it wraps onto two */
      var fit = Math.floor((W - 8) / (10.5 * 0.56)), words = cap.split(' '), l1 = '';
      while (words.length && (l1 + ' ' + words[0]).trim().length <= fit) l1 = (l1 + ' ' + words.shift()).trim();
      var last = l1.split(' ').pop();
      if (/^\d+$/.test(last)) { words.unshift(last); l1 = l1.slice(0, -last.length).trim(); }
      s.push('<text x="4" y="' + (H - 22) + '" font-size="10.5" fill="#3a3a3a">' + l1 + '</text>');
      s.push('<text x="4" y="' + (H - 8) + '" font-size="10.5" fill="#3a3a3a">' + words.join(' ') + '</text>');
    }
    s.push('</svg>');
    host.innerHTML = s.join('');
  }

  /* ---------- crew handout ---------- */
  function handout() {
    var u = location.href.split('#')[0].replace(/[?&]lang=es/, '');
    $('hoUrl').textContent = T('Page: ', 'Página: ') + u;
    document.body.classList.add('print-handout');
    var done = function () { document.body.classList.remove('print-handout'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
  }
  window.VFHandout = handout;

  /* ---------- section menu: a button on narrow screens instead of a sideways-scrolling bar ---------- */
  function navMenu() {
    var nav = document.querySelector('.nav'), btn = $('navBtn');
    if (!nav || !btn) return;
    function set(open) { nav.classList.toggle('open', open); btn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    btn.addEventListener('click', function () { set(!nav.classList.contains('open')); });
    nav.querySelectorAll('.navlinks a').forEach(function (a) { a.addEventListener('click', function () { set(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); btn.focus(); } });
    document.addEventListener('click', function (e) { if (!nav.contains(e.target)) set(false); });
  }

  function drawAll() { dots(); gaugeDemo(); valChart(); if ($('player')) show(P.i); }
  document.addEventListener('DOMContentLoaded', function () {
    playerInit(); navMenu(); drawAll();
    document.querySelectorAll('[data-handout]').forEach(function (b) { b.addEventListener('click', handout); });
    var t = null; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(valChart, 120); });
  });
  document.addEventListener('vf:lang', drawAll);
})();
