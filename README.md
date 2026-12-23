<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-dark.svg">
    <img src="docs/brand/logo.svg" alt="TermLotse" height="56">
  </picture>
</h1>

MedDRA®-Begriffe suchen, Hierarchie und SMQ ansehen und gemeldete Begriffe kodieren. Auf Deutsch oder Englisch, unter Windows, ohne Installation: TermLotse ist eine einzige HTML-Datei, die im Browser läuft.

> **TermLotse enthält keine MedDRA-Daten.** Nötig sind die ASCII-Dateien aus einem eigenen MedDRA-Abonnement. Zum Ausprobieren gibt es eine Demo aus üblichen Krankheitswörtern mit erfundenen Codes und Gruppen.

![Suche nach Herzinfarkt mit Detailansicht](docs/suche.png)

## Starten

1. [`TermLotse.html` herunterladen](https://github.com/yasssssssserrr/term-lotse/releases/latest/download/TermLotse.html) und doppelklicken (Chrome oder Edge).
2. Unter „Wörterbuch“ den Ordner mit den MedDRA-ASCII-Dateien wählen oder die Demo laden.

Der Browser merkt sich das Wörterbuch auf diesem Rechner. „Version entfernen“ löscht es dort wieder. Wird die HTML-Datei verschoben, muss es eventuell neu geladen werden.

## Funktionen

- **Suche** nach Begriff oder Code in allen geladenen Sprachen. `Übelkeit`, `uebelkeit` und `nausea` führen zum selben Begriff. Tippfehler, andere Wortstellung, Endungen und Alltagsbegriffe (`Herzinfarkt`) werden erkannt; bei jedem Treffer steht der Grund.
- **Hierarchie** von SOC bis LLT mit primärem und sekundären Pfaden.
- **SMQ** mit Unter-SMQ, weiter und enger Suche und CSV-Export.
- **Kodierung** einer CSV-Liste oder eingefügter Begriffe. Jede Zeile startet als offen. Nicht aktuelle LLT lassen sich nicht wählen. „Eindeutige annehmen“ gilt nur für Texte, die buchstabengenau mit genau einem aktuellen LLT übereinstimmen.
- **Mehrere Sprachen und Versionen**: Sprachen derselben Version werden über den Code verbunden.

![Kodierung mit Vorschlägen](docs/kodierung.png)

Hell oder dunkel richtet sich nach Windows:

![Hierarchie in dunkler Ansicht](docs/hierarchie-dunkel.png)

## Datenschutz

TermLotse sendet nichts. Eine Content Security Policy in der Datei sperrt Netzwerkzugriffe. Meldungen und Entscheidungen liegen nur im Arbeitsspeicher; vor dem Schließen exportieren. Der Export enthält Zeilennummer, die gewählte Kennung, Originaltext und Kodierung, aber keine weiteren Spalten.

Zellen, die mit `=`, `+`, `-` oder `@` beginnen, bekommen im Export ein Apostroph, damit Excel sie nicht als Formel ausführt.

## Grenzen

- Mit erfundenen Daten im MedDRA-Dateiformat getestet, noch nicht mit einem echten deutschen Release.
- Nicht validiert: kein GxP-System, keine Benutzerverwaltung, kein Audit-Trail. Vorschläge ersetzen keine Fachprüfung.
- Dateien werden als UTF-8 oder Windows-1252 gelesen. Andere alte Zeichensätze (etwa für Polnisch, Tschechisch, Ungarisch, Griechisch, Bulgarisch) würden falsche Buchstaben zeigen.
- Excel-Dateien vorher als CSV speichern.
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

TermLotse is a single HTML file for Windows: [download it](https://github.com/yasssssssserrr/term-lotse/releases/latest/download/TermLotse.html), open it in Chrome or Edge, choose the folder with your licensed MedDRA ASCII files, and search terms, browse the hierarchy and SMQs, or review the coding of a CSV listing. Switch the interface to English at the top right. It ships no MedDRA data and makes no network requests.
