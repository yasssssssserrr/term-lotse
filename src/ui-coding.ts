// Coding, second half: decide on every reported text and export.
import { app, download, downloadCsv, hitReason, inactiveBadge, kindLabel, name, pagerButtons, socName } from "./app.ts";
import { codedRows, decide, exceptionRows, isCodable, isUnambiguous, lltOf, reject, reset, withItems, type Item, type Status } from "./coding.ts";
import { fill, h } from "./dom.ts";
import { toDraft } from "./draft.ts";
import { num, plural, t } from "./i18n.ts";
import { search, type Hit } from "./search.ts";
import { coding, mayDiscard, renderImport } from "./ui-import.ts";

const PAGE = 50;
const MAX_DIALOG_HITS = 40;
/** Keys in a table row, see the shortcut help. */
const ROW_KEYS: Record<string, string> = { a: "accept", w: "other", x: "reject" };

const statusLabel = (s: Status) => ({ pending: t("offen", "pending"), accepted: t("angenommen", "accepted"), recoded: t("umkodiert", "recoded"), rejected: t("abgelehnt", "rejected") })[s];

function chooseDialog(item: Item, onChoose: (code: string) => void): void {
  const { dict } = coding.session!;
  const list = h("ul", { class: "results" });
  const input = h("input", { type: "search", id: "recode-q", value: item.verbatim, autocomplete: "off" });
  const dialog = h("dialog", { "aria-labelledby": "recode-title" });
  const show = (hits: Hit[]) =>
    fill(list, hits.length ? hits.slice(0, MAX_DIALOG_HITS).map((hit) => {
      const ok = isCodable(dict, hit.term);
      const pt = dict.terms.get(`PT:${hit.term.pt}`);
      return h("li", {}, h("button", { type: "button", class: "hit", disabled: !ok, onclick: () => { dialog.close(); onChoose(hit.term.code); } },
        h("span", { class: "hit-text" }, h("span", { class: "hit-main" }, h("strong", {}, name(hit.term)), " ", inactiveBadge(hit.term)),
          h("span", { class: "hit-sub" }, `PT: ${pt ? name(pt) : "–"} · ${socName(dict, hit.term)} · ${hitReason(hit)}`)),
        h("span", { class: "code" }, hit.term.code)));
    }) : h("li", { class: "empty" }, t("Keine Treffer", "No results")));
  let timer = 0;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => show(search(dict, input.value, { levels: new Set(["LLT"]), nonCurrent: true })), 150);
  });
  fill(dialog, h("h2", { id: "recode-title" }, item.verbatim), h("label", { for: "recode-q" }, t("LLT suchen", "Search LLT")), input, list,
    h("p", { class: "row" }, h("button", { type: "button", class: "secondary", onclick: () => dialog.close() }, t("Schließen", "Close"))));
  show(item.hits);
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

