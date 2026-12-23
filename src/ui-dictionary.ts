import { app } from "./app.ts";
import type { Release } from "./dictionary.ts";
import { fill, h } from "./dom.ts";
import { langName, num, plural, t } from "./i18n.ts";

export interface DictionaryActions {
  releases: Release[];
  message: string;
  isError: boolean;
  choose: (files: FileList) => void;
  demo: () => void;
  remove: (version: string) => void;
}

export function renderDictionary(root: HTMLElement, a: DictionaryActions): void {
  const input = h("input", { type: "file", id: "folder", class: "file-input", webkitdirectory: true, multiple: true });
  input.addEventListener("change", () => input.files?.length && a.choose(input.files));
  const versions = [...new Set(a.releases.map((r) => r.version))];
  const dict = app.dict;
  const terms = dict ? [...dict.terms.values()] : [];
  const count = (level: string) => num(terms.filter((x) => x.level === level).length);
  fill(root, h("div", { class: "page" },
    h("h2", {}, t("Wörterbuch laden", "Load a dictionary")),
    h("p", {}, t("Den Ordner mit den MedDRA-ASCII-Dateien wählen (llt.asc, mdhier.asc, smq_list.asc …). Ein übergeordneter Ordner mit mehreren Sprachen oder Versionen geht auch: gleiche Versionen werden über den Code zusammengeführt.", "Choose the folder with the MedDRA ASCII files (llt.asc, mdhier.asc, smq_list.asc …). A parent folder with several languages or versions works too: languages of the same version are joined by code.")),
    h("p", { class: "privacy" }, t("TermLotse enthält keine MedDRA-Daten; dafür ist ein eigenes MedDRA-Abonnement nötig. Der Browser spricht von „Hochladen“, die Dateien verlassen den Rechner aber nicht.", "TermLotse ships no MedDRA data; you need your own MedDRA subscription. Your browser may say “upload”, but the files never leave this computer.")),
    h("div", { class: "drop" }, input, h("label", { for: "folder", class: "button" }, t("MedDRA-Ordner wählen …", "Choose MedDRA folder …")), h("button", { type: "button", class: "secondary", onclick: a.demo }, t("Demo laden (erfundene Codes)", "Load demo (invented codes)"))),
    a.message && h("p", { class: a.isError ? "notice" : "status", role: a.isError ? "alert" : "status" }, a.message),
    versions.length > 0 && [h("h3", {}, t("Geladen", "Loaded")),
      h("div", { class: "table-scroll" }, h("table", {}, h("thead", {}, h("tr", {}, [t("Version", "Version"), t("Sprache", "Language"), t("Ordner", "Folder"), t("Zeichensatz", "Encoding"), ""].map((x) => h("th", { scope: "col" }, x)))),
        h("tbody", {}, versions.flatMap((v) => a.releases.filter((r) => r.version === v).map((r, i) =>
          h("tr", {}, h("td", {}, r.version), h("td", {}, langName(r.lang)), h("td", {}, r.folder), h("td", {}, r.encoding),
            h("td", {}, i === 0 && h("button", { type: "button", class: "secondary small-button", onclick: () => a.remove(v) }, t(`Version ${v} entfernen`, `Remove version ${v}`)))))))))],
    dict && [h("h3", {}, t(`Version ${dict.version} in Zahlen`, `Version ${dict.version} in numbers`)),
      h("dl", { class: "facts" }, ["SOC", "HLGT", "HLT", "PT", "LLT", "SMQ"].flatMap((l) => [h("dt", {}, l), h("dd", {}, count(l))])),
      dict.skippedLines > 0 && h("p", { class: "notice" }, plural(dict.skippedLines, ["Zeile hatte nicht das erwartete Format und fehlt.", "Zeilen hatten nicht das erwartete Format und fehlen."], ["line did not have the expected format and is missing.", "lines did not have the expected format and are missing."]))],
    h("h3", {}, t("Grenzen", "Limits")),
    h("ul", {}, [
      t("Vorschläge ersetzen keine Fachprüfung. Über jede Kodierung entscheidet ein Mensch.", "Suggestions do not replace expert review. A person decides on every code."),
      t("Nicht validiert (kein GxP-System, keine Benutzerverwaltung, kein Audit-Trail).", "Not validated (no GxP system, no user management, no audit trail)."),
      t("Unabhängiges Projekt, nicht verbunden mit ICH oder MSSO. MedDRA® ist eine eingetragene Marke der ICH.", "Independent project, not affiliated with ICH or the MSSO. MedDRA® is a registered trademark of ICH."),
    ].map((x) => h("li", {}, x)))));
}
