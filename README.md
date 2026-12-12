# Stash

Kleine Web-App (PWA) im iOS-Look: **Was ist in meiner Wohnung noch da?**
Kühlschrank, Getränke, Bad & Co. – per Sprache oder Text eintragen, auf zwei Handys gemeinsam nutzen.

## Funktionen
- Vorrat nach Kategorien (Kühlschrank, Tiefkühler, Vorrat, Getränke, Bad, Haushalt)
- Menge (Stück, Packung, Flasche, Dose, Kiste, g, kg, ml, l) **oder** Füllstand (voll/halb/knapp/leer) für Verbrauchsmittel
- Spracheingabe: „6 Bier, Milch und Shampoo ist fast leer“ → wird automatisch zerlegt
- Fehlt-Liste zum Teilen/Kopieren nach Bring
- Wischen: links = löschen, rechts = weniger
- Hell/Dunkel/Auto, Akzentfarben
- Offline: letzter Stand bleibt sichtbar, Änderungen werden später hochgeladen
- Gemeinsamer Code statt Login (Einladungslink in den Einstellungen)

## Technik
- Reines HTML/CSS/JavaScript, kein Build-Schritt
- Daten: Supabase (Tabelle `items`, Zugriff nur über die Funktionen `stash_list` / `stash_upsert` mit dem gemeinsamen Code)
- Hosting: GitHub Pages über `.github/workflows/pages.yml`

## Lokal starten
```bash
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

## Neue Version veröffentlichen
In `sw.js` die Zahl in `CACHE = 'stash-v1'` hochzählen, damit die Handys die neuen Dateien laden.
