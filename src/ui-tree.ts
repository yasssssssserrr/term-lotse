// Left pane: SOC tree, SMQ tree, saved terms and search history.
import { app, downloadCsv, emptyState, inactiveBadge, levelBadge, name, nav } from "./app.ts";
import { keyOf, primaryPath, ptOf, type Term } from "./dictionary.ts";
import { fill, h } from "./dom.ts";
import { num, plural, t } from "./i18n.ts";
import { clearHistory, clearSaved, history, importSaved, savedRows, savedTerms } from "./library.ts";
import { decode } from "./text.ts";

type View = "soc" | "smq" | "saved" | "history";
let view: View = "soc";
let message = "";
const open = new Set<string>();

function node(key: string, ancestors: string[]): HTMLElement {
  const dict = app.dict!;
  const term = dict.terms.get(key)!;
  const kids = (dict.children.get(key) ?? []).filter((k) => !ancestors.includes(k) && k !== key);
  const id = [...ancestors, key].join(">");
  const label = name(term);
  const list = h("ul", { hidden: true });
  const toggle = h("button", { type: "button", class: "toggle", "aria-label": t(`${label}: Unterebene`, `${label}: children`) });
  const set = (on: boolean) => {
    if (on && !list.childElementCount) fill(list, kids.map((k) => node(k, [...ancestors, key])));
    list.hidden = !on;
    toggle.setAttribute("aria-expanded", String(on));
    if (on) open.add(id);
    else open.delete(id);
  };
  toggle.addEventListener("click", () => set(list.hidden !== false));
  if (kids.length) set(open.has(id));
  return h("li", {},
    h("div", { class: "node" }, kids.length ? toggle : h("span", { class: "toggle-space" }),
      h("button", { type: "button", class: "hit", "data-key": key, "data-path": id, "aria-pressed": String(app.selected === key), onclick: () => nav.select(key) },
        levelBadge(term), h("span", { class: "node-name" }, label, " ", inactiveBadge(term)), kids.length > 0 && h("span", { class: "count" }, num(kids.length)))),
    list);
}

function smqRoots(): string[] {
  const dict = app.dict!;
  // SMQs without a parent SMQ are the roots; if all are in a cycle, show all
  const smqs = [...dict.smqs.keys()].map((c) => keyOf("SMQ", c));
  const top = smqs.filter((k) => !dict.parents.has(k));
  return (top.length ? top : smqs).sort((a, b) => name(dict.terms.get(a)!).localeCompare(name(dict.terms.get(b)!)));
}

/** From the root of its tree down to the term. */
function routeTo(term: Term): string[] {
  const dict = app.dict!;
  const pt = ptOf(term);
  const p = pt ? primaryPath(dict, pt) : undefined;
  if (pt && p) return [keyOf("SOC", p.soc), keyOf("HLGT", p.hlgt), keyOf("HLT", p.hlt), keyOf("PT", pt), ...(term.level === "LLT" ? [term.key] : [])];
  const route = [term.key];
  for (let up = dict.parents.get(term.key)?.[0]; up && !route.includes(up); up = dict.parents.get(up)?.[0]) route.unshift(up);
  return route;
}

export function revealInTree(root: HTMLElement, key: string): void {
  const term = app.dict?.terms.get(key);
  if (!term) return;
  view = term.level === "SMQ" ? "smq" : "soc";
  const route = routeTo(term);
  route.slice(0, -1).forEach((_, i) => open.add(route.slice(0, i + 1).join(">")));
  renderTree(root);
  const target = root.querySelector<HTMLElement>(`[data-path="${route.join(">")}"]`);
  target?.scrollIntoView({ block: "center" });
  target?.focus({ preventScroll: true });
}

