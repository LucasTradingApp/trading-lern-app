#!/usr/bin/env python3
"""Prüft alle Lerninhalte und erzeugt abgeleitete Dateien.

Aufruf (im Projektordner):  python3 tools/pruefen.py

Prüft:
  - Quellenangaben (Quelle im Register, OpenStax: PDF-Seite = Buchseite + 15, Seiten im gültigen Bereich)
  - Aufbau von Lektionen, Abschnitten, Blöcken und allen 10 Aufgabentypen
  - doppelte IDs, Rückblick-Links, Glossar-Verweise
  - "Kein Vorgriff": Ein Begriff darf erst ab seinem Heimat-Abschnitt verwendet werden
    (markiert mit [[id]] im Lektionstext = Fehler; unmarkiert im Text einer früheren Lektion = Warnung;
     Glossar-Erklärungen dürfen auf Begriffe derselben oder früherer Lektionen verweisen)
Erzeugt:
  - content/<modul>/modul.json   → Liste der Lektionen
  - content/glossar.json         → "usedIn" (wo der Begriff sonst vorkommt)
  - content/karteikarten/<modul>.json → Karteikarten aus dem Glossar
  - content/quellen.json         → "genutzt": true/false
  - docs/pruefliste.md           → alle Abschnitte mit Fundstellen, Markierung 2 Quellen / 1 Quelle
  - docs/begriffe.md             → Begriff → eingeführt in → benutzt in
  - sw.js                        → Offline-Dateiliste
"""
import json, os, re, sys, glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

errors, warns = [], []
STRICT = '--streng' in sys.argv or True  # ab 0.3.0: Quellennennungen im Text sind Fehler
def err(m): errors.append(m)
def warn(m): warns.append(m)

def load(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)
def dump(p, data):
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write('\n')

PAGES = {'openstax': (1, 629), 'libretexts': (1, 188)}
TASK_TYPES = {'mc', 'multi', 'tf', 'gap', 'match', 'order', 'calc', 'error', 'case', 'read'}
TYPE_NAME = {'mc': 'Multiple Choice', 'multi': 'Mehrfachauswahl', 'tf': 'Wahr/Falsch', 'gap': 'Lückentext',
             'match': 'Zuordnen', 'order': 'Reihenfolge', 'calc': 'Rechnen', 'error': 'Fehler finden',
             'case': 'Fallfrage Lena', 'read': 'Ablesen'}
BOX_KINDS = {'merke', 'lena', 'rueckblick', 'beispiel', 'ausblick'}
REF = re.compile(r'\[\[(?:([^\]|]+)\|)?([^\]|]+)\]\]')

quellen = load('content/quellen.json')
QIDS = {q['id']: q for q in quellen['quellen']}
used_sources = set()

def check_sources(srcs, where):
    if not isinstance(srcs, list) or not srcs:
        err(f'{where}: keine Quellenangabe'); return set()
    qs = set()
    for s in srcs:
        q = s.get('q')
        if q not in QIDS: err(f'{where}: Quelle "{q}" nicht im Register'); continue
        qs.add(q); used_sources.add(q)
        if q in PAGES:
            lo, hi = PAGES[q]
            off = 15 if q == 'openstax' else 0
            if not isinstance(s.get('pdfPage'), int) or not (lo + off <= s['pdfPage'] <= hi + off):
                err(f'{where}: {q} PDF-Seite fehlt/ungültig ({s.get("pdfPage")})')
            if q == 'openstax' and s.get('pdfPage') != (s.get('bookPage') or -99) + 15:
                err(f'{where}: openstax PDF-Seite ≠ Buchseite + 15 ({s.get("bookPage")} / {s.get("pdfPage")})')
            if not s.get('section'): err(f'{where}: Abschnitt in Quellenangabe fehlt')
        elif not s.get('url'):
            err(f'{where}: Webquelle ohne URL')
    return qs

def texts(obj, skip=('sources', 'id', 'type', 'kind', 'link', 'q', 'lena')):
    """Alle Textfelder eines Objekts (für Glossar-Verweise und Vorgriffsprüfung)."""
    if isinstance(obj, str): return [obj]
    if isinstance(obj, list): return [t for o in obj for t in texts(o, skip)]
    if isinstance(obj, dict): return [t for k, v in obj.items() if k not in skip for t in texts(v, skip)]
    return []

