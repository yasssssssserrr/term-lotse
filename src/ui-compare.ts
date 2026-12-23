import { app, downloadCsv, levelBadge, nav, pagerButtons } from "./app.ts";
import { CHANGE_KINDS, compareVersions, relatedKeys, type Change, type ChangeKind, type Comparison } from "./compare.ts";
import { keyOf, type Dictionary } from "./dictionary.ts";
import { fill, h } from "./dom.ts";
import { langName, num, t } from "./i18n.ts";
import { icon } from "./icons.ts";
import { savedTerms } from "./library.ts";
import { chosenCodes } from "./ui-coding.ts";

const PAGE = 50;
const state: { old: string; next: string; kind: ChangeKind | ""; mine: boolean; page: number } = { old: "", next: "", kind: "", mine: false, page: 0 };
let cache: { old: Dictionary; next: Dictionary; lang: string; result: Comparison } | undefined;

const kindName = (k: ChangeKind) => ({
  added: t("Neu", "Added"), removed: t("Entfallen", "Removed"), renamed: t("Umbenannt", "Renamed"),
  noncurrent: t("Nicht mehr aktuell", "No longer current"), current: t("Wieder aktuell", "Current again"),
  moved: t("Anderer PT", "Different PT"), demoted: t("PT wurde LLT", "PT became LLT"), promoted: t("LLT wurde PT", "LLT became PT"),
  primary: t("Andere primäre SOC", "Different primary SOC"), paths: t("Andere Pfade", "Different paths"), smq: t("SMQ-Zuordnung", "SMQ membership"),
})[k];

function result(old: Dictionary, next: Dictionary): Comparison {
  if (cache?.old !== old || cache.next !== next || cache.lang !== app.lang) cache = { old, next, lang: app.lang, result: compareVersions(old, next, app.lang) };
  return cache.result;
}

/** Tells for a change which of the user's codes and saved terms it touches; undefined if none. */
function ownUse(old: Dictionary, next: Dictionary): { of: (c: Change) => string[] | undefined; unchecked?: string } {
  const use = new Map<string, Set<string>>(); // by key of the changed term
  const groups = new Map<string, string>(); // saved terms, for changes below them
  const note = (dict: Dictionary, key: string, text: string) => {
    if (dict.terms.has(key)) for (const k of relatedKeys(dict, key)) use.set(k, (use.get(k) ?? new Set()).add(text));
  };
  for (const s of savedTerms()) {
    const text = t(`gemerkt: ${s.name}`, `saved: ${s.name}`);
    note(old, s.key, text);
    note(next, s.key, text);
    groups.set(s.key, text);
  }
  const chosen = chosenCodes();
  const dict = chosen && [old, next].find((d) => d.version === chosen.version);
  if (chosen && dict) for (const [code, texts] of chosen.codes) for (const text of texts) note(dict, keyOf("LLT", code), t(`kodiert: ${text}`, `coded: ${text}`));
  return {
    of: (c) => {
      const all = new Set([...(use.get(c.key) ?? []), ...c.groups.flatMap((k) => groups.get(k) ?? [])]);
      return all.size ? [...all] : undefined;
    },
    unchecked: chosen?.codes.size && !dict ? chosen.version : undefined,
  };
}

const shown = (c: Change, value: string) =>
  c.kind === "current" || c.kind === "noncurrent" ? (value === "Y" ? t("aktuell", "current") : t("nicht aktuell", "non-current")) : value || h("span", { class: "muted" }, "–");

function changeRow(c: Change, use: string[] | undefined): HTMLElement {
  const target = [state.next, state.old].find((v) => nav.dictOf(v)?.terms.has(c.key));
  const openTerm = () => {
    if (!target) return;
    if (app.dict?.version !== target) nav.useVersion(target);
    nav.open("browser");
    nav.reveal(c.key);
    nav.select(c.key);
  };
  return h("tr", {}, h("td", {}, h("span", { class: `change change-${c.kind}` }, kindName(c.kind))),
    h("td", {}, h("button", { type: "button", class: "link", onclick: openTerm }, levelBadge(c), " ", c.name), h("span", { class: "code block" }, c.code)),
    h("td", {}, shown(c, c.before)), h("td", {}, shown(c, c.after)),
    h("td", { class: "small" }, use ? use.slice(0, 3).join("; ") + (use.length > 3 ? ` +${num(use.length - 3)}` : "") : ""));
}

