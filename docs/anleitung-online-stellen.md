# Anleitung: App kostenlos online stellen und aufs Handy holen

Du brauchst nur einen Browser, ganz ohne Programmierkenntnisse und ohne Kommandozeile.

## Teil A: Kostenloses GitHub-Konto
1. Öffne https://github.com und klicke auf **Sign up**.
2. Gib E-Mail-Adresse, Passwort und Benutzernamen ein (z. B. `lucas-lernt`). Der Benutzername wird später Teil der Web-Adresse.
3. Bestätige die E-Mail.

## Teil B: Projekt (Repository) anlegen
1. Klicke oben rechts auf **+** → **New repository**.
2. **Repository name:** `trading-lern-app`
3. Wähle **Public**. GitHub Pages ist im kostenlosen Konto nur für öffentliche Projekte verfügbar.
4. Lass alle Häkchen leer und klicke auf **Create repository**.

## Teil C: Dateien hochladen
1. Auf der neuen, leeren Seite klickst du auf den Link **uploading an existing file**.
2. Öffne auf deinem Computer den Ordner `C - Daten Basis`.
3. Markiere diese Dateien und Ordner und ziehe sie in das Browserfenster:
   - `index.html`, `manifest.json`, `sw.js`, `README.md`, `CHANGELOG.md`
   - Ordner `css`, `js`, `content`, `icons`, `docs`, `tools`
4. **Nicht** hochladen:
   - den Ordner `quellen`: Das PDF ist mit 63 MB zu groß für den Web-Upload und wird für die App nicht gebraucht.
   - den Ordner `.claude`.
5. Unten auf **Commit changes** klicken. Warte, bis alle Dateien in der Liste erscheinen.
6. Prüfe: In der Dateiliste muss `index.html` direkt oben auf der ersten Ebene stehen, nicht in einem Unterordner.

## Teil D: GitHub Pages einschalten
1. Im Repository oben auf **Settings** (Zahnrad) klicken.
2. Links auf **Pages** klicken.
3. Bei **Source** „Deploy from a branch“ wählen, bei **Branch** `main` und `/ (root)`, dann auf **Save** klicken.
4. 1–3 Minuten warten und die Seite neu laden. Oben erscheint:
   **„Your site is live at https://DEIN-NAME.github.io/trading-lern-app/“**
5. Öffne die Adresse am Computer zum Testen.

## Teil E: Auf dem Handy installieren
**Android (Chrome):**
1. Die Adresse `https://DEIN-NAME.github.io/trading-lern-app/` in Chrome öffnen.
2. Oben rechts auf **⋮** tippen, dann auf **App installieren** oder **Zum Startbildschirm hinzufügen**.

**iPhone (Safari, muss Safari sein):**
1. Die Adresse in Safari öffnen.
2. Unten auf das **Teilen-Symbol** (Quadrat mit Pfeil nach oben) tippen.
3. **Zum Home-Bildschirm** wählen, dann **Hinzufügen**.

Danach liegt das türkise App-Symbol auf deinem Startbildschirm. Nach dem ersten Öffnen mit Internet funktioniert die App auch offline.

## Teil F: Später etwas ändern
1. Ändere die Datei auf dem Computer, z. B. einen Text in `content/modul-01/lektion-03.json`.
2. Am Computer prüfen:
   ```bash
   python3 tools/pruefen.py
   ```
3. Auf GitHub im Repository **Add file** → **Upload files** wählen und die geänderte Datei bzw. den Ordner erneut hineinziehen. Gleichnamige Dateien werden ersetzt. Danach auf **Commit changes** klicken.
4. Nach 1–3 Minuten ist die neue Version online. Das Handy lädt sie beim nächsten Öffnen mit Internet automatisch.

## Teil G: Von 0.1.0 auf 0.2.0 aktualisieren
Wenn die alte Version schon online ist:
1. Öffne dein Repository `trading-lern-app` auf github.com.
2. Klicke auf **Add file** → **Upload files**.
3. Ziehe aus dem Ordner `C - Daten Basis` diese Dateien und Ordner hinein:
   - `index.html`, `manifest.json`, `sw.js`, `README.md`, `CHANGELOG.md`
   - Ordner `css`, `js`, `content`, `docs`, `tools`

   Gleichnamige Dateien werden dabei ersetzt. Den Ordner `quellen` lädst du wieder **nicht** hoch.
4. Unten auf **Commit changes** klicken und 1–3 Minuten warten.
5. Öffne die App auf dem Handy **mit Internet**. Beim ersten Öffnen lädt sie die neue Version.
   - Falls noch die alte Ansicht mit wischbaren Karten erscheint: App ganz schließen (aus der Liste der offenen Apps wegwischen) und neu öffnen.
   - Die App meldet dann einmal „Neu in Version 0.2.0“. Dein alter Fortschritt wird dabei zurückgesetzt, weil die Lektionen komplett neu sind.
6. Neu installieren musst du die App nicht. Das Symbol auf dem Startbildschirm bleibt.

## Gut zu wissen
- Dein **Lernfortschritt** liegt nur auf dem jeweiligen Gerät. Handy und Computer haben jeweils ihren eigenen Stand.
- Das Repository ist **öffentlich**, jeder mit dem Link kann die App sehen. Das ist mit der Lizenz CC BY 4.0 erlaubt, weil die Quellenangabe in der App steht (ⓘ → Über & Quellen).
- **Nur im Heim-WLAN testen, ohne GitHub:** Starte am Computer `python3 -m http.server 8000` im Projektordner und öffne auf dem Handy `http://IP-DEINES-COMPUTERS:8000`. So kannst du die App ansehen. Installieren und offline nutzen geht auf diesem Weg aber nicht, dafür braucht es die https-Adresse von GitHub Pages.
