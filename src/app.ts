// State and small helpers shared by the panels.
import { nameOf, primaryPath, ptOf, type Dictionary, type Term } from "./dictionary.ts";
import { h } from "./dom.ts";
import { t } from "./i18n.ts";
import { toCsv } from "./listing.ts";
import type { Hit, Kind } from "./search.ts";

export const app: { dict?: Dictionary; lang: string; selected?: string } = { lang: "de" };

/** Set by main.ts; opens a term in the detail pane. */
export const nav: { select: (key: string) => void } = { select: () => {} };

export const name = (term: Term, lang = app.lang) => nameOf(term, lang);

/** Name in the other loaded languages, e.g. below a German name the English one. */
export const otherNames = (term: Term) => Object.entries(term.names).filter(([l, n]) => l !== app.lang && n !== name(term));

export const levelBadge = (term: Term) => h("span", { class: `level level-${term.level}` }, term.level);

export const inactiveBadge = (term: Term) =>
  !term.current && h("span", { class: "sev sev-warn" }, term.level === "SMQ" ? t("nicht aktiv", "inactive") : t("nicht aktuell", "non-current"));

export function socName(dict: Dictionary, term: Term): string {
  const pt = ptOf(term);
  const path = pt && primaryPath(dict, pt);
  const soc = path && dict.terms.get(`SOC:${path.soc}`);
  return soc ? name(soc) : "";
}

export const kindLabel = (kind: Kind | "manual"): string =>
  ({
    code: t("Code", "Code"),
    exact: t("Genau gleich", "Exact match"),
    variant: t("Andere Wortstellung oder Endung", "Word order or ending"),
    synonym: t("Über Alltagsbegriff", "Via everyday word"),
    contains: t("Enthält den Suchtext", "Contains the query"),
    partial: t("Einzelne Wörter gemeinsam", "Shares some words"),
    fuzzy: t("Ähnliche Schreibweise", "Similar spelling"),
    manual: t("Selbst gewählt", "Chosen manually"),
  })[kind];

export function hitReason(hit: Hit): string {
  const parts = [kindLabel(hit.kind)];
  if (hit.via) parts.push(`→ ${hit.via}`);
  if (hit.kind === "fuzzy") parts.push(`${Math.round(hit.score * 100)} %`);
  if (hit.name !== name(hit.term)) parts.push(`(${hit.lang}: ${hit.name})`);
  return parts.join(" ");
}

export function downloadCsv(file: string, rows: (string | number)[][]): void {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  h("a", { href: url, download: file }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const emptyState = () =>
  h("p", { class: "status" }, t("Noch kein Wörterbuch geladen. Bitte unter „Wörterbuch“ den MedDRA-Ordner wählen oder die Demo laden.", "No dictionary loaded yet. Choose your MedDRA folder under “Dictionary” or load the demo."));