export function renderCompare(root: HTMLElement): void {
  const versions = app.versions;
  if (versions.length < 2) {
    return void fill(root, h("div", { class: "empty-state" }, icon("compare"), h("h2", {}, t("Zwei Versionen vergleichen", "Compare two versions")),
      h("p", { class: "muted" }, t("Zeigt neue, umbenannte, verschobene und nicht mehr aktuelle Begriffe und was davon Ihre Kodierungen betrifft. Dafür müssen zwei Versionen geladen sein.", "Shows added, renamed, moved and no longer current terms, and which of them affect your codes. Two versions have to be loaded for this.")),
      h("p", { class: "row" }, h("button", { type: "button", onclick: () => nav.open("dictionary") }, t("Weitere Version laden", "Load another version")), h("button", { type: "button", class: "secondary", onclick: () => nav.demo() }, t("Demo laden", "Load demo")))));
  }
  if (!versions.includes(state.next)) state.next = versions[0]!;
  if (!versions.includes(state.old) || state.old === state.next) state.old = versions.find((v) => v !== state.next)!;
  const [old, next] = [nav.dictOf(state.old)!, nav.dictOf(state.next)!];
  const { changes, sharedLangs, smqCompared } = result(old, next);
  const use = ownUse(old, next);
  const mine = changes.filter((c) => use.of(c));
  const base = state.mine ? mine : changes;
  if (state.kind && !base.some((c) => c.kind === state.kind)) state.kind = "";
  const rows = state.kind ? base.filter((c) => c.kind === state.kind) : base;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  state.page = Math.min(state.page, pages - 1);
  const again = (change: Partial<typeof state>, focus?: string) => {
    Object.assign(state, { page: 0 }, change);
    renderCompare(root);
    if (focus) document.getElementById(focus)?.focus();
  };
  const choose = (id: "old" | "next", label: string) => {
    const select = h("select", { id: `compare-${id}` }, versions.map((v) => h("option", { value: v, selected: v === state[id] }, v)));
    select.addEventListener("change", () => {
      const other = id === "old" ? "next" : "old";
      again({ [id]: select.value, ...(select.value === state[other] && { [other]: state[id] }) }, `compare-${id}`); // same version twice: swap them
    });
    return h("p", {}, h("label", { for: `compare-${id}` }, label), select);
  };
  const only = h("input", { type: "checkbox", id: "compare-mine", checked: state.mine });
  only.addEventListener("change", () => again({ mine: only.checked }, "compare-mine"));
  const chip = (kind: ChangeKind | "", label: string, n: number) =>
    h("button", { type: "button", class: "chip", id: `kind-${kind || "all"}`, "aria-pressed": String(state.kind === kind), onclick: () => again({ kind }, `kind-${kind || "all"}`) }, label, " ", h("span", { class: "count" }, num(n)));
  const save = () => downloadCsv(`Vergleich_${state.old}_${state.next}.csv`, [["change", "level", "code", "name", "before", "after", "affects", "old_version", "new_version"],
    ...rows.map((c) => [c.kind, c.level, c.code, c.name, c.before, c.after, (use.of(c) ?? []).join("; "), state.old, state.next])]);
  fill(root, h("div", { class: "page wide" },
    h("div", { class: "page-head" }, h("div", {}, h("h2", {}, t("Versionsvergleich", "Version comparison")), h("p", { class: "muted" }, t("Nur ein Bericht: Codes werden nie automatisch übertragen.", "A report only: codes are never carried over automatically."))),
      h("div", { class: "filters" }, choose("old", t("Von Version", "From version")), choose("next", t("Zu Version", "To version")))),
    !sharedLangs.length && h("p", { class: "notice" }, t("Beide Versionen haben keine gemeinsame Sprache. Umbenennungen fehlen deshalb in der Liste.", "The versions share no language, so renamed terms are missing from the list.")),
    sharedLangs.length > 0 && sharedLangs.length < Math.max(old.langs.length, next.langs.length) && h("p", { class: "notice" }, t(`Namen verglichen in: ${sharedLangs.map(langName).join(", ")}.`, `Names compared in: ${sharedLangs.map(langName).join(", ")}.`)),
    use.unchecked && h("p", { class: "notice" }, t(`Ihre offene Kodierliste gehört zu Version ${use.unchecked} und wurde hier nicht geprüft.`, `Your open coding list belongs to version ${use.unchecked} and was not checked here.`)),
    !smqCompared && h("p", { class: "notice" }, t("Mindestens eine Version hat keine SMQ-Dateien. SMQ-Änderungen fehlen.", "At least one version has no SMQ files. SMQ changes are missing.")),
    h("div", { class: "toolbar" },
      h("div", { class: "row", role: "group", "aria-label": t("Art der Änderung", "Kind of change") }, chip("", t("alle", "all"), base.length), CHANGE_KINDS.map((k) => ({ k, n: base.filter((c) => c.kind === k).length })).filter((x) => x.n).map(({ k, n }) => chip(k, kindName(k), n))),
      h("div", { class: "row" }, h("label", { class: "radio" }, only, t(`nur was meine Kodierungen und gemerkten Begriffe betrifft (${num(mine.length)})`, `only what affects my codes and saved terms (${num(mine.length)})`)),
        h("button", { type: "button", class: "secondary", disabled: !rows.length, onclick: save }, t("Als CSV speichern", "Save as CSV")))),
    rows.length ? h("div", { class: "table-scroll" }, h("table", { id: "compare" }, h("thead", {}, h("tr", {}, [t("Änderung", "Change"), t("Begriff", "Term"), state.old, state.next, t("Betrifft", "Affects")].map((x) => h("th", { scope: "col" }, x)))),
      h("tbody", {}, rows.slice(state.page * PAGE, (state.page + 1) * PAGE).map((c) => changeRow(c, use.of(c))))))
      : h("p", { class: "status" }, state.mine ? t("Keine Änderung betrifft Ihre Kodierungen oder gemerkten Begriffe.", "No change affects your codes or saved terms.") : t("Keine Unterschiede gefunden.", "No differences found.")),
    h("p", { class: "row" }, pagerButtons(state.page, pages, (page) => again({ page })))));
}
