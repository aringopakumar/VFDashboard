/* Address lookup for the Valley Fever Exposure Risk.

   A visitor types a California address. The page finds its coordinates, then works out,
   using only the map data already on this page:
     - the county and the survey area (PUMA) the point falls in,
     - the county's reported illness rate for 2019 to 2023,
     - the climate match for the 4 km square the point sits in,
     - how busy the chosen month usually is, statewide.

   Where the coordinates come from:
     - California cities, towns and ZIP codes come from a list built into the page
       (data/places.js, from the Census Bureau's Gazetteer files), so they need no network call,
     - Esri's ArcGIS World Geocoder suggests street addresses and landmarks as you type and
       finds the one picked (suggest and findAddressCandidates, results not stored),
     - the U.S. Census Bureau geocoder checks full street addresses typed without picking a
       suggestion, called as JSONP because the service does not send CORS headers,
     - Photon (photon.komoot.io, OpenStreetMap data) is a last backup.
   Every outside call has a time limit, and the built-in list never waits for any of them.
   Nothing typed is stored by this page.

   Depends on globals defined by app.js: CD (county data), PD (area data), M (map state),
   showCounty(), setLayer(), isArea(). Depends on window.VF_LOOKUP from data/lookup.js. */
(function () {
  'use strict';

  var G = window.VF_LOOKUP;
  if (!G || !document.getElementById('lkForm')) return;

  var PHOTON = 'https://photon.komoot.io/api/';
  var ARCGIS = 'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/';
  /* Optional ArcGIS API key. The World Geocoder answers suggest and single-address lookups
     without one; a key limited to this site's web address gives Esri's higher limits. */
  var ARCGIS_KEY = '';
  var CA_CENTER = '-119.4,36.8';
  var CENSUS = 'https://geocoding.geo.census.gov/geocoder/geographies/onelineaddress';
  var CA_BBOX = '-124.6,32.4,-114.0,42.1';
  var MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'];
  var MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
    'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function MONTHS(i) { return T(MONTHS_EN[i], MONTHS_ES[i]); }
  function BANDS(i) { return T(['Much lower', 'Lower', 'Higher', 'Much higher'][i], ['Mucho más baja', 'Más baja', 'Más alta', 'Mucho más alta'][i]); }
  var BAND_COLORS = ['#fbd9c0', '#f29e68', '#c94e1f', '#6b2609'];
  var HIGHLY_ENDEMIC = 20; /* Labor Code 6709: more than 20 cases per 100,000 a year */

  var $ = function (id) { return document.getElementById(id); };
  var input = $('lkIn'), list = $('lkList'), out = $('lkOut'), form = $('lkForm');

  /* ---------- shapes: read the county and area outlines from the map ---------- */

  function parseD(d) {
    var rings = [], cur = null, re = /([MLZ])\s*(?:(-?[\d.]+)[ ,](-?[\d.]+))?/g, m;
    while ((m = re.exec(d))) {
      if (m[1] === 'M') { if (cur && cur.length) rings.push(cur); cur = [[+m[2], +m[3]]]; }
      else if (m[1] === 'L') { if (cur) cur.push([+m[2], +m[3]]); }
      else { if (cur && cur.length) rings.push(cur); cur = null; }
    }
    if (cur && cur.length) rings.push(cur);
    return rings;
  }
  function shapeOf(rings) {
    var b = [Infinity, Infinity, -Infinity, -Infinity];
    rings.forEach(function (r) {
      r.forEach(function (p) {
        if (p[0] < b[0]) b[0] = p[0]; if (p[1] < b[1]) b[1] = p[1];
        if (p[0] > b[2]) b[2] = p[0]; if (p[1] > b[3]) b[3] = p[1];
      });
    });
    return { rings: rings, bb: b };
  }
  var SHAPES = null;
  function shapes() {
    if (SHAPES) return SHAPES;
    SHAPES = { county: {}, area: {} };
    document.querySelectorAll('#counties .cty').forEach(function (el) {
      SHAPES.county[el.getAttribute('data-n')] = shapeOf(parseD(el.getAttribute('d')));
    });
    document.querySelectorAll('#pumas .pum').forEach(function (el) {
      SHAPES.area[el.getAttribute('data-i')] = shapeOf(parseD(el.getAttribute('d')));
    });
    return SHAPES;
  }
  function inside(x, y, rings) {
    var hit = false;
    for (var k = 0; k < rings.length; k++) {
      var r = rings[k], n = r.length;
      for (var i = 0, j = n - 1; i < n; j = i++) {
        var xi = r[i][0], yi = r[i][1], xj = r[j][0], yj = r[j][1];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
      }
    }
    return hit;
  }
  function edgeDist(x, y, rings) {
    var best = Infinity;
    rings.forEach(function (r) {
      for (var i = 0, j = r.length - 1; i < r.length; j = i++) {
        var ax = r[j][0], ay = r[j][1], bx = r[i][0], by = r[i][1];
        var dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
        var t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
        var ex = ax + t * dx - x, ey = ay + t * dy - y, d = Math.sqrt(ex * ex + ey * ey);
        if (d < best) best = d;
      }
    });
    return best;
  }
  /* Find the shape that holds the point. Map outlines are simplified, so a point right on a
     shoreline or border can fall just outside every shape. Then take the nearest one if it is
     within 3 map units (about 4 km). Both geocoders are limited to California results, so this
     does not pull in places just across the state line. */
  function locate(x, y, set) {
    var k, s;
    for (k in set) {
      s = set[k];
      if (x < s.bb[0] || x > s.bb[2] || y < s.bb[1] || y > s.bb[3]) continue;
      if (inside(x, y, s.rings)) return k;
    }
    var best = null, bd = 3;
    for (k in set) {
      s = set[k];
      if (x < s.bb[0] - bd || x > s.bb[2] + bd || y < s.bb[1] - bd || y > s.bb[3] + bd) continue;
      var d = edgeDist(x, y, s.rings);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }

  /* ---------- the climate layer as bands, one per 4 km square ---------- */

  var GRID = null;
  function grid() {
    if (GRID) return GRID;
    var g = G.grid, a = new Int8Array(g.w * g.h), p = 0, re = /([_ABCD])([0-9a-z]*)/g, m;
    var val = { _: -1, A: 0, B: 1, C: 2, D: 3 };
    while ((m = re.exec(g.rle))) {
      var n = m[2] ? parseInt(m[2], 36) : 1, v = val[m[1]];
      for (var i = 0; i < n; i++) a[p++] = v;
    }
    GRID = { w: g.w, h: g.h, a: a };
    return GRID;
  }
  /* Band at a map point. A point whose square is water (common on the coast) takes the
     nearest land square within two squares, as the employer-site layer does. */
  function bandAt(x, y) {
    var g = grid(), i = Math.floor(x / VW * g.w), j = Math.floor(y / VH * g.h);
    if (i < 0 || j < 0 || i >= g.w || j >= g.h) return -1;
    var v = g.a[j * g.w + i];
    if (v >= 0) return v;
    var best = -1, bd = Infinity;
    for (var dj = -2; dj <= 2; dj++) {
      for (var di = -2; di <= 2; di++) {
        var ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= g.w || jj >= g.h) continue;
        var w = g.a[jj * g.w + ii], d = di * di + dj * dj;
        if (w >= 0 && d < bd) { bd = d; best = w; }
      }
    }
    return best;
  }

  function project(lon, lat) {
    return [G.proj.ax * lon + G.proj.bx, G.proj.ay * lat + G.proj.by];
  }

  /* ---------- numbers and words ---------- */

  var STATE_RATE = (function () {
    var c = 0, p = 0;
    for (var n in CD) { c += CD[n].casesR; p += CD[n].pop; }
    return c / p / 5 * 1e5;
  })();
  function rate(v) { return v >= 10 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function titleCase(s) {
    return s.toLowerCase().replace(/\b([a-z])/g, function (c) { return c.toUpperCase(); })
      .replace(/\bCa\b/, 'CA');
  }
  function compareToState(r) {
    var x = r / STATE_RATE, st = rate(STATE_RATE);
    if (x >= 3) return T('About ' + NW(Math.round(x)) + ' times the California rate of ' + st + '.', 'Unas ' + NW(Math.round(x)) + ' veces la tasa de California, que es de ' + st + '.');
    if (x >= 1.25) return T('About ' + x.toFixed(1) + ' times the California rate of ' + st + '.', 'Unas ' + x.toFixed(1) + ' veces la tasa de California, que es de ' + st + '.');
    if (x >= 0.8) return T('Close to the California rate of ' + st + '.', 'Cerca de la tasa de California, que es de ' + st + '.');
    if (x >= 0.2) return T('Below the California rate of ' + st + '.', 'Por debajo de la tasa de California, que es de ' + st + '.');
    return T('Far below the California rate of ' + st + '.', 'Muy por debajo de la tasa de California, que es de ' + st + '.');
  }
  function monthWord(share) {
    if (share >= 9.5) return T('One of the busiest months', 'Uno de los meses con más casos');
    if (share >= 8.85) return T('Busier than average', 'Más casos que el promedio');
    if (share >= 7.9) return T('About average', 'Cerca del promedio');
    if (share >= 6.5) return T('Quieter than average', 'Menos casos que el promedio');
    return T('The quietest month', 'El mes con menos casos');
  }

  /* Four-band dial for the climate match, like a fire-danger sign. No text inside, so it reads the
     same in both languages. band is 0 to 3, or -1 for none. */
  function gauge(band, size) {
    var cx = 100, cy = 100, R = 88, r = 58, s = '';
    function pt(rad, deg) { var a = deg * Math.PI / 180; return (cx + rad * Math.cos(a)).toFixed(1) + ' ' + (cy - rad * Math.sin(a)).toFixed(1); }
    for (var i = 0; i < 4; i++) {
      var a0 = 180 - i * 45 - (i ? 1 : 0), a1 = 180 - (i + 1) * 45 + (i < 3 ? 1 : 0);
      s += '<path d="M' + pt(R, a0) + 'A' + R + ' ' + R + ' 0 0 1 ' + pt(R, a1) + 'L' + pt(r, a1) + 'A' + r + ' ' + r + ' 0 0 0 ' + pt(r, a0) + 'Z" fill="' + BAND_COLORS[i] + '"' +
        (band >= 0 && i !== band ? ' fill-opacity=".45"' : '') + '/>';
    }
    if (band >= 0) {
      var m = 180 - (band + 0.5) * 45;
      s += '<path d="M' + pt(9, m - 90) + 'L' + pt(82, m) + 'L' + pt(9, m + 90) + 'Z" fill="#1a1a1a"/><circle cx="100" cy="100" r="11" fill="#1a1a1a"/><circle cx="100" cy="100" r="4" fill="#fff"/>';
    }
    return '<svg class="gauge" viewBox="0 0 200 112" width="' + (size || 150) + '" aria-hidden="true">' + s + '</svg>';
  }
  window.VFGauge = gauge;
  window.VFGaugeColors = BAND_COLORS;
  function monthBars(sel) {
    var W = 240, H = 46, n = 12, gap = 3, bw = (W - gap * (n - 1)) / n, mx = Math.max.apply(null, G.months), s = '';
    G.months.forEach(function (v, i) {
      var h = Math.max(2, (v / mx) * (H - 12)), x = i * (bw + gap);
      s += '<rect x="' + x.toFixed(1) + '" y="' + (H - 12 - h).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) +
        '" rx="1.5" fill="' + (i === sel ? 'var(--navy)' : '#d9d5ca') + '"/>';
      s += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 1) + '" text-anchor="middle" font-size="8.5" fill="' +
        (i === sel ? 'var(--navy)' : '#77736b') + '"' + (i === sel ? ' font-weight="700"' : '') + '>' + MONTHS(i).charAt(0).toUpperCase() + '</text>';
    });
    return '<svg class="lk-bars" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + T('Share of a year\'s cases reported in each month, statewide. ' +
      MONTHS(sel) + ' is highlighted.', 'Porcentaje de los casos del año que se reportan en cada mes, en todo el estado. Se resalta ' + MONTHS(sel) + '.') + '">' + s + '</svg>';
  }

  /* ---------- result ---------- */

  var LAST = null;

  function rateBars(cr) {
    var rows = [[T('This county', 'Este condado'), cr, 'var(--rule)'], [T('All of California', 'Todo California'), STATE_RATE, '#8f8c84']];
    var mx = Math.max(cr, STATE_RATE, HIGHLY_ENDEMIC) * 1.04, lx = (100 * HIGHLY_ENDEMIC / mx).toFixed(1);
    return '<div class="lk-rb" aria-hidden="true">' + rows.map(function (q) {
      return '<div class="lk-rbn">' + q[0] + '</div><div class="lk-rbt"><i style="width:' + Math.max(1.5, 100 * q[1] / mx).toFixed(1) + '%;background:' + q[2] + '"></i>' +
        '<s style="left:' + lx + '%"></s></div><div class="lk-rbv">' + rate(q[1]) + '</div>';
    }).join('') + '<div></div><div class="lk-rbk"><s style="left:' + lx + '%"></s><span style="left:' + lx + '%">' + T('20 = the law\'s line', '20 = límite de la ley') + '</span></div><div></div></div>';
  }

  function render(r) {
    var d = CD[r.county], area = r.area !== null && PD[r.area] ? PD[r.area] : null, h = '';
    var mo = r.month, share = G.months[mo], cn = T(esc(r.county) + ' County', 'condado de ' + esc(r.county));
    var aname = area ? T(area.n, (window.PD_ES && PD_ES[r.area]) || area.n) : null;
    h += '<div class="lk-res">';
    h += '<div class="lk-head"><b>' + esc(r.label) + '</b><span>' + T(cn, 'Condado de ' + esc(r.county)) +
      (aname ? ' &middot; ' + esc(aname) : '') + '</span></div>';
    h += '<div class="lk-grid">';

    /* 1. reported illness */
    var few = d.casesR < 20;
    h += '<div class="lk-card"><div class="lk-k">' + T('Illness reported in ' + cn, 'Casos reportados en el ' + cn) + '</div>' +
      '<div class="lk-big">' + rate(d.rateR) + '</div>' +
      '<div class="lk-u">' + T('cases a year for every 100,000 people, 2019 to 2023', 'casos al año por cada 100,000 habitantes, 2019 a 2023') + '</div>' +
      rateBars(d.rateR) +
      '<p>' + compareToState(d.rateR) + ' ' +
      (d.rateR > HIGHLY_ENDEMIC
        ? T('That is above the line California law uses to call a county “highly endemic”.', 'Está por encima del límite que la ley de California usa para llamar a un condado “altamente endémico”.')
        : T('That is below the line California law uses to call a county “highly endemic”.', 'Está por debajo del límite que la ley de California usa para llamar a un condado “altamente endémico”.')) +
      (few ? T(' Based on few cases, so this rate can jump around.', ' Se basa en pocos casos, así que esta tasa puede cambiar mucho.') : '') + '</p></div>';

    /* 2. climate match */
    h += '<div class="lk-card"><div class="lk-k">' + T('Climate match at this spot', 'Similitud climática en este punto') + '</div>';
    if (r.band >= 0) {
      h += '<div class="lk-gauge">' + gauge(r.band, 132) + '<div><div class="lk-big lk-word">' + BANDS(r.band) + '</div>' +
        '<div class="lk-u">' + T('than most of California, in the 4&nbsp;km square around this address', 'que la mayor parte de California, en el cuadro de 4&nbsp;km alrededor de esta dirección') + '</div></div></div>' +
        '<p>' + T('How much the climate here is like places where people already get sick. Like a fire-danger sign, it shows conditions, not the fungus itself. It is not a soil test.', 'Qué tanto se parece el clima de aquí al de los lugares donde la gente ya se enferma. Como un letrero de riesgo de incendio, muestra las condiciones, no el hongo. No es una prueba de suelo.') + '</p>';
    } else {
      h += '<div class="lk-big lk-word">' + T('Not available', 'No disponible') + '</div><p>' + T('This spot is outside the area the climate model covers.', 'Este punto está fuera del área que cubre el modelo climático.') + '</p>';
    }
    h += '</div>';

    /* 3. month */
    var opts = MONTHS_EN.map(function (m, i) { return '<option value="' + i + '"' + (i === mo ? ' selected' : '') + '>' + MONTHS(i) + '</option>'; }).join('');
    h += '<div class="lk-card"><div class="lk-k"><label for="lkMonth">' + T('Time of year', 'Época del año') + '</label> <select id="lkMonth">' + opts + '</select></div>' +
      '<div class="lk-big lk-word">' + monthWord(share) + '</div>' +
      '<div class="lk-u">' + T(share.toFixed(1) + '% of a year\'s cases are reported in ' + MONTHS(mo) + ', statewide. An even spread would be 8.3%.', 'El ' + share.toFixed(1) + '% de los casos del año se reportan en ' + MONTHS(mo) + ', en todo el estado. Si se repartieran por igual, sería el 8.3%.') + '</div>' +
      monthBars(mo) +
      '<p class="lk-small">' + T('Counted by month of report, 2018 to 2025, which comes a few weeks after infection. Not available by county or by week.', 'Contados por mes de reporte, 2018 a 2025, que llega unas semanas después de la infección. No hay datos por condado ni por semana.') + '</p></div>';

    h += '</div>';

    /* what it means */
    var higher = d.rateR > HIGHLY_ENDEMIC || r.band >= 2;
    var more = [];
    if (area) more.push(T('In this area, ' + area.pct.toFixed(0) + '% of working residents are in outdoor industries such as farming, construction, mining and oil and gas (survey estimate).', 'En esta zona, el ' + area.pct.toFixed(0) + '% de los residentes que trabajan están en industrias al aire libre, como el campo, la construcción, la minería y el petróleo y gas (estimación de encuesta).'));
    if (d.end) more.push(T(cn.charAt(0).toUpperCase() + cn.slice(1) + ' is named in Labor Code 6709, so construction employers here must give workers Valley Fever awareness training.', 'El ' + cn + ' aparece en el Código Laboral, sección 6709, así que los empleadores de la construcción aquí deben capacitar a sus trabajadores sobre la fiebre del valle.'));
    h += '<div class="lk-means' + (higher ? ' hi' : '') + '"><b>' + T('What this means', 'Qué significa') + '</b> ' +
      (higher
        ? T('If you work outdoors here, keep dust down, know the symptoms, and ask your employer about respirators and training.', 'Si trabaja al aire libre aquí, controle el polvo, conozca los síntomas y pregunte a su empleador sobre respiradores y capacitación.')
        : T('Valley Fever is less common here, but dust from dry soil can still carry the fungus, most often in late summer and fall.', 'La fiebre del valle es menos común aquí, pero el polvo de tierra seca todavía puede llevar el hongo, sobre todo a finales del verano y en otoño.')) +
      (more.length ? '<ul class="lk-more">' + more.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>' : '') + '</div>';

    h += '<p class="lk-act"><a href="#symptoms">' + T('Know the symptoms', 'Conozca los síntomas') + '</a><a href="#protect">' + T('How to protect workers', 'Cómo proteger a los trabajadores') + '</a><a href="#map" id="lkShow">' + T('Show on the map', 'Ver en el mapa') + '</a></p>';
    h += '<p class="lk-fine">' + T('These describe the area, not any one person\'s chance of getting sick. Most people who breathe in the spores never feel ill.', 'Esto describe la zona, no la probabilidad de que una persona se enferme. La mayoría de quienes respiran las esporas nunca se enferman.') + '</p>';
    h += '</div>';
    out.innerHTML = h;

    $('lkMonth').onchange = function () { r.month = +this.value; render(r); $('lkMonth').focus(); };
    $('lkShow').onclick = function () {
      if (typeof isArea === 'function' && isArea()) setLayer('rate');
      if (typeof showCounty === 'function') showCounty(r.county);
      /* the map scrolls under the pointer; don't let that hover replace the looked-up county */
      if (window.M) M.hold = Date.now() + 1500;
    };
    pin(r.x, r.y);
    LAST = r;
  }

  function message(text, kind) {
    out.innerHTML = '<p class="lk-msg' + (kind ? ' ' + kind : '') + '">' + text + '</p>';
  }

  var NS = 'http://www.w3.org/2000/svg';
  function pin(x, y) {
    var svg = $('camap');
    if (!svg) return;
    var g = $('lkPin');
    if (!g) {
      g = document.createElementNS(NS, 'g');
      g.setAttribute('id', 'lkPin');
      g.setAttribute('pointer-events', 'none');
      svg.appendChild(g);
    }
    g.innerHTML = '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="8" fill="none" stroke="#fff" stroke-width="5"/>' +
      '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="8" fill="none" stroke="#111" stroke-width="2.2"/>' +
      '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2.6" fill="#111"/>';
  }

  /* Work out everything for one point and show it. countyHint is the county the
     geocoder reported, if any; it wins over the simplified map outlines. */
  function showFor(place) {
    var xy = project(place.lon, place.lat), S = shapes();
    var county = place.county && CD[place.county] ? place.county : locate(xy[0], xy[1], S.county);
    if (!county) {
      message(T('That spot looks to be outside California. This lookup covers California addresses only.', 'Ese punto parece estar fuera de California. Esta búsqueda solo cubre direcciones de California.'), 'warn');
      return null;
    }
    var area = locate(xy[0], xy[1], S.area);
    var r = {
      label: place.label, lon: place.lon, lat: place.lat, x: xy[0], y: xy[1],
      county: county, area: area, band: bandAt(xy[0], xy[1]),
      month: typeof place.month === 'number' ? place.month : new Date().getMonth()
    };
    render(r);
    return r;
  }

  /* ---------- built-in California places and ZIP codes ---------- */

  function norm(s) {
    return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  var PL = null;
  function placeIndex() {
    /* a name like "San Buenaventura (Ventura)" can also be found by the name in parentheses */
    if (!PL && window.VF_PLACES) PL = window.VF_PLACES.p.map(function (p) {
      var m = /\(([^)]+)\)/.exec(p[0]);
      return { n: norm(p[0]), a: m ? norm(m[1]) : null, p: p };
    });
    return PL;
  }
  function countyOf(lon, lat) { var xy = project(lon, lat); return locate(xy[0], xy[1], shapes().county); }

  /* Places whose name starts with what was typed (then places with a word that does), cities
     and towns first; or ZIP codes that start with the digits typed. "Bakersfield, CA" and
     "Coalinga CA 93210" are read as the place name. */
  function localMatches(q, limit) {
    var nq = norm(q), out = [];
    if (!window.VF_PLACES || !nq) return out;
    if (/^\d+$/.test(nq)) {
      if (nq.length < 3 || nq.length > 5) return out;
      window.VF_PLACES.z.forEach(function (z) {
        if (out.length < limit && z[0].indexOf(nq) === 0) out.push({ label: z[0] + ', CA', lat: z[1], lon: z[2], local: true });
      });
      return out;
    }
    nq = nq.replace(/ \d{5}$/, '').replace(/ (ca|california)$/, '');
    if (/\d/.test(nq) || nq.length < 2) return out;
    var exact = [], start = [], word = [];
    placeIndex().forEach(function (e) {
      if (e.n === nq || e.a === nq) exact.push(e);
      else if (e.n.indexOf(nq) === 0 || (e.a && e.a.indexOf(nq) === 0)) start.push(e);
      else if (e.n.indexOf(' ' + nq) > 0) word.push(e);
    });
    return exact.concat(start, word).slice(0, limit).map(function (e) {
      return { label: e.p[0] + ', CA', lat: e.p[1], lon: e.p[2], local: true, exact: e.n === nq || e.a === nq };
    });
  }

  /* ---------- geocoding ---------- */

  function countyName(s) { return s ? String(s).replace(/ County$/, '') : null; }
  function timeoutError() { var e = new Error('timeout'); e.name = 'TimeoutError'; return e; }

  function photonLabel(p) {
    var line1 = p.housenumber && p.street ? p.housenumber + ' ' + p.street : (p.name || p.street || '');
    if (p.housenumber && p.street && p.name && p.name !== line1) line1 = p.name + ', ' + line1;
    var place = p.city || p.town || p.village || p.locality || p.district || (p.county ? countyName(p.county) + ' County' : '');
    var parts = [line1];
    if (place && place !== line1) parts.push(place);
    parts.push('CA' + (p.postcode ? ' ' + p.postcode : ''));
    return parts.filter(Boolean).join(', ');
  }

  /* Photon gets ms milliseconds to answer. A suggestion request also cancels the one before it. */
  /* fetch JSON, giving up after ms milliseconds */
  function getJSON(url, ms) {
    var c = typeof AbortController === 'function' ? new AbortController() : null;
    var req = fetch(url, c ? { signal: c.signal } : {}).then(function (res) {
      if (!res.ok) throw new Error('http ' + res.status);
      return res.json();
    });
    var late = new Promise(function (_, reject) {
      setTimeout(function () { reject(timeoutError()); if (c) c.abort(); }, ms);
    });
    return Promise.race([req, late]);
  }

  /* ArcGIS World Geocoder: "2580 Bancroft Way, Berkeley, CA, 94704, USA" reads as
     "2580 Bancroft Way, Berkeley, CA 94704" */
  function arcKey() { return ARCGIS_KEY ? '&token=' + encodeURIComponent(ARCGIS_KEY) : ''; }
  function arcLabel(s) {
    return String(s).replace(/, USA$/, '').replace(/, (CA|California), (\d{5})(-\d{4})?$/, ', CA $2').replace(/, California$/, ', CA');
  }
  function arcSuggest(q, limit) {
    var url = ARCGIS + 'suggest?f=json&text=' + encodeURIComponent(q) + '&countryCode=USA&searchExtent=' + CA_BBOX +
      '&location=' + CA_CENTER + '&maxSuggestions=' + (limit + 2) + arcKey();
    return getJSON(url, 4000).then(function (j) {
      return (j.suggestions || []).filter(function (s) {
        return !s.isCollection && /, CA(, \d{5})?$/.test(String(s.text).replace(/, USA$/, ''));
      }).slice(0, limit).map(function (s) { return { label: arcLabel(s.text), text: s.text, magicKey: s.magicKey, arc: true }; });
    });
  }
  function arcFind(text, magicKey) {
    var url = ARCGIS + 'findAddressCandidates?f=json&singleLine=' + encodeURIComponent(text) +
      (magicKey ? '&magicKey=' + encodeURIComponent(magicKey) : '') + '&countryCode=USA&searchExtent=' + CA_BBOX +
      '&location=' + CA_CENTER + '&maxLocations=1&outFields=Subregion,Region' + arcKey();
    return getJSON(url, 6000).then(function (j) {
      var c = j.candidates && j.candidates[0];
      if (!c || !c.location || c.score < 75) return null;
      var a = c.attributes || {};
      if (a.Region && a.Region !== 'California') return { outside: true };
      return { label: arcLabel(c.address), lon: c.location.x, lat: c.location.y, county: countyName(a.Subregion) };
    });
  }

  function photon(q, limit, ms) {
    var url = PHOTON + '?q=' + encodeURIComponent(q) + '&limit=' + (limit + 4) + '&lang=en&bbox=' + CA_BBOX;
    return getJSON(url, ms).then(function (j) {
      var seen = {}, outl = [];
      (j.features || []).forEach(function (f) {
        var p = f.properties || {};
        if (p.countrycode !== 'US' || p.state !== 'California') return;
        var label = photonLabel(p);
        if (!label || seen[label]) return;
        seen[label] = 1;
        outl.push({ label: label, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], county: countyName(p.county) });
      });
      return outl.slice(0, limit);
    });
  }

  var jsonpN = 0;
  function census(q) {
    return new Promise(function (resolve, reject) {
      var cb = 'vfCensus' + (++jsonpN) + '_' + Date.now(), s = document.createElement('script'), done = false;
      var timer = setTimeout(function () { finish(); reject(new Error('census timeout')); }, 6000);
      function finish() {
        done = true; clearTimeout(timer);
        try { delete window[cb]; } catch (e) { window[cb] = undefined; }
        if (s.parentNode) s.parentNode.removeChild(s);
      }
      window[cb] = function (j) {
        if (done) return;
        finish();
        var m = j && j.result && j.result.addressMatches && j.result.addressMatches[0];
        if (!m) return resolve(null);
        var c = m.geographies && m.geographies.Counties && m.geographies.Counties[0];
        if (c && c.STATE !== '06') return resolve({ outside: true });
        resolve({ label: titleCase(m.matchedAddress), lon: m.coordinates.x, lat: m.coordinates.y, county: c ? c.BASENAME : null });
      };
      s.onerror = function () { if (!done) { finish(); reject(new Error('census error')); } };
      s.src = CENSUS + '?address=' + encodeURIComponent(q) + '&benchmark=Public_AR_Current&vintage=Current_Current&layers=Counties&format=jsonp&callback=' + cb;
      document.head.appendChild(s);
    });
  }

  /* Free text. A city, town or ZIP code that matches the built-in list exactly is shown at once.
     A street address goes to the Census Bureau first (exact when the city or ZIP is included),
     then to ArcGIS suggestions: one match is shown, several are listed to pick from. Anything
     else goes to the ArcGIS geocoder, then Photon, then the closest built-in place. */
  function lookupText(q) {
    var street = /^\s*\d+\s+\S/.test(q);
    var local = street ? [] : localMatches(q, 1);
    if (local.length && (local[0].exact || /^\s*\d{5}\s*$/.test(q))) { showFor(local[0]); return Promise.resolve(); }
    message(T('Looking up', 'Buscando') + ' &ldquo;' + esc(q) + '&rdquo;&hellip;', 'busy');
    var answered = false, listed = false;
    function heard(h) { answered = true; return h; }
    function none() { return null; }
    var first = street ? census(q).then(heard, none).then(function (hit) {
      if (hit) return hit;
      return arcSuggest(q, 6).then(function (s) {
        answered = true;
        if (s.length === 1) return arcFind(s[0].text, s[0].magicKey).catch(none);
        if (s.length > 1) { items = s; active = -1; draw(); input.focus(); listed = true; }
        return null;
      }, none);
    }) : Promise.resolve(null);
    return first.then(function (hit) {
      if (hit || listed) return hit;
      return arcFind(q).then(function (h) { return heard(h && (!street || /^\d/.test(h.label)) ? h : null); }, none);
    }).then(function (hit) {
      if (hit || listed) return hit;
      return photon(q, 1, 5000).then(function (r) { return heard(r[0] || null); }, none);
    }).then(function (hit) {
      if (listed) { message(T('More than one California address matches. Pick one from the list, or add the city or ZIP code.', 'Hay más de una dirección en California que coincide. Elija una de la lista o agregue la ciudad o el código postal.'), 'warn'); return; }
      if (hit && hit.outside) { message(T('That address is outside California. This lookup covers California addresses only.', 'Esa dirección está fuera de California. Esta búsqueda solo cubre direcciones de California.'), 'warn'); return; }
      if (hit) { showFor(hit); return; }
      if (local.length) { showFor(local[0]); return; }
      if (answered) message(T('We couldn&rsquo;t find that address in California. Try adding the city or ZIP code, or pick a county on the map below.', 'No encontramos esa dirección en California. Agregue la ciudad o el código postal, o elija un condado en el mapa de abajo.'), 'warn');
      else message(T('The address service didn&rsquo;t respond. Try again in a moment, type a city or ZIP code, or pick a county on the map below.', 'El servicio de direcciones no respondió. Intente de nuevo en un momento, escriba una ciudad o un código postal, o elija un condado en el mapa de abajo.'), 'warn');
    });
  }

  /* ---------- combobox ---------- */

  var items = [], active = -1, timer = null, lastQ = '';

  function close() {
    list.hidden = true; list.innerHTML = ''; items = []; active = -1;
    input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant');
  }
  function draw() {
    if (!items.length) { close(); return; }
    list.innerHTML = items.map(function (it, i) {
      var c = it.local ? (it.county || (it.county = countyOf(it.lon, it.lat))) : null;
      return '<li role="option" id="lkOpt' + i + '" data-i="' + i + '"' + (i === active ? ' aria-selected="true" class="on"' : ' aria-selected="false"') + '>' + esc(it.label) +
        (c ? ' <span class="lk-sub">' + esc(T(c + ' County', 'Condado de ' + c)) + '</span>' : '') + '</li>';
    }).join('');
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    if (active >= 0) input.setAttribute('aria-activedescendant', 'lkOpt' + active);
    else input.removeAttribute('aria-activedescendant');
  }
  function choose(i) {
    var it = items[i];
    if (!it) return;
    input.value = it.label;
    close();
    if (!it.arc) { showFor(it); return; }
    /* an ArcGIS suggestion carries no coordinates yet, so find it first */
    message(T('Looking up', 'Buscando') + ' &ldquo;' + esc(it.label) + '&rdquo;&hellip;', 'busy');
    arcFind(it.text, it.magicKey).then(function (h) {
      if (h && !h.outside) showFor(h); else lookupText(it.label);
    }, function () { lookupText(it.label); });
  }

  input.addEventListener('input', function () {
    var q = input.value.trim();
    clearTimeout(timer);
    lastQ = q;
    if (q.length < 3) { close(); return; }
    /* built-in places and ZIP codes show at once; ArcGIS (or Photon if ArcGIS fails) adds streets
       and landmarks when it answers. Answers for an older query are dropped. */
    var local = localMatches(q, 6);
    if (document.activeElement === input) { items = local; active = -1; draw(); }
    if (local.length >= 6) return;
    timer = setTimeout(function () {
      arcSuggest(q, 6).catch(function () { return photon(q, 6, 4000); }).then(function (r) {
        if (q !== lastQ || document.activeElement !== input) return;
        var first = /^\s*\d/.test(q) ? r.concat(local) : local.concat(r), seen = {}, both = [];
        first.forEach(function (it) { var k = it.label.toLowerCase(); if (!seen[k]) { seen[k] = 1; both.push(it); } });
        items = both.slice(0, 6); active = -1; draw();
      }).catch(function () { /* suggestions are optional; Enter still works */ });
    }, 200);
  });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' && items.length) { active = (active + 1) % items.length; draw(); e.preventDefault(); }
    else if (e.key === 'ArrowUp' && items.length) { active = (active - 1 + items.length) % items.length; draw(); e.preventDefault(); }
    else if (e.key === 'Escape') { close(); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(active); }
  });
  input.addEventListener('blur', function () { setTimeout(close, 150); });
  list.addEventListener('mousedown', function (e) {
    var li = e.target.closest ? e.target.closest('li[data-i]') : null;
    if (!li) return;
    e.preventDefault();
    choose(+li.getAttribute('data-i'));
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    clearTimeout(timer);
    var q = input.value.trim();
    close();
    if (!q) { input.focus(); return; }
    lookupText(q);
  });

  document.addEventListener('vf:lang', function () { if (LAST && out.querySelector('.lk-res')) render(LAST); });

  /* For testing and for other scripts: look up a known point without the network. */
  window.VFLookup = {
    showFor: showFor,
    locate: function (lon, lat) {
      var xy = project(lon, lat), S = shapes();
      return { county: locate(xy[0], xy[1], S.county), area: locate(xy[0], xy[1], S.area), band: bandAt(xy[0], xy[1]), x: xy[0], y: xy[1] };
    },
    stateRate: STATE_RATE,
    last: function () { return LAST; }
  };
})();
