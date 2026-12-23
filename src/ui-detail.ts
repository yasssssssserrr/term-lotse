import { app, downloadCsv, inactiveBadge, levelBadge, name, nav, otherNames, starButton } from "./app.ts";
import { distinctMembers, expandSmq, keyOf, ptOf, smqsFor, type Dictionary, type SmqMember, type Term } from "./dictionary.ts";
import { fill, h } from "./dom.ts";
import { langName, num, plural, t } from "./i18n.ts";
import { icon } from "./icons.ts";

const MAX_CHILDREN = 100;

const scopeLabel = (s: SmqMember["scope"]) => ({ broad: t("weit", "broad"), narrow: t("eng", "narrow"), child: t("Unter-SMQ", "child SMQ") })[s];

const link = (term: Term, ...extra: (string | Node | false)[]) =>
  h("button", { type: "button", class: "link", onclick: () => nav.select(term.key) }, levelBadge(term), " ", name(term), " ", inactiveBadge(term), ...extra);

function pathList(dict: Dictionary, pt: string): HTMLElement[] {
  const paths = [...(dict.paths.get(pt) ?? [])].sort((a, b) => Number(b.primary) - Number(a.primary));
  return paths.map((p) =>
    h("div", { class: "path-box" },
      h("p", { class: "small muted" }, p.primary ? t("Primärer Pfad", "Primary path") : t("Sekundärer Pfad", "Secondary path")),
      h("ul", { class: "path" }, [`SOC:${p.soc}`, `HLGT:${p.hlgt}`, `HLT:${p.hlt}`].map((k) => h("li", {}, link(dict.terms.get(k)!), h("span", { class: "code" }, k.split(":")[1]!))))));
}

/** One line per path with codes and names, SOC first. */
function pathRows(dict: Dictionary, term: Term, pt: string): string[][] {
  const pair = (key: string) => [key.split(":")[1]!, name(dict.terms.get(key)!)];
  const own = term.level === "LLT" ? pair(term.key) : ["", ""];
  return [["soc_code", "soc_name", "hlgt_code", "hlgt_name", "hlt_code", "hlt_name", "pt_code", "pt_name", "llt_code", "llt_name", "primary", "meddra_version"],
    ...(dict.paths.get(pt) ?? []).map((p) => [...pair(keyOf("SOC", p.soc)), ...pair(keyOf("HLGT", p.hlgt)), ...pair(keyOf("HLT", p.hlt)), ...pair(keyOf("PT", pt)), ...own, p.primary ? "Y" : "N", dict.version])];
}

function limitedList(items: HTMLElement[]): HTMLElement {
  const list = h("ul", { class: "plain" }, items.slice(0, MAX_CHILDREN));
  if (items.length <= MAX_CHILDREN) return list;
  const more = h("button", { type: "button", class: "secondary small-button" }, t(`Alle ${num(items.length)} anzeigen`, `Show all ${num(items.length)}`));
  more.addEventListener("click", () => {
    fill(list, items);
    more.remove();
  });
  return h("div", {}, list, more);
}

function smqSection(dict: Dictionary, term: Term): HTMLElement {
  const smq = dict.smqs.get(term.code)!;
  const list = h("div");
  const scope = h("select", { id: "smq-scope" }, h("option", { value: "broad" }, t("Weite Suche (eng + weit)", "Broad search (narrow + broad)")), h("option", { value: "narrow" }, t("Enge Suche (nur eng)", "Narrow search (narrow only)")));
  const inactive = h("input", { type: "checkbox" });
  const members = () => expandSmq(dict, term.code, inactive.checked).filter((x) => dict.terms.has(x.member.key) && (scope.value === "broad" || x.member.scope === "narrow"));
  const show = () => {
    const rows = distinctMembers(members());
    fill(list, h("p", { class: "small muted" }, plural(rows.length, ["Begriff, Unter-SMQ eingeschlossen", "Begriffe, Unter-SMQ eingeschlossen"], ["term, child SMQs included", "terms, child SMQs included"])),
      limitedList(rows.map((member) => h("li", {}, link(dict.terms.get(member.key)!), h("span", { class: "muted small" }, ` ${scopeLabel(member.scope)}${member.active ? "" : t(", nicht aktiv", ", inactive")}`)))));
  };
  scope.addEventListener("change", show);
  inactive.addEventListener("change", show);
  show();
  const save = () =>
    downloadCsv(`SMQ_${term.code}_${scope.value}.csv`, [
      ["smq_code", "smq_name", "via_smq_code", "level", "term_code", "term_name", "scope", "category", "weight", "status", "meddra_version"],
      ...members().map(({ via, member }) => {
        const m = dict.terms.get(member.key)!;
        return [term.code, name(term), via, m.level, m.code, name(m), member.scope, member.category, member.weight, member.active ? "active" : "inactive", dict.version];
      }),
    ]);
  const text = (label: string, value: string) => value && [h("h4", {}, label), h("p", {}, value)];
  return h("div", {}, text(t("Beschreibung", "Description"), smq.description), text(t("Quelle", "Source"), smq.source), text(t("Hinweis", "Note"), smq.note),
    smq.algorithm && smq.algorithm !== "N" && text(t("Algorithmus", "Algorithm"), smq.algorithm),
    h("h4", {}, t("Enthaltene Begriffe", "Included terms")),
    h("p", { class: "row" }, h("label", { for: "smq-scope" }, t("Umfang", "Scope")), scope, h("label", { class: "radio" }, inactive, t("auch nicht aktive", "include inactive")), h("button", { type: "button", class: "secondary", onclick: save }, t("Als CSV speichern", "Save as CSV"))), list);
}

