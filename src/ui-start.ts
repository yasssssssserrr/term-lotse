import { app, levelBadge, name, nav, type Tab } from "./app.ts";
import { LEVELS } from "./dictionary.ts";
import { isDemo } from "./demo.ts";
import { fill, h } from "./dom.ts";
import { langName, num, t } from "./i18n.ts";
import { icon, type Icon } from "./icons.ts";
import { history, savedTerms } from "./library.ts";
import { coding } from "./ui-import.ts";

const SHOWN = 6;

const card = (tab: Tab, symbol: Icon, title: string, text: string) =>
  h("button", { type: "button", class: "card", onclick: () => nav.open(tab) }, icon(symbol), h("strong", {}, title), h("span", { class: "muted" }, text));

/** One search from everyday word to code, as a picture; the grouping is the demo's own. */
function example(): HTMLElement {
  const line = (level: string, text: string) => h("li", {}, levelBadge({ level }), h("span", {}, text));
  return h("figure", { class: "example" }, h("figcaption", { class: "muted small" }, t("Beispiel aus der Demo", "Example from the demo")),
    h("p", { class: "search-field" }, icon("search"), t("Herzinfarkt", "heart attack")),
    h("ul", { class: "path" }, line("SOC", t("Herz und Kreislauf", "Heart and circulation")), line("HLGT", t("Herz", "Heart")), line("HLT", t("Durchblutung des Herzens", "Blood supply of the heart")), line("PT", t("Myokardinfarkt", "Myocardial infarction"))));
}

function welcome(root: HTMLElement): void {
  fill(root, h("div", { class: "page wide" }, h("section", { class: "hero split" }, h("div", {},
    h("h2", {}, t("Den richtigen MedDRA-Begriff finden, prüfen und kodieren", "Find, check and code the right MedDRA term")),
    h("p", {}, t("TermLotse liest Ihre eigenen MedDRA-Dateien und arbeitet vollständig auf diesem Rechner. Nichts wird gesendet.", "TermLotse reads your own MedDRA files and works entirely on this computer. Nothing is sent anywhere.")),
    h("p", { class: "row" }, h("button", { type: "button", onclick: () => nav.open("dictionary") }, t("MedDRA-Ordner laden", "Load MedDRA folder")), h("button", { type: "button", class: "secondary", onclick: () => nav.demo() }, t("Demo laden", "Load demo")))), example()),
    h("ul", { class: "features" }, ([
      ["search", t("Suchen", "Search"), t("Alltagswörter, Tippfehler, andere Sprachen, UND, ODER und NICHT", "Everyday words, typos, other languages, AND, OR and NOT")],
      ["tree", t("Einordnen", "Place"), t("Hierarchie von SOC bis LLT, alle Pfade und SMQ", "Hierarchy from SOC to LLT, all paths and SMQs")],
      ["list", t("Kodieren", "Code"), t("Excel- und CSV-Listen mit Vorschlägen, Entwürfe zum Weitermachen", "Excel and CSV listings with suggestions, drafts to continue later")],
      ["compare", t("Vergleichen", "Compare"), t("Was sich zwischen zwei Versionen ändert und welche Ihrer Codes es betrifft", "What changes between two versions and which of your codes it affects")],
    ] as [Icon, string, string][]).map(([symbol, title, text]) => h("li", {}, icon(symbol), h("strong", {}, title), h("span", { class: "muted" }, text))))));
}

export function renderStart(root: HTMLElement): void {
  const dict = app.dict;
  if (!dict) return welcome(root);
  const count = new Map<string, number>();
  for (const x of dict.terms.values()) count.set(x.level, (count.get(x.level) ?? 0) + 1);
  const session = coding.session;
  const open = session?.items.filter((i) => i.status === "pending").length ?? 0;
  const recent = history().slice(0, SHOWN);
  const saved = savedTerms().filter((s) => dict.terms.has(s.key)).slice(0, SHOWN);
  const show = (key: string) => {
    nav.open("browser");
    nav.reveal(key);
    nav.select(key);
  };
  const input = h("input", { type: "search", id: "start-q", autocomplete: "off", placeholder: t("Begriff, Alltagswort oder Code", "Term, everyday word or code") });
  const form = h("form", { class: "start-search", role: "search", onsubmit: (e) => { e.preventDefault(); if (input.value.trim()) nav.search(input.value); } },
    h("label", { for: "start-q", class: "sr" }, t("Begriff suchen", "Search a term")), h("div", { class: "search-field" }, icon("search"), input), h("button", {}, t("Suchen", "Search")));
  const socSize = (key: string) => (dict.children.get(key) ?? []).length;
  fill(root, h("div", { class: "page wide" },
    h("section", { class: "hero" },
      h("p", { class: "hero-line" }, t("Wörterbuch", "Dictionary"), " ", h("strong", {}, dict.version), ` · ${dict.langs.map(langName).join(", ")}`, isDemo(dict.version) && h("span", { class: "sev sev-warn" }, t("Demo: erfundene Codes, kein MedDRA", "Demo: invented codes, not MedDRA"))),
      h("h2", {}, t("Welchen Begriff suchen Sie?", "Which term are you looking for?")), form,
      h("dl", { class: "stats" }, LEVELS.map((l) => h("div", {}, h("dt", {}, l), h("dd", {}, num(count.get(l) ?? 0)))))),
    h("div", { class: "cards" },
      session ? card("coding", "list", t(`Weiter mit ${session.source}`, `Continue ${session.source}`), t(`${num(open)} von ${num(session.items.length)} Texten offen`, `${num(open)} of ${num(session.items.length)} texts pending`))
        : card("coding", "list", t("Liste kodieren", "Code a listing"), t("Excel, CSV, eingefügte Begriffe oder ein gespeicherter Entwurf", "Excel, CSV, pasted terms or a saved draft")),
      card("compare", "compare", t("Versionen vergleichen", "Compare versions"), app.versions.length > 1 ? t(`${num(app.versions.length)} Versionen geladen`, `${num(app.versions.length)} versions loaded`) : t("Dafür eine zweite Version laden", "Load a second version for this")),
      card("dictionary", "book", t("Wörterbuch verwalten", "Manage dictionary"), t("Versionen und Sprachen laden oder entfernen", "Load or remove versions and languages"))),
    h("div", { class: "columns" },
      h("section", {}, h("h3", {}, t("Organklassen", "Organ classes")),
        h("ul", { class: "tree" }, dict.socs.map((k) => h("li", {}, h("button", { type: "button", class: "hit", onclick: () => show(k) }, h("span", { class: "node-name" }, name(dict.terms.get(k)!)), h("span", { class: "count" }, `${num(socSize(k))} HLGT`)))))),
      h("section", {}, h("h3", {}, t("Zuletzt gesucht", "Recent searches")),
        recent.length ? h("ul", { class: "tree" }, recent.map((q) => h("li", {}, h("button", { type: "button", class: "hit", onclick: () => nav.search(q) }, h("span", { class: "node-name" }, q))))) : h("p", { class: "muted" }, t("Noch keine Suchen.", "No searches yet.")),
        h("h3", {}, t("Gemerkte Begriffe", "Saved terms")),
        saved.length ? h("ul", { class: "tree" }, saved.map((s) => h("li", {}, h("button", { type: "button", class: "hit", onclick: () => show(s.key) }, levelBadge(s), h("span", { class: "node-name" }, name(dict.terms.get(s.key)!)))))) : h("p", { class: "muted" }, t("In den Details eines Begriffs auf „Merken“ klicken.", "Press “Save” in the details of a term."))))));
}
