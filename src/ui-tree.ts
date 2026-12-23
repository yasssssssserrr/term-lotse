import { app, emptyState, inactiveBadge, levelBadge, name, nav } from "./app.ts";
import { fill, h } from "./dom.ts";
import { num, t } from "./i18n.ts";

let view: "soc" | "smq" = "soc";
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
    toggle.textContent = on ? "−" : "+";
    toggle.setAttribute("aria-expanded", String(on));
    if (on) open.add(id);
    else open.delete(id);
  };
  toggle.addEventListener("click", () => set(list.hidden !== false));
  if (kids.length) set(open.has(id));
  return h("li", {},
    h("div", { class: "node" }, kids.length ? toggle : h("span", { class: "toggle-space" }),
      h("button", { type: "button", class: "hit", "data-key": key, "aria-pressed": String(app.selected === key), onclick: () => nav.select(key) },
        levelBadge(term), " ", label, " ", inactiveBadge(term), kids.length > 0 && h("span", { class: "muted small" }, ` ${num(kids.length)}`))),
    list);
}

export function renderTree(root: HTMLElement): void {
  const dict = app.dict;
  if (!dict) return void fill(root, emptyState());
  // SMQs without a parent SMQ are the roots; if all are in a cycle, show all
  const smqs = [...dict.smqs.keys()].map((c) => `SMQ:${c}`);
  const top = smqs.filter((k) => !dict.parents.has(k));
  const smqRoots = (top.length ? top : smqs).sort((a, b) => name(dict.terms.get(a)!).localeCompare(name(dict.terms.get(b)!)));
  const roots = view === "soc" ? dict.socs : smqRoots;
  const radio = (v: "soc" | "smq", label: string) => {
    const input = h("input", { type: "radio", name: "tree", id: `tree-${v}`, checked: view === v });
    input.addEventListener("change", () => {
      view = v;
      renderTree(root);
      document.getElementById(`tree-${v}`)?.focus();
    });
    return h("label", { class: "radio" }, input, label);
  };
  fill(root,
    h("fieldset", { class: "systems" }, h("legend", {}, t("Ansicht", "View")), radio("soc", t("Organklassen (SOC)", "Organ classes (SOC)")), radio("smq", t("Suchabfragen (SMQ)", "Queries (SMQ)"))),
    roots.length ? h("ul", { class: "tree" }, roots.map((k) => node(k, []))) : h("p", { class: "muted" }, t("Dieses Wörterbuch enthält keine SMQ-Dateien.", "This dictionary has no SMQ files.")));
}
