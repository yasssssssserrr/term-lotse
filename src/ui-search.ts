import { app, downloadCsv, emptyState, hitDetail, inactiveBadge, kindLabel, levelBadge, name, nav, otherNames, socName } from "./app.ts";
import { LEVELS, ptOf, type Level } from "./dictionary.ts";
import { fill, h } from "./dom.ts";
import { num, plural, t } from "./i18n.ts";
import { icon } from "./icons.ts";
import { history, remember } from "./library.ts";
import { KINDS, parseOperators, search, type Hit } from "./search.ts";

const PAGE = 30;
const TYPING_PAUSE_MS = 150;

const state = { q: "", levels: new Set<Level>(["PT", "LLT", "SMQ"]), soc: "", nonCurrent: false };
let place = -1; // position in the history while stepping through it

function hitButton(hit: Hit): HTMLElement {
  const soc = socName(app.dict!, hit.term);
  return h("li", {},
    h("button", { type: "button", class: "hit", "data-key": hit.term.key, "aria-pressed": String(app.selected === hit.term.key), onclick: () => nav.select(hit.term.key) },
      levelBadge(hit.term),
      h("span", { class: "hit-text" },
        h("span", { class: "hit-main" }, h("strong", {}, name(hit.term)), " ", inactiveBadge(hit.term), otherNames(hit.term).slice(0, 1).map(([l, n]) => h("span", { class: "hit-other", lang: l }, n))),
        h("span", { class: "hit-sub" }, [soc, hitDetail(hit)].filter(Boolean).join(" · "))),
      h("span", { class: "code" }, hit.term.code)));
}

function group(hits: Hit[]): HTMLElement {
  const list = h("ul", { class: "results" });
  const more = h("button", { type: "button", class: "secondary small-button" });
  let shown = 0;
  const showMore = () => {
    list.append(...hits.slice(shown, shown + PAGE).map(hitButton));
    shown = Math.min(shown + PAGE, hits.length);
    more.hidden = shown >= hits.length;
    more.textContent = t(`Weitere anzeigen (${num(hits.length - shown)})`, `Show more (${num(hits.length - shown)})`);
  };
  more.addEventListener("click", showMore);
  showMore();
  return h("section", { class: "group" }, h("h3", {}, `${kindLabel(hits[0]!.kind)} `, h("span", { class: "count" }, num(hits.length))), list, more);
}

const examples = (): [string, string][] => app.lang === "en"
  ? [["heart attack", t("Alltagswort", "everyday word")], ["hedache", t("Tippfehler", "typo")], ["pain NOT head", t("ohne ein Wort", "excluding a word")], ["cough OR fever", t("eines von beiden", "either one")]]
  : [["Herzinfarkt", t("Alltagswort", "everyday word")], ["uebelkeit", t("ohne Umlaut", "without umlaut")], ["Migrene", t("Tippfehler", "typo")], ["Schmerz NICHT Kopf", t("ohne ein Wort", "excluding a word")], ["Husten ODER Fieber", t("eines von beiden", "either one")]];

const intro = () => h("div", { class: "intro" }, h("h3", {}, t("So lässt sich suchen", "Ways to search")),
  h("ul", { class: "examples" }, examples().map(([q, what]) => h("li", {}, h("button", { type: "button", class: "secondary small-button", onclick: () => nav.search(q) }, q), h("span", { class: "muted" }, what)))),
  h("p", { class: "muted small" }, t("Auch Codes und jede geladene Sprache funktionieren. UND, ODER und NICHT groß schreiben; sie gelten für die gewählte Begriffssprache.", "Codes and every loaded language work too. Write AND, OR and NOT in capitals; they apply to the chosen term language.")));

export function focusSearch(): void {
  const input = document.getElementById("q") as HTMLInputElement | null;
  input?.focus();
  input?.select();
}

export function setQuery(root: HTMLElement, q: string): void {
  state.q = q;
  remember(q);
  place = history().indexOf(q.trim());
  renderSearch(root);
}

/** Steps through earlier searches; the list keeps its order while doing so. */
export function stepHistory(root: HTMLElement, by: 1 | -1): void {
  const list = history();
  const next = place + by;
  if (next < 0 || next >= list.length) return;
  place = next;
  state.q = list[next]!;
  renderSearch(root);
}

