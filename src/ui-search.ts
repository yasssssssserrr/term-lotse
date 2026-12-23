import { app, emptyState, hitReason, inactiveBadge, kindLabel, levelBadge, name, nav, otherNames, socName } from "./app.ts";
import { LEVELS, type Level } from "./dictionary.ts";
import { fill, h } from "./dom.ts";
import { num, t } from "./i18n.ts";
import { KINDS, search, type Hit } from "./search.ts";

const PAGE = 30;
const TYPING_PAUSE_MS = 150;

const state = { q: "", levels: new Set<Level>(["PT", "LLT", "SMQ"]), soc: "", nonCurrent: false };

function hitButton(hit: Hit): HTMLElement {
  const soc = socName(app.dict!, hit.term);
  return h("li", {},
    h("button", { type: "button", class: "hit", "data-key": hit.term.key, "aria-pressed": String(app.selected === hit.term.key), onclick: () => nav.select(hit.term.key) },
      h("span", { class: "hit-main" }, levelBadge(hit.term), " ", h("strong", {}, name(hit.term)), " ", inactiveBadge(hit.term), h("span", { class: "code" }, hit.term.code)),
      otherNames(hit.term).map(([l, n]) => h("span", { class: "hit-sub", lang: l }, n)),
      h("span", { class: "hit-sub" }, hitReason(hit), soc && ` · ${soc}`),
    ),
  );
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
  return h("section", { class: "group" }, h("h3", {}, `${kindLabel(hits[0]!.kind)} `, h("span", { class: "muted" }, num(hits.length))), list, more);
}

export function renderSearch(root: HTMLElement): void {
  const dict = app.dict;
  if (!dict) return void fill(root, emptyState());
  const out = h("div", { id: "results" });
  const count = h("p", { class: "muted small", role: "status", id: "hit-count" });
  const update = () => {
    const hits = search(dict, state.q, state);
    const groups = KINDS.map((k) => hits.filter((x) => x.kind === k)).filter((g) => g.length);
    fill(out, groups.map(group));
    count.textContent = state.q.trim().length < 2 ? t("Mindestens zwei Zeichen eingeben.", "Type at least two characters.") : hits.length ? t(`${num(hits.length)} Treffer`, `${num(hits.length)} results`) : t("Keine Treffer. Ebenen und SOC-Filter prüfen.", "No results. Check the levels and SOC filter.");
  };
  let timer = 0;
  const input = h("input", { type: "search", id: "q", value: state.q, autocomplete: "off", spellcheck: "false", placeholder: t("z. B. Kopfschmerz, Herzinfarkt, Code", "e.g. headache, heart attack, code") });
  input.addEventListener("input", () => {
    state.q = input.value;
    clearTimeout(timer);
    timer = window.setTimeout(update, TYPING_PAUSE_MS);
  });
  if (!dict.terms.has(`SOC:${state.soc}`)) state.soc = "";
  const soc = h("select", { id: "soc" }, h("option", { value: "" }, t("alle SOC", "all SOCs")),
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
    return h("label", { class: "radio" }, box, label);
  };
  fill(root,
    h("label", { for: "q" }, t("Begriff oder Code", "Term or code")), input,
    h("fieldset", { class: "systems" }, h("legend", {}, t("Ebenen", "Levels")),
      LEVELS.map((l) => check(`level-${l}`, l, state.levels.has(l), (v) => (v ? state.levels.add(l) : state.levels.delete(l)))),
      check("non-current", t("auch nicht aktuelle", "include non-current"), state.nonCurrent, (v) => (state.nonCurrent = v))),
    h("p", { class: "soc-filter" }, h("label", { for: "soc" }, t("Nur in SOC", "Only in SOC")), soc),
    count, out);
  update();
}
