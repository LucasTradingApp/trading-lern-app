/* Trading-Lern-App 0.1.0
   Reines JavaScript ohne Framework. Alle Inhalte kommen aus content/*.json.
   Aufbau dieser Datei:
     1. Einstellungen & Speicher (localStorage)
     2. Inhalte laden
     3. Hilfsfunktionen (Text, Statistik, Wischen)
     4. Unteres Fenster (Sheet): Glossar, Quelle, Bestätigung
     5. Seiten: Lernen, Modul, Lektion, Üben, Karteikarten, Glossar, Info
     6. Router (welche Seite wird angezeigt?)
*/
(function () {
  'use strict';

  /* ============ 1. Einstellungen & Speicher ============ */
  var APP = {
    name: 'Trading-Lern-App',
    version: '0.1.0',
    date: '04.12.2026'
  };
  var STORE_KEY = 'tla-state-v1';

  function loadState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      var s = raw ? JSON.parse(raw) : {};
      return (s && typeof s === 'object') ? s : {};
    } catch (e) { return {}; }
  }
  var state = Object.assign({ theme: 'dark', lessons: {}, flash: {}, last: null }, loadState());
  if (!state.lessons || typeof state.lessons !== 'object') state.lessons = {};
  if (!state.flash || typeof state.flash !== 'object') state.flash = {};

  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* Speicher voll oder gesperrt – App läuft trotzdem */ }
  }

  function lessonProgress(lessonId) {
    if (!state.lessons[lessonId]) state.lessons[lessonId] = { pos: 0, ans: {}, done: false };
    if (!state.lessons[lessonId].ans) state.lessons[lessonId].ans = {};
    return state.lessons[lessonId];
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
  function getModules() { return getJSON('content/module.json'); }
  function getModule(mid) { return getJSON('content/' + mid + '/modul.json'); }
  function getLesson(mid, entry) { return getJSON('content/' + mid + '/' + entry.file); }
  function getAllLessons(mid) {
    return getModule(mid).then(function (mod) {
      return Promise.all(mod.lessons.map(function (l) { return getLesson(mid, l); }))
        .then(function (lessons) { return { mod: mod, lessons: lessons }; });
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

  /* ============ 3. Hilfsfunktionen ============ */
  var view = document.getElementById('view');
  var titleEl = document.getElementById('title');
  var backBtn = document.getElementById('btn-back');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Text mit **fett** und [[Glossarbegriff]] / [[Text|glossar-id]] in HTML umwandeln
  function inline(text) {
    var html = esc(text);
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\[\[([^\]|]+?)(?:\|([^\]]+?))?\]\]/g, function (m, a, b) {
      var label = a, id = b || a;
      if (glossaryMap && !glossaryMap[id]) return label;
      return '<button type="button" class="term" data-term="' + esc(id) + '">' + label + '</button>';
    });
    return html;
  }
  function rich(text) {
    return String(text || '').split(/\n\s*\n/).map(function (p) {
      var lines = p.split('\n');
      // Zeilen, die mit "- " oder "• " beginnen, werden zur Aufzählung
      if (lines.length && lines.every(function (l) { return /^\s*[-•]\s+/.test(l); })) {
        return '<ul>' + lines.map(function (l) { return '<li>' + inline(l.replace(/^\s*[-•]\s+/, '')) + '</li>'; }).join('') + '</ul>';
      }
      var intro = [], items = [];
      lines.forEach(function (l) { if (/^\s*[-•]\s+/.test(l)) items.push(l); else if (!items.length) intro.push(l); else items.push(l); });
      if (items.length && intro.length && items.every(function (l) { return /^\s*[-•]\s+/.test(l); })) {
        return '<p>' + inline(intro.join('\n')).replace(/\n/g, '<br>') + '</p><ul>' +
          items.map(function (l) { return '<li>' + inline(l.replace(/^\s*[-•]\s+/, '')) + '</li>'; }).join('') + '</ul>';
      }
      return '<p>' + inline(p).replace(/\n/g, '<br>') + '</p>';
    }).join('');
  }

  function fmtNum(n) {
    return Number(n).toLocaleString('de-DE', { maximumFractionDigits: 4 });
  }

  function parseNumber(str) {
    var s = String(str).trim().replace(/\s/g, '').replace(/[%$€]/g, '');
    if (!s) return NaN;
    var hasDot = s.indexOf('.') >= 0, hasComma = s.indexOf(',') >= 0;
    if (hasDot && hasComma) {
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
      else s = s.replace(/,/g, '');
    } else if (hasComma) {
      s = s.replace(',', '.');
    } else if ((s.match(/\./g) || []).length > 1) {
      s = s.replace(/\./g, '');
    }
    return Number(s);
  }

  // Zufällige, aber für eine Karten-ID immer gleiche Reihenfolge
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

  function isTask(card) { return card.type !== 'info'; }

  function lessonStats(lesson) {
    var p = state.lessons[lesson.id] || { ans: {} };
    var tasks = lesson.cards.filter(isTask);
    var right = 0, wrong = 0;
    tasks.forEach(function (c) {
      var a = p.ans && p.ans[c.id];
      if (a) { if (a.ok) right++; else wrong++; }
    });
    return { total: tasks.length, right: right, wrong: wrong };
  }
  function sumStats(list) {
    return list.reduce(function (acc, s) {
      acc.total += s.total; acc.right += s.right; acc.wrong += s.wrong; return acc;
    }, { total: 0, right: 0, wrong: 0 });
  }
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
    left: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    right: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    soon: '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 8v4l2.5 2.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M15 15l5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
  };

  function srcButton(source, label) {
    return '<button type="button" class="src-btn" data-src=\'' + esc(JSON.stringify(source || {})) + '\'>' +
      ICON.book + (label || 'Wo steht das?') + '</button>';
  }

  /* Wischen: ruft onSwipe('left'|'right') auf. onMove(dx) für Mitbewegung. */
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
    // Klick nach einer Wischbewegung unterdrücken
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
    var f = sheet.querySelector('button, a'); if (f) f.focus();
  }
  function closeSheet() {
    sheet.hidden = true; backdrop.hidden = true; sheetBody.innerHTML = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  backdrop.addEventListener('click', closeSheet);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
  sheet.addEventListener('click', function (e) {
    if (e.target.closest('[data-close]')) closeSheet();
  });

  function sourceLine(s) {
    if (!s) return '';
    return esc(s.section || s.chapter || '') + ' · Buchseite ' + esc(s.bookPage) + ' (PDF-Seite ' + esc(s.pdfPage) + ')';
  }
  function showSource(s) {
    openSheet(
      '<h2 id="sheet-title">Wo steht das?</h2>' +
      '<dl>' +
      '<dt>Buch</dt><dd>OpenStax, <i>Principles of Finance</i>, 1. Auflage (2022)</dd>' +
      '<dt>Kapitel</dt><dd>' + esc(s.chapter) + '</dd>' +
      '<dt>Abschnitt</dt><dd>' + esc(s.section) + '</dd>' +
      '<dt>Seite</dt><dd>Buchseite ' + esc(s.bookPage) + ' · PDF-Seite ' + esc(s.pdfPage) + '</dd>' +
      '</dl>' +
      '<button class="btn block ghost" data-close>Schließen</button>');
  }
  function showTerm(id) {
    getGlossary().then(function () {
      var g = glossaryMap[id];
      if (!g) return;
      openSheet(
        '<h2 id="sheet-title">' + esc(g.term) + '</h2>' +
        '<p>' + inline(g.definition) + '</p>' +
        '<div class="src-line">Quelle: ' + sourceLine(g.source) + '</div>' +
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

  /* ============ 5. Seiten ============ */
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
  function render(html) {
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
      return Promise.all(avail.map(function (m) { return getAllLessons(m.id); })).then(function (all) {
        var statsById = {};
        all.forEach(function (x) { statsById[x.mod.id] = sumStats(x.lessons.map(lessonStats)); });
        var html = '<p class="eyebrow">Dein Lernpfad</p><h2 class="h2">Schritt für Schritt zum Trading-Wissen</h2>' +
          '<p class="muted">Die Reihenfolge ist eine Empfehlung – du kannst jedes Modul frei wählen.</p>' +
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
              '<p>Dieses Modul kommt bald. Version 0.1.0 enthält nur Modul 1 „Finanz-Grundlagen“.</p>' +
              '<button class="btn block ghost" data-close>Alles klar</button>');
          });
        });
      });
    }).catch(showError);
  }

  /* ----- Modul: Liste der Lektionen ----- */
  function pageModule(mid) {
    setTab('lernen');
    getModules().then(function (data) {
      var meta = data.modules.filter(function (m) { return m.id === mid; })[0];
      if (!meta || meta.status !== 'available') { location.replace('#/lernen'); return; }
      return getAllLessons(mid).then(function (x) {
        setHeader('Modul ' + meta.nr, '#/lernen');
        var stats = x.lessons.map(lessonStats);
        var html = '<p class="eyebrow">Modul ' + meta.nr + '</p><h2 class="h2">' + esc(x.mod.title) + '</h2>' +
          (x.mod.description ? '<p class="muted">' + esc(x.mod.description) + '</p>' : '') +
          scoreHTML(sumStats(stats)) + '<p class="section-title">Lektionen</p>';
        x.lessons.forEach(function (l, i) {
          var p = state.lessons[l.id];
          var cls = p && p.done ? 'done' : (p && (p.pos > 0 || Object.keys(p.ans || {}).length) ? 'started' : '');
          html += '<a class="tile" href="#/lektion/' + esc(mid) + '/' + esc(l.id) + '"><div class="tile-row">' +
            '<span class="lesson-nr ' + cls + '">' + (i + 1) + '</span><div style="flex:1;min-width:0">' +
            '<h3>' + esc(l.title) + '</h3>' +
            (p && p.done ? '<p><span class="badge done">abgeschlossen</span></p>' : '') +
            scoreHTML(stats[i]) + '</div></div></a>';
        });
        render(html);
      });
    }).catch(showError);
  }

  /* ----- Lektion: wischbare Karten ----- */
  function pageLesson(mid, lid) {
    setTab('lernen');
    Promise.all([getModule(mid), getGlossary()]).then(function (r) {
      var mod = r[0];
      var idx = -1;
      mod.lessons.forEach(function (l, i) { if (l.id === lid) idx = i; });
      if (idx < 0) { location.replace('#/modul/' + mid); return; }
      return getLesson(mid, mod.lessons[idx]).then(function (lesson) {
        setHeader('Lektion ' + (idx + 1), '#/modul/' + mid);
        runLesson(mid, mod, idx, lesson);
      });
    }).catch(showError);
  }

  function runLesson(mid, mod, idx, lesson) {
    var prog = lessonProgress(lesson.id);
    var total = lesson.cards.length; // + 1 Abschlusskarte
    var pos = Math.min(Math.max(prog.pos || 0, 0), total);

    render('<div class="lesson">' +
      '<div class="lesson-head"><div class="dots" id="dots">' + new Array(total + 2).join('<i></i>') + '</div>' +
      '<span class="counter" id="counter"></span></div>' +
      '<div class="stage" id="stage"></div>' +
      '<div class="nav-arrows"><button class="btn ghost" id="prev">' + ICON.left + 'Zurück</button>' +
      '<button class="btn" id="next">Weiter' + ICON.right + '</button></div>' +
      '<p class="swipe-hint">Wischen: links = weiter · rechts = zurück</p></div>');

    var stage = document.getElementById('stage');
    var prevBtn = document.getElementById('prev');
    var nextBtn = document.getElementById('next');
    var cardEl = null;

    function persist() {
      prog.pos = pos;
      if (pos >= total) prog.done = true;
      saveState();
    }

    function updateChrome() {
      var dots = document.querySelectorAll('#dots i');
      dots.forEach(function (d, i) {
        d.className = i === pos ? 'cur' : (i < pos ? 'seen' : '');
      });
      document.getElementById('counter').textContent = (pos < total ? (pos + 1) + ' / ' + total : 'Ende');
      prevBtn.disabled = pos === 0;
      nextBtn.parentNode.hidden = pos >= total;
      document.querySelector('.swipe-hint').hidden = pos >= total;
    }

    function buildCard() {
      var el = document.createElement('article');
      el.className = 'card';
      if (pos >= total) {
        el.innerHTML = finishHTML();
      } else {
        var c = lesson.cards[pos];
        el.innerHTML = c.type === 'info' ? infoHTML(c) : taskHTML(c);
        if (c.type !== 'info') wireTask(el, c);
      }
      if (pos >= total) wireFinish(el);
      return el;
    }

    function infoHTML(c) {
      return '<div class="kind">Wissen</div>' +
        '<h2>' + inline(c.title) + '</h2>' +
        '<div class="text grow">' + rich(c.text) + '</div>' +
        '<div class="card-foot">' + srcButton(c.source) + '</div>';
    }

    function finishHTML() {
      var next = mod.lessons[idx + 1];
      return '<div class="finish">' +
        '<div class="ring">' + ICON.check + '</div>' +
        '<p class="eyebrow">Abschnitt abgeschlossen</p>' +
        '<h2>' + esc(lesson.title) + '</h2>' +
        '<p class="summary">' + inline(lesson.summary) + '</p>' +
        scoreHTML(lessonStats(lesson)) +
        '<div style="height:22px"></div>' +
        (next ? '<a class="btn block" href="#/lektion/' + esc(mid) + '/' + esc(next.id) + '">Nächste Lektion: ' + esc(next.title) + '</a><div style="height:10px"></div>' : '') +
        '<a class="btn block ghost" href="#/modul/' + esc(mid) + '">Zur Modulübersicht</a>' +
        '<div style="height:10px"></div><button class="btn block ghost" id="restart">Lektion noch einmal ansehen</button>' +
        '</div>';
    }
    function wireFinish(el) {
      var r = el.querySelector('#restart');
      if (r) r.addEventListener('click', function () { go(-pos); });
    }

    /* --- Aufgaben --- */
    function taskHTML(c) {
      var ans = prog.ans[c.id];
      var label = { mc: 'Aufgabe · Multiple Choice', tf: 'Aufgabe · Wahr oder falsch?', match: 'Aufgabe · Zuordnen', calc: 'Aufgabe · Rechnen' }[c.type] || 'Aufgabe';
      var h = '<div class="kind">' + label + '</div>';
      if (c.type === 'mc') {
        h += '<p class="q">' + inline(c.question) + '</p><div class="options">';
        c.options.forEach(function (o, i) {
          var cls = '';
          if (ans) { if (i === c.answer) cls = 'right'; else if (i === ans.v) cls = 'wrong'; }
          h += '<button class="opt ' + cls + '" data-i="' + i + '"' + (ans ? ' disabled' : '') + '>' + inline(o) + '</button>';
        });
        h += '</div>';
      } else if (c.type === 'tf') {
        h += '<p class="q">' + inline(c.statement) + '</p><div class="options tf">';
        [true, false].forEach(function (v) {
          var cls = '';
          if (ans) { if (v === c.answer) cls = 'right'; else if (v === ans.v) cls = 'wrong'; }
          h += '<button class="opt ' + cls + '" data-v="' + v + '"' + (ans ? ' disabled' : '') + '>' + (v ? 'Wahr' : 'Falsch') + '</button>';
        });
        h += '</div>';
      } else if (c.type === 'match') {
        h += '<p class="q">' + inline(c.question || 'Ordne die Begriffe zu.') + '</p>';
        if (ans) {
          h += '<div class="match-result">';
          c.pairs.forEach(function (p, i) {
            var ok = ans.v && ans.v[i] === i;
            h += '<div class="' + (ok ? 'right' : 'wrong') + '"><b>' + inline(p.left) + '</b> → ' + inline(p.right) + '</div>';
          });
          h += '</div>';
        } else {
          var order = seededShuffle(c.pairs.map(function (_, i) { return i; }), c.id);
          h += '<p class="muted small" style="margin:-8px 0 14px">Tippe links einen Begriff an, dann rechts die passende Erklärung.</p>';
          h += '<div class="match"><div class="col">';
          c.pairs.forEach(function (p, i) { h += '<button class="opt" data-l="' + i + '">' + inline(p.left) + '</button>'; });
          h += '</div><div class="col">';
          order.forEach(function (i) { h += '<button class="opt" data-r="' + i + '">' + inline(c.pairs[i].right) + '</button>'; });
          h += '</div></div><div style="height:14px"></div><button class="btn block" id="check" disabled>Prüfen</button>';
        }
      } else if (c.type === 'calc') {
        h += '<p class="q">' + inline(c.question) + '</p>';
        h += '<div class="calc-row"><input class="input" id="calc-in" inputmode="decimal" autocomplete="off" placeholder="Deine Antwort"' +
          (ans ? ' value="' + esc(ans.raw) + '" disabled' : '') + '>' +
          (c.unit ? '<span class="unit">' + esc(c.unit) + '</span>' : '') + '</div>';
        if (!ans) h += '<div style="height:12px"></div><button class="btn block" id="check">Prüfen</button>';
      }
      if (ans) h += feedbackHTML(c, ans);
      return h;
    }

    function feedbackHTML(c, ans) {
      var extra = '';
      if (c.type === 'calc') extra = '<p style="margin-bottom:6px"><b>Lösung: ' + fmtNum(c.answer) + (c.unit ? ' ' + esc(c.unit) : '') + '</b></p>';
      return '<div class="feedback ' + (ans.ok ? 'ok' : 'bad') + '">' +
        '<div class="fb-title">' + (ans.ok ? 'Richtig!' : 'Nicht ganz.') + '</div>' + extra +
        '<p>' + inline(c.explanation) + '</p>' + srcButton(c.source) + '</div>';
    }

    function answer(c, ok, v, raw) {
      prog.ans[c.id] = { ok: ok, v: v };
      if (raw != null) prog.ans[c.id].raw = raw;
      saveState();
      cardEl.innerHTML = taskHTML(c);
      wireTask(cardEl, c);
      var fb = cardEl.querySelector('.feedback');
      if (fb && fb.scrollIntoView) fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    function wireTask(el, c) {
      if (prog.ans[c.id]) return;
      if (c.type === 'mc') {
        el.querySelectorAll('[data-i]').forEach(function (b) {
          b.addEventListener('click', function () {
            var i = Number(b.getAttribute('data-i'));
            answer(c, i === c.answer, i);
          });
        });
      } else if (c.type === 'tf') {
        el.querySelectorAll('[data-v]').forEach(function (b) {
          b.addEventListener('click', function () {
            var v = b.getAttribute('data-v') === 'true';
            answer(c, v === c.answer, v);
          });
        });
      } else if (c.type === 'match') {
        var pairs = {}; // linker Index -> rechter Index
        var selL = null, selR = null;
        var check = el.querySelector('#check');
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
          check.disabled = Object.keys(pairs).length !== c.pairs.length;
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
          var v = c.pairs.map(function (_, i) { return Number(pairs[i]); });
          var ok = v.every(function (r, i) { return r === i; });
          answer(c, ok, v);
        });
      } else if (c.type === 'calc') {
        var input = el.querySelector('#calc-in');
        var btn = el.querySelector('#check');
        function submit() {
          var n = parseNumber(input.value);
          if (isNaN(n)) { input.focus(); return; }
          var tol = typeof c.tolerance === 'number' ? c.tolerance : 0.01;
          answer(c, Math.abs(n - c.answer) <= tol, n, input.value);
        }
        btn.addEventListener('click', submit);
        input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
      }
    }

    /* --- Navigation zwischen Karten --- */
    var busy = false;
    function mount(fromDir) {
      var el = buildCard();
      stage.innerHTML = '';
      stage.appendChild(el);
      cardEl = el;
      updateChrome();
      if (fromDir) {
        el.style.transform = 'translateX(' + (fromDir === 'next' ? 40 : -40) + 'px)';
        el.style.opacity = '0';
        requestAnimationFrame(function () {
          el.classList.add('anim');
          el.style.transform = ''; el.style.opacity = '';
          setTimeout(function () { el.classList.remove('anim'); }, 300);
        });
      }
    }
    function go(delta) {
      var np = Math.min(Math.max(pos + delta, 0), total);
      if (np === pos || busy) { snapBack(); return; }
      busy = true;
      var dir = delta > 0 ? 'next' : 'prev';
      cardEl.classList.add('anim');
      cardEl.style.transform = 'translateX(' + (dir === 'next' ? '-110%' : '110%') + ')';
      cardEl.style.opacity = '0';
      setTimeout(function () {
        pos = np; persist(); mount(dir); busy = false;
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 220);
    }
    function snapBack() {
      if (!cardEl) return;
      cardEl.classList.add('anim');
      cardEl.style.transform = '';
      setTimeout(function () { if (cardEl) cardEl.classList.remove('anim'); }, 300);
    }

    prevBtn.addEventListener('click', function () { go(-1); });
    nextBtn.addEventListener('click', function () { go(1); });
    attachSwipe(stage, {
      onMove: function (dx) { if (cardEl && !busy) cardEl.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx / 40) + 'deg)'; },
      onSwipe: function (d) { go(d === 'left' ? 1 : -1); },
      onCancel: snapBack
    });
    // Pfeiltasten auf dem Computer
    function onKey(e) {
      if (!document.body.contains(stage)) { document.removeEventListener('keydown', onKey); return; }
      if (!sheet.hidden || e.target.closest('input')) return;
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    }
    document.addEventListener('keydown', onKey);

    persist();
    mount(null);
  }

  /* ----- Üben (Platzhalter) ----- */
  function pagePractice() {
    setHeader('Üben'); setTab('ueben');
    render('<div class="placeholder"><div class="ring">' + ICON.soon + '</div>' +
      '<h2 class="h2">Übungsteil kommt bald</h2>' +
      '<p class="muted">Hier kannst du später gemischte Aufgaben zu allen Modulen üben.</p></div>');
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
    getDeck(deckId).then(function (deck) {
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
      // Karten entfernen, die es nicht mehr gibt (nach Inhalts-Updates)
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
          '<div class="a-big">' + inline(c.back) + '</div>' + srcButton(c.source) + '</div>' +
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

      getGlossary().then(showCard);
    }).catch(showError);
  }

  /* ----- Glossar ----- */
  function pageGlossary() {
    setHeader('Glossar'); setTab('glossar');
    getGlossary().then(function (list) {
      var sorted = list.slice().sort(function (a, b) { return a.term.localeCompare(b.term, 'de', { sensitivity: 'base' }); });
      render('<div class="search">' + ICON.search +
        '<input class="input" id="q" type="search" placeholder="Begriff suchen …" aria-label="Glossar durchsuchen" autocomplete="off"></div>' +
        '<div id="gl"></div>');
      var out = document.getElementById('gl');
      var q = document.getElementById('q');
      function norm(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
      function draw() {
        var needle = norm(q.value.trim());
        var items = sorted.filter(function (g) { return !needle || norm(g.term + ' ' + g.definition).indexOf(needle) >= 0; });
        if (!items.length) { out.innerHTML = '<p class="empty">Kein Eintrag gefunden.</p>'; return; }
        var html = '', letter = '';
        items.forEach(function (g) {
          var L = norm(g.term).charAt(0).toUpperCase();
          if (!/[A-Z]/.test(L)) L = '#';
          if (L !== letter) { letter = L; html += '<div class="letter">' + L + '</div>'; }
          html += '<div class="gl-item"><h3>' + esc(g.term) + '</h3><p>' + inline(g.definition) + '</p>' + srcButton(g.source, 'Quelle') + '</div>';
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
    var light = state.theme === 'light';
    render(
      '<p class="eyebrow">Über diese App</p><h2 class="h2">' + APP.name + '</h2>' +
      '<div style="height:10px"></div>' +
      '<div class="info-block"><dl>' +
      '<dt>Version</dt><dd>' + APP.version + '</dd>' +
      '<dt>Stand</dt><dd>' + APP.date + '</dd></dl></div>' +

      '<p class="section-title">Einstellungen</p>' +
      '<div class="info-block">' +
      '<div class="setting"><span>Heller Modus</span><button class="switch" id="theme" role="switch" aria-checked="' + light + '" aria-label="Heller Modus"></button></div>' +
      '</div>' +
      '<div class="info-block"><p>Setzt alle Lektionen, Antworten und Karteikarten-Runden zurück.</p>' +
      '<button class="btn ghost block" id="reset">Fortschritt zurücksetzen</button></div>' +

      '<p class="section-title">Quelle</p>' +
      '<div class="info-block">' +
      '<p>Die Lerninhalte beruhen auf:</p>' +
      '<p><b style="color:var(--text)">Principles of Finance</b>, 1. Auflage (2022). Senior Contributing Authors: Julie Dahlquist (Texas Christian University) und Rainford Knight (Florida Atlantic University); Contributing Author u. a. Alan S. Adams (Dean College). Herausgeber: OpenStax, Rice University, Houston, Texas.</p>' +
      '<p>Kostenlos verfügbar unter <a href="https://openstax.org/details/books/principles-finance" target="_blank" rel="noopener">openstax.org/details/books/principles-finance</a> („Access for free at openstax.org“).</p>' +
      '<p>Lizenz: <a href="https://creativecommons.org/licenses/by/4.0/deed.de" target="_blank" rel="noopener">Creative Commons Namensnennung 4.0 International (CC BY 4.0)</a>.</p>' +
      '</div>' +
      '<div class="info-block"><h3>Änderungen gegenüber dem Original</h3>' +
      '<p>Die Inhalte wurden ins Deutsche übersetzt, gekürzt, ausgewählt und in Infokarten, Aufgaben, Karteikarten und Glossareinträge umgearbeitet. Jede Karte nennt ihre Fundstelle (Kapitel, Abschnitt, Seite). OpenStax und die Rice University sind nicht an dieser App beteiligt und unterstützen sie nicht ausdrücklich.</p></div>' +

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
        'Alle Antworten, Lektionsstände und Karteikarten-Ergebnisse werden gelöscht. Das lässt sich nicht rückgängig machen.',
        'Zurücksetzen', function () {
          state.lessons = {}; state.flash = {}; state.last = null;
          saveState();
          location.hash = '#/lernen';
        });
    });
  }

  function applyTheme() {
    var light = state.theme === 'light';
    if (light) document.documentElement.setAttribute('data-theme', 'light');
    else document.documentElement.setAttribute('data-theme', 'dark');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', light ? '#FFFFFF' : '#000000');
  }

  /* ============ 6. Router ============ */
  function route() {
    closeSheet();
    var hash = location.hash || '';
    var parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    var page = parts[0] || 'lernen';

    if (page !== 'info') { state.last = hash || '#/lernen'; saveState(); }

    if (page === 'lernen') pageLearn();
    else if (page === 'modul' && parts[1]) pageModule(parts[1]);
    else if (page === 'lektion' && parts[1] && parts[2]) pageLesson(parts[1], parts[2]);
    else if (page === 'ueben') pagePractice();
    else if (page === 'karteikarten' && parts[1]) pageFlash(parts[1]);
    else if (page === 'karteikarten') pageDecks();
    else if (page === 'glossar') pageGlossary();
    else if (page === 'info') pageInfo();
    else location.replace('#/lernen');
  }

  applyTheme();
  window.addEventListener('hashchange', route);
  // Beim Öffnen genau dort weitermachen, wo man aufgehört hat
  if (!location.hash) {
    try { history.replaceState(null, '', state.last || '#/lernen'); } catch (e) { location.hash = state.last || '#/lernen'; }
  }
  route();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
