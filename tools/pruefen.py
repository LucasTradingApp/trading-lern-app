"""Prüfwerkzeug der Trading-Lern-App.

Aufruf (im Projektordner):   python3 tools/pruefen.py

Was es macht:
  1. Liest alle Inhalte aus content/ und prüft sie:
     - Hat jede Karte / Aufgabe / Karteikarte / jeder Glossareintrag eine Quelle?
     - Stimmt PDF-Seite = Buchseite + 15?
     - Sind die Aufgaben vollständig (richtige Antwort vorhanden, im gültigen Bereich)?
     - Gibt es jeden Glossarbegriff, auf den eine Karte verweist?
  2. Erzeugt content/<modul>/modul.json (Lektionsliste) neu.
  3. Erzeugt docs/pruefliste.md (alle Karten mit Fundstelle für Stichproben).
  4. Trägt alle Dateien in die Offline-Liste von sw.js ein.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
OFFSET = 15
errors, warnings = [], []


def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def dump(p, data):
    with open(p, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")


def check_source(where, s):
    if not isinstance(s, dict):
        errors.append(f"{where}: Quelle fehlt")
        return
    for k in ("chapter", "section", "bookPage", "pdfPage"):
        if s.get(k) in (None, ""):
            errors.append(f"{where}: Quelle ohne '{k}'")
    if isinstance(s.get("bookPage"), int) and isinstance(s.get("pdfPage"), int):
        if s["pdfPage"] != s["bookPage"] + OFFSET:
            errors.append(f"{where}: pdfPage {s['pdfPage']} ≠ bookPage {s['bookPage']} + {OFFSET}")


TERM_RE = re.compile(r"\[\[([^\]|]+?)(?:\|([^\]]+?))?\]\]")


def term_ids(text):
    return [(b or a) for a, b in TERM_RE.findall(text or "")]


def short(text, n=70):
    t = TERM_RE.sub(lambda m: m.group(1), text or "").replace("**", "").replace("\n", " ")
    t = t.replace("|", "/")
    return t if len(t) <= n else t[: n - 1] + "…"


def main():
    modules = load(CONTENT / "module.json")["modules"]
    glossary = load(CONTENT / "glossar.json")
    gl_ids = {}
    for g in glossary:
        if g["id"] in gl_ids:
            errors.append(f"Glossar: ID doppelt: {g['id']}")
        gl_ids[g["id"]] = g
        check_source(f"Glossar {g['id']}", g.get("source"))
        if not g.get("term") or not g.get("definition"):
            errors.append(f"Glossar {g['id']}: term/definition fehlt")
        for t in term_ids(g.get("definition")):
            if t not in gl_ids and t not in {x["id"] for x in glossary}:
                errors.append(f"Glossar {g['id']}: Verweis auf unbekannten Begriff [[{t}]]")

    used_terms = set()
    seen_ids = set()
    check_rows = []   # für die Prüfliste
    files = []
    counts = {}

    for m in modules:
        if m.get("status") != "available":
            continue
        mdir = CONTENT / m["id"]
        lesson_files = sorted(mdir.glob("lektion-*.json"))
        lessons_meta = []
        for lf in lesson_files:
            lesson = load(lf)
            lid = lesson.get("id")
            lessons_meta.append({"id": lid, "file": lf.name, "title": lesson.get("title")})
            files.append(f"content/{m['id']}/{lf.name}")
            if not lesson.get("summary"):
                errors.append(f"{lid}: summary fehlt")
            c = counts.setdefault(lid, {})
            rows = []
            for card in lesson.get("cards", []):
                cid = card.get("id")
                where = f"{lid}/{cid}"
                if cid in seen_ids:
                    errors.append(f"{where}: ID doppelt")
                seen_ids.add(cid)
                t = card.get("type")
                c[t] = c.get(t, 0) + 1
                check_source(where, card.get("source"))
                texts = []
                if t == "info":
                    texts = [card.get("title"), card.get("text")]
                    if not card.get("title") or not card.get("text"):
                        errors.append(f"{where}: title/text fehlt")
                    words = len(TERM_RE.sub(lambda mm: mm.group(1), card.get("text", "")).split())
                    if words > 75:
                        warnings.append(f"{where}: Infokarte lang ({words} Wörter)")
                    label = card.get("title")
                elif t == "mc":
                    opts = card.get("options") or []
                    a = card.get("answer")
                    if not (isinstance(a, int) and 0 <= a < len(opts)) or len(opts) < 2:
                        errors.append(f"{where}: MC-Antwort ungültig")
                    if len(set(opts)) != len(opts):
                        errors.append(f"{where}: MC-Optionen doppelt")
                    texts = [card.get("question"), card.get("explanation")] + opts
                    label = f"{card.get('question')} → {opts[a] if isinstance(a, int) and a < len(opts) else '?'}"
                elif t == "tf":
                    if not isinstance(card.get("answer"), bool):
                        errors.append(f"{where}: Wahr/Falsch-Antwort fehlt")
                    texts = [card.get("statement"), card.get("explanation")]
                    label = f"{card.get('statement')} → {'wahr' if card.get('answer') else 'falsch'}"
                elif t == "match":
                    pairs = card.get("pairs") or []
                    if len(pairs) < 2 or any(not p.get("left") or not p.get("right") for p in pairs):
                        errors.append(f"{where}: Zuordnungspaare unvollständig")
                    texts = [card.get("question"), card.get("explanation")] + [p.get("left", "") + " " + p.get("right", "") for p in pairs]
                    label = "Zuordnen: " + "; ".join(f"{p.get('left')} = {p.get('right')}" for p in pairs)
                elif t == "calc":
                    if not isinstance(card.get("answer"), (int, float)):
                        errors.append(f"{where}: Rechen-Lösung fehlt")
                    if not isinstance(card.get("tolerance", 0.01), (int, float)):
                        errors.append(f"{where}: tolerance ungültig")
                    texts = [card.get("question"), card.get("explanation")]
                    label = f"{card.get('question')} → {card.get('answer')} {card.get('unit', '')}"
                else:
                    errors.append(f"{where}: unbekannter Typ {t}")
                    label = "?"
                if t != "info" and not card.get("explanation"):
                    errors.append(f"{where}: Erklärung fehlt")
                for tx in texts:
                    for tid in term_ids(tx):
                        used_terms.add(tid)
                        if tid not in gl_ids:
                            errors.append(f"{where}: unbekannter Glossarbegriff [[{tid}]]")
                rows.append((cid, t, short(label, 90), card.get("source", {})))
            check_rows.append((lid, lesson.get("title"), rows))
        dump(mdir / "modul.json", {
            "id": m["id"], "title": m["title"],
            "description": load(mdir / "modul.json").get("description", "") if (mdir / "modul.json").exists() else "",
            "lessons": lessons_meta,
        })
        files.append(f"content/{m['id']}/modul.json")

        deck_path = CONTENT / "karteikarten" / f"{m['id']}.json"
        deck = load(deck_path)
        files.append(f"content/karteikarten/{m['id']}.json")
        for fc in deck["cards"]:
            where = f"Karteikarte {fc.get('id')}"
            if fc.get("id") in seen_ids:
                errors.append(f"{where}: ID doppelt")
            seen_ids.add(fc.get("id"))
            check_source(where, fc.get("source"))
            if not fc.get("front") or not fc.get("back"):
                errors.append(f"{where}: Vorder-/Rückseite fehlt")
            for tid in term_ids(fc.get("front", "") + fc.get("back", "")):
                if tid not in gl_ids:
                    errors.append(f"{where}: unbekannter Glossarbegriff [[{tid}]]")

    unused = sorted(set(gl_ids) - used_terms)
    if unused:
        warnings.append("Glossarbegriffe ohne Verweis in Karten (nur in der Glossarliste sichtbar): " + ", ".join(unused))

    # ---- Prüfliste schreiben ----
    def src(s):
        return f"{s.get('section', '')} | {s.get('bookPage', '')} | {s.get('pdfPage', '')}"

    md = ["# Prüfliste – alle Inhalte mit Fundstelle", "",
          "Quelle: OpenStax, *Principles of Finance*, 1. Auflage (2022), CC BY 4.0 – Datei `quellen/principles-of-finance-1e-2022.pdf`.",
          "**PDF-Seite = Buchseite + 15** (dem PDF ist ein EconStor-Deckblatt vorangestellt).", "",
          "Für Stichproben: Zeile wählen, PDF-Seite öffnen, Aussage vergleichen, Kästchen abhaken.", "",
          "Diese Datei wird von `tools/pruefen.py` automatisch erzeugt.", ""]
    total_cards = 0
    for lid, title, rows in check_rows:
        md += [f"## {lid} – {title}", "", "| ✓ | ID | Typ | Inhalt | Abschnitt | Buchseite | PDF-Seite |", "|---|---|---|---|---|---|---|"]
        for cid, t, label, s in rows:
            md.append(f"| ☐ | {cid} | {t} | {label} | {src(s)} |")
            total_cards += 1
        md.append("")
    md += ["## Glossar", "", "| ✓ | ID | Begriff | Abschnitt | Buchseite | PDF-Seite |", "|---|---|---|---|---|---|"]
    for g in sorted(glossary, key=lambda x: x["term"].lower()):
        md.append(f"| ☐ | {g['id']} | {short(g['term'], 50)} | {src(g['source'])} |")
    md += ["", "## Karteikarten", "", "| ✓ | ID | Vorderseite | Rückseite | Abschnitt | Buchseite | PDF-Seite |", "|---|---|---|---|---|---|---|"]
    n_flash = 0
    for m in modules:
        if m.get("status") != "available":
            continue
        for fc in load(CONTENT / "karteikarten" / f"{m['id']}.json")["cards"]:
            md.append(f"| ☐ | {fc['id']} | {short(fc['front'], 60)} | {short(fc['back'], 80)} | {src(fc['source'])} |")
            n_flash += 1
    md.insert(7, f"Umfang: {total_cards} Lernkarten, {len(glossary)} Glossareinträge, {n_flash} Karteikarten.\n")
    (ROOT / "docs").mkdir(exist_ok=True)
    (ROOT / "docs" / "pruefliste.md").write_text("\n".join(md) + "\n", encoding="utf-8")

    # ---- Offline-Liste im Service Worker ----
    shell = ["./", "index.html", "css/style.css", "js/app.js", "manifest.json",
             "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
             "content/module.json", "content/glossar.json"]
    all_files = shell + sorted(set(files))
    sw = (ROOT / "sw.js").read_text(encoding="utf-8")
    block = "/* FILES-START */\n" + "".join(f"  '{f}',\n" for f in all_files) + "  /* FILES-END */"
    sw = re.sub(r"/\* FILES-START \*/.*?/\* FILES-END \*/", lambda _: block, sw, flags=re.S)
    (ROOT / "sw.js").write_text(sw, encoding="utf-8")

    # ---- Bericht ----
    print("Karten pro Lektion:")
    for lid, c in counts.items():
        tasks = sum(v for k, v in c.items() if k != "info")
        print(f"  {lid}: {c.get('info', 0)} Info, {tasks} Aufgaben {dict((k, v) for k, v in c.items() if k != 'info')}")
    print(f"Glossar: {len(glossary)} · Karteikarten: {n_flash}")
    for w in warnings:
        print("HINWEIS:", w)
    for e in errors:
        print("FEHLER:", e)
    print("OK – keine Fehler." if not errors else f"{len(errors)} Fehler gefunden.")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