function renderReview(root: HTMLElement): void {
  const s = coding.session!;
  const summary = h("div", { class: "row", id: "coding-summary", role: "status" });
  const body = h("tbody");
  const pager = h("p", { class: "row" });
  const bulk = h("button", { type: "button", class: "secondary" });
  const exportCoded = h("button", { type: "button" }, t("Kodierte Liste (CSV)", "Coded list (CSV)"));
  const bar = h("progress", { "aria-label": t("Fortschritt", "Progress") });
  const progress = h("span", { class: "muted small" });
  const count = (st: Status) => coding.session!.items.filter((i) => i.status === st).length;

  const update = (index: number, next: Item) => {
    coding.session = withItems(coding.session!, coding.session!.items.map((it, i) => (i === index ? next : it)));
    updateSummary();
    const fresh = row(next, index);
    body.querySelector(`[data-index="${index}"]`)?.replaceWith(fresh);
    fresh.querySelector("button")?.focus(); // the pressed button is gone, keep the keyboard position
  };
  const row = (item: Item, index: number): HTMLElement => {
    const top = item.hits[0];
    const chosen = item.code ? lltOf(s.dict, item.code) : undefined;
    const term = chosen ?? top?.term;
    const pt = term && s.dict.terms.get(`PT:${term.pt}`);
    const act = (id: string, label: string, primary: boolean, fn: () => void) => h("button", { type: "button", "data-act": id, class: primary ? "soft small-button" : "secondary small-button", "aria-label": `${label}: ${item.verbatim}`, onclick: fn }, label);
    const ambiguous = item.hits.filter((x) => x.kind === top?.kind).length > 1 && top?.kind === "exact";
    return h("tr", { "data-index": String(index), class: `st-${item.status}` },
      h("td", {}, h("strong", {}, item.verbatim), h("br"), h("span", { class: "muted small" }, t(`${num(item.rows.length)} ×, Zeile `, `${num(item.rows.length)} ×, row `), item.rows.slice(0, 5).map((r) => r.line).join(", "), item.rows.length > 5 && " …")),
      h("td", {}, term ? [h("strong", {}, name(term)), " ", inactiveBadge(term), " ", h("span", { class: "code" }, term.code), h("br"), h("span", { class: "muted small" }, `PT: ${pt ? name(pt) : "–"} · ${socName(s.dict, term)}`)] : h("span", { class: "muted" }, t("kein Vorschlag", "no suggestion"))),
      h("td", { class: "small" }, chosen && !item.hits.some((x) => x.term.code === item.code) ? kindLabel("manual") : top && hitReason(item.hits.find((x) => x.term.code === term?.code) ?? top), ambiguous && item.status === "pending" && h("span", { class: "sev sev-warn" }, t("mehrdeutig", "ambiguous"))),
      h("td", {}, h("span", { class: `sev st-badge-${item.status}` }, statusLabel(item.status))),
      h("td", { class: "actions" }, item.status === "pending"
        ? [isCodable(s.dict, top?.term) && act("accept", t("Annehmen", "Accept"), true, () => update(index, decide(s.dict, item, top!.term.code))),
          act("other", t("Andere …", "Other …"), false, () => chooseDialog(item, (code) => update(index, decide(s.dict, item, code)))),
          act("reject", t("Ablehnen", "Reject"), false, () => update(index, reject(item)))]
        : act("reset", t("Zurücksetzen", "Reset"), false, () => update(index, reset(item)))));
  };
  const updateSummary = () => {
    const items = coding.session!.items;
    const safe = items.filter((i) => isUnambiguous(s.dict, i)).length;
    fill(summary, (["", "pending", "accepted", "recoded", "rejected"] as const).map((st) =>
      h("button", { type: "button", class: "chip", "aria-pressed": String(coding.filter === st), onclick: () => { coding.filter = st; coding.page = 0; updateSummary(); applyFilter(); focusChip(); } },
        `${st ? statusLabel(st) : t("alle", "all")} ${num(st ? count(st) : items.length)}`)));
    bulk.textContent = t(`Eindeutige annehmen (${num(safe)})`, `Accept unambiguous (${num(safe)})`);
    bulk.disabled = safe === 0;
    exportCoded.disabled = !items.some((i) => i.code);
    const done = items.length - count("pending");
    bar.value = done;
    bar.max = items.length;
    progress.textContent = t(`${num(done)} von ${num(items.length)} entschieden`, `${num(done)} of ${num(items.length)} decided`);
  };
  // the pressed chip is rebuilt with new numbers, so focus has to be put back
  const focusChip = () => summary.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  const applyFilter = () => {
    coding.visible = coding.session!.items.flatMap((item, index) => (!coding.filter || item.status === coding.filter ? [index] : []));
    renderRows();
  };
  const renderRows = () => {
    const pages = Math.max(1, Math.ceil(coding.visible.length / PAGE));
    coding.page = Math.min(coding.page, pages - 1);
    fill(body, coding.visible.slice(coding.page * PAGE, (coding.page + 1) * PAGE).map((index) => row(coding.session!.items[index]!, index)));
    fill(pager, pagerButtons(coding.page, pages, (to) => {
      coding.page = to;
      renderRows();
      root.closest("main")?.scrollTo(0, 0);
      body.querySelector("button")?.focus({ preventScroll: true });
    }));
  };
  bulk.addEventListener("click", () => {
    const safe = coding.session!.items.filter((i) => isUnambiguous(s.dict, i)).length;
    if (!confirm(plural(safe, ["Text annehmen? Er stimmt buchstabengenau mit genau einem aktuellen LLT überein.", "Texte annehmen? Sie stimmen buchstabengenau mit genau einem aktuellen LLT überein."], ["text to accept. It is identical to exactly one current LLT. Continue?", "texts to accept. Each is identical to exactly one current LLT. Continue?"]))) return;
    coding.session = withItems(coding.session!, coding.session!.items.map((i) => (isUnambiguous(s.dict, i) ? decide(s.dict, i, i.hits[0]!.term.code) : i)));
    updateSummary();
    renderRows();
    focusChip();
  });
  // names must come from the session's own dictionary, whatever is selected in the header
  const exportLang = () => (s.dict.langs.includes(app.lang) ? app.lang : s.dict.langs[0]!);
  const base = s.source.replace(/\.[^.]*$/, "");
  exportCoded.addEventListener("click", () => {
    downloadCsv(`${base}_kodiert.csv`, codedRows(coding.session!, exportLang()));
    coding.session = { ...coding.session!, savedCoded: true };
  });
  const exportOpen = h("button", { type: "button", class: "secondary", onclick: () => { downloadCsv(`${base}_offen.csv`, exceptionRows(coding.session!, exportLang())); coding.session = { ...coding.session!, savedOpen: true }; } }, t("Offene und abgelehnte (CSV)", "Pending and rejected (CSV)"));
  const again = h("button", { type: "button", class: "secondary", onclick: () => { if (!mayDiscard()) return; Object.assign(coding, { session: undefined, message: "", pasted: "" }); renderCoding(root); } }, t("Neue Liste", "New listing"));
  const saveDraft = h("button", { type: "button", class: "secondary", onclick: () => {
    download(`${base}.termlotse.json`, JSON.stringify(toDraft(coding.session!), null, 1), "application/json");
    coding.session = { ...coding.session!, savedDraft: true };
  } }, t("Entwurf speichern", "Save draft"));
  body.addEventListener("keydown", (e) => {
    const act = ROW_KEYS[e.key.toLowerCase()];
    if (!act || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    const tr = (e.target as HTMLElement).closest("tr");
    const button = tr?.querySelector<HTMLButtonElement>(`[data-act="${act}"]`);
    if (!tr || !button) return;
    e.preventDefault();
    const index = tr.dataset.index;
    button.click();
    if (act === "other") return;
    let next = body.querySelector(`[data-index="${index}"]`)?.nextElementSibling;
    while (next && !next.classList.contains("st-pending")) next = next.nextElementSibling;
    next?.querySelector("button")?.focus();
  });
  fill(root, h("div", { class: "page wide" },
    h("div", { class: "page-head" }, h("div", {}, h("h2", {}, s.source), h("p", { class: "muted" }, t(`Kodiert mit Wörterbuch-Version ${s.dict.version}. Vorschläge sind keine Kodierung: jede Zeile braucht eine Entscheidung.`, `Coded with dictionary version ${s.dict.version}. Suggestions are not codes: every row needs a decision.`))),
      h("div", { class: "progress" }, progress, bar)),
    s.dict !== app.dict && h("p", { class: "notice" }, t("Oben ist inzwischen ein anderes Wörterbuch gewählt. Diese Liste bleibt bei ihrer Version.", "Another dictionary is selected above. This listing stays with its own version.")),
    coding.message && h("p", { class: "notice", role: "alert" }, coding.message),
    h("div", { class: "toolbar" }, summary, h("div", { class: "row" }, bulk, exportOpen, saveDraft, again, exportCoded)),
    h("div", { class: "table-scroll" }, h("table", { id: "coding" }, h("thead", {}, h("tr", {}, [t("Originaltext", "Reported term"), t("LLT und PT", "LLT and PT"), t("Grund", "Reason"), t("Status", "Status"), t("Entscheidung", "Decision")].map((x) => h("th", { scope: "col" }, x)))), body)), pager,
    h("p", { class: "muted small" }, t("Tasten in einer Zeile: A annehmen, W anderen wählen, X ablehnen.", "Keys in a row: A accept, W choose another, X reject."))));
  updateSummary();
  // after a language change the list and page stay as they were
  if (coding.visible.length) renderRows();
  else applyFilter();
}

/** The codes chosen so far, for the version comparison. */
export const chosenCodes = (): { version: string; codes: Map<string, string[]> } | undefined => {
  if (!coding.session) return undefined;
  const codes = new Map<string, string[]>();
  for (const i of coding.session.items) if (i.code) codes.set(i.code, [...(codes.get(i.code) ?? []), i.verbatim]);
  return { version: coding.session.dict.version, codes };
};

export function renderCoding(root: HTMLElement): void {
  coding.render = () => renderCoding(root);
  if (coding.session && !coding.progress) renderReview(root);
  else renderImport(root);
}
