/* Trading-Lern-App 0.2.0
   Reines JavaScript ohne Framework. Alle Inhalte kommen aus content/*.json.
   Aufbau dieser Datei:
     1. Einstellungen & Speicher (localStorage)
     2. Inhalte laden
     3. Hilfsfunktionen (Text, Statistik, Diagramme, Wischen)
     4. Unteres Fenster (Sheet): Glossar, Quellen, Bestätigung
     5. Aufgaben (10 Typen) – gemeinsam für Lektionen und Modultest
     6. Seiten: Lernen, Modul, Lektion, Modulende, Üben, Karteikarten, Glossar, Info
     7. Router (welche Seite wird angezeigt?)
*/
(function () {
  'use strict';

  /* ============ 1. Einstellungen & Speicher ============ */
  var APP = {
    name: 'Trading-Lern-App',
    version: '0.2.0',
    date: '05.12.2026'
  };
  var STORE_KEY = 'tla-state-v2';
  var OLD_KEYS = ['tla-state-v1'];

  function readKey(k) {
    try {
      var raw = localStorage.getItem(k);
      var s = raw ? JSON.parse(raw) : null;
      return (s && typeof s === 'object') ? s : null;
    } catch (e) { return null; }
  }
  // Einmalige Umstellung von 0.1.0: alter Fortschritt passt nicht mehr zum neuen Lernteil
  var migrated = false;
  var stored = readKey(STORE_KEY);
  if (!stored) {
    stored = {};
    OLD_KEYS.forEach(function (k) {
      var old = readKey(k);
      if (old) {
        migrated = true;
        if (old.theme) stored.theme = old.theme;
        try { localStorage.removeItem(k); } catch (e) {}
      }
    });
  }
  var state = Object.assign({ theme: 'dark', lessons: {}, tests: {}, flash: {}, last: null }, stored);
  ['lessons', 'tests', 'flash'].forEach(function (k) {
    if (!state[k] || typeof state[k] !== 'object') state[k] = {};
  });

  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* Speicher voll oder gesperrt – App läuft trotzdem */ }
  }
  if (migrated) saveState();

  // Fortschritt einer Lektion bzw. eines Modultests
  //   ans:   aktuelle Antwort je Aufgabe {ok, v, raw?} – zählt für Fortschritt und Übersicht
  //   first: erster Versuch je Aufgabe {ok, v} – nur gespeichert, für ein späteres Statistik-Dashboard
  function progress(bucket, id) {
    if (!state[bucket][id]) state[bucket][id] = {};
    var p = state[bucket][id];
    if (!p.ans || typeof p.ans !== 'object') p.ans = {};
    if (!p.first || typeof p.first !== 'object') p.first = {};
    return p;
  }

  /* ============ 2. Inhalte laden ============ */
  var jsonCache = {};
  function getJSON(path) {
    if (!jsonCache[path]) {
      jsonCache[path] = fetch(path).then(function (r) {
        if (!r.ok) throw new Error('Datei nicht gefunden: ' + path);
        return r.json();
      }).catch(function (err) { delete jsonCache[path]; throw err; });
    }
    return jsonCache[path];
  }
  var showLena = true;
  function getModules() {
    return getJSON('content/module.json').then(function (d) { showLena = d.fallbeispiel !== false; return d; });
  }
  function getModule(mid) { return getJSON('content/' + mid + '/modul.json'); }
  function getLesson(mid, entry) { return getJSON('content/' + mid + '/' + entry.file); }
  function getAllLessons(mid) {
    return getModule(mid).then(function (mod) {
      return Promise.all(mod.lessons.map(function (l) { return getLesson(mid, l); }))
        .then(function (lessons) { return { mod: mod, lessons: lessons }; });
    });
  }
  function getTest(mid) {
    return getModule(mid).then(function (mod) { return mod.test ? getJSON('content/' + mid + '/' + mod.test) : null; });
  }
  var glossaryMap = null;
  function getGlossary() {
    return getJSON('content/glossar.json').then(function (list) {
      if (!glossaryMap) {
        glossaryMap = {};
        list.forEach(function (g) { glossaryMap[g.id] = g; });
      }
      return list;
    });
  }
  var sourceMap = null;
  function getSources() {
    return getJSON('content/quellen.json').then(function (d) {
      if (!sourceMap) {
        sourceMap = {};
        d.quellen.forEach(function (q) { sourceMap[q.id] = q; });
      }
      return d.quellen;
    });
  }
  function getDeck(id) {
    if (id === 'gesamt') {
      return getModules().then(function (m) {
        var avail = m.modules.filter(function (x) { return x.status === 'available'; });
        return Promise.all(avail.map(function (x) { return getJSON('content/karteikarten/' + x.id + '.json'); }));
      }).then(function (decks) {
        var cards = [];
        decks.forEach(function (d) { cards = cards.concat(d.cards); });
        return { id: 'gesamt', title: 'Gesamtstapel', cards: cards };
      });
    }
    return getJSON('content/karteikarten/' + id + '.json');
  }
  // Grundlagen, die fast jede Seite braucht
  function base() { return Promise.all([getModules(), getGlossary(), getSources()]); }

  // IDs: "m01-l03-s2" → Modul "modul-01", Lektion "m01-l03"
  function midOf(id) { return 'modul-' + String(id).slice(1, 3); }
  function lidOf(id) { return String(id).split('-').slice(0, 2).join('-'); }
  function sectionHref(sid) { return '#/lektion/' + midOf(sid) + '/' + lidOf(sid) + '/' + sid; }
  function numOf(id, letter) { var m = String(id).match(new RegExp('-' + letter + '(\\d+)')); return m ? Number(m[1]) : 0; }

  /* ============ 3. Hilfsfunktionen ============ */
  var view = document.getElementById('view');
  var titleEl = document.getElementById('title');
  var backBtn = document.getElementById('btn-back');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Text mit **fett** und [[glossar-id]] / [[Text|glossar-id]] in HTML umwandeln
  function inline(text) {
    var html = esc(text);
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\[\[([^\]|]+?)(?:\|([^\]]+?))?\]\]/g, function (m, a, b) {
      var id = b || a;
      var g = glossaryMap && glossaryMap[id];
      var label = b ? a : (g ? esc(g.term) : a);
      if (glossaryMap && !g) return label;
      return '<button type="button" class="term" data-term="' + esc(id) + '">' + label + '</button>';
    });
    return html;
  }
  function rich(text) {
    return String(text || '').split(/\n\s*\n/).map(function (p) {
      var lines = p.split('\n');
      var isItem = function (l) { return /^\s*[-•]\s+/.test(l); };
      var li = function (l) { return '<li>' + inline(l.replace(/^\s*[-•]\s+/, '')) + '</li>'; };
      if (lines.every(isItem)) return '<ul>' + lines.map(li).join('') + '</ul>';
      var first = lines.findIndex ? lines.findIndex(isItem) : -1;
      if (first > 0 && lines.slice(first).every(isItem)) {
        return '<p>' + inline(lines.slice(0, first).join('\n')).replace(/\n/g, '<br>') + '</p><ul>' + lines.slice(first).map(li).join('') + '</ul>';
      }
      return '<p>' + inline(p).replace(/\n/g, '<br>') + '</p>';
    }).join('');
  }

  function fmtNum(n, maxDigits) {
    return Number(n).toLocaleString('de-DE', { maximumFractionDigits: maxDigits == null ? 4 : maxDigits });
  }

  // Toleranter Zahlen-Leser: "6.719,58", "6719.58", "6 719,58 €", "12 %"
  function parseNumber(str) {
    var s = String(str).trim().replace(/\s/g, '').replace(/[%$€]/g, '').replace(/[−–]/g, '-');
    if (!s) return NaN;
    var hasDot = s.indexOf('.') >= 0, hasComma = s.indexOf(',') >= 0;
    if (hasDot && hasComma) {
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
      else s = s.replace(/,/g, '');
    } else if (hasComma) {
      s = (s.match(/,/g) || []).length > 1 ? s.replace(/,/g, '') : s.replace(',', '.');
    } else if ((s.match(/\./g) || []).length > 1) {
      s = s.replace(/\./g, '');
    } else if (/^-?\d{1,3}\.\d{3}$/.test(s)) {
      s = s.replace('.', ''); // "5.000" = fünftausend
    }
    return Number(s);
  }

  // Zufällige, aber für eine Aufgaben-ID immer gleiche Reihenfolge
  function seededShuffle(arr, seedStr) {
    var seed = 0;
    for (var i = 0; i < seedStr.length; i++) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    var a = arr.slice();
    for (var j = a.length - 1; j > 0; j--) {
      var k = Math.floor(rnd() * (j + 1));
      var t = a[j]; a[j] = a[k]; a[k] = t;
    }
    return a;
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var j = a.length - 1; j > 0; j--) {
      var k = Math.floor(Math.random() * (j + 1));
      var t = a[j]; a[j] = a[k]; a[k] = t;
    }
    return a;
  }

  // Lena-Inhalte lassen sich zentral abschalten (module.json: "fallbeispiel": false)
  function visibleTasks(tasks) {
    return (tasks || []).filter(function (t) { return showLena || !(t.lena || t.type === 'case'); });
  }
  function visibleSections(lesson) {
    return lesson.sections.filter(function (s) { return showLena || !s.lena; });
  }
  function lessonTasks(lesson) {
    var all = [];
    visibleSections(lesson).forEach(function (s) { all = all.concat(visibleTasks(s.tasks)); });
    return all;
  }
  function statsFor(tasks, p) {
    var right = 0, wrong = 0;
    tasks.forEach(function (t) {
      var a = p && p.ans && p.ans[t.id];
      if (a) { if (a.ok) right++; else wrong++; }
    });
    return { total: tasks.length, right: right, wrong: wrong };
  }
  function lessonStats(lesson) { return statsFor(lessonTasks(lesson), state.lessons[lesson.id]); }
  function sumStats(list) {
    return list.reduce(function (acc, s) {
      acc.total += s.total; acc.right += s.right; acc.wrong += s.wrong; return acc;
    }, { total: 0, right: 0, wrong: 0 });
  }
  // „7 von 10 richtig · 3 falsch“ + türkise Leiste. Keine Prozente, keine Zeiten.
  function scoreHTML(s) {
    var okW = s.total ? (s.right / s.total * 100) : 0;
    var badW = s.total ? (s.wrong / s.total * 100) : 0;
    return '<div class="score">' +
      '<div class="score-text"><b>' + s.right + ' von ' + s.total + '</b> richtig · ' + s.wrong + ' falsch</div>' +
      '<div class="bar" role="img" aria-label="' + s.right + ' von ' + s.total + ' richtig, ' + s.wrong + ' falsch">' +
      '<span class="ok" style="width:' + okW + '%"></span><span class="bad" style="width:' + badW + '%"></span></div></div>';
  }
  function flashScoreHTML(r) {
    var okW = r.total ? (r.known / r.total * 100) : 0;
    return '<div class="score">' +
      '<div class="score-text"><b>' + r.known + ' gewusst</b> · ' + r.again + ' nochmal</div>' +
      '<div class="bar" role="img" aria-label="' + r.known + ' gewusst, ' + r.again + ' nochmal">' +
      '<span class="ok" style="width:' + okW + '%"></span></div></div>';
  }

  var ICON = {
    check: '<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    book: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M5 4.5h9.5A2.5 2.5 0 0 1 17 7v12.5H7.5A2.5 2.5 0 0 1 5 17z M5 17a2.5 2.5 0 0 1 2.5-2.5H17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    up: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    down: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    soon: '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 8v4l2.5 2.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M15 15l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  function srcButton(sources, label) {
    return '<button type="button" class="src-btn" data-src=\'' + esc(JSON.stringify(sources || [])) + '\'>' +
      ICON.book + (label || 'Wo steht das?') + '</button>';
  }

  /* --- Boxen, Tabellen, Diagramme --- */
  var BOX_LABEL = { merke: 'Merke', lena: 'Lena', rueckblick: 'Rückblick', beispiel: 'Beispielrechnung', ausblick: 'Ausblick' };
  function boxHTML(b) {
    var label = BOX_LABEL[b.kind] || 'Hinweis';
    if (b.kind === 'rueckblick' && b.link) label = 'Rückblick aus Modul ' + Number(String(b.link).slice(1, 3));
    var link = '';
    if (b.kind === 'rueckblick' && b.link) {
      link = '<a class="box-link" href="' + sectionHref(b.link) + '">Zur Lektion ' + numOf(b.link, 'l') + ', Abschnitt ' + numOf(b.link, 's') + ICON.arrow + '</a>';
    }
    return '<aside class="box box-' + esc(b.kind) + '"><div class="box-label">' + esc(label) +
      (b.title ? ' · <span>' + inline(b.title) + '</span>' : '') + '</div>' +
      '<div class="box-text">' + rich(b.text) + '</div>' + link + '</aside>';
  }
  function tableHTML(t) {
    var h = '<figure class="tbl"><div class="tbl-scroll"><table>';
    if (t.head) h += '<thead><tr>' + t.head.map(function (c) { return '<th>' + inline(String(c)) + '</th>'; }).join('') + '</tr></thead>';
    h += '<tbody>' + (t.rows || []).map(function (r) {
      return '<tr>' + r.map(function (c) { return '<td>' + inline(String(c)) + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table></div>';
    if (t.caption) h += '<figcaption>' + inline(t.caption) + '</figcaption>';
    return h + '</figure>';
  }
  function niceMax(v) {
    if (v <= 0) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(v)));
    var n = v / p;
    var step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return step * p;
  }
  // Schlichtes, selbst gezeichnetes Diagramm (Linie oder Balken)
  // Balken mit langen Beschriftungen: waagerecht als HTML (passt auf schmale Handys)
  function hbarHTML(c) {
    var series = c.series || [], xs = c.x || [];
    var all = [];
    series.forEach(function (s) { all = all.concat(s.values.filter(function (v) { return typeof v === 'number'; })); });
    var maxAbs = Math.max.apply(null, all.map(Math.abs).concat([1e-9]));
    var unit = c.unit ? ' ' + c.unit : '';
    var rows = xs.map(function (lab, xi) {
      return '<div class="hb-row"><div class="hb-label">' + inline(String(lab)) + '</div>' + series.map(function (s, si) {
        var v = s.values[xi];
        if (typeof v !== 'number') return '';
        return '<div class="hb-line"><span class="hb-bar s' + si + '" style="width:' + Math.max(1, Math.abs(v) / maxAbs * 72) + '%"></span>' +
          '<span class="hb-val">' + fmtNum(v, 2) + unit + '</span></div>';
      }).join('') + '</div>';
    }).join('');
    var legend = series.length > 1 ? '<div class="legend">' + series.map(function (s, si) { return '<span><i class="s' + si + '"></i>' + esc(s.name) + '</span>'; }).join('') + '</div>' : '';
    return '<figure class="fig">' + (c.title ? '<div class="fig-title">' + inline(c.title) + '</div>' : '') +
      '<div class="hbars" role="img" aria-label="' + esc(c.title || 'Diagramm') + '">' + rows + '</div>' + legend +
      (c.caption ? '<figcaption>' + inline(c.caption) + '</figcaption>' : '') + '</figure>';
  }
  function chartHTML(c) {
    if (c.kind === 'bar' && (c.x || []).some(function (l) { return String(l).length > 6; })) return hbarHTML(c);
    var W = 340, H = 210, L = 48, R = 10, T = 12, B = 34;
    var series = c.series || [], xs = c.x || [];
    var all = [];
    series.forEach(function (s) { all = all.concat(s.values.filter(function (v) { return typeof v === 'number'; })); });
    var minV = Math.min.apply(null, all), maxV = Math.max.apply(null, all);
    var lo = 0, hi;
    if (c.kind === 'line' && minV > 0 && minV > maxV * 0.5) {
      // Achse nicht bei 0 beginnen lassen, wenn sich alle Werte weit oben bewegen
      var span = niceMax((maxV - minV) / 4);
      lo = Math.floor(minV / span) * span; hi = lo + span * Math.ceil((maxV - lo) / span);
    } else {
      if (minV < 0) { var sp = niceMax((Math.max(maxV, 0) - minV) / 4); lo = Math.floor(minV / sp) * sp; hi = Math.ceil(Math.max(maxV, 0) / sp) * sp; }
      else hi = niceMax(maxV);
    }
    if (hi === lo) hi = lo + 1;
    var pw = W - L - R, ph = H - T - B;
    var y = function (v) { return T + ph - (v - lo) / (hi - lo) * ph; };
    var unit = c.unit ? ' ' + c.unit : '';
    var svg = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(c.title || 'Diagramm') + '">';
    for (var i = 0; i <= 4; i++) {
      var v = lo + (hi - lo) * i / 4, yy = y(v);
      svg += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '"/>' +
        '<text class="ax" x="' + (L - 6) + '" y="' + (yy + 4) + '" text-anchor="end">' + fmtNum(v, 1) + '</text>';
    }
    var n = xs.length;
    var every = Math.ceil(n / 6);
    if (c.kind === 'bar') {
      var gw = pw / n, bw = Math.min(26, (gw - 8) / series.length);
      xs.forEach(function (lab, xi) {
        var gx = L + gw * xi + (gw - bw * series.length) / 2;
        series.forEach(function (s, si) {
          var val = s.values[xi]; if (typeof val !== 'number') return;
          var y0 = y(Math.max(0, lo)), y1 = y(val);
          svg += '<rect class="s' + si + '" x="' + (gx + si * bw) + '" y="' + Math.min(y0, y1) + '" width="' + (bw - 2) + '" height="' + Math.max(1, Math.abs(y1 - y0)) + '" rx="3"/>';
          if (series.length === 1 && n <= 6) svg += '<text class="val" x="' + (gx + bw / 2 - 1) + '" y="' + (Math.min(y0, y1) - 4) + '" text-anchor="middle">' + fmtNum(val, 2) + '</text>';
        });
        svg += '<text class="ax" x="' + (L + gw * xi + gw / 2) + '" y="' + (H - B + 16) + '" text-anchor="middle">' + esc(lab) + '</text>';
      });
    } else {
      var xAt = function (xi) { return L + (n === 1 ? pw / 2 : pw * xi / (n - 1)); };
      xs.forEach(function (lab, xi) {
        if (xi % every === 0 || xi === n - 1) svg += '<text class="ax" x="' + xAt(xi) + '" y="' + (H - B + 16) + '" text-anchor="middle">' + esc(lab) + '</text>';
      });
      series.forEach(function (s, si) {
        var pts = s.values.map(function (val, xi) { return xAt(xi) + ',' + y(val); }).join(' ');
        svg += '<polyline class="s' + si + '" points="' + pts + '"/>';
        var last = s.values.length - 1;
        svg += '<circle class="s' + si + '" cx="' + xAt(last) + '" cy="' + y(s.values[last]) + '" r="3.5"/>';
      });
    }
    if (c.xLabel) svg += '<text class="ax" x="' + (L + pw / 2) + '" y="' + (H - 4) + '" text-anchor="middle">' + esc(c.xLabel) + '</text>';
    svg += '</svg>';
    var legend = series.length > 1 ? '<div class="legend">' + series.map(function (s, si) {
      var last = s.values[s.values.length - 1];
      return '<span><i class="s' + si + '"></i>' + esc(s.name) + (c.kind === 'line' ? ': ' + fmtNum(last, 2) + unit : '') + '</span>';
    }).join('') + '</div>' : '';
    return '<figure class="fig">' + (c.title ? '<div class="fig-title">' + inline(c.title) + (unit ? ' <span class="muted">(' + esc(c.unit) + ')</span>' : '') + '</div>' : '') +
      svg + legend + (c.caption ? '<figcaption>' + inline(c.caption) + '</figcaption>' : '') + '</figure>';
  }
  function blockHTML(b) {
    if (b.type === 'text') return '<div class="prose">' + rich(b.text) + '</div>';
    if (!showLena && (b.lena || b.kind === 'lena')) return '';
    if (b.type === 'box') return boxHTML(b);
    if (b.type === 'table') return tableHTML(b);
    if (b.type === 'chart') return chartHTML(b);
    return '';
  }

  /* Wischen (nur Karteikarten): ruft onSwipe('left'|'right') auf. onMove(dx) für Mitbewegung. */
  function attachSwipe(el, opts) {
    var startX = 0, startY = 0, dx = 0, active = false, locked = null, moved = false;
    var threshold = 70;
    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target.closest('input, textarea')) return;
      active = true; locked = null; moved = false; dx = 0;
      startX = e.clientX; startY = e.clientY;
    });
    el.addEventListener('pointermove', function (e) {
      if (!active) return;
      var mx = e.clientX - startX, my = e.clientY - startY;
      if (locked === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) {
        locked = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
        if (locked === 'x') { try { el.setPointerCapture(e.pointerId); } catch (err) {} }
      }
      if (locked === 'x') {
        moved = true; dx = mx;
        if (opts.onMove) opts.onMove(dx);
      }
    });
    function end() {
      if (!active) return;
      active = false;
      if (locked === 'x') {
        if (dx <= -threshold) opts.onSwipe('left');
        else if (dx >= threshold) opts.onSwipe('right');
        else if (opts.onCancel) opts.onCancel();
      }
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', function () { active = false; if (opts.onCancel) opts.onCancel(); });
    el.addEventListener('click', function (e) {
      if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; }
    }, true);
  }

  /* ============ 4. Unteres Fenster (Sheet) ============ */
  var sheet = document.getElementById('sheet');
  var sheetBody = document.getElementById('sheet-body');
  var backdrop = document.getElementById('sheet-backdrop');
  var lastFocus = null;

  function openSheet(html) {
    lastFocus = document.activeElement;
    sheetBody.innerHTML = html;
    sheet.hidden = false; backdrop.hidden = false;
    sheet.scrollTop = 0;
    var f = sheet.querySelector('button, a'); if (f) f.focus({ preventScroll: true });
  }
  function closeSheet() {
    if (sheet.hidden) return;
    sheet.hidden = true; backdrop.hidden = true; sheetBody.innerHTML = '';
    if (lastFocus && lastFocus.focus && document.body.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }
  backdrop.addEventListener('click', closeSheet);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
  sheet.addEventListener('click', function (e) {
    if (e.target.closest('[data-close]')) closeSheet();
    if (e.target.closest('a[href^="#"]')) closeSheet();
  });

  // Eine Fundstelle als Text
  function sourceText(s) {
    var q = sourceMap && sourceMap[s.q];
    var parts = [];
    if (s.chapter) parts.push('Kapitel ' + esc(s.chapter));
    if (s.section) parts.push('Abschnitt ' + esc(s.section));
    var pages = [];
    if (s.bookPage) pages.push((String(s.bookPage).indexOf(',') > 0 ? 'Buchseiten ' : 'Buchseite ') + esc(s.bookPage));
    if (s.pdfPage) pages.push((String(s.pdfPage).indexOf(',') > 0 ? 'PDF-Seiten ' : 'PDF-Seite ') + esc(s.pdfPage));
    if (pages.length) parts.push(pages.join(' · '));
    if (s.url) parts.push('<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title || s.url) + '</a>' + (s.abruf ? ' (abgerufen ' + esc(s.abruf) + ')' : ''));
    return '<div class="src-item"><div class="src-book">' + (q ? esc(q.titel) : esc(s.q)) +
      (q && q.auflage ? ' <span class="muted">· ' + esc(q.auflage) + '</span>' : '') + '</div>' +
      '<div class="src-where">' + parts.join('<br>') + '</div></div>';
  }
  // Gleiche Quelle + gleicher Abschnitt mit mehreren Seiten → ein Eintrag mit allen Seiten
  function groupSources(list) {
    var out = [], byKey = {};
    list.forEach(function (s) {
      var key = s.q + '|' + (s.chapter || '') + '|' + (s.section || '') + '|' + (s.url || '');
      if (!byKey[key]) { byKey[key] = { q: s.q, chapter: s.chapter, section: s.section, url: s.url, title: s.title, abruf: s.abruf, book: [], pdf: [] }; out.push(byKey[key]); }
      if (s.bookPage && byKey[key].book.indexOf(s.bookPage) < 0) byKey[key].book.push(s.bookPage);
      if (s.pdfPage && byKey[key].pdf.indexOf(s.pdfPage) < 0) byKey[key].pdf.push(s.pdfPage);
    });
    out.forEach(function (g) { g.bookPage = g.book.join(', '); g.pdfPage = g.pdf.join(', '); });
    return out;
  }
  function showSource(list) {
    if (!Array.isArray(list)) list = [list];
    list = groupSources(list);
    getSources().then(function () {
      openSheet('<h2 id="sheet-title">Wo steht das?</h2>' +
        list.map(sourceText).join('') +
        '<p class="muted small" style="margin-top:12px">Alle Quellen mit Lizenz: ⓘ → Über &amp; Quellen</p>' +
        '<button class="btn block ghost" data-close>Schließen</button>');
    });
  }
  // Glossar-Fenster: Definition, Heimat-Lektion und wo der Begriff sonst vorkommt
  function placeLink(sid) {
    return '<a class="chip" href="' + sectionHref(sid) + '">L' + numOf(sid, 'l') + ' · A' + numOf(sid, 's') + '</a>';
  }
  function termMetaHTML(g) {
    var h = '';
    if (g.home) h += '<p class="term-meta"><span>Eingeführt in</span> <a href="' + sectionHref(g.home) + '">Modul ' + Number(String(g.home).slice(1, 3)) +
      ', Lektion ' + numOf(g.home, 'l') + ', Abschnitt ' + numOf(g.home, 's') + '</a></p>';
    var used = (g.usedIn || []).filter(function (s) { return s !== g.home; });
    if (used.length) h += '<div class="term-meta"><span>Kommt auch vor in</span><div class="chips">' + used.map(placeLink).join('') + '</div></div>';
    return h;
  }
  function showTerm(id) {
    Promise.all([getGlossary(), getSources()]).then(function () {
      var g = glossaryMap[id];
      if (!g) return;
      openSheet(
        '<h2 id="sheet-title">' + esc(g.term) + '</h2>' +
        (g.en && g.en !== g.term ? '<p class="term-en">' + esc(g.en) + '</p>' : '') +
        '<p>' + inline(g.definition) + '</p>' +
        termMetaHTML(g) +
        '<div style="height:12px"></div>' + srcButton(g.sources, 'Quelle') +
        '<div style="height:16px"></div>' +
        '<button class="btn block ghost" data-close>Schließen</button>');
    });
  }
  function confirmSheet(title, text, okLabel, onOk) {
    openSheet(
      '<h2 id="sheet-title">' + esc(title) + '</h2><p>' + esc(text) + '</p>' +
      '<div class="btn-row"><button class="btn ghost" data-close>Abbrechen</button>' +
      '<button class="btn" id="sheet-ok">' + esc(okLabel) + '</button></div>');
    document.getElementById('sheet-ok').addEventListener('click', function () { closeSheet(); onOk(); });
  }

  // Globale Klicks: Glossarbegriffe und Quellen-Buttons überall
  document.addEventListener('click', function (e) {
    var t = e.target.closest('.term');
    if (t) { e.preventDefault(); showTerm(t.getAttribute('data-term')); return; }
    var s = e.target.closest('.src-btn');
    if (s) {
      e.preventDefault();
      try { showSource(JSON.parse(s.getAttribute('data-src'))); } catch (err) {}
    }
  });

  /* ============ 5. Aufgaben ============ */
  var TASK_LABEL = {
    mc: 'Multiple Choice', multi: 'Mehrfachauswahl', tf: 'Wahr oder falsch?', gap: 'Lückentext',
    match: 'Zuordnen', order: 'Reihenfolge', calc: 'Rechnen', error: 'Fehler finden', case: 'Fallfrage Lena', read: 'Ablesen'
  };
  var SINGLE = { mc: 1, error: 1, case: 1, read: 1 };

  /* Eine Aufgabe in ein Element rendern.
     ctx.p = Fortschritt (ans, first), ctx.onChange = nach jeder Antwort aufrufen */
  function mountTask(el, t, ctx) {
    var editing = false;

    function draw() {
      var ans = editing ? null : ctx.p.ans[t.id];
      el.className = 'task' + (ans ? (ans.ok ? ' is-ok' : ' is-bad') : '');
      el.innerHTML = taskHTML(t, ans);
      if (!ans) wire();
      var again = el.querySelector('.redo');
      if (again) again.addEventListener('click', function () { editing = true; draw(); });
    }

    function answer(ok, v, raw) {
      var rec = { ok: ok, v: v };
      if (raw != null) rec.raw = raw;
      ctx.p.ans[t.id] = rec;
      if (!ctx.p.first[t.id]) ctx.p.first[t.id] = { ok: ok, v: v }; // erster Versuch bleibt unverändert
      saveState();
      editing = false;
      draw();
      if (ctx.onChange) ctx.onChange(t);
    }

    function wire() {
      if (SINGLE[t.type]) {
        el.querySelectorAll('[data-i]').forEach(function (b) {
          b.addEventListener('click', function () { var i = Number(b.getAttribute('data-i')); answer(i === t.answer, i); });
        });
      } else if (t.type === 'tf') {
        el.querySelectorAll('[data-v]').forEach(function (b) {
          b.addEventListener('click', function () { var v = b.getAttribute('data-v') === 'true'; answer(v === t.answer, v); });
        });
      } else if (t.type === 'multi') {
        var sel = {};
        var check = el.querySelector('.check');
        el.querySelectorAll('[data-i]').forEach(function (b) {
          b.addEventListener('click', function () {
            var i = b.getAttribute('data-i');
            sel[i] = !sel[i];
            b.classList.toggle('sel', sel[i]);
            b.setAttribute('aria-pressed', String(!!sel[i]));
            check.disabled = !Object.keys(sel).some(function (k) { return sel[k]; });
          });
        });
        check.addEventListener('click', function () {
          var v = Object.keys(sel).filter(function (k) { return sel[k]; }).map(Number).sort(function (a, b) { return a - b; });
          var want = t.answers.slice().sort(function (a, b) { return a - b; });
          answer(v.join(',') === want.join(','), v);
        });
      } else if (t.type === 'gap') {
        var check2 = el.querySelector('.check');
        var sels = el.querySelectorAll('select');
        sels.forEach(function (s) {
          s.addEventListener('change', function () {
            check2.disabled = Array.prototype.some.call(sels, function (x) { return x.value === ''; });
          });
        });
        check2.addEventListener('click', function () {
          var v = Array.prototype.map.call(sels, function (x) { return Number(x.value); });
          answer(v.every(function (x, i) { return x === t.gaps[i].answer; }), v);
        });
      } else if (t.type === 'match') {
        wireMatch();
      } else if (t.type === 'order') {
        wireOrder();
      } else if (t.type === 'calc') {
        var input = el.querySelector('input');
        var btn = el.querySelector('.check');
        var hint = el.querySelector('.calc-hint');
        var submit = function () {
          var n = parseNumber(input.value);
          if (isNaN(n)) { hint.hidden = false; input.focus(); return; }
          var tol = typeof t.tolerance === 'number' ? t.tolerance : 0.01;
          answer(Math.abs(n - t.answer) <= tol + 1e-9, n, input.value);
        };
        btn.addEventListener('click', submit);
        input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
        input.addEventListener('input', function () { hint.hidden = true; });
      }
    }

    function wireMatch() {
      var pairs = {}; // linker Index -> rechter Index
      var selL = null, selR = null;
      var check = el.querySelector('.check');
      function paint() {
        var num = {}; var n = 1;
        Object.keys(pairs).sort().forEach(function (l) { num[l] = n++; });
        el.querySelectorAll('[data-l]').forEach(function (b) {
          var l = b.getAttribute('data-l');
          b.classList.toggle('sel', selL === l);
          if (pairs[l] != null) b.setAttribute('data-pair', num[l]); else b.removeAttribute('data-pair');
        });
        el.querySelectorAll('[data-r]').forEach(function (b) {
          var r = b.getAttribute('data-r');
          b.classList.toggle('sel', selR === r);
          var owner = null;
          Object.keys(pairs).forEach(function (l) { if (pairs[l] === r) owner = l; });
          if (owner != null) b.setAttribute('data-pair', num[owner]); else b.removeAttribute('data-pair');
        });
        check.disabled = Object.keys(pairs).length !== t.pairs.length;
      }
      function link(l, r) {
        Object.keys(pairs).forEach(function (k) { if (pairs[k] === r) delete pairs[k]; });
        pairs[l] = r; selL = null; selR = null;
      }
      el.querySelectorAll('[data-l]').forEach(function (b) {
        b.addEventListener('click', function () {
          var l = b.getAttribute('data-l');
          if (selR != null) link(l, selR);
          else if (pairs[l] != null && selL !== l) { delete pairs[l]; selL = l; }
          else selL = selL === l ? null : l;
          paint();
        });
      });
      el.querySelectorAll('[data-r]').forEach(function (b) {
        b.addEventListener('click', function () {
          var r = b.getAttribute('data-r');
          if (selL != null) link(selL, r);
          else selR = selR === r ? null : r;
          paint();
        });
      });
      check.addEventListener('click', function () {
        var v = t.pairs.map(function (_, i) { return Number(pairs[i]); });
        answer(v.every(function (r, i) { return r === i; }), v);
      });
    }

    function wireOrder() {
      var list = el.querySelector('.order');
      var check = el.querySelector('.check');
      list.addEventListener('click', function (e) {
        var b = e.target.closest('[data-move]');
        if (!b) return;
        var row = b.closest('.order-row');
        if (b.getAttribute('data-move') === 'up' && row.previousElementSibling) list.insertBefore(row, row.previousElementSibling);
        if (b.getAttribute('data-move') === 'down' && row.nextElementSibling) list.insertBefore(row.nextElementSibling, row);
        renumber();
        b.focus();
      });
      function renumber() {
        list.querySelectorAll('.order-row').forEach(function (r, i, all) {
          r.querySelector('.order-nr').textContent = i + 1;
          r.querySelector('[data-move="up"]').disabled = i === 0;
          r.querySelector('[data-move="down"]').disabled = i === all.length - 1;
        });
      }
      renumber();
      check.addEventListener('click', function () {
        var v = Array.prototype.map.call(list.querySelectorAll('.order-row'), function (r) { return Number(r.getAttribute('data-k')); });
        answer(v.every(function (k, i) { return k === i; }), v);
      });
    }

    draw();
  }

  function taskHTML(t, ans) {
    var h = '<div class="kind">Aufgabe · ' + esc(TASK_LABEL[t.type] || '') + '</div>';
    if (t.type === 'read') {
      if (t.table) h += tableHTML(t.table);
      if (t.chart) h += chartHTML(t.chart);
    }
    if (SINGLE[t.type]) {
      h += '<p class="q">' + inline(t.question) + '</p><div class="options">';
      t.options.forEach(function (o, i) {
        var cls = '';
        if (ans) { if (i === t.answer) cls = 'right'; else if (i === ans.v) cls = 'wrong'; }
        if (ans && t.type === 'error' && i === t.answer) cls = 'right is-error';
        h += '<button class="opt ' + cls + '" data-i="' + i + '"' + (ans ? ' disabled' : '') + '>' + inline(o) + '</button>';
      });
      h += '</div>';
    } else if (t.type === 'tf') {
      h += '<p class="q">' + inline(t.statement) + '</p><div class="options tf">';
      [true, false].forEach(function (v) {
        var cls = '';
        if (ans) { if (v === t.answer) cls = 'right'; else if (v === ans.v) cls = 'wrong'; }
        h += '<button class="opt ' + cls + '" data-v="' + v + '"' + (ans ? ' disabled' : '') + '>' + (v ? 'Wahr' : 'Falsch') + '</button>';
      });
      h += '</div>';
    } else if (t.type === 'multi') {
      h += '<p class="q">' + inline(t.question) + '</p><p class="hint">Mehrere Antworten können richtig sein.</p><div class="options">';
      t.options.forEach(function (o, i) {
        var cls = '';
        if (ans) {
          var should = t.answers.indexOf(i) >= 0, picked = ans.v.indexOf(i) >= 0;
          cls = should ? (picked ? 'right' : 'missed') : (picked ? 'wrong' : '');
        }
        h += '<button class="opt multi-opt ' + cls + '" data-i="' + i + '" aria-pressed="false"' + (ans ? ' disabled' : '') + '><span class="tick"></span>' + inline(o) + '</button>';
      });
      h += '</div>';
      if (!ans) h += '<button class="btn block check" disabled>Prüfen</button>';
    } else if (t.type === 'gap') {
      var parts = String(t.text).split(/\{(\d+)\}/);
      h += '<p class="hint">Wähle für jede Lücke das passende Wort.</p><p class="q gap-text">';
      parts.forEach(function (part, k) {
        if (k % 2 === 0) { h += inline(part); return; }
        var gi = Number(part), g = t.gaps[gi];
        if (ans) {
          var ok = ans.v[gi] === g.answer;
          h += '<span class="gap-filled ' + (ok ? 'right' : 'wrong') + '">' + inline(g.options[ans.v[gi]]) + '</span>';
        } else {
          h += '<select class="gap-sel" aria-label="Lücke ' + (gi + 1) + '"><option value="">…</option>' +
            seededShuffle(g.options.map(function (_, i) { return i; }), t.id + gi).map(function (i) {
              return '<option value="' + i + '">' + esc(g.options[i]) + '</option>';
            }).join('') + '</select>';
        }
      });
      h += '</p>';
      if (!ans) h += '<button class="btn block check" disabled>Prüfen</button>';
    } else if (t.type === 'match') {
      h += '<p class="q">' + inline(t.question || 'Ordne richtig zu.') + '</p>';
      if (ans) {
        h += '<div class="match-result">';
        t.pairs.forEach(function (p, i) {
          var ok = ans.v && ans.v[i] === i;
          h += '<div class="' + (ok ? 'right' : 'wrong') + '"><b>' + inline(p.left) + '</b> → ' + inline(p.right) + '</div>';
        });
        h += '</div>';
      } else {
        var order = seededShuffle(t.pairs.map(function (_, i) { return i; }), t.id);
        h += '<p class="hint">Tippe links einen Begriff an, dann rechts das Passende.</p>';
        h += '<div class="match"><div class="col">';
        t.pairs.forEach(function (p, i) { h += '<button class="opt" data-l="' + i + '">' + inline(p.left) + '</button>'; });
        h += '</div><div class="col">';
        order.forEach(function (i) { h += '<button class="opt" data-r="' + i + '">' + inline(t.pairs[i].right) + '</button>'; });
        h += '</div></div><button class="btn block check" disabled>Prüfen</button>';
      }
    } else if (t.type === 'order') {
      h += '<p class="q">' + inline(t.question) + '</p>';
      if (ans) {
        h += '<ol class="order-result">';
        ans.v.forEach(function (k, i) { h += '<li class="' + (k === i ? 'right' : 'wrong') + '">' + inline(t.items[k]) + '</li>'; });
        h += '</ol>';
      } else {
        var idx = t.items.map(function (_, i) { return i; });
        var mixed = seededShuffle(idx, t.id);
        if (mixed.every(function (k, i) { return k === i; })) mixed.reverse();
        h += '<p class="hint">Bring die Punkte mit den Pfeilen in die richtige Reihenfolge.</p><div class="order">';
        mixed.forEach(function (k) {
          h += '<div class="order-row" data-k="' + k + '"><span class="order-nr"></span><span class="order-txt">' + inline(t.items[k]) + '</span>' +
            '<button class="mv" data-move="up" aria-label="nach oben">' + ICON.up + '</button>' +
            '<button class="mv" data-move="down" aria-label="nach unten">' + ICON.down + '</button></div>';
        });
        h += '</div><button class="btn block check">Prüfen</button>';
      }
    } else if (t.type === 'calc') {
      h += '<p class="q">' + inline(t.question) + '</p>';
      h += '<div class="calc-row"><input class="input" inputmode="decimal" autocomplete="off" placeholder="Deine Antwort" aria-label="Deine Antwort"' +
        (ans ? ' value="' + esc(ans.raw) + '" disabled' : '') + '>' +
        (t.unit ? '<span class="unit">' + esc(t.unit) + '</span>' : '') + '</div>';
      if (!ans) h += '<p class="calc-hint" hidden>Bitte gib eine Zahl ein, z. B. 6719,58.</p><button class="btn block check">Prüfen</button>';
    }
    if (ans) h += feedbackHTML(t, ans);
    return h;
  }

  function feedbackHTML(t, ans) {
    var extra = '';
    if (!ans.ok) {
      if (t.type === 'calc') extra = 'Lösung: ' + fmtNum(t.answer) + (t.unit ? ' ' + esc(t.unit) : '');
      else if (t.type === 'gap') extra = 'Richtig: ' + t.gaps.map(function (g) { return inline(g.options[g.answer]); }).join(' · ');
      else if (t.type === 'order') extra = 'Richtige Reihenfolge: ' + t.items.map(function (x, i) { return (i + 1) + '. ' + inline(x); }).join(' · ');
    } else if (t.type === 'calc') {
      extra = 'Lösung: ' + fmtNum(t.answer) + (t.unit ? ' ' + esc(t.unit) : '');
    }
    return '<div class="feedback ' + (ans.ok ? 'ok' : 'bad') + '" role="status">' +
      '<div class="fb-title">' + (ans.ok ? 'Richtig!' : 'Nicht ganz.') + '</div>' +
      (extra ? '<p class="fb-extra">' + extra + '</p>' : '') +
      '<p>' + inline(t.explanation) + '</p>' +
      '<div class="fb-foot">' + srcButton(t.sources) +
      '<button type="button" class="redo">' + (ans.ok ? 'Antwort ändern' : 'Nochmal versuchen') + '</button></div></div>';
  }

  /* ============ 6. Seiten ============ */
  function setHeader(title, backHash) {
    titleEl.textContent = title;
    document.title = title === 'Lernen' ? APP.name : title + ' · ' + APP.name;
    if (backHash) { backBtn.hidden = false; backBtn.onclick = function () { location.hash = backHash; }; }
    else { backBtn.hidden = true; backBtn.onclick = null; }
  }
  function setTab(tab) {
    document.querySelectorAll('.tabbar a').forEach(function (a) {
      var on = a.getAttribute('data-tab') === tab;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  var cleanup = [];
  function render(html) {
    cleanup.forEach(function (f) { try { f(); } catch (e) {} });
    cleanup = [];
    view.innerHTML = html;
    view.classList.remove('view-enter'); void view.offsetWidth; view.classList.add('view-enter');
    window.scrollTo(0, 0);
  }
  function showError(err) {
    render('<div class="placeholder"><h2 class="h2">Inhalt konnte nicht geladen werden</h2>' +
      '<p class="muted">' + esc(err && err.message) + '</p>' +
      '<p class="muted small">Tipp: Die App muss über einen Webserver geöffnet werden (z. B. GitHub Pages), nicht als Datei.</p></div>');
  }

  /* ----- Lernen: Lernpfad mit allen Modulen ----- */
  function pageLearn() {
    setHeader('Lernen'); setTab('lernen');
    getModules().then(function (data) {
      var avail = data.modules.filter(function (m) { return m.status === 'available'; });
      return Promise.all(avail.map(function (m) {
        return Promise.all([getAllLessons(m.id), getTest(m.id)]);
      })).then(function (all) {
        var statsById = {};
        all.forEach(function (x) {
          var s = x[0].lessons.map(lessonStats);
          statsById[x[0].mod.id] = sumStats(s);
        });
        var html = '<p class="eyebrow">Dein Lernpfad</p><h2 class="h2">Vom ersten Euro bis zum Profi-Wissen</h2>' +
          '<p class="muted">Die Reihenfolge ist der empfohlene rote Faden. Du kannst jedes Modul frei wählen.</p>' +
          '<div style="height:18px"></div><ol class="path">';
        data.modules.forEach(function (m) {
          var soon = m.status !== 'available';
          html += '<li class="' + (soon ? 'soon' : '') + '"><span class="node">' + m.nr + '</span>' +
            '<a class="tile" href="#/modul/' + esc(m.id) + '"' + (soon ? ' data-soon="' + esc(m.title) + '"' : '') + '>' +
            '<p class="muted small" style="margin:0 0 2px">Modul ' + m.nr + '</p>' +
            '<h3>' + esc(m.title) + '</h3>' +
            (soon ? '<p style="margin-top:10px"><span class="badge">kommt bald</span></p>' : scoreHTML(statsById[m.id])) +
            '</a></li>';
        });
        html += '</ol>';
        render(html);
        view.querySelectorAll('[data-soon]').forEach(function (a) {
          a.addEventListener('click', function (e) {
            e.preventDefault();
            openSheet('<h2 id="sheet-title">' + esc(a.getAttribute('data-soon')) + '</h2>' +
              '<p>Dieses Modul kommt bald. Version ' + APP.version + ' enthält Modul 1 „Finanz-Grundlagen“.</p>' +
              '<button class="btn block ghost" data-close>Alles klar</button>');
          });
        });
      });
    }).catch(showError);
  }

  function lessonState(l) {
    var p = state.lessons[l.id];
    var s = lessonStats(l);
    if (p && p.done && s.right + s.wrong === s.total) return 'done';
    if (p && (p.y > 0 || Object.keys(p.ans || {}).length)) return 'started';
    return '';
  }

  /* ----- Modul: Modulstart, Lektionen nach Teilen, Modulende ----- */
  function pageModule(mid) {
    setTab('lernen');
    base().then(function (r) {
      var meta = r[0].modules.filter(function (m) { return m.id === mid; })[0];
      if (!meta || meta.status !== 'available') { location.replace('#/lernen'); return; }
      return Promise.all([getAllLessons(mid), getTest(mid)]).then(function (x) {
        var mod = x[0].mod, lessons = x[0].lessons, test = x[1];
        var byId = {};
        lessons.forEach(function (l, i) { byId[l.id] = { l: l, i: i }; });
        setHeader('Modul ' + meta.nr, '#/lernen');
        var html = '<p class="eyebrow">Modul ' + meta.nr + '</p><h2 class="h2">' + esc(mod.title) + '</h2>' +
          (mod.description ? '<p class="muted">' + inline(mod.description) + '</p>' : '') +
          scoreHTML(sumStats(lessons.map(lessonStats)));

        if (mod.start) {
          html += '<div class="start-box"><h3>Was du schon kannst</h3>' + rich(mod.start.known) +
            '<h3>Was jetzt neu dazukommt</h3>' + rich(mod.start.new) + '</div>';
        }
        (mod.parts || [{ title: 'Lektionen', lessons: lessons.map(function (l) { return l.id; }) }]).forEach(function (part) {
          html += '<p class="section-title">' + esc(part.title) + '</p>';
          part.lessons.forEach(function (lid) {
            var e = byId[lid]; if (!e) return;
            var cls = lessonState(e.l);
            html += '<a class="tile" href="#/lektion/' + esc(mid) + '/' + esc(lid) + '"><div class="tile-row">' +
              '<span class="lesson-nr ' + cls + '">' + (e.i + 1) + '</span><div style="flex:1;min-width:0">' +
              '<h3>' + esc(e.l.title) + '</h3>' +
              '<p class="muted small">' + visibleSections(e.l).length + ' Abschnitte</p>' +
              scoreHTML(lessonStats(e.l)) + '</div></div></a>';
          });
        });
        if (mod.end) {
          var ts = test ? statsFor(visibleTasks(test.tasks), state.tests[mid]) : null;
          html += '<p class="section-title">Modulende</p>' +
            '<a class="tile tile-end" href="#/modulende/' + esc(mid) + '"><div class="tile-row">' +
            '<span class="lesson-nr ' + (ts && ts.right + ts.wrong === ts.total ? 'done' : '') + '">' + ICON.check.replace(/32/g, '20') + '</span>' +
            '<div style="flex:1;min-width:0"><h3>Zusammenfassung &amp; Modultest</h3>' +
            '<p class="muted small">Rückblick, Brücke zu Modul ' + (meta.nr + 1) + (test ? ' und ' + visibleTasks(test.tasks).length + ' gemischte Aufgaben' : '') + '</p>' +
            (ts ? scoreHTML(ts) : '') + '</div></div></a>';
        }
        render(html);
      });
    }).catch(showError);
  }

  /* ----- Lektion: Lesetext mit Abschnitten und Aufgaben ----- */
  function pageLesson(mid, lid, sid) {
    setTab('lernen');
    base().then(function () {
      return getModule(mid).then(function (mod) {
        var idx = -1;
        mod.lessons.forEach(function (l, i) { if (l.id === lid) idx = i; });
        if (idx < 0) { location.replace('#/modul/' + mid); return; }
        return getLesson(mid, mod.lessons[idx]).then(function (lesson) {
          setHeader('Lektion ' + (idx + 1), '#/modul/' + mid);
          runLesson(mid, mod, idx, lesson, sid);
        });
      });
    }).catch(showError);
  }

  function runLesson(mid, mod, idx, lesson, targetSid) {
    var p = progress('lessons', lesson.id);
    var secs = visibleSections(lesson);
    var next = mod.lessons[idx + 1];
    var html = '<article class="lesson-doc">' +
      '<p class="eyebrow">Modul ' + Number(mid.slice(-2)) + ' · Lektion ' + (idx + 1) + '</p>' +
      '<h2 class="h2">' + esc(lesson.title) + '</h2>' +
      '<div id="lesson-score">' + scoreHTML(lessonStats(lesson)) + '</div>' +
      '<nav class="toc" aria-label="Abschnitte">' + secs.map(function (s, i) {
        return '<a href="#" data-jump="' + esc(s.id) + '"><span>' + (i + 1) + '</span>' + esc(s.title) + '</a>';
      }).join('') + '</nav>';

    secs.forEach(function (s, i) {
      html += '<section class="sec" id="' + esc(s.id) + '">' +
        '<p class="sec-nr">Abschnitt ' + (i + 1) + ' von ' + secs.length + '</p>' +
        '<h3 class="sec-title">' + inline(s.title) + '</h3>' +
        (s.blocks || []).map(blockHTML).join('') +
        '<div class="sec-foot">' + srcButton(s.sources) + '</div>' +
        '<div class="tasks" data-sec="' + esc(s.id) + '">' +
        '<button type="button" class="tasks-head" aria-expanded="true"><span class="tasks-title"></span>' + ICON.chevron + '</button>' +
        '<div class="tasks-body"></div></div></section>';
    });
    html += '<div class="finish lesson-end" id="lesson-end">' +
      '<div class="ring">' + ICON.check + '</div>' +
      '<p class="eyebrow">Lektion abgeschlossen</p>' +
      '<h2>' + esc(lesson.title) + '</h2>' +
      '<p class="summary">' + inline(lesson.summary) + '</p>' +
      '<div id="end-score"></div>' +
      '<div style="height:22px"></div>' +
      (next ? '<a class="btn block" href="#/lektion/' + esc(mid) + '/' + esc(next.id) + '">Weiter mit Lektion ' + (idx + 2) + ': ' + esc(next.title) + '</a><div style="height:10px"></div>'
        : (mod.end ? '<a class="btn block" href="#/modulende/' + esc(mid) + '">Weiter zum Modulende</a><div style="height:10px"></div>' : '')) +
      '<a class="btn block ghost" href="#/modul/' + esc(mid) + '">Zur Modulübersicht</a></div></article>';
    render(html);

    // Aufgabenblöcke aufbauen
    var blocks = [];
    secs.forEach(function (s) {
      var wrap = view.querySelector('.tasks[data-sec="' + s.id + '"]');
      var tasks = visibleTasks(s.tasks);
      if (!tasks.length) { wrap.remove(); return; }
      var body = wrap.querySelector('.tasks-body');
      var head = wrap.querySelector('.tasks-head');
      var blk = { s: s, tasks: tasks, wrap: wrap, head: head, body: body, collapsed: false };
      tasks.forEach(function (t) {
        var el = document.createElement('div');
        body.appendChild(el);
        mountTask(el, t, { p: p, onChange: function () { updateBlock(blk); updateScores(); } });
      });
      head.addEventListener('click', function () { setCollapsed(blk, !blk.collapsed, false); });
      blocks.push(blk);
      var st = statsFor(tasks, p);
      setCollapsed(blk, st.right + st.wrong === st.total, true);
      updateBlock(blk);
    });

    function updateBlock(blk) {
      var st = statsFor(blk.tasks, p);
      var done = st.right + st.wrong === st.total;
      blk.complete = done;
      blk.head.querySelector('.tasks-title').innerHTML = done
        ? 'Aufgaben · <b>' + st.right + ' von ' + st.total + '</b> richtig'
        : 'Aufgaben · ' + (st.right + st.wrong) + ' von ' + st.total + ' beantwortet';
      blk.wrap.classList.toggle('complete', done);
    }
    function setCollapsed(blk, on, silent) {
      if (blk.collapsed === on) return;
      // Beim Einklappen oberhalb des Bildschirms die Leseposition halten
      var before = blk.wrap.getBoundingClientRect();
      var above = !silent && before.bottom < 0;
      var h0 = before.height;
      blk.collapsed = on;
      blk.wrap.classList.toggle('collapsed', on);
      blk.head.setAttribute('aria-expanded', String(!on));
      if (above) window.scrollBy(0, blk.wrap.getBoundingClientRect().height - h0);
    }
    function updateScores() {
      var s = lessonStats(lesson);
      var a = document.getElementById('lesson-score'); if (a) a.innerHTML = scoreHTML(s);
      var b = document.getElementById('end-score'); if (b) b.innerHTML = scoreHTML(s);
    }
    updateScores();

    // Inhaltsverzeichnis
    view.querySelectorAll('[data-jump]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var t = document.getElementById(a.getAttribute('data-jump'));
        if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    // Fertige Aufgabenblöcke klappen zu, sobald sie nach oben aus dem Bild gescrollt sind;
    // Leseposition wird laufend gespeichert; Ende der Lektion = abgeschlossen
    var timer = null;
    function onScroll() {
      blocks.forEach(function (blk) {
        if (blk.complete && !blk.collapsed && blk.wrap.getBoundingClientRect().bottom < 0) setCollapsed(blk, true, false);
      });
      if (timer) return;
      timer = setTimeout(function () {
        timer = null;
        p.y = Math.round(window.scrollY);
        var end = document.getElementById('lesson-end');
        if (end && end.getBoundingClientRect().top < window.innerHeight) p.done = true;
        saveState();
      }, 250);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    cleanup.push(function () { window.removeEventListener('scroll', onScroll); if (timer) clearTimeout(timer); });

    // Wiedereinstieg: gezielter Abschnitt (Link) oder letzte Leseposition
    var doc = view.querySelector('.lesson-doc');
    var wantY = p.y || 0;
    function restore() {
      if (!document.body.contains(doc)) return; // inzwischen andere Seite
      if (targetSid && document.getElementById(targetSid)) {
        document.getElementById(targetSid).scrollIntoView({ block: 'start' });
      } else if (wantY && Math.abs(window.scrollY - wantY) > 2) {
        window.scrollTo(0, wantY);
      }
    }
    restore();
    setTimeout(restore, 80); // nochmal, falls der Browser beim Laden die Position zurückgesetzt hat
    if (document.readyState !== 'complete') window.addEventListener('load', function () { setTimeout(restore, 0); }, { once: true });
    if (targetSid) {
      var hb = blocks.filter(function (b) { return b.s.id === targetSid; })[0];
      if (hb) hb.wrap.classList.add('flash-hint');
    }
  }

  /* ----- Modulende: Zusammenfassung, Brücke, Modultest ----- */
  function pageModuleEnd(mid) {
    setTab('lernen');
    base().then(function (r) {
      var meta = r[0].modules.filter(function (m) { return m.id === mid; })[0];
      if (!meta || meta.status !== 'available') { location.replace('#/lernen'); return; }
      return Promise.all([getModule(mid), getTest(mid)]).then(function (x) {
        var mod = x[0], test = x[1];
        if (!mod.end) { location.replace('#/modul/' + mid); return; }
        setHeader('Modulende', '#/modul/' + mid);
        var nextMeta = r[0].modules.filter(function (m) { return m.nr === meta.nr + 1; })[0];
        var html = '<p class="eyebrow">Modul ' + meta.nr + ' · Modulende</p><h2 class="h2">' + esc(mod.title) + '</h2>' +
          '<div class="prose">' + rich(mod.end.summary) + '</div>' +
          '<aside class="box box-bruecke"><div class="box-label">Brücke zu Modul ' + (meta.nr + 1) +
          (nextMeta ? ' · <span>' + esc(nextMeta.title) + '</span>' : '') + '</div><div class="box-text">' + rich(mod.end.bridge) + '</div></aside>';
        if (test) {
          var tasks = visibleTasks(test.tasks);
          html += '<h3 class="sec-title" style="margin-top:30px">' + esc(test.title || 'Modultest') + '</h3>' +
            (test.intro ? '<p class="muted">' + inline(test.intro) + '</p>' : '') +
            '<div id="test-score"></div><div class="test-list"></div>' +
            '<div class="finish" style="margin-top:20px"><div id="test-score-end"></div><div style="height:16px"></div>' +
            '<a class="btn block ghost" href="#/modul/' + esc(mid) + '">Zur Modulübersicht</a></div>';
          render(html);
          var p = progress('tests', mid);
          var list = view.querySelector('.test-list');
          var upd = function () {
            var s = statsFor(tasks, p);
            document.getElementById('test-score').innerHTML = scoreHTML(s);
            document.getElementById('test-score-end').innerHTML = scoreHTML(s);
          };
          tasks.forEach(function (t, i) {
            var el = document.createElement('div');
            var wrap = document.createElement('div');
            wrap.className = 'test-item';
            wrap.innerHTML = '<p class="test-nr">Frage ' + (i + 1) + ' von ' + tasks.length + '</p>';
            wrap.appendChild(el);
            list.appendChild(wrap);
            mountTask(el, t, { p: p, onChange: upd });
          });
          upd();
          var onScroll = function () { p.y = Math.round(window.scrollY); saveState(); };
          var tm = null;
          var sc = function () { if (!tm) tm = setTimeout(function () { tm = null; onScroll(); }, 300); };
          window.addEventListener('scroll', sc, { passive: true });
          cleanup.push(function () { window.removeEventListener('scroll', sc); });
          var ty = p.y || 0;
          if (ty) { window.scrollTo(0, ty); setTimeout(function () { if (Math.abs(window.scrollY - ty) > 2) window.scrollTo(0, ty); }, 80); }
        } else {
          render(html);
        }
      });
    }).catch(showError);
  }

  /* ----- Üben (Platzhalter) ----- */
  function pagePractice() {
    setHeader('Üben'); setTab('ueben');
    render('<div class="placeholder"><div class="ring">' + ICON.soon + '</div>' +
      '<h2 class="h2">Übungsteil kommt bald</h2>' +
      '<p class="muted">Hier übst du später das Gelernte ohne echtes Geld.</p></div>');
  }

  /* ----- Karteikarten: Stapelübersicht ----- */
  function pageDecks() {
    setHeader('Karteikarten'); setTab('karteikarten');
    getModules().then(function (data) {
      var avail = data.modules.filter(function (m) { return m.status === 'available'; });
      return Promise.all(avail.map(function (m) { return getDeck(m.id); })).then(function (decks) {
        var html = '<p class="eyebrow">Karteikarten</p><h2 class="h2">Begriffe sicher abrufen</h2>' +
          '<p class="muted">Tippe einen Stapel an. Karte antippen zum Umdrehen, dann wischen: rechts = gewusst, links = nochmal.</p>' +
          '<div style="height:18px"></div>';
        var totalCards = 0;
        function tile(id, title, n) {
          var f = state.flash[id] || {};
          var running = f.session && f.session.queue && f.session.queue.length;
          return '<a class="tile" href="#/karteikarten/' + esc(id) + '">' +
            '<div class="tile-row"><div style="flex:1"><h3>' + esc(title) + '</h3>' +
            '<p class="muted small">' + n + ' Karten' + (running ? ' · Runde läuft' : '') + '</p></div>' +
            (running ? '<span class="badge accent">weiter</span>' : '') + '</div>' +
            (f.last ? flashScoreHTML(f.last) : '') + '</a>';
        }
        decks.forEach(function (d) { totalCards += d.cards.length; html += tile(d.id, d.title, d.cards.length); });
        html += tile('gesamt', 'Gesamtstapel', totalCards);
        render(html);
      });
    }).catch(showError);
  }

  /* ----- Karteikarten: eine Runde ----- */
  function pageFlash(deckId) {
    setTab('karteikarten');
    Promise.all([getDeck(deckId), getGlossary(), getSources()]).then(function (r) {
      var deck = r[0];
      setHeader(deck.title, '#/karteikarten');
      var byId = {};
      deck.cards.forEach(function (c) { byId[c.id] = c; });
      if (!state.flash[deckId]) state.flash[deckId] = {};
      var fs = state.flash[deckId];

      function newSession() {
        fs.session = { queue: shuffle(deck.cards.map(function (c) { return c.id; })), first: {} };
        saveState();
      }
      if (!fs.session || !fs.session.queue || !fs.session.queue.length) newSession();
      fs.session.queue = fs.session.queue.filter(function (id) { return byId[id]; });
      if (!fs.session.queue.length) newSession();
      var ses = fs.session;
      var flipped = false;

      function remaining() {
        var uniq = {}; ses.queue.forEach(function (id) { uniq[id] = 1; });
        return Object.keys(uniq).length;
      }

      function showCard() {
        flipped = false;
        var c = byId[ses.queue[0]];
        render('<div class="lesson-head"><span class="counter">Noch ' + remaining() + ' von ' + deck.cards.length + ' Karten</span></div>' +
          '<div class="flash-stage" id="fstage"><div class="flash-wrap" id="fwrap">' +
          '<div class="flash" id="flash" role="button" tabindex="0" aria-label="Karte umdrehen">' +
          '<div class="face front"><span class="stamp know">GEWUSST</span><span class="stamp again">NOCHMAL</span>' +
          '<div class="big">' + inline(c.front) + '</div><div class="tap-hint">Antippen zum Umdrehen</div></div>' +
          '<div class="face back"><span class="stamp know">GEWUSST</span><span class="stamp again">NOCHMAL</span>' +
          '<div class="q-small">' + inline(c.front) + '</div>' +
          '<div class="a-big">' + inline(c.back) + '</div>' + srcButton(c.sources) + '</div>' +
          '</div></div></div>' +
          '<div class="btn-row"><button class="btn ghost" id="again" disabled>Nochmal</button>' +
          '<button class="btn" id="know" disabled>Gewusst</button></div>' +
          '<p class="swipe-hint">Nach dem Umdrehen wischen: rechts = gewusst · links = nochmal</p>');

        var card = document.getElementById('flash');
        var wrap = document.getElementById('fwrap');
        var bKnow = document.getElementById('know'), bAgain = document.getElementById('again');
        function flip() {
          flipped = !flipped;
          card.classList.toggle('flipped', flipped);
          bKnow.disabled = !flipped; bAgain.disabled = !flipped;
        }
        card.addEventListener('click', function (e) { if (e.target.closest('.src-btn, .term')) return; flip(); });
        card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
        bKnow.addEventListener('click', function () { decide(true); });
        bAgain.addEventListener('click', function () { decide(false); });

        function stamps(dx) {
          wrap.querySelectorAll('.stamp.know').forEach(function (s) { s.style.opacity = Math.max(0, Math.min(1, dx / 90)); });
          wrap.querySelectorAll('.stamp.again').forEach(function (s) { s.style.opacity = Math.max(0, Math.min(1, -dx / 90)); });
        }
        attachSwipe(document.getElementById('fstage'), {
          onMove: function (dx) {
            if (!flipped) return;
            wrap.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx / 30) + 'deg)';
            stamps(dx);
          },
          onSwipe: function (d) { if (!flipped) return; decide(d === 'right'); },
          onCancel: function () {
            wrap.classList.add('anim'); wrap.style.transform = ''; stamps(0);
            setTimeout(function () { wrap.classList.remove('anim'); }, 300);
          }
        });

        function decide(known) {
          var id = ses.queue[0];
          if (!(id in ses.first)) ses.first[id] = known ? 'k' : 'a';
          ses.queue.shift();
          if (!known) ses.queue.push(id); // kommt in dieser Runde später noch einmal
          saveState();
          wrap.classList.add('anim');
          wrap.style.transform = 'translateX(' + (known ? '120%' : '-120%') + ') rotate(' + (known ? 12 : -12) + 'deg)';
          wrap.style.opacity = '0';
          setTimeout(function () { if (ses.queue.length) showCard(); else finish(); }, 240);
        }
      }

      function finish() {
        var known = 0, again = 0;
        Object.keys(ses.first).forEach(function (id) { if (ses.first[id] === 'k') known++; else again++; });
        fs.last = { known: known, again: again, total: known + again };
        fs.session = null;
        saveState();
        render('<div class="finish">' +
          '<div class="ring">' + ICON.check + '</div>' +
          '<p class="eyebrow">Runde geschafft</p><h2 class="h2">' + esc(deck.title) + '</h2>' +
          flashScoreHTML(fs.last) +
          '<p class="muted small" style="margin-top:14px">„Nochmal“ zählt alle Karten, die du in dieser Runde mindestens einmal wiederholt hast.</p>' +
          '<div style="height:18px"></div>' +
          '<button class="btn block" id="again-round">Neue Runde</button><div style="height:10px"></div>' +
          '<a class="btn block ghost" href="#/karteikarten">Zu den Stapeln</a></div>');
        document.getElementById('again-round').addEventListener('click', function () {
          newSession(); ses = fs.session; showCard();
        });
      }

      showCard();
    }).catch(showError);
  }

  /* ----- Glossar ----- */
  function pageGlossary() {
    setHeader('Glossar'); setTab('glossar');
    Promise.all([getGlossary(), getSources()]).then(function (r) {
      var list = r[0];
      var sorted = list.slice().sort(function (a, b) { return a.term.localeCompare(b.term, 'de', { sensitivity: 'base' }); });
      render('<div class="search">' + ICON.search +
        '<input class="input" id="q" type="search" placeholder="Begriff suchen …" aria-label="Glossar durchsuchen" autocomplete="off"></div>' +
        '<p class="muted small" style="margin:0 4px 6px">' + list.length + ' Begriffe · jeder Begriff hat genau eine Definition</p>' +
        '<div id="gl"></div>');
      var out = document.getElementById('gl');
      var q = document.getElementById('q');
      function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
      function draw() {
        var needle = norm(q.value.trim());
        var items = sorted.filter(function (g) { return !needle || norm(g.term + ' ' + (g.en || '') + ' ' + g.definition).indexOf(needle) >= 0; });
        if (!items.length) { out.innerHTML = '<p class="empty">Kein Eintrag gefunden.</p>'; return; }
        var html = '', letter = '';
        items.forEach(function (g) {
          var L = norm(g.term).charAt(0).toUpperCase();
          if (!/[A-Z]/.test(L)) L = '#';
          if (L !== letter) { letter = L; html += '<div class="letter">' + L + '</div>'; }
          html += '<div class="gl-item" id="g-' + esc(g.id) + '"><h3>' + esc(g.term) + (g.en && g.en !== g.term ? ' <span class="gl-en">' + esc(g.en) + '</span>' : '') + '</h3>' +
            '<p>' + inline(g.definition) + '</p>' + termMetaHTML(g) + srcButton(g.sources, 'Quelle') + '</div>';
        });
        out.innerHTML = html;
      }
      q.addEventListener('input', draw);
      draw();
    }).catch(showError);
  }

  /* ----- Über & Quellen ----- */
  function pageInfo() {
    setHeader('Über & Quellen', '#/lernen'); setTab('');
    getSources().then(function (quellen) {
      var light = state.theme === 'light';
      var used = quellen.filter(function (q) { return q.genutzt; });
      var planned = quellen.filter(function (q) { return !q.genutzt; });
      render(
        '<p class="eyebrow">Über diese App</p><h2 class="h2">' + APP.name + '</h2>' +
        '<p class="muted">Mit dieser App lernst du Trading und Investieren vom absoluten Laien bis zum Wissensstand eines Profis, ausschließlich auf Basis geprüfter Quellen. Danach übst du das Wissen ohne echtes Geld. Die App ist keine Anlageberatung, gibt keine Kauf- oder Verkaufssignale und verspricht keine Gewinne.</p>' +
        '<div class="info-block"><dl>' +
        '<dt>Version</dt><dd>' + APP.version + '</dd>' +
        '<dt>Stand</dt><dd>' + APP.date + '</dd></dl></div>' +

        '<p class="section-title">Einstellungen</p>' +
        '<div class="info-block">' +
        '<div class="setting"><span>Heller Modus</span><button class="switch" id="theme" role="switch" aria-checked="' + light + '" aria-label="Heller Modus"></button></div>' +
        '</div>' +
        '<div class="info-block"><p>Setzt alle Lektionen, Antworten, Modultests und Karteikarten-Runden zurück.</p>' +
        '<button class="btn ghost block" id="reset">Fortschritt zurücksetzen</button></div>' +

        '<p class="section-title">Genutzte Quellen</p>' +
        used.map(function (q) {
          return '<div class="info-block"><h3>' + esc(q.titel) + '</h3>' +
            '<p>' + esc(q.autor) + '</p>' +
            '<p>' + esc(q.auflage) + '</p>' +
            '<p><a href="' + esc(q.url) + '" target="_blank" rel="noopener">' + esc(q.url.replace(/^https?:\/\//, '')) + '</a></p>' +
            '<p>Lizenz: ' + (q.lizenzUrl ? '<a href="' + esc(q.lizenzUrl) + '" target="_blank" rel="noopener">' + esc(q.lizenz) + '</a>' : esc(q.lizenz)) + '</p>' +
            '<p class="small">Rolle: ' + esc(q.rolle) + '</p></div>';
        }).join('') +
        '<div class="info-block"><h3>Änderungen gegenüber den Originalen</h3>' +
        '<p>Inhalte übersetzt, gekürzt und didaktisch bearbeitet. Die Texte sind eigene deutsche Formulierungen; jede Lektion, Aufgabe, Karteikarte und jeder Glossareintrag nennt die Fundstellen. Die Urheber der Quellen sind nicht an dieser App beteiligt und unterstützen sie nicht ausdrücklich. Das Fallbeispiel „Lena“ ist erfunden.</p></div>' +
        (planned.length ? '<p class="section-title">Für spätere Module vorgesehen</p><div class="info-block"><ul class="plain">' +
          planned.map(function (q) { return '<li>' + esc(q.titel) + ' <span class="muted">· ' + esc(q.lizenz) + '</span></li>'; }).join('') + '</ul></div>' : '') +

        '<p class="section-title">Entstehung</p>' +
        '<div class="info-block"><p>Erstellt mit Unterstützung von Claude.</p></div>'
      );
      document.getElementById('theme').addEventListener('click', function () {
        state.theme = state.theme === 'light' ? 'dark' : 'light';
        applyTheme(); saveState();
        this.setAttribute('aria-checked', String(state.theme === 'light'));
      });
      document.getElementById('reset').addEventListener('click', function () {
        confirmSheet('Fortschritt zurücksetzen?',
          'Alle Antworten, Lesepositionen, Modultests und Karteikarten-Ergebnisse werden gelöscht. Das lässt sich nicht rückgängig machen.',
          'Zurücksetzen', function () {
            state.lessons = {}; state.tests = {}; state.flash = {}; state.last = null;
            saveState();
            location.hash = '#/lernen';
          });
      });
    }).catch(showError);
  }

  function applyTheme() {
    var light = state.theme === 'light';
    document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', light ? '#FFFFFF' : '#000000');
  }

  /* ============ 7. Router ============ */
  function route() {
    closeSheet();
    var hash = location.hash || '';
    var parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    var page = parts[0] || 'lernen';

    if (page !== 'info') {
      // Abschnitts-Sprünge nicht als Wiedereinstieg merken – dort zählt die gespeicherte Leseposition
      state.last = page === 'lektion' ? '#/lektion/' + parts[1] + '/' + parts[2] : (hash || '#/lernen');
      saveState();
    }

    if (page === 'lernen') pageLearn();
    else if (page === 'modul' && parts[1]) pageModule(parts[1]);
    else if (page === 'lektion' && parts[1] && parts[2]) pageLesson(parts[1], parts[2], parts[3]);
    else if (page === 'modulende' && parts[1]) pageModuleEnd(parts[1]);
    else if (page === 'ueben') pagePractice();
    else if (page === 'karteikarten' && parts[1]) pageFlash(parts[1]);
    else if (page === 'karteikarten') pageDecks();
    else if (page === 'glossar') pageGlossary();
    else if (page === 'info') pageInfo();
    else location.replace('#/lernen');
  }

  applyTheme();
  // Leseposition stellt die App selbst wieder her, nicht der Browser
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) {}
  window.addEventListener('hashchange', route);
  // Beim Öffnen genau dort weitermachen, wo man aufgehört hat
  if (!location.hash) {
    try { history.replaceState(null, '', state.last || '#/lernen'); } catch (e) { location.hash = state.last || '#/lernen'; }
  }
  route();

  // Einmaliger Hinweis nach dem Update von 0.1.0
  if (migrated) {
    setTimeout(function () {
      openSheet('<h2 id="sheet-title">Neu in Version ' + APP.version + '</h2>' +
        '<p>Der Lernteil wurde komplett neu aufgebaut: Lektionen sind jetzt Lesetexte mit Aufgaben nach jedem Abschnitt.</p>' +
        '<p>Dein bisheriger Fortschritt aus Version 0.1.0 passt nicht mehr dazu und wurde deshalb einmalig zurückgesetzt. Hell/Dunkel bleibt wie eingestellt.</p>' +
        '<button class="btn block" data-close>Verstanden</button>');
    }, 400);
  }

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