def plain(t):
    return REF.sub(lambda m: m.group(1) or ' ', t)

def words(t):
    return len(re.findall(r'\w+', plain(t).replace('**', '')))

# ---------- Glossar ----------
glossar = load('content/glossar.json') if os.path.exists('content/glossar.json') else []
G = {}
for g in glossar:
    if g.get('id') in G: err(f'Glossar: doppelte ID {g.get("id")}')
    G[g.get('id')] = g
    for k in ('term', 'definition', 'short', 'home'):
        if not g.get(k): err(f'Glossar {g.get("id")}: Feld {k} fehlt')
    check_sources(g.get('sources'), f'Glossar {g.get("id")}')

# ---------- Module und Lektionen ----------
modules = load('content/module.json')['modules']
avail = [m for m in modules if m['status'] == 'available']
all_ids = set()
def uid(i, where):
    if not i: err(f'{where}: ID fehlt'); return
    if i in all_ids: err(f'{where}: doppelte ID {i}')
    all_ids.add(i)

order = {}          # Abschnitts-ID -> laufende Position (für "kein Vorgriff")
sections = []       # (modul, lektion, abschnitt)
lessons_by_mod = {}
tests = {}
pos = 0
for m in avail:
    mid = m['id']
    files = sorted(glob.glob(f'content/{mid}/lektion-*.json'))
    lessons = [load(f) for f in files]
    lessons_by_mod[mid] = list(zip(files, lessons))
    mod = load(f'content/{mid}/modul.json')
    mod['lessons'] = [{'id': L['id'], 'file': os.path.basename(f), 'title': L['title']} for f, L in zip(files, lessons)]
    dump(f'content/{mid}/modul.json', mod)
    part_ids = [x for p in mod.get('parts', []) for x in p['lessons']]
    for L in lessons:
        if part_ids and L['id'] not in part_ids: err(f'{mid}: {L["id"]} in keinem Teil von modul.json')
    for f, L in zip(files, lessons):
        uid(L.get('id'), f)
        if not L.get('summary'): err(f'{L["id"]}: Zusammenfassung (summary) fehlt')
        for si, s in enumerate(L.get('sections', []), 1):
            uid(s.get('id'), L['id'])
            order[s['id']] = pos; pos += 1
            sections.append((m, L, s))
    if mod.get('test'):
        tp = f'content/{mid}/{mod["test"]}'
        if os.path.exists(tp): tests[mid] = load(tp)
        else: err(f'{mid}: Modultest {tp} fehlt')
    if mod.get('end') and (not mod['end'].get('summary') or not mod['end'].get('bridge')):
        err(f'{mid}: Modulende (Zusammenfassung/Brücke) unvollständig')

def lesson_pos(sid):
    """Position der Lektion eines Abschnitts (für Prüfungen auf Lektionsebene)."""
    return order.get('-'.join(str(sid).split('-')[:2]) + '-s1', order.get(sid, 0))

# Quellen werden im Lesetext nicht genannt (nur hinter „Wo steht das?“)
SOURCE_WORDS = re.compile(r'OpenStax|LibreTexts|Lehrb[uü]ch\w*|Hauptbuch\w*|Zweitbuch\w*|Leitquelle|Zweitquelle|\b(?:das|die|beide[n]?|im|einem|dem|ein|den|diese[nm]?|beiden|zwei|andere[nm]?) Büch(?:er|ern)?\b|\b(?:das|im|dem|laut dem|ein|einem|anderen?) Buch\b|\bBuchs?\b(?= (?:nennt|sagt|zeigt|rechnet|betont|beschreibt))|\bQuellen? (?:nennt|nennen|sagt|sagen|zeigt|zeigen)\b', re.I)
def check_source_mentions(texts_, where):
    for t in texts_:
        m = SOURCE_WORDS.search(t)
        if m: SOURCE_MENTIONS.append(f'{where}: „{m.group(0)}“ im Text')
SOURCE_MENTIONS = []