export function renderSearch(root: HTMLElement): void {
  const dict = app.dict;
  if (!dict) return void fill(root, emptyState());
  const out = h("div", { id: "results", class: "pane-body" });
  const count = h("span", { role: "status", id: "hit-count" });
  const save = h("button", { type: "button", class: "link small" }, t("Als CSV", "As CSV"));
  const older = h("button", { type: "button", class: "icon-button", title: t("Frühere Suche (Alt+↑)", "Earlier search (Alt+↑)"), "aria-label": t("Frühere Suche", "Earlier search") }, icon("up"));
  const newer = h("button", { type: "button", class: "icon-button", title: t("Spätere Suche (Alt+↓)", "Later search (Alt+↓)"), "aria-label": t("Spätere Suche", "Later search") }, icon("down"));
  let hits: Hit[] = [];
  let timer = 0;
  const update = () => {
    clearTimeout(timer);
    hits = search(dict, state.q, { ...state, operators: app.lang });
    const groups = KINDS.map((k) => hits.filter((x) => x.kind === k)).filter((g) => g.length);
    const short = state.q.trim().length < 2;
    fill(out, short ? intro() : groups.length ? groups.map(group) : h("p", { class: "muted pad" }, t("Keine Treffer. Ebenen und SOC-Filter prüfen.", "No results. Check the levels and SOC filter.")));
    count.textContent = short ? t("Mindestens zwei Zeichen eingeben", "Type at least two characters") : plural(hits.length, ["Treffer", "Treffer"], ["result", "results"]) + (parseOperators(state.q) ? t(" mit Verknüpfung", " with operators") : "");
    save.hidden = !hits.length;
    older.disabled = place + 1 >= history().length;
    newer.disabled = place <= 0;
  };
  const input = h("input", { type: "search", id: "q", value: state.q, autocomplete: "off", spellcheck: "false", placeholder: t("z. B. Kopfschmerz, Herzinfarkt, Code", "e.g. headache, heart attack, code") });
  input.addEventListener("input", () => {
    state.q = input.value;
    place = -1;
    clearTimeout(timer);
    timer = window.setTimeout(update, TYPING_PAUSE_MS);
  });
  input.addEventListener("change", () => {
    remember(input.value);
    place = history().indexOf(input.value.trim());
    older.disabled = place + 1 >= history().length;
  });
  // not on every change: leaving the field with a click must not rebuild the list being clicked
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    update();
    setTimeout(nav.historyChanged);
  });
  older.addEventListener("click", () => stepHistory(root, 1));
  newer.addEventListener("click", () => stepHistory(root, -1));
  save.addEventListener("click", () => {
    update(); // the list may still be a typing pause behind
    downloadCsv("TermLotse_Treffer.csv", [["query", "level", "code", "name", "current", "pt_code", "primary_soc", "match", "meddra_version"],
    ...hits.map((x) => [state.q, x.term.level, x.term.code, name(x.term), x.term.current ? "Y" : "N", ptOf(x.term) ?? "", socName(dict, x.term), x.kind, dict.version])]);
  });
  if (!dict.terms.has(`SOC:${state.soc}`)) state.soc = "";
  const soc = h("select", { id: "soc", "aria-label": t("Nur in SOC", "Only in SOC") }, h("option", { value: "" }, t("alle SOC", "all SOCs")),
    dict.socs.map((k) => h("option", { value: k.slice(4), selected: k.slice(4) === state.soc }, name(dict.terms.get(k)!))));
  soc.addEventListener("change", () => {
    state.soc = soc.value;
    update();
  });
  const check = (id: string, label: string, on: boolean, set: (v: boolean) => void) => {
    const box = h("input", { type: "checkbox", id, checked: on });
    box.addEventListener("change", () => {
      set(box.checked);
      update();
    });
    return h("label", {}, box, h("span", {}, label));
  };
  fill(root,
    h("div", { class: "pane-head search-head" },
      h("label", { for: "q", class: "sr" }, t("Begriff oder Code", "Term or code")),
      h("div", { class: "search-field" }, icon("search"), input, older, newer),
      h("div", { class: "search-filters" },
        h("fieldset", { class: "chips" }, h("legend", { class: "sr" }, t("Ebenen", "Levels")),
          LEVELS.map((l) => check(`level-${l}`, l, state.levels.has(l), (v) => (v ? state.levels.add(l) : state.levels.delete(l)))),
          check("non-current", t("auch nicht aktuelle", "include non-current"), state.nonCurrent, (v) => (state.nonCurrent = v))),
        soc),
      h("p", { class: "search-count" }, count, save)),
    out);
  update();
}