function savedView(root: HTMLElement): HTMLElement {
  const dict = app.dict!;
  const list = savedTerms();
  const input = h("input", { type: "file", id: "saved-file", class: "file-input", accept: ".csv" });
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const { added, unknown } = importSaved(dict, decode(new Uint8Array(await file.arrayBuffer())).text, name);
      message = plural(added, ["Begriff ergänzt.", "Begriffe ergänzt."], ["term added.", "terms added."]) + (unknown ? t(` In Version ${dict.version} unbekannt: ${num(unknown)}.`, ` Unknown in version ${dict.version}: ${num(unknown)}.`) : "");
    } catch (e) {
      message = e instanceof Error && e.message === "storage" ? t("Der Speicher des Browsers ist voll. Nichts wurde ergänzt.", "The browser storage is full. Nothing was added.") : t("Das ist keine exportierte Merkliste (Spalten level und code fehlen).", "This is not an exported list of saved terms (columns level and code are missing).");
    }
    renderTree(root);
    nav.refreshDetail();
  });
  const clear = () => {
    if (!confirm(t(`Alle gemerkten Begriffe löschen (${num(list.length)})?`, `Delete all saved terms (${num(list.length)})?`))) return;
    clearSaved();
    renderTree(root);
    nav.refreshDetail();
  };
  return h("div", {},
    message && h("p", { class: "status small", role: "status" }, message),
    list.length ? h("ul", { class: "tree" }, list.map((s) => {
      const known = dict.terms.has(s.key);
      return h("li", {}, h("button", { type: "button", class: "hit", disabled: !known, "data-key": s.key, "aria-pressed": String(app.selected === s.key), onclick: () => nav.select(s.key) },
        levelBadge(s), h("span", { class: "node-name" }, known ? name(dict.terms.get(s.key)!) : s.name, !known && h("span", { class: "sev sev-warn" }, t(`nicht in ${dict.version}`, `not in ${dict.version}`)))));
    })) : h("p", { class: "muted pad" }, t("Noch nichts gemerkt. In den Details eines Begriffs auf „Merken“ klicken.", "Nothing saved yet. Press “Save” in the details of a term.")),
    h("div", { class: "row pad" }, h("button", { type: "button", class: "secondary small-button", disabled: !list.length, onclick: () => downloadCsv("TermLotse_Merkliste.csv", savedRows()) }, t("Exportieren", "Export")),
      h("span", {}, input, h("label", { for: "saved-file", class: "button secondary small-button" }, t("Importieren", "Import"))),
      h("button", { type: "button", class: "secondary small-button", disabled: !list.length, onclick: clear }, t("Leeren", "Clear"))));
}

function historyView(root: HTMLElement): HTMLElement {
  const list = history();
  return h("div", {},
    list.length ? h("ul", { class: "tree" }, list.map((q) => h("li", {}, h("button", { type: "button", class: "hit", onclick: () => nav.search(q) }, h("span", { class: "node-name" }, q)))))
      : h("p", { class: "muted pad" }, t("Noch keine Suchen.", "No searches yet.")),
    list.length > 0 && h("p", { class: "row pad" }, h("button", { type: "button", class: "secondary small-button", onclick: () => { clearHistory(); renderTree(root); } }, t("Verlauf löschen", "Clear history"))));
}

/** Shows a changed list if it is the open one; a rebuilt tree would swallow a click that is under way. */
export function refreshTree(root: HTMLElement, changed: "saved" | "history"): void {
  if (app.dict && view === changed) renderTree(root);
}

export function renderTree(root: HTMLElement): void {
  const dict = app.dict;
  if (!dict) return void fill(root, emptyState());
  const radio = (v: View, label: string, full: string) => {
    const input = h("input", { type: "radio", name: "tree", id: `tree-${v}`, checked: view === v, "aria-label": full });
    input.addEventListener("change", () => {
      view = v;
      message = "";
      renderTree(root);
      document.getElementById(`tree-${v}`)?.focus();
    });
    return h("label", { title: full }, input, h("span", {}, label));
  };
  const roots = view === "soc" ? dict.socs : view === "smq" ? smqRoots() : [];
  const scroll = root.querySelector(".pane-body")?.scrollTop ?? 0;
  const body = h("div", { class: "pane-body" },
    view === "saved" ? savedView(root) : view === "history" ? historyView(root)
      : roots.length ? h("ul", { class: "tree" }, roots.map((k) => node(k, [])))
        : h("p", { class: "muted pad" }, t("Dieses Wörterbuch enthält keine SMQ-Dateien.", "This dictionary has no SMQ files.")));
  fill(root,
    h("div", { class: "pane-head" }, h("fieldset", { class: "segments" }, h("legend", { class: "sr" }, t("Ansicht", "View")),
      radio("soc", "SOC", t("Organklassen (SOC)", "Organ classes (SOC)")), radio("smq", "SMQ", t("Suchabfragen (SMQ)", "Queries (SMQ)")),
      radio("saved", t("Gemerkt", "Saved"), t("Gemerkte Begriffe", "Saved terms")), radio("history", t("Verlauf", "History"), t("Suchverlauf", "Search history")))),
    body);
  body.scrollTop = scroll;
}