def check_task(t, where):
    ty = t.get('type')
    if ty not in TASK_TYPES: err(f'{where}: unbekannter Aufgabentyp {ty}'); return
    if not t.get('explanation'): err(f'{where}: Erklärung fehlt')
    check_sources(t.get('sources'), where)
    if ty in ('mc', 'error', 'case', 'read'):
        o = t.get('options') or []
        if len(o) < 2 or not isinstance(t.get('answer'), int) or not 0 <= t['answer'] < len(o): err(f'{where}: Optionen/Lösung ungültig')
        if len(set(o)) != len(o): err(f'{where}: doppelte Antwortoptionen')
        if ty == 'case' and not t.get('lena'): err(f'{where}: Fallfrage ohne "lena": true')
        if ty == 'read' and not (t.get('table') or t.get('chart')): err(f'{where}: Ablese-Aufgabe ohne Tabelle/Grafik')
    elif ty == 'multi':
        o = t.get('options') or []; a = t.get('answers') or []
        if len(o) < 3 or not a or len(a) >= len(o) or any(not isinstance(i, int) or not 0 <= i < len(o) for i in a): err(f'{where}: Mehrfachauswahl ungültig')
    elif ty == 'tf':
        if not isinstance(t.get('answer'), bool) or not t.get('statement'): err(f'{where}: Wahr/Falsch ungültig')
    elif ty == 'gap':
        gaps = t.get('gaps') or []
        if not gaps: err(f'{where}: Lückentext ohne Lücken')
        for i, g in enumerate(gaps):
            if '{%d}' % i not in t.get('text', ''): err(f'{where}: Platzhalter {{{i}}} fehlt')
            if not 0 <= g.get('answer', -1) < len(g.get('options', [])): err(f'{where}: Lücke {i} Lösung ungültig')
    elif ty == 'match':
        p = t.get('pairs') or []
        if len(p) < 2 or any(not x.get('left') or not x.get('right') for x in p): err(f'{where}: Zuordnung ungültig')
        if not 3 <= len(p) <= 6: err(f'{where}: Zuordnen braucht 3–6 Paare (hat {len(p)})')
        if len({x.get('right') for x in p}) != len(p): err(f'{where}: Zuordnung mit doppelten rechten Seiten')
    elif ty == 'order':
        if len(t.get('items') or []) < 3: err(f'{where}: Reihenfolge braucht mind. 3 Punkte')
    elif ty == 'calc':
        if not isinstance(t.get('answer'), (int, float)): err(f'{where}: Rechenlösung keine Zahl')

# Glossar-Formen für die Suche nach unmarkierten Vorgriffen
def forms(g):
    out = {g['term']}
    for part in re.split(r'\s*/\s*|\s*\(\s*|\)', g.get('en') or ''):
        if len(part.strip()) > 3: out.add(part.strip())
    return {f for f in out if len(f) >= 3}

