// State and small helpers shared by the panels.
import { keyOf, nameOf, primaryPath, ptOf, type Dictionary, type Term } from "./dictionary.ts";
import { h } from "./dom.ts";
import { num, t } from "./i18n.ts";
import { icon } from "./icons.ts";
import { isSaved, toggleSaved, toSaved } from "./library.ts";
import { toCsv } from "./listing.ts";
import type { Hit, Kind } from "./search.ts";

export const app: { dict?: Dictionary; lang: string; selected?: string; versions: string[] } = { lang: "de", versions: [] };

export type Tab = "start" | "browser" | "coding" | "compare" | "dictionary";

/** Set by main.ts, so the panels do not depend on each other. */
export const nav = {
  select: (_key: string): void => {}, // opens a term in the detail pane
  reveal: (_key: string): void => {}, // shows it in the hierarchy
  search: (_q: string): void => {},
  open: (_tab: Tab): void => {},
  savedChanged: (): void => {},
  historyChanged: (): void => {},
  refreshDetail: (): void => {}, // e.g. after the saved terms were cleared
  dictOf: (_version: string): Dictionary | undefined => undefined,
  useVersion: (_version: string): void => {},
  demo: (): void => {},
};

export const name = (term: Term, lang = app.lang) => nameOf(term, lang);

/** Name in the other loaded languages, e.g. below a German name the English one. */
export const otherNames = (term: Term) => Object.entries(term.names).filter(([l, n]) => l !== app.lang && n !== name(term));

export const levelBadge = (term: { level: string }) => h("span", { class: `level level-${term.level}` }, term.level);

export const inactiveBadge = (term: Term) =>
  !term.current && h("span", { class: "sev sev-warn" }, term.level === "SMQ" ? t("nicht aktiv", "inactive") : t("nicht aktuell", "non-current"));

export function socName(dict: Dictionary, term: Term): string {
  const pt = ptOf(term);
  const path = pt && primaryPath(dict, pt);
  const soc = path && dict.terms.get(keyOf("SOC", path.soc));
  return soc ? name(soc) : "";
}

export function starButton(dict: Dictionary, term: Term): HTMLElement {
  const label = h("span");
  const button = h("button", { type: "button", class: "secondary small-button star" }, icon("star"), label);
  const show = () => {
    const on = isSaved(term.key);
    button.setAttribute("aria-pressed", String(on));
    label.textContent = on ? t("Gemerkt", "Saved") : t("Merken", "Save");
  };
  button.addEventListener("click", () => {
    toggleSaved(toSaved(dict, term, name(term)));
    show();
    nav.savedChanged();
  });
  show();
  return button;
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

export const hitReason = (hit: Hit) => [kindLabel(hit.kind), hitDetail(hit)].filter(Boolean).join(" ");

/** What the kind of match alone does not say: the everyday word's target, the similarity, a match in another language. */
export function hitDetail(hit: Hit): string {
  const parts: string[] = [];
  if (hit.via) parts.push(`→ ${hit.via}`);
  if (hit.kind === "fuzzy") parts.push(`${Math.round(hit.score * 100)} %`);
  if (hit.name !== name(hit.term)) parts.push(`(${hit.lang}: ${hit.name})`);
  return parts.join(" ");
}

export function download(file: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  h("a", { href: url, download: file }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export const downloadCsv = (file: string, rows: (string | number)[][]) => download(file, toCsv(rows), "text/csv");

/** Previous and next buttons, or nothing for a single page. */
export function pagerButtons(page: number, pages: number, go: (to: number) => void): (HTMLElement | string)[] {
  if (pages <= 1) return [];
  const turn = (label: string, to: number) => h("button", { type: "button", class: "secondary small-button", disabled: to < 0 || to >= pages, onclick: () => go(to) }, label);
  return [turn(t("Zurück", "Previous"), page - 1), t(`Seite ${num(page + 1)} von ${num(pages)}`, `Page ${num(page + 1)} of ${num(pages)}`), turn(t("Weiter", "Next"), page + 1)];
}

export const emptyState = () =>
  h("div", { class: "empty-state" }, icon("book"), h("h2", {}, t("Noch kein Wörterbuch geladen", "No dictionary loaded yet")),
    h("p", { class: "muted" }, t("Den MedDRA-Ordner laden oder die Demo mit erfundenen Codes ansehen.", "Load your MedDRA folder, or look around with the demo and its invented codes.")),
    h("p", { class: "row" }, h("button", { type: "button", onclick: () => nav.open("dictionary") }, t("MedDRA-Ordner laden", "Load MedDRA folder")), h("button", { type: "button", class: "secondary", onclick: () => nav.demo() }, t("Demo laden", "Load demo"))));
