<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-dark.svg">
    <img src="docs/brand/logo.svg" alt="TermLotse" height="56">
  </picture>
</h1>

[![CI](https://github.com/yasssssssserrr/term-lotse/actions/workflows/ci.yml/badge.svg)](https://github.com/yasssssssserrr/term-lotse/actions/workflows/ci.yml)

MedDRA®-Begriffe suchen, Hierarchie und SMQ ansehen und gemeldete Begriffe kodieren. Auf Deutsch oder Englisch, unter Windows, ohne Installation: TermLotse ist eine einzige HTML-Datei, die im Browser läuft.

> **TermLotse enthält keine MedDRA-Daten.** Nötig sind die ASCII-Dateien aus einem eigenen MedDRA-Abonnement. Zum Ausprobieren gibt es eine Demo aus üblichen Krankheitswörtern mit erfundenen Codes und Gruppen.

![Browser mit Hierarchie, Suche und Details](docs/browser.png)

## Starten

1. [`TermLotse.html` herunterladen](https://github.com/yasssssssserrr/term-lotse/releases/latest/download/TermLotse.html) und doppelklicken (Chrome oder Edge).
2. Unter „Wörterbuch“ den Ordner mit den MedDRA-ASCII-Dateien wählen oder die Demo laden.

Der Browser merkt sich das Wörterbuch auf diesem Rechner. „Version entfernen“ löscht es dort wieder. Wird die HTML-Datei verschoben, muss es eventuell neu geladen werden.

## Funktionen

- **Browser** mit drei verstellbaren Spalten: Hierarchie von SOC bis LLT, Suche und Details mit allen Pfaden, Übersetzungen und SMQ.
- **Suche** nach Begriff oder Code in allen geladenen Sprachen. `Übelkeit`, `uebelkeit` und `nausea` führen zum selben Begriff. Tippfehler, andere Wortstellung, Endungen und Alltagsbegriffe (`Herzinfarkt`) werden erkannt; die Treffer sind nach dem Grund geordnet. `Schmerz NICHT Kopf` und `Husten ODER Fieber` funktionieren auch.
- **Kodierung** von Excel- und CSV-Listen oder eingefügten Begriffen. Jede Zeile startet als offen. Nicht aktuelle LLT lassen sich nicht wählen. „Eindeutige annehmen“ gilt nur für Texte, die buchstabengenau mit genau einem aktuellen LLT übereinstimmen.
- **Entwürfe**: eine angefangene Liste als Datei speichern und später weitermachen. Beim Öffnen wird jeder Code erneut geprüft; was nicht mehr passt, ist wieder offen.
- **Versionsvergleich**: neue, entfallene, umbenannte, verschobene und nicht mehr aktuelle Begriffe, geänderte Pfade und SMQ-Zuordnungen, auf Wunsch nur das, was eigene Kodierungen und gemerkte Begriffe betrifft. Codes werden nie automatisch übertragen.
- **SMQ** mit Unter-SMQ, weiter und enger Suche und CSV-Export.
- **Merkliste, Suchverlauf, Tastenkürzel** (`?` zeigt sie an), helle und dunkle Ansicht, Oberfläche auf Deutsch und Englisch.

![Kodierung einer Liste mit Vorschlägen](docs/kodierung.png)

![Vergleich zweier Versionen](docs/vergleich.png)

![Browser in dunkler Ansicht](docs/browser-dunkel.png)

## Datenschutz

TermLotse sendet nichts. Eine Content Security Policy in der Datei sperrt Netzwerkzugriffe.

- **Im Browser gespeichert:** das Wörterbuch, die Merkliste, der Suchverlauf und Einstellungen. Alles davon lässt sich in TermLotse löschen oder ändern.
- **Nie automatisch gespeichert:** Listen, Originaltexte und Entscheidungen. Sie liegen im Arbeitsspeicher, bis man einen Entwurf speichert oder exportiert. Diese Dateien enthalten Zeilennummer, die gewählte Kennung und den Originaltext, aber keine weiteren Spalten.

Zellen, die mit `=`, `+`, `-` oder `@` beginnen, bekommen im CSV-Export ein Apostroph, damit Excel sie nicht als Formel ausführt.

## Grenzen

- Mit erfundenen Daten im MedDRA-Dateiformat getestet, noch nicht mit einem echten deutschen Release.
- Nicht validiert: kein GxP-System, keine Benutzerverwaltung, kein Audit-Trail. Vorschläge ersetzen keine Fachprüfung.
- Dateien werden als UTF-8 oder Windows-1252 gelesen. Andere alte Zeichensätze (etwa für Polnisch, Tschechisch, Ungarisch, Griechisch, Bulgarisch) würden falsche Buchstaben zeigen.
- Excel: `.xlsx` und `.xlsm`, die erste gut gefüllte Zeile gilt als Spaltennamen; Zeilen darüber werden angezeigt und nicht gelesen. Altes `.xls` und Dateien mit Kennwort gehen nicht. Datumszellen erscheinen als Excel-Zahl.
- Vorschläge für lange Listen brauchen Zeit: im Test mit 100.000 erfundenen LLT in zwei Sprachen etwa 30 ms je unterschiedlichem Text. Fortschritt und Abbruch werden angezeigt.
- Die Liste der Alltagsbegriffe (`src/synonyms.ts`) ist kurz und selbst zusammengestellt.

## Entwicklung

Node.js 24 oder neuer.

```powershell
npm ci
npm test            # Logik
npm run build       # erzeugt dist/TermLotse.html
npm run test:e2e    # Oberfläche, direkt aus der Datei, in Chrome
```

Für Edge: `$env:BROWSER_CHANNEL = "msedge"` vor `npm run test:e2e`.

## Lizenz

Code: MIT, Yasser Ibourk. MedDRA® ist eine eingetragene Marke der ICH. Dieses Projekt ist nicht mit ICH oder MSSO verbunden.

## English

TermLotse is a single HTML file for Windows: [download it](https://github.com/yasssssssserrr/term-lotse/releases/latest/download/TermLotse.html), open it in Chrome or Edge, choose the folder with your licensed MedDRA ASCII files, and search terms, browse the hierarchy and SMQs, review the coding of an Excel or CSV listing, save drafts, and compare two dictionary versions including the effect on your own codes. Switch the interface to English at the top right. It ships no MedDRA data and makes no network requests.