used_in = {gid: [] for gid in G}
section_rows = []
ONE_SOURCE = []
for m, L, s in sections:
    w = s['id']
    if not s.get('title'): err(f'{w}: Titel fehlt')
    blocks = s.get('blocks') or []
    if not blocks: err(f'{w}: keine Blöcke')
    for b in blocks:
        bt = b.get('type')
        if bt not in ('text', 'box', 'chart', 'table'): err(f'{w}: unbekannter Block {bt}')
        if bt == 'box':
            if b.get('kind') not in BOX_KINDS: err(f'{w}: unbekannte Box {b.get("kind")}')
            if b.get('kind') == 'rueckblick':
                if b.get('link') not in order: err(f'{w}: Rückblick-Link {b.get("link")} zeigt ins Leere')
                elif order[b['link']] >= order[w]: err(f'{w}: Rückblick-Link {b["link"]} zeigt nach vorn')
                elif lesson_pos(b['link']) == lesson_pos(w): err(f'{w}: Rückblick auf die eigene Lektion ({b["link"]}) – nur andere Lektionen erlaubt')
        if bt == 'chart':
            for ser in b.get('series', []):
                if len(ser.get('values', [])) != len(b.get('x', [])): err(f'{w}: Diagramm-Reihe "{ser.get("name")}" passt nicht zur x-Achse')
    qs = check_sources(s.get('sources'), w)
    two = {'openstax', 'libretexts'} <= qs or len(qs) >= 2
    if not two: ONE_SOURCE.append(w)
    tasks = s.get('tasks') or []
    if not 4 <= len(tasks) <= 6: err(f'{w}: {len(tasks)} Aufgaben (4–6 vorgesehen)')
    if len({t.get('type') for t in tasks}) < 3: err(f'{w}: weniger als 3 Aufgabentypen')
    for t in tasks:
        uid(t.get('id'), w)
        check_task(t, f'{w}/{t.get("id")}')
    wc = sum(words(x) for b in blocks if b.get('type') in ('text', 'box') for x in texts(b))
    if not 150 <= wc <= 320: warn(f'{w}: {wc} Wörter (Ziel 150–300)')
    # Glossar-Verweise und Vorgriffe
    alltext = texts(blocks) + texts(tasks) + [s.get('title', '')]
    check_source_mentions(alltext, w)
    seen = set()
    for txt in alltext:
        for mm in REF.finditer(txt):
            gid = mm.group(2)
            if gid not in G: err(f'{w}: unbekannter Glossarbegriff [[{gid}]]'); continue
            home = G[gid].get('home')
            if home in order and order[home] > order[w]:
                err(f'{w}: Vorgriff – [[{gid}]] wird erst in {home} eingeführt')
            seen.add(gid)
    for gid in seen:
        used_in[gid].append(w)
    body = ' '.join(plain(x) for x in alltext)
    for gid, g in G.items():
        home = g.get('home')
        if home in order and lesson_pos(home) > lesson_pos(w) and gid not in seen:
            for f in forms(g):
                if re.search(r'(?<![\wäöüÄÖÜß-])' + re.escape(f) + r'(?![\wäöüÄÖÜß])', body, re.I):
                    warn(f'{w}: Wort "{f}" kommt vor, Begriff wird erst in {home} eingeführt')
                    break
    # Rechenaufgaben: Das Ergebnis darf nicht schon im Lesetext stehen (sonst reicht Abschreiben)
    sec_text = ' '.join(x for b in blocks for x in texts(b))
    for t in tasks:
        if t.get('type') == 'calc' and isinstance(t.get('answer'), (int, float)) and abs(t['answer']) >= 10:
            a = f'{t["answer"]:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')
            if a in sec_text or a.rstrip('0').rstrip(',') + ' ' in sec_text:
                warn(f'{w}/{t.get("id")}: Rechenergebnis {a} steht schon im Lesetext')
    # Fallbeispiel Lena: alles mit Lena-Bezug muss markiert sein, damit der Schalter es ausblenden kann
    if not s.get('lena'):
        for b in blocks:
            if not (b.get('lena') or b.get('kind') == 'lena') and 'Lena' in json.dumps(b, ensure_ascii=False):
                warn(f'{w}: Block erwähnt Lena, ist aber nicht mit "lena": true markiert')
        for t in tasks:
            if not (t.get('lena') or t.get('type') == 'case') and 'Lena' in json.dumps(t, ensure_ascii=False):
                warn(f'{w}/{t.get("id")}: Aufgabe erwähnt Lena, ist aber nicht mit "lena": true markiert')
        if 'Lena' in s.get('title', ''): warn(f'{w}: Abschnittstitel erwähnt Lena, Abschnitt ist nicht markiert')
    section_rows.append((m, L, s, qs, two, wc, tasks))

for gid, g in G.items():
    if g.get('home') not in order: err(f'Glossar {gid}: Heimat-Abschnitt {g.get("home")} gibt es nicht')
    elif g['home'] not in used_in[gid]: warn(f'Glossar {gid}: wird im Heimat-Abschnitt {g["home"]} nicht mit [[{gid}]] markiert')
    for mm in REF.finditer(g.get('definition', '')):
        ref = mm.group(2)
        if ref not in G: err(f'Glossar {gid}: Definition verweist auf unbekanntes [[{ref}]]')
        elif G[ref].get('home') in order and g.get('home') in order and lesson_pos(G[ref]['home']) > lesson_pos(g['home']):
            err(f'Glossar {gid}: Definition benutzt [[{ref}]], der erst später eingeführt wird')

# Modultests
for mid, T in tests.items():
    uid(T.get('id'), f'{mid}/modultest')
    for t in T.get('tasks', []):
        uid(t.get('id'), f'{mid}/modultest')
        if t.get('ref') not in order: err(f'{mid}/modultest/{t.get("id")}: "ref" (Abschnitt zum Nachlesen) fehlt oder ungültig')
        check_source_mentions(texts(t), f'{mid}/modultest/{t.get("id")}')
        check_task(t, f'{mid}/modultest/{t.get("id")}')
        for txt in texts(t):
            for mm in REF.finditer(txt):
                if mm.group(2) not in G: err(f'{mid}/modultest/{t.get("id")}: unbekannter Glossarbegriff [[{mm.group(2)}]]')
    n = len(T.get('tasks', []))
    if not 15 <= n <= 25: warn(f'{mid}: Modultest hat {n} Aufgaben (ca. 20 vorgesehen)')