export function renderDetail(root: HTMLElement): void {
  const dict = app.dict;
  const term = app.selected ? dict?.terms.get(app.selected) : undefined;
  if (!dict || !term) return void fill(root, h("div", { class: "empty-state" }, icon("tree"), h("p", { class: "muted" }, t("Einen Begriff auswählen, um Pfade, Unterbegriffe und SMQ zu sehen.", "Select a term to see its paths, children and SMQs."))));
  const copy = (text: string, label: string) => {
    const b = h("button", { type: "button", class: "secondary small-button" }, label);
    b.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(text);
        b.textContent = t("Kopiert", "Copied");
      } catch {
        b.textContent = t("Kopieren nicht erlaubt", "Copy not allowed");
      }
      setTimeout(() => (b.textContent = label), 1500);
    });
    return b;
  };
  const kids = term.level === "SMQ" ? [] : (dict.children.get(term.key) ?? []);
  const pt = ptOf(term);
  const parents = pt && term.level === "PT" ? [] : (dict.parents.get(term.key) ?? []);
  const smqs = smqsFor(dict, term);
  fill(root,
    h("p", { class: "row detail-id" }, levelBadge(term), h("span", { class: "code" }, term.code), inactiveBadge(term), h("span", { class: "muted small" }, `Version ${dict.version}`)),
    h("h2", { id: "detail-title", tabindex: "-1" }, name(term)),
    otherNames(term).map(([l, n]) => h("p", { class: "muted", lang: l }, `${langName(l)}: ${n}`)),
    h("p", { class: "row" }, copy(term.code, t("Code kopieren", "Copy code")), copy(name(term), t("Begriff kopieren", "Copy term")), starButton(dict, term),
      h("button", { type: "button", class: "secondary small-button", onclick: () => nav.reveal(term.key) }, icon("tree"), t("In Hierarchie zeigen", "Show in hierarchy")),
      pt && dict.paths.has(pt) && h("button", { type: "button", class: "secondary small-button", onclick: () => downloadCsv(`${term.level}_${term.code}.csv`, pathRows(dict, term, pt)) }, t("Pfade als CSV", "Paths as CSV"))),
    parents.length > 0 && [h("h3", {}, t("Übergeordnet", "Parent")), h("ul", { class: "plain" }, parents.map((k) => h("li", {}, link(dict.terms.get(k)!))))],
    pt && [h("h3", {}, t("Hierarchie", "Hierarchy")), pathList(dict, pt)],
    term.level === "SMQ" && smqSection(dict, term),
    smqs.length > 0 && term.level !== "SMQ" && [h("h3", {}, t("In SMQ enthalten", "Member of SMQs")),
      h("ul", { class: "plain" }, smqs.map(({ smq, member, inherited }) => h("li", {}, link(dict.terms.get(`SMQ:${smq}`)!),
        h("span", { class: "muted small" }, ` ${scopeLabel(member.scope)}${member.active ? "" : t(", nicht aktiv", ", inactive")}${inherited ? t(", über den PT", ", via its PT") : ""}`))))],
    kids.length > 0 && [h("h3", {}, t("Unterbegriffe", "Children"), h("span", { class: "muted" }, ` ${num(kids.length)}`)), limitedList(kids.map((k) => h("li", {}, link(dict.terms.get(k)!))))]);
}
