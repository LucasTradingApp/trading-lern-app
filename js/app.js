/* Trading-Lern-App 0.3.0
   Reines JavaScript ohne Framework. Alle Inhalte kommen aus content/*.json.
   Aufbau dieser Datei:
     1. Einstellungen & Speicher (localStorage), Umstellung alter Versionen
     2. Lernzeit messen (für das Lern-Dashboard)
     3. Inhalte laden
     4. Hilfsfunktionen (Text, Status, Diagramme, Wischen, Ziehen)
     5. Unteres Fenster (Sheet): Glossar, Quellen, Bestätigung
     6. Aufgaben (10 Typen): Lektion, Modultest, „Aufgaben wiederholen“
     7. Seiten: Start, Lernen, Modul, Lektion, Modulende, Üben, Karteikarten, Glossar, Info, Einstellungen
     8. Router (welche Seite wird angezeigt?)
*/
(function () {
  'use strict';

  /* ============ 1. Einstellungen & Speicher ============ */
  var APP = {
    name: 'Trading-Lern-App',
    version: '0.3.0',
    date: '05.12.2026'
  };
  var STORE_KEY = 'tla-state-v3';
  var OLD_KEYS = ['tla-state-v2', 'tla-state-v1'];

  // Startseite, Karte „Aufgaben wiederholen“: Zahl und Ring lassen sich einzeln abschalten (Testphase)
  var START_CARD = { number: true, ring: true };

  function readKey(k) {
    try {
      var raw = localStorage.getItem(k);
      var s = raw ? JSON.parse(raw) : null;
      return (s && typeof s === 'object') ? s : null;
    } catch (e) { return null; }
  }
  // Umstellung von 0.1.0/0.2.x: Die Aufgaben von Modul 1 wurden neu geschrieben, alte Antworten passen nicht mehr.
  // Übernommen werden Hell/Dunkel und die Karteikarten-Runden (die Karten sind gleich geblieben).
  var migrated = null;
  var stored = readKey(STORE_KEY);
  if (!stored) {
    stored = {};
    OLD_KEYS.forEach(function (k) {
      var old = readKey(k);
      if (!old) return;
      if (!migrated) {
        migrated = k;
        if (old.theme) stored.theme = old.theme;
        if (k === 'tla-state-v2' && old.flash && typeof old.flash === 'object') stored.flash = old.flash;
      }
      try { localStorage.removeItem(k); } catch (e) {}
    });
  }
  var state = Object.assign({ theme: 'dark', lessons: {}, tests: {}, flash: {}, act: {}, last: null }, stored);
  ['lessons', 'tests', 'flash', 'act'].forEach(function (k) {
    if (!state[k] || typeof state[k] !== 'object') state[k] = {};
  });

  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* Speicher voll oder gesperrt – App läuft trotzdem */ }
  }
  if (migrated) saveState();

  /* Fortschritt einer Lektion bzw. eines Modultests:
       res[aufgabenId] = { s: 'r' | 'o' | 'n', n: Versuche, first: {ok, v}, v: letzte Antwort, raw: Eingabe }
         r = richtig (auf Anhieb) · o = offen (falsch, noch nicht nachgeholt) · n = nachgeholt
       y = Leseposition, done = alle Aufgaben einmal beantwortet */
  function progress(bucket, id) {
    if (!state[bucket][id]) state[bucket][id] = {};
    var p = state[bucket][id];
    if (!p.res || typeof p.res !== 'object') p.res = {};
    return p;
  }

  /* ============ 2. Lernzeit messen ============ */
  // Aktive Lernzeit: App sichtbar und benutzt. Nach 2 Minuten ohne Tippen/Scrollen/Tasten zählt nichts mehr.
  var IDLE_MS = 2 * 60 * 1000, TICK_MS = 10 * 1000;
  var lastInteraction = Date.now(), lastTick = Date.now();
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function hourKey(d) { return dayKey(d) + 'T' + pad(d.getHours()); }
  function bump(field, key, amount) {
    if (!state.act[field]) state.act[field] = {};
    state.act[field][key] = (state.act[field][key] || 0) + amount;
  }
  function pruneHours(field) {
    var m = state.act[field]; if (!m) return;
    var cutoff = hourKey(new Date(Date.now() - 48 * 3600 * 1000));
    Object.keys(m).forEach(function (k) { if (k < cutoff) delete m[k]; });
  }
  function addSeconds(sec) {
    var now = new Date();
    bump('d', dayKey(now), sec);   // Sekunden pro Tag
    bump('h', hourKey(now), sec);  // Sekunden pro Stunde (nur die letzten 48 Stunden)
    pruneHours('h');
  }
  function countSolved() {
    var now = new Date();
    bump('sd', dayKey(now), 1);    // gelöste Aufgaben pro Tag
    bump('sh', hourKey(now), 1);   // gelöste Aufgaben pro Stunde (letzte 48 Stunden)
    pruneHours('sh');
  }
  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(function (ev) {
    window.addEventListener(ev, function () { lastInteraction = Date.now(); }, { passive: true });
  });
  setInterval(function () {
    var now = Date.now();
    var dt = Math.min(now - lastTick, TICK_MS * 2);
    lastTick = now;
    if (document.visibilityState === 'visible' && now - lastInteraction < IDLE_MS) {
      addSeconds(dt / 1000);
      saveState();
    }
  }, TICK_MS);
  document.addEventListener('visibilitychange', function () { lastTick = Date.now(); if (document.visibilityState === 'visible') lastInteraction = Date.now(); });

  /* ============ 3. Inhalte laden ============ */
  var jsonCache = {};
  function getJSON(path) {
    if (!jsonCache[path]) {
      // 'no-cache': immer beim Server nachfragen, ob es eine neuere Fassung gibt (wichtig direkt nach einem Update)
      jsonCache[path] = fetch(path, { cache: 'no-cache' }).then(function (r) {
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
  function getTest(mid) {
    return getModule(mid).then(function (mod) { return mod.test ? getJSON('content/' + mid + '/' + mod.test) : null; });
  }
  // Alles eines Moduls: Modul, Lektionen, Modultest
  function getModuleAll(mid) {
    return getModule(mid).then(function (mod) {
      return Promise.all([
        Promise.all(mod.lessons.map(function (l) { return getLesson(mid, l); })),
        mod.test ? getJSON('content/' + mid + '/' + mod.test) : Promise.resolve(null)
      ]).then(function (r) { return { mid: mid, mod: mod, lessons: r[0], test: r[1] }; });
    });
  }
  function getAvailable() {
    return getModules().then(function (d) {
      var avail = d.modules.filter(function (m) { return m.status === 'available'; });
      return Promise.all(avail.map(function (m) { return getModuleAll(m.id); })).then(function (all) {
        all.forEach(function (x, i) { x.meta = avail[i]; });
        return { modules: d.modules, data: all };
      });
    });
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
  function base() { return Promise.all([getModules(), getGlossary(), getSources()]); }

  // IDs: "m01-l03-s2" → Modul "modul-01", Lektion "m01-l03"
  function midOf(id) { return 'modul-' + String(id).slice(1, 3); }
  function lidOf(id) { return String(id).split('-').slice(0, 2).join('-'); }
  function sectionHref(sid) { return '#/lektion/' + midOf(sid) + '/' + lidOf(sid) + '/' + sid; }
  function numOf(id, letter) { var m = String(id).match(new RegExp('-' + letter + '(\\d+)')); return m ? Number(m[1]) : 0; }

  /* ============ 4. Hilfsfunktionen ============ */
  var view = document.getElementById('view');
  var titleEl = document.getElementById('title');
  var backBtn = document.getElementById('btn-back');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Minuswerte (z. B. „−150 €“, „-2 %“) pink färben – aber kein Rechenzeichen zwischen zwei Zahlen („5.150 − 5.100“)
  function markNegatives(html) {
    return html.replace(/([−-])\s?(\d[\d.,]*)(\s?(?:%|€|\$|Prozentpunkte))?/g, function (m, sign, num, unit, offset, all) {
      var before = all.slice(Math.max(0, offset - 3), offset);
      // davor eine Zahl, ein Buchstabe, eine Einheit (% € $), eine Hochzahl oder Klammer → Rechenzeichen bzw. Bindestrich, kein Minuswert
      if (/[0-9A-Za-zÄÖÜäöüß)\]%€$\u00B2\u00B3\u00B9\u2070-\u209F]\s?$/.test(before)) return m;
      return '<span class="neg">' + m + '</span>';
    });
  }

  // Text mit **fett**, !!negativ!!, [[glossar-id]] / [[Text|glossar-id]] in HTML umwandeln
  function inline(text) {
    var html = esc(text);
    html = markNegatives(html);
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/!!(.+?)!!/g, '<span class="neg">$1</span>');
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
      var first = -1;
      for (var i = 0; i < lines.length; i++) { if (isItem(lines[i])) { first = i; break; } }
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

  // Zufällige, aber für denselben Schlüssel immer gleiche Reihenfolge
  // (Hash nach MurmurHash3, Zufallszahlen nach Mulberry32: auch ähnliche Schlüssel ergeben ganz andere Reihenfolgen)
  function seededShuffle(arr, seedStr) {
    var h = 1779033703 ^ seedStr.length;
    for (var i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16;
    var a32 = h >>> 0;
    function rnd() {
      a32 = (a32 + 0x6D2B79F5) | 0;
      var t = Math.imul(a32 ^ (a32 >>> 15), 1 | a32);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    var a = arr.slice();
    for (var j = a.length - 1; j > 0; j--) {
      var k = Math.floor(rnd() * (j + 1));
      var tmp = a[j]; a[j] = a[k]; a[k] = tmp;
    }
    return a;
  }
  // Für „Aufgaben wiederholen“: Schlüssel "id#Versuch". Ergibt sich dieselbe Reihenfolge wie beim vorigen
  // Versuch, wird um eine Stelle verschoben – so ändert sich die Reihenfolge bei jedem neuen Versuch sicher.
  function attemptShuffle(arr, key) {
    var a = seededShuffle(arr, key);
    var m = String(key).match(/^(.*#)(\d+)(.*)$/);
    if (m && Number(m[2]) > 0 && a.length > 1) {
      var prev = seededShuffle(arr, m[1] + (Number(m[2]) - 1) + m[3]);
      if (prev.join(',') === a.join(',')) a = a.slice(1).concat(a.slice(0, 1));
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

  /* --- Sichtbare Inhalte (Lena lässt sich zentral abschalten: module.json "fallbeispiel": false) --- */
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

  /* --- Status und Übersichten: Türkis = richtig/nachgeholt, Pink = offen, Grau = unbearbeitet --- */
  function statsFor(tasks, p) {
    var right = 0, open = 0;
    tasks.forEach(function (t) {
      var r = p && p.res && p.res[t.id];
      if (r) { if (r.s === 'o') open++; else right++; }
    });
    return { total: tasks.length, right: right, open: open, todo: tasks.length - right - open };
  }
  function lessonStats(lesson) { return statsFor(lessonTasks(lesson), state.lessons[lesson.id]); }
  function testStats(mid, test) { return test ? statsFor(visibleTasks(test.tasks), state.tests[mid]) : { total: 0, right: 0, open: 0, todo: 0 }; }
  function sumStats(list) {
    return list.reduce(function (acc, s) {
      acc.total += s.total; acc.right += s.right; acc.open += s.open; acc.todo += s.todo; return acc;
    }, { total: 0, right: 0, open: 0, todo: 0 });
  }
  function moduleStats(x) { return sumStats(x.lessons.map(lessonStats).concat([testStats(x.mid, x.test)])); }
  // Balken: „7 von 10 richtig · 2 offen“. Keine Prozente, keine Zeiten.
  function scoreHTML(s) {
    var w = function (n) { return s.total ? (n / s.total * 100) : 0; };
    return '<div class="score">' +
      '<div class="score-text"><b>' + s.right + ' von ' + s.total + '</b> richtig' +
      (s.open ? ' · <span class="open-count">' + s.open + ' offen</span>' : '') + '</div>' +
      '<div class="bar" role="img" aria-label="' + s.right + ' von ' + s.total + ' richtig, ' + s.open + ' offen, ' + s.todo + ' unbearbeitet">' +
      '<span class="ok" style="width:' + w(s.right) + '%"></span><span class="bad" style="width:' + w(s.open) + '%"></span></div></div>';
  }
  function flashScoreHTML(r) {
    var okW = r.total ? (r.known / r.total * 100) : 0;
    return '<div class="score">' +
      '<div class="score-text"><b>' + r.known + ' gewusst</b> · ' + r.again + ' nochmal</div>' +
      '<div class="bar" role="img" aria-label="' + r.known + ' gewusst, ' + r.again + ' nochmal">' +
      '<span class="ok" style="width:' + okW + '%"></span></div></div>';
  }
  // Ringdiagramm (Türkis = richtig, Pink = offen, Grau = unbearbeitet)
  function ringSVG(s, size) {
    size = size || 96;
    var r = 40, c = 2 * Math.PI * r, off = 0, parts = '';
    [['ok', s.right], ['bad', s.open]].forEach(function (x) {
      if (!s.total || !x[1]) return;
      var len = x[1] / s.total * c;
      parts += '<circle class="ring-' + x[0] + '" cx="50" cy="50" r="' + r + '" stroke-dasharray="' + len + ' ' + (c - len) + '" stroke-dashoffset="' + (-off) + '"/>';
      off += len;
    });
    return '<svg class="ring" viewBox="0 0 100 100" width="' + size + '" height="' + size + '" role="img" aria-label="' +
      s.right + ' richtig, ' + s.open + ' offen, ' + s.todo + ' unbearbeitet"><circle class="ring-todo" cx="50" cy="50" r="' + r + '"/>' + parts + '</svg>';
  }

  var ICON = {
    check: '<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    book: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M5 4.5h9.5A2.5 2.5 0 0 1 17 7v12.5H7.5A2.5 2.5 0 0 1 5 17z M5 17a2.5 2.5 0 0 1 2.5-2.5H17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    grip: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><g fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></g></svg>',
    soon: '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 8v4l2.5 2.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M15 15l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M19 12H6M11 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    info: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="9.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 11v6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="7.6" r="1.25" fill="currentColor"/></svg>',
    gear: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    glossary: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v13H7.5A2.5 2.5 0 0 1 5 17.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 9h6M9 12.5h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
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
        return '<div class="hb-line"><span class="hb-bar s' + si + (v < 0 ? ' neg' : '') + '" style="width:' + Math.max(1, Math.abs(v) / maxAbs * 72) + '%"></span>' +
          '<span class="hb-val' + (v < 0 ? ' neg' : '') + '">' + fmtNum(v, 2) + unit + '</span></div>';
      }).join('') + '</div>';
    }).join('');
    var legend = series.length > 1 ? '<div class="legend">' + series.map(function (s, si) { return '<span><i class="s' + si + '"></i>' + esc(s.name) + '</span>'; }).join('') + '</div>' : '';
    return '<figure class="fig">' + (c.title ? '<div class="fig-title">' + inline(c.title) + '</div>' : '') +
      '<div class="hbars" role="img" aria-label="' + esc(c.title || 'Diagramm') + '">' + rows + '</div>' + legend +
      (c.caption ? '<figcaption>' + inline(c.caption) + '</figcaption>' : '') + '</figure>';
  }
  // Schlichtes, selbst gezeichnetes Diagramm (Linie oder Balken)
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
          svg += '<rect class="s' + si + (val < 0 ? ' neg' : '') + '" x="' + (gx + si * bw) + '" y="' + Math.min(y0, y1) + '" width="' + (bw - 2) + '" height="' + Math.max(1, Math.abs(y1 - y0)) + '" rx="3"/>';
          if (series.length === 1 && n <= 6) svg += '<text class="val" x="' + (gx + bw / 2 - 1) + '" y="' + (Math.min(y0, y1) - 4) + '" text-anchor="middle">' + fmtNum(val, 2) + '</text>';
        });
        if (xi % every === 0 || n <= 12) svg += '<text class="ax" x="' + (L + gw * xi + gw / 2) + '" y="' + (H - B + 16) + '" text-anchor="middle">' + esc(lab) + '</text>';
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
    if (!showLena && (b.lena || b.kind === 'lena')) return '';
    if (b.type === 'text') return '<div class="prose">' + rich(b.text) + '</div>';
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

  /* Reihenfolge per Ziehen am Griff (Finger und Maus). Tastatur: Griff fokussieren, Pfeiltaste hoch/runter. */
  function attachDragList(list, onChange) {
    var drag = null;
    function rows() { return Array.prototype.slice.call(list.querySelectorAll('.order-row')); }
    function pageY(e) { return e.clientY + window.scrollY; }
    list.addEventListener('pointerdown', function (e) {
      var grip = e.target.closest('.grip');
      if (!grip || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      var row = grip.closest('.order-row');
      var all = rows();
      var gap = all.length > 1 ? all[1].getBoundingClientRect().top - all[0].getBoundingClientRect().bottom : 8;
      drag = {
        row: row, from: all.indexOf(row), to: all.indexOf(row), all: all,
        startY: pageY(e), clientY: e.clientY, shift: row.getBoundingClientRect().height + gap,
        mids: all.map(function (r) { var b = r.getBoundingClientRect(); return b.top + window.scrollY + b.height / 2; })
      };
      row.classList.add('dragging');
      list.classList.add('is-dragging');
      try { grip.setPointerCapture(e.pointerId); } catch (err) {}
      autoScroll();
    });
    function update() {
      if (!drag) return;
      var dy = drag.clientY + window.scrollY - drag.startY;
      drag.row.style.transform = 'translateY(' + dy + 'px)';
      var center = drag.mids[drag.from] + dy, to = drag.from;
      drag.mids.forEach(function (m, i) {
        if (i < drag.from && center < m) to = Math.min(to, i);
        if (i > drag.from && center > m) to = Math.max(to, i);
      });
      drag.to = to;
      drag.all.forEach(function (r, i) {
        if (r === drag.row) return;
        var off = 0;
        if (drag.from < to && i > drag.from && i <= to) off = -drag.shift;
        if (drag.from > to && i < drag.from && i >= to) off = drag.shift;
        r.style.transform = off ? 'translateY(' + off + 'px)' : '';
      });
    }
    function autoScroll() {
      if (!drag) return;
      var edge = 90, h = window.innerHeight, speed = 0;
      if (drag.clientY < edge) speed = -Math.ceil((edge - drag.clientY) / 8);
      else if (drag.clientY > h - edge - 70) speed = Math.ceil((drag.clientY - (h - edge - 70)) / 8);
      if (speed) { window.scrollBy(0, speed); update(); }
      requestAnimationFrame(autoScroll);
    }
    list.addEventListener('pointermove', function (e) {
      if (!drag) return;
      drag.clientY = e.clientY;
      update();
    });
    function finish() {
      if (!drag) return;
      var d = drag; drag = null;
      d.all.forEach(function (r) { r.style.transform = ''; });
      d.row.classList.remove('dragging');
      list.classList.remove('is-dragging');
      if (d.to !== d.from) {
        var ref = d.all[d.to];
        if (d.to > d.from) list.insertBefore(d.row, ref.nextSibling); else list.insertBefore(d.row, ref);
        onChange();
      }
    }
    list.addEventListener('pointerup', finish);
    list.addEventListener('pointercancel', finish);
    list.addEventListener('keydown', function (e) {
      var grip = e.target.closest('.grip');
      if (!grip || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      e.preventDefault();
      var row = grip.closest('.order-row');
      if (e.key === 'ArrowUp' && row.previousElementSibling) list.insertBefore(row, row.previousElementSibling);
      if (e.key === 'ArrowDown' && row.nextElementSibling) list.insertBefore(row.nextElementSibling, row);
      grip.focus();
      onChange();
    });
  }

  /* ============ 5. Unteres Fenster (Sheet) ============ */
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
    if (s.note) parts.push('<i>' + esc(s.note) + '</i>');
    return '<div class="src-item"><div class="src-book">' + (q ? esc(q.titel) : esc(s.q)) +
      (q && q.auflage ? ' <span class="muted">· ' + esc(q.auflage) + '</span>' : '') + '</div>' +
      '<div class="src-where">' + parts.join('<br>') + '</div></div>';
  }
  // Gleiche Quelle + gleicher Abschnitt mit mehreren Seiten → ein Eintrag mit allen Seiten
  function groupSources(list) {
    var out = [], byKey = {};
    list.forEach(function (s) {
      var key = s.q + '|' + (s.chapter || '') + '|' + (s.section || '') + '|' + (s.url || '');
      if (!byKey[key]) { byKey[key] = { q: s.q, chapter: s.chapter, section: s.section, url: s.url, title: s.title, abruf: s.abruf, note: s.note, book: [], pdf: [] }; out.push(byKey[key]); }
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
        '<p class="muted small" style="margin-top:12px">Alle Quellen mit Lizenz: Start → Info</p>' +
        '<button class="btn block ghost" data-close>Schließen</button>');
    });
  }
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

  document.addEventListener('click', function (e) {
    var t = e.target.closest('.term');
    if (t) { e.preventDefault(); showTerm(t.getAttribute('data-term')); return; }
    var s = e.target.closest('.src-btn');
    if (s) {
      e.preventDefault();
      try { showSource(JSON.parse(s.getAttribute('data-src'))); } catch (err) {}
    }
  });

  /* ============ 6. Aufgaben ============ */
  var TASK_LABEL = {
    mc: 'Multiple Choice', multi: 'Mehrfachauswahl', tf: 'Wahr oder falsch?', gap: 'Lückentext',
    match: 'Zuordnen', order: 'Reihenfolge', calc: 'Rechnen', error: 'Fehler finden', case: 'Fallfrage Lena', read: 'Ablesen'
  };
  var SINGLE = { mc: 1, error: 1, case: 1, read: 1 };

  function isCorrect(t, v) {
    if (SINGLE[t.type]) return v === t.answer;
    if (t.type === 'tf') return v === t.answer;
    if (t.type === 'multi') return v.slice().sort().join(',') === t.answers.slice().sort(function (a, b) { return a - b; }).join(',');
    if (t.type === 'gap') return v.every(function (x, i) { return x === t.gaps[i].answer; });
    if (t.type === 'match' || t.type === 'order') return v.every(function (x, i) { return x === i; });
    if (t.type === 'calc') { var tol = typeof t.tolerance === 'number' ? t.tolerance : 0.01; return Math.abs(v - t.answer) <= tol + 1e-9; }
    return false;
  }

  /* Eine Aufgabe in ein Element rendern.
     ctx.mode: 'once' (Lektion/Modultest: einmal beantworten, danach gesperrt) oder 'repeat' (Aufgaben wiederholen)
     ctx.p: Fortschritt mit res; ctx.hint: {href, text} Abschnitt zum Nachlesen; ctx.repeatHref: Link zum Wiederholen-Bereich
     ctx.onChange(t, rec): nach jeder Antwort */
  function mountTask(el, t, ctx) {
    var fresh = null; // im Wiederholen-Bereich: Ergebnis dieses Versuchs

    function rec() { return ctx.p.res[t.id]; }
    function seed() { var r = rec(); return t.id + '#' + (r ? r.n : 0); }

    function draw() {
      var r = rec();
      var locked = ctx.mode === 'once' ? !!r : !!fresh;
      el.className = 'task' + (locked ? (ctx.mode === 'once' ? (r.s === 'o' ? ' is-open' : ' is-ok') : (fresh.ok ? ' is-ok' : ' is-open')) : '');
      el.setAttribute('data-task', t.id);
      var shuffleKey = ctx.mode === 'repeat' ? seed() : null;
      var state = !locked ? null : (ctx.mode === 'once' ? { s: r.s, v: r.v, raw: r.raw } : { s: fresh.ok ? 'n' : 'o', v: fresh.v, raw: fresh.raw });
      el.innerHTML = taskHTML(t, state, shuffleKey) + (locked ? feedbackHTML(t, state, ctx) : '');
      if (!locked) wire();
      var again = el.querySelector('.redo');
      if (again) again.addEventListener('click', function () { fresh = null; draw(); var f = el.querySelector('button, input, select'); if (f) f.focus({ preventScroll: true }); });
    }

    function answer(v, raw) {
      var ok = isCorrect(t, v);
      var r = rec();
      if (ctx.mode === 'once') {
        if (r) return;
        r = ctx.p.res[t.id] = { s: ok ? 'r' : 'o', n: 1, first: { ok: ok, v: v }, v: v };
        if (raw != null) r.raw = raw;
        if (ok) countSolved();
      } else {
        if (!r) return;
        r.n = (r.n || 1) + 1;
        r.v = v; if (raw != null) r.raw = raw;
        if (ok) { r.s = 'n'; countSolved(); }
        fresh = { ok: ok, v: v, raw: raw };
      }
      saveState();
      draw();
      if (ctx.onChange) ctx.onChange(t, rec());
    }

    function wire() {
      if (SINGLE[t.type]) {
        el.querySelectorAll('[data-i]').forEach(function (b) {
          b.addEventListener('click', function () { answer(Number(b.getAttribute('data-i'))); });
        });
      } else if (t.type === 'tf') {
        el.querySelectorAll('[data-v]').forEach(function (b) {
          b.addEventListener('click', function () { answer(b.getAttribute('data-v') === 'true'); });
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
          answer(Object.keys(sel).filter(function (k) { return sel[k]; }).map(Number).sort(function (a, b) { return a - b; }));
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
          answer(Array.prototype.map.call(sels, function (x) { return Number(x.value); }));
        });
      } else if (t.type === 'match') {
        wireMatch();
      } else if (t.type === 'order') {
        var list = el.querySelector('.order');
        var renumber = function () {
          list.querySelectorAll('.order-row').forEach(function (r, i) { r.querySelector('.order-nr').textContent = i + 1; });
        };
        renumber();
        attachDragList(list, renumber);
        el.querySelector('.check').addEventListener('click', function () {
          answer(Array.prototype.map.call(list.querySelectorAll('.order-row'), function (r) { return Number(r.getAttribute('data-k')); }));
        });
      } else if (t.type === 'calc') {
        var input = el.querySelector('input');
        var btn = el.querySelector('.check');
        var hint = el.querySelector('.calc-hint');
        var submit = function () {
          var n = parseNumber(input.value);
          if (isNaN(n)) { hint.hidden = false; input.focus(); return; }
          answer(n, input.value);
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
        answer(t.pairs.map(function (_, i) { return Number(pairs[i]); }));
      });
    }

    draw();
  }

  /* HTML einer Aufgabe. st = null (offen zum Antworten) oder {s, v, raw} (beantwortet).
     Bei s = 'o' (falsch) wird nur die eigene Antwort gezeigt, nie die richtige Lösung. */
  function taskHTML(t, st, shuffleKey) {
    var solved = st && st.s !== 'o';
    var wrong = st && st.s === 'o';
    var order = function (n, key) {
      var idx = []; for (var i = 0; i < n; i++) idx.push(i);
      // Lektion/Modultest: fest gemischt je Aufgabe (die richtige Antwort steht nicht immer oben);
      // „Aufgaben wiederholen“: bei jedem Versuch neu gemischt
      return shuffleKey ? attemptShuffle(idx, shuffleKey + (key || '')) : seededShuffle(idx, t.id + (key || ''));
    };
    var h = '<div class="kind">Aufgabe · ' + esc(TASK_LABEL[t.type] || '') + '</div>';
    if (t.type === 'read') {
      if (t.table) h += tableHTML(t.table);
      if (t.chart) h += chartHTML(t.chart);
    }
    if (SINGLE[t.type]) {
      h += '<p class="q">' + inline(t.question) + '</p><div class="options">';
      order(t.options.length).forEach(function (i) {
        var cls = '';
        if (solved && i === t.answer) cls = 'right' + (t.type === 'error' ? ' is-error' : '');
        if (wrong && i === st.v) cls = 'wrong';
        h += '<button class="opt ' + cls + '" data-i="' + i + '"' + (st ? ' disabled' : '') + '>' + inline(t.options[i]) + '</button>';
      });
      h += '</div>';
    } else if (t.type === 'tf') {
      h += '<p class="q">' + inline(t.statement) + '</p><div class="options tf">';
      [true, false].forEach(function (v) {
        var cls = '';
        if (solved && v === t.answer) cls = 'right';
        if (wrong && v === st.v) cls = 'wrong';
        h += '<button class="opt ' + cls + '" data-v="' + v + '"' + (st ? ' disabled' : '') + '>' + (v ? 'Wahr' : 'Falsch') + '</button>';
      });
      h += '</div>';
    } else if (t.type === 'multi') {
      h += '<p class="q">' + inline(t.question) + '</p><p class="hint">Mehrere Antworten können richtig sein.</p><div class="options">';
      order(t.options.length).forEach(function (i) {
        var cls = '';
        if (solved && t.answers.indexOf(i) >= 0) cls = 'right sel';
        if (wrong && st.v.indexOf(i) >= 0) cls = 'wrong sel';
        h += '<button class="opt multi-opt ' + cls + '" data-i="' + i + '" aria-pressed="false"' + (st ? ' disabled' : '') + '><span class="tick"></span>' + inline(t.options[i]) + '</button>';
      });
      h += '</div>';
      if (!st) h += '<button class="btn block check" disabled>Prüfen</button>';
    } else if (t.type === 'gap') {
      var parts = String(t.text).split(/\{(\d+)\}/);
      h += '<p class="hint">Wähle für jede Lücke das passende Wort.</p><p class="q gap-text">';
      parts.forEach(function (part, k) {
        if (k % 2 === 0) { h += inline(part); return; }
        var gi = Number(part), g = t.gaps[gi];
        if (st) {
          var shown = solved ? g.answer : st.v[gi];
          h += '<span class="gap-filled ' + (solved ? 'right' : 'wrong') + '">' + inline(g.options[shown]) + '</span>';
        } else {
          h += '<select class="gap-sel" aria-label="Lücke ' + (gi + 1) + '"><option value="">…</option>' +
            seededShuffle(g.options.map(function (_, i) { return i; }), (shuffleKey || t.id) + gi).map(function (i) {
              return '<option value="' + i + '">' + esc(g.options[i]) + '</option>';
            }).join('') + '</select>';
        }
      });
      h += '</p>';
      if (!st) h += '<button class="btn block check" disabled>Prüfen</button>';
    } else if (t.type === 'match') {
      h += '<p class="q">' + inline(t.question || 'Ordne richtig zu.') + '</p>';
      if (st) {
        h += '<div class="match-result">';
        t.pairs.forEach(function (p, i) {
          var r = solved ? i : st.v[i];
          h += '<div class="' + (solved ? 'right' : 'wrong') + '"><b>' + inline(p.left) + '</b> → ' + inline(t.pairs[r] ? t.pairs[r].right : '') + '</div>';
        });
        h += '</div>';
      } else {
        var right = shuffleKey ? attemptShuffle(t.pairs.map(function (_, i) { return i; }), shuffleKey) : seededShuffle(t.pairs.map(function (_, i) { return i; }), t.id);
        var left = shuffleKey ? order(t.pairs.length, 'L') : t.pairs.map(function (_, i) { return i; });
        h += '<p class="hint">Tippe links einen Begriff an, dann rechts das Passende.</p>';
        h += '<div class="match"><div class="col">';
        left.forEach(function (i) { h += '<button class="opt" data-l="' + i + '">' + inline(t.pairs[i].left) + '</button>'; });
        h += '</div><div class="col">';
        right.forEach(function (i) { h += '<button class="opt" data-r="' + i + '">' + inline(t.pairs[i].right) + '</button>'; });
        h += '</div></div><button class="btn block check" disabled>Prüfen</button>';
      }
    } else if (t.type === 'order') {
      h += '<p class="q">' + inline(t.question) + '</p>';
      if (st) {
        var seq = solved ? t.items.map(function (_, i) { return i; }) : st.v;
        h += '<ol class="order-result">';
        seq.forEach(function (k) { h += '<li class="' + (solved ? 'right' : 'wrong') + '">' + inline(t.items[k]) + '</li>'; });
        h += '</ol>';
      } else {
        var idx = t.items.map(function (_, i) { return i; });
        var mixed = shuffleKey ? attemptShuffle(idx, shuffleKey) : seededShuffle(idx, t.id);
        if (mixed.every(function (k, i) { return k === i; })) mixed.reverse();
        h += '<p class="hint">Halte den Griff ' + ICON.grip.replace('width="20" height="20"', 'width="14" height="14" class="inline-ico"') + ' gedrückt und ziehe die Punkte in die richtige Reihenfolge.</p><div class="order">';
        mixed.forEach(function (k) {
          h += '<div class="order-row" data-k="' + k + '"><span class="order-nr"></span><span class="order-txt">' + inline(t.items[k]) + '</span>' +
            '<button type="button" class="grip" aria-label="Verschieben: ziehen oder mit Pfeiltasten hoch und runter">' + ICON.grip + '</button></div>';
        });
        h += '</div><button class="btn block check">Prüfen</button>';
      }
    } else if (t.type === 'calc') {
      h += '<p class="q">' + inline(t.question) + '</p>';
      h += '<div class="calc-row"><input class="input' + (wrong ? ' wrong' : '') + '" inputmode="decimal" autocomplete="off" placeholder="Deine Antwort" aria-label="Deine Antwort"' +
        (st ? ' value="' + esc(solved && st.s !== 'r' && st.raw == null ? fmtNum(t.answer) : st.raw) + '" disabled' : '') + '>' +
        (t.unit ? '<span class="unit">' + esc(t.unit) + '</span>' : '') + '</div>';
      if (!st) h += '<p class="calc-hint" hidden>Bitte gib eine Zahl ein, z. B. 6719,58.</p><button class="btn block check">Prüfen</button>';
    }
    return h;
  }

  function feedbackHTML(t, st, ctx) {
    if (st.s === 'o') {
      // Falsch: keine Lösung verraten, auf den Abschnitt und den Wiederholen-Bereich verweisen
      var h = '<div class="feedback bad" role="status"><div class="fb-title">Falsch.</div>';
      if (ctx.mode === 'once') {
        h += '<p>Diese Aufgabe kommt zu „Aufgaben wiederholen“.' +
          (ctx.hint ? ' Lies dazu nochmal <a href="' + ctx.hint.href + '">' + esc(ctx.hint.text) + '</a>.' : '') + '</p>' +
          (ctx.repeatHref ? '<div class="fb-foot"><a class="fb-link" href="' + ctx.repeatHref + '">Zu „Aufgaben wiederholen“' + ICON.arrow + '</a></div>' : '');
      } else {
        h += '<p>Die Aufgabe bleibt in „Aufgaben wiederholen“. Lies den Abschnitt nochmal und versuch es dann erneut.</p>' +
          '<div class="fb-foot">' + (ctx.textHref ? '<a class="fb-link" href="' + ctx.textHref + '">Zum Lerntext' + ICON.arrow + '</a>' : '') +
          '<button type="button" class="redo">Nochmal versuchen</button></div>';
      }
      return h + '</div>';
    }
    var extra = t.type === 'calc' ? 'Lösung: ' + fmtNum(t.answer) + (t.unit ? ' ' + esc(t.unit) : '') : '';
    return '<div class="feedback ok" role="status">' +
      '<div class="fb-title">' + (st.s === 'n' ? 'Richtig – nachgeholt ✓' : 'Richtig!') + '</div>' +
      (extra ? '<p class="fb-extra">' + extra + '</p>' : '') +
      '<p>' + inline(t.explanation) + '</p>' +
      '<div class="fb-foot">' + srcButton(t.sources) + '</div></div>';
  }

  // Abschnitt zum Nachlesen für eine Aufgabe (Lektion: eigener Abschnitt; Modultest: Feld "ref")
  function hintFor(sid, lessonsById) {
    if (!sid) return null;
    var L = lessonsById[lidOf(sid)];
    var s = L && L.sections.filter(function (x) { return x.id === sid; })[0];
    return { href: sectionHref(sid), text: 'Lektion ' + numOf(sid, 'l') + ', Abschnitt ' + numOf(sid, 's') + (s ? ' „' + s.title.replace(/\*\*/g, '') + '“' : '') };
  }

  // Alle offenen Aufgaben eines Moduls, sortiert nach Lektion (Modultest zuletzt)
  function openTasks(x) {
    var out = [];
    x.lessons.forEach(function (L) {
      var p = state.lessons[L.id];
      visibleSections(L).forEach(function (s) {
        visibleTasks(s.tasks).forEach(function (t) {
          if (p && p.res && p.res[t.id] && p.res[t.id].s === 'o') out.push({ t: t, sid: s.id, L: L, bucket: 'lessons', pid: L.id });
        });
      });
    });
    if (x.test) {
      var pt = state.tests[x.mid];
      visibleTasks(x.test.tasks).forEach(function (t) {
        if (pt && pt.res && pt.res[t.id] && pt.res[t.id].s === 'o') out.push({ t: t, sid: t.ref, L: null, bucket: 'tests', pid: x.mid });
      });
    }
    return out;
  }

  /* ============ 7. Seiten ============ */
  function setHeader(title, backHash) {
    titleEl.textContent = title;
    document.title = title === 'Start' ? APP.name : title + ' · ' + APP.name;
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
  // Leseposition merken (für den Wiedereinstieg)
  function trackScroll(p, extra) {
    var timer = null;
    function onScroll() {
      if (extra) extra();
      if (timer) return;
      timer = setTimeout(function () { timer = null; p.y = Math.round(window.scrollY); saveState(); }, 250);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    cleanup.push(function () { window.removeEventListener('scroll', onScroll); if (timer) clearTimeout(timer); });
  }
  function restoreScroll(getTarget) {
    var marker = view.firstElementChild;
    function go() {
      if (!marker || !document.body.contains(marker)) return;
      var t = getTarget();
      if (t == null) return;
      if (typeof t === 'number') { if (Math.abs(window.scrollY - t) > 2) window.scrollTo(0, t); }
      else t.scrollIntoView({ block: 'start' });
    }
    go();
    setTimeout(go, 80); // nochmal, falls der Browser beim Laden die Position zurückgesetzt hat
    if (document.readyState !== 'complete') window.addEventListener('load', function () { setTimeout(go, 0); }, { once: true });
  }

  /* ----- Start ----- */
  var dash = { metric: 'time', range: 'week' };
  function dashSeries() {
    var now = new Date(), labels = [], values = [], i, d;
    var isTime = dash.metric === 'time';
    var hourField = isTime ? 'h' : 'sh', dayField = isTime ? 'd' : 'sd';
    var get = function (field, key) { return (state.act[field] && state.act[field][key]) || 0; };
    var conv = function (v) { return isTime ? Math.round(v / 60) : v; };
    var WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
    var MO = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
    if (dash.range === 'day') {
      for (i = 23; i >= 0; i--) {
        d = new Date(now.getTime() - i * 3600 * 1000);
        labels.push(d.getHours() + ''); values.push(conv(get(hourField, hourKey(d))));
      }
    } else if (dash.range === 'week' || dash.range === 'month') {
      var n = dash.range === 'week' ? 7 : 30;
      for (i = n - 1; i >= 0; i--) {
        d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        labels.push(dash.range === 'week' ? WD[d.getDay()] : d.getDate() + '.'); values.push(conv(get(dayField, dayKey(d))));
      }
    } else {
      for (i = 11; i >= 0; i--) {
        var m = new Date(now.getFullYear(), now.getMonth() - i, 1);
        var prefix = m.getFullYear() + '-' + pad(m.getMonth() + 1);
        var sum = 0;
        Object.keys(state.act[dayField] || {}).forEach(function (k) { if (k.indexOf(prefix) === 0) sum += state.act[dayField][k]; });
        labels.push(MO[m.getMonth()]); values.push(conv(sum));
      }
    }
    return { labels: labels, values: values, unit: isTime ? 'Min.' : 'Aufgaben' };
  }
  function dashChartHTML() {
    var s = dashSeries();
    var W = 340, H = 170, L = 30, R = 6, T = 10, B = 24, n = s.values.length;
    var max = Math.max.apply(null, s.values.concat([0]));
    var hi = max > 0 ? niceMax(max) : (dash.metric === 'time' ? 10 : 5);
    var pw = W - L - R, ph = H - T - B, gw = pw / n, bw = Math.max(3, Math.min(22, gw - 4));
    var every = n > 12 ? Math.ceil(n / 6) : 1;
    var svg = '<svg class="chart dash" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + (dash.metric === 'time' ? 'Lernzeit' : 'Gelöste Aufgaben') + '">';
    [0, 0.5, 1].forEach(function (f) {
      var yy = T + ph - f * ph;
      svg += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '"/>' +
        '<text class="ax" x="' + (L - 5) + '" y="' + (yy + 4) + '" text-anchor="end">' + fmtNum(hi * f, 1) + '</text>';
    });
    s.values.forEach(function (v, i) {
      var hgt = v / hi * ph, x = L + gw * i + (gw - bw) / 2;
      if (v > 0) svg += '<rect class="s0" x="' + x + '" y="' + (T + ph - hgt) + '" width="' + bw + '" height="' + Math.max(1.5, hgt) + '" rx="' + Math.min(3, bw / 2) + '"/>';
      if (i % every === 0 || (n > 12 && i === n - 1)) svg += '<text class="ax" x="' + (L + gw * i + gw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(s.labels[i]) + '</text>';
    });
    svg += '</svg>';
    var total = s.values.reduce(function (a, b) { return a + b; }, 0);
    return svg + '<p class="dash-total">Summe: <b>' + fmtNum(total, 0) + ' ' + s.unit + '</b></p>';
  }
  function segHTML(name, options, current) {
    return '<div class="seg" role="group" data-seg="' + name + '">' + options.map(function (o) {
      return '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (o[0] === current) + '"' + (o[0] === current ? ' class="on"' : '') + '>' + o[1] + '</button>';
    }).join('') + '</div>';
  }

  function pageStart() {
    setHeader('Start'); setTab('start');
    getAvailable().then(function (all) {
      var total = sumStats(all.data.map(moduleStats));
      var perModule = all.data.map(function (x) { return { x: x, open: openTasks(x).length }; });
      var open = perModule.reduce(function (a, m) { return a + m.open; }, 0);

      var html = '<p class="eyebrow">Willkommen zurück</p><h2 class="h2">Dein Überblick</h2>' +
        // 1. Fortschritt
        '<section class="card-block"><h3 class="block-title">Lernfortschritt</h3>' + progressBarHTML(total) + '</section>' +
        // 2. Lern-Dashboard
        '<section class="card-block"><h3 class="block-title">Lern-Dashboard <span class="muted small">· zum Spaß</span></h3>' +
        segHTML('metric', [['time', 'Lernzeit'], ['solved', 'Gelöste Aufgaben']], dash.metric) +
        segHTML('range', [['day', '24 Std.'], ['week', 'Woche'], ['month', 'Monat'], ['year', 'Jahr']], dash.range) +
        '<div id="dash">' + dashChartHTML() + '</div></section>' +
        // 3. Aufgaben wiederholen
        '<button type="button" class="card-block repeat-card" id="repeat-card">' +
        '<div class="repeat-main">' +
        (START_CARD.number ? '<div class="repeat-num"><span class="big' + (open ? ' is-open' : '') + '">' + open + '</span><span>' + (open === 1 ? 'Aufgabe' : 'Aufgaben') + ' offen</span></div>' : '') +
        (START_CARD.ring ? '<div class="repeat-ring">' + ringSVG(total, 88) + '</div>' : '') +
        '</div><div class="repeat-foot"><span>Aufgaben wiederholen</span>' + ICON.next + '</div></button>' +
        // 4. Glossar
        '<a class="btn block glossary-btn" href="#/glossar">' + ICON.glossary + 'Glossar</a>' +
        // 5. Info und Einstellungen
        '<nav class="link-list" aria-label="Weitere Seiten">' +
        '<a href="#/info">' + ICON.info + '<span>Info</span>' + ICON.next + '</a>' +
        '<a href="#/einstellungen">' + ICON.gear + '<span>Einstellungen</span>' + ICON.next + '</a></nav>';
      render(html);

      view.querySelectorAll('.seg').forEach(function (g) {
        g.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b) return;
          dash[g.getAttribute('data-seg')] = b.getAttribute('data-v');
          g.querySelectorAll('button').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
          document.getElementById('dash').innerHTML = dashChartHTML();
        });
      });
      document.getElementById('repeat-card').addEventListener('click', function () {
        openSheet('<h2 id="sheet-title">Aufgaben wiederholen</h2>' +
          '<p>Falsch beantwortete Aufgaben, nach Modul.</p><div class="sheet-list">' +
          perModule.map(function (m) {
            return '<a href="#/wiederholen/' + esc(m.x.mid) + '"><span>Modul ' + m.x.meta.nr + ' · ' + esc(m.x.meta.title) + '</span>' +
              '<b class="' + (m.open ? 'open-count' : 'done-count') + '">' + (m.open ? m.open + ' offen' : 'erledigt ✓') + '</b></a>';
          }).join('') + '</div>' +
          '<p class="muted small">Module ohne Inhalt („kommt bald“) erscheinen hier, sobald sie verfügbar sind.</p>' +
          '<button class="btn block ghost" data-close>Schließen</button>');
      });
    }).catch(showError);
  }
  function progressBarHTML(s) {
    var w = function (n) { return s.total ? (n / s.total * 100) : 0; };
    return '<div class="bar big-bar" role="img" aria-label="' + s.right + ' richtig, ' + s.open + ' offen, ' + s.todo + ' unbearbeitet">' +
      '<span class="ok" style="width:' + w(s.right) + '%"></span><span class="bad" style="width:' + w(s.open) + '%"></span></div>' +
      '<div class="legend3"><span><i class="ok"></i>' + s.right + ' richtig</span><span><i class="bad"></i>' + s.open + ' offen</span><span><i class="todo"></i>' + s.todo + ' unbearbeitet</span></div>';
  }

  /* ----- Lernen: Lernpfad mit allen Modulen ----- */
  function pageLearn() {
    setHeader('Lernen'); setTab('lernen');
    getAvailable().then(function (all) {
      var statsById = {};
      all.data.forEach(function (x) { statsById[x.mid] = moduleStats(x); });
      var html = '<p class="eyebrow">Dein Lernpfad</p><h2 class="h2">Vom ersten Euro bis zum Profi-Wissen</h2>' +
        '<p class="muted">Die Reihenfolge ist der empfohlene rote Faden. Du kannst jedes Modul frei wählen.</p>' +
        '<div style="height:18px"></div><ol class="path">';
      all.modules.forEach(function (m) {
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
    }).catch(showError);
  }

  function lessonState(l) {
    var p = state.lessons[l.id];
    var s = lessonStats(l);
    if (s.total && s.todo === 0) return 'done';
    if (p && (p.y > 0 || Object.keys(p.res || {}).length)) return 'started';
    return '';
  }

  /* ----- Modul: „Aufgaben wiederholen“, Modulstart, Lektionen nach Teilen, Modulende ----- */
  function pageModule(mid, opts) {
    opts = opts || {};
    setTab('lernen');
    base().then(function (r) {
      var meta = r[0].modules.filter(function (m) { return m.id === mid; })[0];
      if (!meta || meta.status !== 'available') { location.replace('#/lernen'); return; }
      return getModuleAll(mid).then(function (x) {
        var mod = x.mod, lessons = x.lessons, test = x.test;
        var byId = {};
        lessons.forEach(function (l, i) { byId[l.id] = { l: l, i: i }; });
        var lessonsById = {}; lessons.forEach(function (l) { lessonsById[l.id] = l; });
        setHeader('Modul ' + meta.nr, '#/lernen');
        var openList = openTasks(x);
        var html = '<p class="eyebrow">Modul ' + meta.nr + '</p><h2 class="h2">' + esc(mod.title) + '</h2>' +
          (mod.description ? '<p class="muted">' + inline(mod.description) + '</p>' : '') +
          '<div id="mod-score">' + scoreHTML(moduleStats(x)) + '</div>';

        // „Aufgaben wiederholen“ ganz oben
        if (openList.length) {
          html += '<section class="repeat' + (opts.open ? '' : ' collapsed') + '" id="repeat">' +
            '<button type="button" class="repeat-head" aria-expanded="' + !!opts.open + '"><span>Aufgaben wiederholen · <b class="open-count" id="repeat-count">' + openList.length + ' offen</b></span>' + ICON.chevron + '</button>' +
            '<div class="repeat-body" id="repeat-body"></div></section>';
        } else {
          html += '<div class="repeat repeat-done">Aufgaben wiederholen · Alles erledigt ✓</div>';
        }

        if (mod.start) {
          html += '<div class="start-box"><h3>Was du schon kannst</h3>' + rich(mod.start.known) +
            '<h3>Was jetzt neu dazukommt</h3>' + rich(mod.start.new) + '</div>';
        }
        (mod.parts || [{ title: 'Lektionen', lessons: lessons.map(function (l) { return l.id; }) }]).forEach(function (part) {
          html += '<p class="section-title">' + esc(part.title) + '</p>';
          part.lessons.forEach(function (lid) {
            var e = byId[lid]; if (!e) return;
            html += '<a class="tile" href="#/lektion/' + esc(mid) + '/' + esc(lid) + '"><div class="tile-row">' +
              '<span class="lesson-nr ' + lessonState(e.l) + '">' + (e.i + 1) + '</span><div style="flex:1;min-width:0">' +
              '<h3>' + esc(e.l.title) + '</h3>' +
              '<p class="muted small">' + visibleSections(e.l).length + ' Abschnitte</p>' +
              scoreHTML(lessonStats(e.l)) + '</div></div></a>';
          });
        });
        if (mod.end) {
          var ts = testStats(mid, test);
          html += '<p class="section-title">Modulende</p>' +
            '<a class="tile tile-end" href="#/modulende/' + esc(mid) + '"><div class="tile-row">' +
            '<span class="lesson-nr ' + (test && ts.todo === 0 ? 'done' : '') + '">' + ICON.check.replace(/32/g, '20') + '</span>' +
            '<div style="flex:1;min-width:0"><h3>Zusammenfassung &amp; Modultest</h3>' +
            '<p class="muted small">Rückblick, Brücke zu Modul ' + (meta.nr + 1) + (test ? ' und ' + visibleTasks(test.tasks).length + ' gemischte Aufgaben' : '') + '</p>' +
            (test ? scoreHTML(ts) : '') + '</div></div></a>';
        }
        render(html);

        if (openList.length) {
          var sec = document.getElementById('repeat');
          var head = sec.querySelector('.repeat-head');
          head.addEventListener('click', function () {
            var on = sec.classList.toggle('collapsed');
            head.setAttribute('aria-expanded', String(!on));
          });
          var bodyEl = document.getElementById('repeat-body');
          var lastGroup = null;
          openList.forEach(function (o) {
            var groupKey = o.L ? o.L.id : 'test';
            if (groupKey !== lastGroup) {
              lastGroup = groupKey;
              var gh = document.createElement('p');
              gh.className = 'repeat-group';
              gh.textContent = o.L ? 'Lektion ' + (byId[o.L.id].i + 1) + ' · ' + o.L.title : 'Modultest';
              bodyEl.appendChild(gh);
            }
            var wrap = document.createElement('div');
            wrap.className = 'repeat-item';
            wrap.id = 'rep-' + o.t.id;
            var hint = hintFor(o.sid, lessonsById);
            var textHref = o.sid ? sectionHref(o.sid) + '/zurueck/' + o.t.id : null;
            wrap.innerHTML = '<div class="repeat-meta"><span>' + (hint ? esc(hint.text.split(' „')[0]) : '') + '</span>' +
              (textHref ? '<a href="' + textHref + '">Zum Lerntext' + ICON.arrow + '</a>' : '') + '</div>';
            var el = document.createElement('div');
            wrap.appendChild(el);
            bodyEl.appendChild(wrap);
            mountTask(el, o.t, {
              mode: 'repeat', p: progress(o.bucket, o.pid), textHref: textHref,
              onChange: function () {
                var left = openTasks(x).length;
                document.getElementById('repeat-count').textContent = left ? left + ' offen' : 'alles erledigt ✓';
                document.getElementById('repeat-count').className = left ? 'open-count' : 'done-count';
                document.getElementById('mod-score').innerHTML = scoreHTML(moduleStats(x));
              }
            });
          });
        }
        restoreScroll(function () {
          if (opts.task && document.getElementById('rep-' + opts.task)) return document.getElementById('rep-' + opts.task);
          if (opts.open && document.getElementById('repeat')) return document.getElementById('repeat');
          return null;
        });
      });
    }).catch(showError);
  }

  /* ----- Lektion: Lesetext mit Abschnitten und Aufgaben ----- */
  function pageLesson(mid, lid, sid, backTask) {
    setTab('lernen');
    base().then(function () {
      return getModule(mid).then(function (mod) {
        var idx = -1;
        mod.lessons.forEach(function (l, i) { if (l.id === lid) idx = i; });
        if (idx < 0) { location.replace('#/modul/' + mid); return; }
        return getLesson(mid, mod.lessons[idx]).then(function (lesson) {
          setHeader('Lektion ' + (idx + 1), '#/modul/' + mid);
          runLesson(mid, mod, idx, lesson, sid, backTask);
        });
      });
    }).catch(showError);
  }

  function runLesson(mid, mod, idx, lesson, targetSid, backTask) {
    var p = progress('lessons', lesson.id);
    var secs = visibleSections(lesson);
    var next = mod.lessons[idx + 1];
    var lessonsById = {}; lessonsById[lesson.id] = lesson;
    var html = '<article class="lesson-doc">' +
      '<p class="eyebrow">Modul ' + Number(mid.slice(-2)) + ' · Lektion ' + (idx + 1) + '</p>' +
      '<h2 class="h2">' + esc(lesson.title) + '</h2>' +
      '<div id="lesson-score">' + scoreHTML(lessonStats(lesson)) + '</div>' +
      '<nav class="toc" aria-label="Abschnitte">' + secs.map(function (s, i) {
        return '<a href="#" data-jump="' + esc(s.id) + '"><span>' + (i + 1) + '</span>' + inline(s.title) + '</a>';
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
      '<div class="ring-icon">' + ICON.check + '</div>' +
      '<p class="eyebrow" id="end-label"></p>' +
      '<h2>' + esc(lesson.title) + '</h2>' +
      '<p class="summary">' + inline(lesson.summary) + '</p>' +
      '<div id="end-score"></div>' +
      '<div style="height:22px"></div>' +
      (next ? '<a class="btn block" href="#/lektion/' + esc(mid) + '/' + esc(next.id) + '">Weiter mit Lektion ' + (idx + 2) + ': ' + esc(next.title) + '</a><div style="height:10px"></div>'
        : (mod.end ? '<a class="btn block" href="#/modulende/' + esc(mid) + '">Weiter zum Modulende</a><div style="height:10px"></div>' : '')) +
      '<a class="btn block ghost" href="#/modul/' + esc(mid) + '">Zur Modulübersicht</a></div></article>' +
      (backTask ? '<a class="back-to-task" href="#/wiederholen/' + esc(mid) + '/' + esc(backTask) + '">' + ICON.back + 'Zurück zur Aufgabe</a>' : '');
    render(html);

    var blocks = [];
    secs.forEach(function (s, si) {
      var wrap = view.querySelector('.tasks[data-sec="' + s.id + '"]');
      var tasks = visibleTasks(s.tasks);
      if (!tasks.length) { wrap.remove(); return; }
      var body = wrap.querySelector('.tasks-body');
      var head = wrap.querySelector('.tasks-head');
      var blk = { s: s, tasks: tasks, wrap: wrap, head: head, body: body, collapsed: false };
      var hint = { href: '#', text: 'Abschnitt ' + (si + 1) + ' „' + String(s.title).replace(/\*\*|\[\[[^|\]]*\||\[\[|\]\]/g, '') + '“' };
      tasks.forEach(function (t) {
        var el = document.createElement('div');
        body.appendChild(el);
        mountTask(el, t, {
          mode: 'once', p: p, hint: hint, repeatHref: '#/wiederholen/' + mid + '/' + t.id,
          onChange: function () { updateBlock(blk); updateScores(); }
        });
      });
      // Link „Lies nochmal Abschnitt …“ springt innerhalb der Lektion
      body.addEventListener('click', function (e) {
        var a = e.target.closest('.feedback a[href="#"]');
        if (a) { e.preventDefault(); document.getElementById(s.id).scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      });
      head.addEventListener('click', function () { setCollapsed(blk, !blk.collapsed, false); });
      blocks.push(blk);
      var st = statsFor(tasks, p);
      setCollapsed(blk, st.todo === 0, true);
      updateBlock(blk);
    });

    function updateBlock(blk) {
      var st = statsFor(blk.tasks, p);
      var done = st.todo === 0;
      blk.complete = done;
      blk.head.querySelector('.tasks-title').innerHTML = done
        ? 'Aufgaben · <b>' + st.right + ' von ' + st.total + '</b> richtig' + (st.open ? ' · <span class="open-count">' + st.open + ' offen</span>' : '')
        : 'Aufgaben · ' + (st.right + st.open) + ' von ' + st.total + ' beantwortet';
      blk.wrap.classList.toggle('complete', done);
    }
    function setCollapsed(blk, on, silent) {
      if (blk.collapsed === on) return;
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
      p.done = s.total > 0 && s.todo === 0; // erledigt = alle Aufgaben einmal beantwortet
      saveState();
      var a = document.getElementById('lesson-score'); if (a) a.innerHTML = scoreHTML(s);
      var b = document.getElementById('end-score'); if (b) b.innerHTML = scoreHTML(s);
      var c = document.getElementById('end-label'); if (c) c.textContent = p.done ? 'Lektion erledigt' : 'Ende der Lektion';
      var e = document.getElementById('lesson-end'); if (e) e.classList.toggle('is-done', p.done);
    }
    updateScores();

    view.querySelectorAll('[data-jump]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var t = document.getElementById(a.getAttribute('data-jump'));
        if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    // Fertige Aufgabenblöcke klappen zu, sobald sie nach oben aus dem Bild gescrollt sind
    trackScroll(p, function () {
      blocks.forEach(function (blk) {
        if (blk.complete && !blk.collapsed && blk.wrap.getBoundingClientRect().bottom < 0) setCollapsed(blk, true, false);
      });
    });

    var wantY = p.y || 0;
    restoreScroll(function () {
      if (targetSid && document.getElementById(targetSid)) return document.getElementById(targetSid);
      return wantY || null;
    });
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
      return getModuleAll(mid).then(function (x) {
        var mod = x.mod, test = x.test;
        if (!mod.end) { location.replace('#/modul/' + mid); return; }
        var lessonsById = {}; x.lessons.forEach(function (l) { lessonsById[l.id] = l; });
        setHeader('Modulende', '#/modul/' + mid);
        var nextMeta = r[0].modules.filter(function (m) { return m.nr === meta.nr + 1; })[0];
        var html = '<p class="eyebrow">Modul ' + meta.nr + ' · Modulende</p><h2 class="h2">' + esc(mod.title) + '</h2>' +
          '<div class="prose">' + rich(mod.end.summary) + '</div>' +
          '<aside class="box box-bruecke"><div class="box-label">Brücke zu Modul ' + (meta.nr + 1) +
          (nextMeta ? ' · <span>' + esc(nextMeta.title) + '</span>' : '') + '</div><div class="box-text">' + rich(mod.end.bridge) + '</div></aside>';
        if (!test) { render(html); return; }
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
          p.done = s.todo === 0;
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
          mountTask(el, t, { mode: 'once', p: p, hint: hintFor(t.ref, lessonsById), repeatHref: '#/wiederholen/' + mid + '/' + t.id, onChange: upd });
        });
        upd();
        trackScroll(p);
        var ty = p.y || 0;
        restoreScroll(function () { return ty || null; });
      });
    }).catch(showError);
  }

  /* ----- Üben (Platzhalter) ----- */
  function pagePractice() {
    setHeader('Üben'); setTab('ueben');
    render('<div class="placeholder"><div class="ring-icon">' + ICON.soon + '</div>' +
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
          '<div class="ring-icon">' + ICON.check + '</div>' +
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
    setHeader('Glossar', '#/start'); setTab('start');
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

  /* ----- Info (Über & Quellen) ----- */
  function pageInfo() {
    setHeader('Info', '#/start'); setTab('start');
    getSources().then(function (quellen) {
      var used = quellen.filter(function (q) { return q.genutzt; });
      var planned = quellen.filter(function (q) { return !q.genutzt; });
      render(
        '<p class="eyebrow">Über diese App</p><h2 class="h2">' + APP.name + '</h2>' +
        '<p class="muted">Mit dieser App lernst du Trading und Investieren vom absoluten Laien bis zum Wissensstand eines Profis, ausschließlich auf Basis geprüfter Quellen. Danach übst du das Wissen ohne echtes Geld. Die App ist keine Anlageberatung, gibt keine Kauf- oder Verkaufssignale und verspricht keine Gewinne.</p>' +
        '<div class="info-block"><dl>' +
        '<dt>Version</dt><dd>' + APP.version + '</dd>' +
        '<dt>Stand</dt><dd>' + APP.date + '</dd></dl></div>' +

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
        '<p>Inhalte übersetzt, gekürzt und didaktisch bearbeitet. Die Texte sind eigene deutsche Formulierungen; jeder Abschnitt, jede Aufgabe, Karteikarte und jeder Glossareintrag nennt seine Fundstellen unter „Wo steht das?“. Die Urheber der Quellen sind nicht an dieser App beteiligt und unterstützen sie nicht ausdrücklich. Das Fallbeispiel „Lena“ ist erfunden.</p></div>' +
        (planned.length ? '<p class="section-title">Für spätere Module vorgesehen</p><div class="info-block"><ul class="plain">' +
          planned.map(function (q) { return '<li>' + esc(q.titel) + ' <span class="muted">· ' + esc(q.lizenz) + '</span></li>'; }).join('') + '</ul></div>' : '') +

        '<p class="section-title">Entstehung</p>' +
        '<div class="info-block"><p>Erstellt mit Unterstützung von Claude.</p></div>'
      );
    }).catch(showError);
  }

  /* ----- Einstellungen -----
     Aufgebaut aus einzelnen Bereichen (SETTINGS). Später lassen sich hier weitere Bereiche ergänzen,
     z. B. Konto oder Personalisierung: einfach ein Objekt mit title, html() und wire() hinzufügen. */
  var SETTINGS = [
    {
      title: 'Darstellung',
      html: function () {
        return '<div class="setting"><span>Heller Modus</span><button class="switch" id="theme" role="switch" aria-checked="' + (state.theme === 'light') + '" aria-label="Heller Modus"></button></div>';
      },
      wire: function () {
        document.getElementById('theme').addEventListener('click', function () {
          state.theme = state.theme === 'light' ? 'dark' : 'light';
          applyTheme(); saveState();
          this.setAttribute('aria-checked', String(state.theme === 'light'));
        });
      }
    },
    {
      title: 'Fortschritt',
      html: function () {
        return '<p>Setzt alle Lektionen, Antworten, „Aufgaben wiederholen“, Modultests, Karteikarten-Runden und das Lern-Dashboard zurück.</p>' +
          '<button class="btn ghost block" id="reset">Fortschritt zurücksetzen</button>';
      },
      wire: function () {
        document.getElementById('reset').addEventListener('click', function () {
          confirmSheet('Fortschritt zurücksetzen?',
            'Alle Antworten, offenen Aufgaben, Lesepositionen, Modultests, Karteikarten-Ergebnisse und die Lernzeit werden gelöscht. Das lässt sich nicht rückgängig machen.',
            'Zurücksetzen', function () {
              state.lessons = {}; state.tests = {}; state.flash = {}; state.act = {}; state.last = null;
              saveState();
              location.hash = '#/start';
            });
        });
      }
    }
  ];
  function pageSettings() {
    setHeader('Einstellungen', '#/start'); setTab('start');
    render('<p class="eyebrow">Einstellungen</p><h2 class="h2">Deine App</h2>' +
      SETTINGS.map(function (s) { return '<p class="section-title">' + esc(s.title) + '</p><div class="info-block">' + s.html() + '</div>'; }).join(''));
    SETTINGS.forEach(function (s) { if (s.wire) s.wire(); });
  }

  function applyTheme() {
    var light = state.theme === 'light';
    document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', light ? '#FFFFFF' : '#000000');
  }

  /* ============ 8. Router ============ */
  function route() {
    closeSheet();
    var hash = location.hash || '';
    var parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    var page = parts[0] || 'start';

    if (page !== 'info' && page !== 'einstellungen') {
      // Abschnitts-Sprünge nicht als Wiedereinstieg merken – dort zählt die gespeicherte Leseposition
      state.last = page === 'lektion' ? '#/lektion/' + parts[1] + '/' + parts[2]
        : page === 'wiederholen' ? '#/modul/' + parts[1] : (hash || '#/start');
      saveState();
    }

    if (page === 'start') pageStart();
    else if (page === 'lernen') pageLearn();
    else if (page === 'modul' && parts[1]) pageModule(parts[1]);
    else if (page === 'wiederholen' && parts[1]) pageModule(parts[1], { open: true, task: parts[2] });
    else if (page === 'lektion' && parts[1] && parts[2]) pageLesson(parts[1], parts[2], parts[3], parts[4] === 'zurueck' ? parts[5] : null);
    else if (page === 'modulende' && parts[1]) pageModuleEnd(parts[1]);
    else if (page === 'ueben') pagePractice();
    else if (page === 'karteikarten' && parts[1]) pageFlash(parts[1]);
    else if (page === 'karteikarten') pageDecks();
    else if (page === 'glossar') pageGlossary();
    else if (page === 'info') pageInfo();
    else if (page === 'einstellungen') pageSettings();
    else location.replace('#/start');
  }

  applyTheme();
  // Leseposition stellt die App selbst wieder her, nicht der Browser
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) {}
  window.addEventListener('hashchange', route);
  // Beim Öffnen genau dort weitermachen, wo man aufgehört hat
  if (!location.hash) {
    try { history.replaceState(null, '', state.last || '#/start'); } catch (e) { location.hash = state.last || '#/start'; }
  }
  route();

  // Einmaliger Hinweis nach dem Update
  if (migrated) {
    setTimeout(function () {
      openSheet('<h2 id="sheet-title">Neu in Version ' + APP.version + '</h2>' +
        '<p>Neue Startseite mit Lernfortschritt und Lern-Dashboard, Glossar, Info und Einstellungen. Falsch beantwortete Aufgaben sammeln sich jetzt unter „Aufgaben wiederholen“.</p>' +
        '<p>Die Aufgaben von Modul 1 wurden neu geschrieben. Deine bisherigen Antworten passen deshalb nicht mehr und wurden einmalig zurückgesetzt.' +
        (migrated === 'tla-state-v2' ? ' Hell/Dunkel und deine Karteikarten-Runden bleiben erhalten.' : ' Hell/Dunkel bleibt erhalten.') + '</p>' +
        '<button class="btn block" data-close>Verstanden</button>');
    }, 400);
  }

  var hadController = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      // updateViaCache 'none': die Datei sw.js selbst immer frisch vom Server holen
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
        if (reg && reg.update) reg.update().catch(function () {});
      }).catch(function () {});
      // Sobald eine neue Version die Kontrolle übernimmt, einmal neu laden
      var reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (reloaded || !hadController) return;
        reloaded = true;
        location.reload();
      });
    });
  }
})();