# ---------- Abgeleitete Dateien ----------
for gid, g in G.items():
    g['usedIn'] = sorted(set(used_in[gid]), key=lambda x: order.get(x, 0))
glossar = sorted(glossar, key=lambda g: order.get(g.get('home'), 0))
dump('content/glossar.json', glossar)

os.makedirs('content/karteikarten', exist_ok=True)
deck_files = []
for m in avail:
    mid = m['id']
    prefix = 'm' + mid[-2:] + '-'
    cards = []
    for g in glossar:
        if str(g.get('home', '')).startswith(prefix):
            front = g['term'] + (f' ({g["en"]})' if g.get('en') and g['en'] != g['term'] else '')
            cards.append({'id': 'k-' + g['id'], 'front': front, 'back': g['short'], 'sources': g['sources'], 'term': g['id']})
    p = f'content/karteikarten/{mid}.json'
    dump(p, {'id': mid, 'title': f'Modul {m["nr"]} – {m["title"]}', 'cards': cards})
    deck_files.append(p)

for q in quellen['quellen']:
    q['genutzt'] = q['id'] in used_sources
dump('content/quellen.json', quellen)

# Prüfliste
def src_md(s):
    q = s['q']
    if q == 'openstax':
        return f'OpenStax {s.get("section", "")}, Buchseite {s.get("bookPage")} (PDF {s.get("pdfPage")})'
    if q == 'libretexts':
        return f'LibreTexts {s.get("section", "")}, PDF-Seite {s.get("pdfPage")}'
    return f'{QIDS[q]["titel"]}: {s.get("url")} (abgerufen {s.get("abruf")})'

lines = ['# Prüfliste', '',
         'Automatisch erzeugt von `tools/pruefen.py`, nicht von Hand bearbeiten.', '',
         'Quellen: siehe `docs/quellenregister.md`. **OpenStax: PDF-Seite = Buchseite + 15.** LibreTexts: PDF-Seite.', '',
         '**2 Quellen** = Abschnitt stützt sich auf beide Bücher (gesichert). **1 Quelle** = erlaubt, aber nur eine Fundstelle.', '',
         '## Übersicht', '']
total_tasks = sum(len(r[6]) for r in section_rows)
lines += [f'- Abschnitte: {len(section_rows)} (davon {len(ONE_SOURCE)} mit nur 1 Quelle)',
          f'- Aufgaben in Lektionen: {total_tasks}; Modultest: {sum(len(T.get("tasks", [])) for T in tests.values())}',
          f'- Glossarbegriffe: {len(glossar)}; Karteikarten = Glossarbegriffe', '']
cur = None
for m, L, s, qs, two, wc, tasks in section_rows:
    if L['id'] != cur:
        cur = L['id']
        lines += [f'## {L["id"]} · {L["title"]}', '']
    lines += [f'### {s["id"]} · {s["title"]} — **{"2 Quellen" if two else "1 Quelle"}** · {wc} Wörter', '']
    for x in s['sources']: lines.append(f'- [ ] {src_md(x)}')
    lines.append('')
    lines.append('Aufgaben: ' + ', '.join(f'{t["id"].split("-")[-1]} {TYPE_NAME.get(t["type"], t["type"])}' for t in tasks))
    lines.append('')
for mid, T in tests.items():
    lines += [f'## Modultest {mid}', '']
    for t in T.get('tasks', []):
        lines.append(f'- [ ] {t["id"]} ({TYPE_NAME.get(t["type"], t["type"])}): ' + '; '.join(src_md(x) for x in t.get('sources', [])))
    lines.append('')
lines += ['## Fallbeispiel Lena – alle Stellen', '',
          'Wird ausgeblendet mit `"fallbeispiel": false` in `content/module.json`. Ganz entfernen: diese Stellen löschen.', '']
for m, L, s, qs, two, wc, tasks in section_rows:
    if s.get('lena'):
        lines.append(f'- {s["id"]}: ganzer Abschnitt'); continue
    nb = sum(1 for b in s['blocks'] if b.get('lena') or b.get('kind') == 'lena')
    nt = [t['id'].split('-')[-1] for t in tasks if t.get('lena') or t['type'] == 'case']
    if nb or nt: lines.append(f'- {s["id"]}: {nb} Block/Blöcke' + (f', Aufgaben {", ".join(nt)}' if nt else ''))
for mid, T in tests.items():
    nt = [t['id'].split('-')[-1] for t in T.get('tasks', []) if t.get('lena') or t['type'] == 'case']
    if nt: lines.append(f'- Modultest {mid}: Aufgaben {", ".join(nt)}')
for mid, lst in lessons_by_mod.items():
    for f, L in lst:
        if 'Lena' in L.get('summary', ''): lines.append(f'- {L["id"]}: Zusammenfassung (summary) erwähnt Lena – beim Entfernen umformulieren')
lines.append('')
lines += ['## Glossar', '']
for g in sorted(glossar, key=lambda g: g['term'].lower()):
    lines.append(f'- [ ] **{g["term"]}** ({g["id"]}, Heimat {g.get("home")}): ' + '; '.join(src_md(x) for x in g.get('sources', [])))
# Handgeschriebenes Prüfprotokoll (was inhaltlich geprüft und geändert wurde) anhängen
if os.path.exists('docs/pruefprotokoll.md'):
    lines += ['', '---', '', open('docs/pruefprotokoll.md', encoding='utf-8').read().strip()]
with open('docs/pruefliste.md', 'w', encoding='utf-8') as f:
    f.write('\n'.join(lines) + '\n')

# Begriffsliste
bl = ['# Begriffe – eingeführt und benutzt', '',
      'Automatisch erzeugt von `tools/pruefen.py`. Regel: Kein Begriff wird benutzt, bevor er eingeführt ist (Prüfung über `[[id]]`).', '',
      '| Begriff | Englisch | eingeführt in | benutzt in |', '|---|---|---|---|']
for g in glossar:
    others = [x for x in g['usedIn'] if x != g.get('home')]
    bl.append(f'| {g["term"]} | {g.get("en", "")} | {g.get("home")} | {", ".join(others) or "–"} |')
with open('docs/begriffe.md', 'w', encoding='utf-8') as f:
    f.write('\n'.join(bl) + '\n')

# Offline-Dateiliste im Service Worker
files = ['./', 'index.html', 'css/style.css', 'js/app.js', 'manifest.json']
files += sorted(glob.glob('icons/*'))
files += ['content/module.json', 'content/quellen.json', 'content/glossar.json', 'content/fallbeispiel-lena.json']
files += deck_files
for m in avail:
    files += sorted(glob.glob(f'content/{m["id"]}/*.json'))
files = [f for i, f in enumerate(files) if f not in files[:i] and (f == './' or os.path.exists(f))]
sw = open('sw.js', encoding='utf-8').read()
block = '/* FILES-START */\n' + ''.join(f"  '{f}',\n" for f in files) + '  /* FILES-END */'
sw = re.sub(r'/\* FILES-START \*/.*?/\* FILES-END \*/', block, sw, flags=re.S)
open('sw.js', 'w', encoding='utf-8').write(sw)

# ---------- Bericht ----------
print('Lektionen:')
grand_w = grand_t = 0
for mid, lst in lessons_by_mod.items():
    for f, L in lst:
        w = sum(r[5] for r in section_rows if r[1] is L); t = sum(len(r[6]) for r in section_rows if r[1] is L)
        grand_w += w; grand_t += t
        print(f'  {L["id"]}: {len(L["sections"])} Abschnitte, {w} Wörter, {t} Aufgaben')
print(f'Gesamt: {len(section_rows)} Abschnitte, {grand_w} Wörter, {grand_t} Aufgaben, {len(glossar)} Glossarbegriffe')
print(f'Abschnitte mit nur 1 Quelle: {len(ONE_SOURCE)}' + (f' ({", ".join(ONE_SOURCE)})' if ONE_SOURCE else ''))
for w_ in warns: print('WARNUNG', w_)
if SOURCE_MENTIONS:
    print(f'Quellennennungen im Lesetext: {len(SOURCE_MENTIONS)}')
    if STRICT: errors.extend(SOURCE_MENTIONS)
    else:
        for x in SOURCE_MENTIONS[:15]: print('  ', x)
for e in errors: print('FEHLER ', e)
print('OK – keine Fehler' if not errors else f'{len(errors)} Fehler')
sys.exit(1 if errors else 0)
