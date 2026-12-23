import { app, downloadCsv, emptyState, hitReason, inactiveBadge, kindLabel, name, socName } from "./app.ts";
import { codedRows, decide, exceptionRows, groupRows, isCodable, isUnambiguous, isUnsaved, lltOf, reject, reset, suggest, type Item, type Session, type Status } from "./coding.ts";
import { DEMO_LISTING } from "./demo.ts";
import { fill, h } from "./dom.ts";
import { num, t } from "./i18n.ts";
import { guessIdColumn, guessTermColumn, parseCsv, type Table } from "./listing.ts";
import { search, type Hit } from "./search.ts";
import { decode } from "./text.ts";

const PAGE = 50;
const MAX_DIALOG_HITS = 40;
const SLICE_MS = 40;

let session: Session | undefined;
let pending: { source: string; table: Table; termCol: number; idCol: number } | undefined; // file read, columns not confirmed yet
let pasted = "";
let progress: HTMLElement | undefined; // shown while suggestions are computed
let message = "";
let filter: Status | "" = "";
let page = 0;
let visible: number[] = []; // items of the current filter; fixed until the filter changes, so deciding does not shift pages
let run = 0; // cancels a running suggestion loop when a new listing starts

export const hasUnsaved = () => !!session && isUnsaved(session);
export const mayDiscard = () => !hasUnsaved() || confirm(t("Es gibt Entscheidungen, die noch nicht exportiert sind. Trotzdem verwerfen?", "Some decisions are not exported yet. Discard them anyway?"));

const statusLabel = (s: Status) => ({ pending: t("offen", "pending"), accepted: t("angenommen", "accepted"), recoded: t("umkodiert", "recoded"), rejected: t("abgelehnt", "rejected") })[s];

const importError = (e: unknown) => {
  const text = e instanceof Error ? e.message : String(e);
  if (text === "empty") return t("Die Datei ist leer.", "The file is empty.");
  if (text.startsWith("quote:")) return t(`Anführungszeichen ab Zeile ${text.slice(6)} nicht geschlossen.`, `Quote opened in line ${text.slice(6)} is never closed.`);
  return text;
};

/** Computes suggestions in short slices so the page stays responsive. */
async function start(root: HTMLElement, source: string, rows: { line: number; id: string; verbatim: string }[], notes: string[]): Promise<void> {
  const dict = app.dict!;
  const items = groupRows(rows);
  const empty = rows.filter((r) => !r.verbatim.trim()).length;
  if (empty) notes.push(t(`${num(empty)} Zeilen ohne Text übergangen.`, `${num(empty)} rows without text skipped.`));
  pending = undefined;
  if (!items.length) {
    message = [t("Keine Texte gefunden.", "No texts found."), ...notes].join(" ");
    return renderCoding(root);
  }
  const mine = ++run;
  const text = h("p", { class: "status", role: "status" });
  const cancel = h("button", { type: "button", class: "secondary", onclick: () => { run++; progress = undefined; renderCoding(root); } }, t("Abbrechen", "Cancel"));
  progress = h("div", {}, text, cancel);
  renderCoding(root);
  const done: Item[] = [];
  let sliceEnd = 0;
  for (const item of items) {
    if (performance.now() > sliceEnd) {
      text.textContent = t(`Vorschläge werden gesucht: ${num(done.length)} von ${num(items.length)}`, `Finding suggestions: ${num(done.length)} of ${num(items.length)}`);
      await new Promise((r) => setTimeout(r));
      if (mine !== run) return;
      sliceEnd = performance.now() + SLICE_MS;
    }
    done.push({ ...item, hits: suggest(dict, item.verbatim) });
  }
  progress = undefined;
  session = { source, dict, items: done, savedCoded: false, savedOpen: false };
  message = notes.join(" ");
  filter = "";
  page = 0;
  visible = [];
  renderCoding(root);
}

function openTable(source: string, text: string): void {
  const table = parseCsv(text);
  pending = { source, table, termCol: guessTermColumn(table.header), idCol: guessIdColumn(table.header) };
}

async function readFile(root: HTMLElement, file: File): Promise<void> {
  try {
    if (/\.xls[xm]?$/i.test(file.name)) throw new Error(t("Excel-Dateien bitte zuerst als CSV speichern (Datei > Speichern unter > CSV UTF-8).", "Please save Excel files as CSV first (File > Save As > CSV UTF-8)."));
    openTable(file.name, decode(new Uint8Array(await file.arrayBuffer())).text);
    message = "";
  } catch (e) {
    pending = undefined;
    message = `${file.name}: ${importError(e)}`;
  }
  renderCoding(root);
}

function renderColumns(root: HTMLElement): void {
  const { source, table } = pending!;
  const options = (chosen: number, none: string) => [h("option", { value: "-1", selected: chosen < 0 }, none), ...table.header.map((c, i) => h("option", { value: String(i), selected: i === chosen }, c || `(${i + 1})`))];
  const termCol = h("select", { id: "col-term" }, options(pending!.termCol, t("bitte wählen", "please choose")));
  const idCol = h("select", { id: "col-id" }, options(pending!.idCol, t("keine", "none")));
  const go = h("button", { type: "button", disabled: pending!.termCol < 0 }, t("Vorschläge suchen", "Find suggestions"));
  const remember = () => {
    pending = { source, table, termCol: Number(termCol.value), idCol: Number(idCol.value) };
    go.disabled = pending.termCol < 0;
  };
  termCol.addEventListener("change", remember);
  idCol.addEventListener("change", remember);
  go.addEventListener("click", () => {
    const [a, b] = [Number(termCol.value), Number(idCol.value)];
    const notes = table.skipped.length ? [t(`Zeilen mit falscher Feldzahl übergangen: ${table.skipped.join(", ")}.`, `Rows with a wrong number of fields skipped: ${table.skipped.join(", ")}.`)] : [];
    void start(root, source, table.rows.map((r) => ({ line: r.line, id: b < 0 ? "" : r.values[b]!, verbatim: r.values[a]! })), notes);
  });
  const cancel = h("button", { type: "button", class: "secondary", onclick: () => { pending = undefined; renderCoding(root); } }, t("Abbrechen", "Cancel"));
  fill(root, h("h2", {}, source), h("p", { class: "muted" }, t(`${num(table.rows.length)} Zeilen gelesen.`, `${num(table.rows.length)} rows read.`)),
    h("div", { class: "filters" }, h("p", {}, h("label", { for: "col-term" }, t("Spalte mit dem Originaltext", "Column with the reported term")), termCol),
      h("p", {}, h("label", { for: "col-id" }, t("Kennung für den Export", "Identifier for the export")), idCol)),
    h("p", { class: "muted small" }, t("Nur diese beiden Spalten werden verwendet, alle anderen bleiben unberührt und erscheinen nicht im Export.", "Only these two columns are used; all others are ignored and do not appear in the export.")),
    h("p", { class: "row" }, go, cancel));
}

function renderImport(root: HTMLElement): void {
  const input = h("input", { type: "file", id: "listing", class: "file-input", accept: ".csv,.txt,.tsv" });
  input.addEventListener("change", () => input.files?.[0] && void readFile(root, input.files[0]));
  const drop = h("div", { class: "drop" }, input, h("label", { for: "listing", class: "button" }, t("CSV-Datei wählen …", "Choose CSV file …")), h("span", { class: "drop-hint" }, t("oder hier ablegen; erste Zeile mit Spaltennamen", "or drop it here; first line with column names")));
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); const f = e.dataTransfer?.files[0]; if (f) void readFile(root, f); });
  const area = h("textarea", { id: "paste", rows: "6" }, pasted);
  area.addEventListener("input", () => (pasted = area.value));
  const paste = () => void start(root, t("Eingabe", "input"), area.value.split(/\r?\n/).map((verbatim, i) => ({ line: i + 1, id: "", verbatim })), []);
  fill(root, h("h2", {}, t("Meldungen kodieren", "Code reported terms")),
    h("p", { class: "privacy" }, t("Alles bleibt auf diesem Rechner. Meldungen und Entscheidungen liegen nur im Arbeitsspeicher: vor dem Schließen exportieren.", "Everything stays on this computer. Listings and decisions are kept in memory only: export before closing.")),
    message && h("p", { class: "notice", role: "alert" }, message), drop,
    h("label", { for: "paste" }, t("Oder Begriffe einfügen, einer pro Zeile", "Or paste terms, one per line")), area,
    h("p", { class: "row" }, h("button", { type: "button", onclick: paste }, t("Vorschläge suchen", "Find suggestions")),
      h("button", { type: "button", class: "secondary", onclick: () => { openTable("demo.csv", DEMO_LISTING); renderCoding(root); } }, t("Beispieldaten", "Sample data"))));
}

function chooseDialog(item: Item, onChoose: (code: string) => void): void {
  const { dict } = session!;
  const list = h("ul", { class: "results" });
  const input = h("input", { type: "search", id: "recode-q", value: item.verbatim, autocomplete: "off" });
  const dialog = h("dialog", { "aria-labelledby": "recode-title" });
  const show = (hits: Hit[]) =>
    fill(list, hits.length ? hits.slice(0, MAX_DIALOG_HITS).map((hit) => {
      const ok = isCodable(dict, hit.term);
      const pt = dict.terms.get(`PT:${hit.term.pt}`);
      return h("li", {}, h("button", { type: "button", class: "hit", disabled: !ok, onclick: () => { dialog.close(); onChoose(hit.term.code); } },
        h("span", { class: "hit-main" }, h("strong", {}, name(hit.term)), " ", inactiveBadge(hit.term), h("span", { class: "code" }, hit.term.code)),
        h("span", { class: "hit-sub" }, `PT: ${pt ? name(pt) : "–"} · ${socName(dict, hit.term)}`), h("span", { class: "hit-sub" }, hitReason(hit))));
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
  const s = session!;
  const summary = h("div", { class: "row", id: "coding-summary", role: "status" });
  const body = h("tbody");
  const pager = h("p", { class: "row" });
  const bulk = h("button", { type: "button", class: "secondary" });
  const exportCoded = h("button", { type: "button" }, t("Kodierte Liste (CSV)", "Coded list (CSV)"));
  const count = (st: Status) => session!.items.filter((i) => i.status === st).length;

  const update = (index: number, next: Item) => {
    session = { ...session!, items: session!.items.map((it, i) => (i === index ? next : it)), savedCoded: false, savedOpen: false };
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
    const act = (label: string, primary: boolean, fn: () => void) => h("button", { type: "button", class: primary ? "soft small-button" : "secondary small-button", "aria-label": `${label}: ${item.verbatim}`, onclick: fn }, label);
    const ambiguous = item.hits.filter((x) => x.kind === top?.kind).length > 1 && top?.kind === "exact";
    return h("tr", { "data-index": String(index), class: `st-${item.status}` },
      h("td", {}, h("strong", {}, item.verbatim), h("br"), h("span", { class: "muted small" }, t(`${num(item.rows.length)} ×, Zeile `, `${num(item.rows.length)} ×, row `), item.rows.slice(0, 5).map((r) => r.line).join(", "), item.rows.length > 5 && " …")),
      h("td", {}, term ? [h("strong", {}, name(term)), " ", inactiveBadge(term), " ", h("span", { class: "code" }, term.code), h("br"), h("span", { class: "muted small" }, `PT: ${pt ? name(pt) : "–"} · ${socName(s.dict, term)}`)] : h("span", { class: "muted" }, t("kein Vorschlag", "no suggestion"))),
      h("td", { class: "small" }, chosen && !item.hits.some((x) => x.term.code === item.code) ? kindLabel("manual") : top && hitReason(item.hits.find((x) => x.term.code === term?.code) ?? top), ambiguous && item.status === "pending" && h("span", { class: "sev sev-warn" }, t("mehrdeutig", "ambiguous"))),
      h("td", {}, h("span", { class: `sev st-badge-${item.status}` }, statusLabel(item.status))),
      h("td", { class: "actions" }, item.status === "pending"
        ? [isCodable(s.dict, top?.term) && act(t("Annehmen", "Accept"), true, () => update(index, decide(s.dict, item, top!.term.code))),
          act(t("Andere …", "Other …"), false, () => chooseDialog(item, (code) => update(index, decide(s.dict, item, code)))),
          act(t("Ablehnen", "Reject"), false, () => update(index, reject(item)))]
        : act(t("Zurücksetzen", "Reset"), false, () => update(index, reset(item)))));
  };
  const updateSummary = () => {
    const items = session!.items;
    const safe = items.filter((i) => isUnambiguous(s.dict, i)).length;
    fill(summary, (["", "pending", "accepted", "recoded", "rejected"] as const).map((st) =>
      h("button", { type: "button", class: "chip", "aria-pressed": String(filter === st), onclick: () => { filter = st; page = 0; updateSummary(); applyFilter(); focusChip(); } },
        `${st ? statusLabel(st) : t("alle", "all")} ${num(st ? count(st) : items.length)}`)));
    bulk.textContent = t(`Eindeutige annehmen (${num(safe)})`, `Accept unambiguous (${num(safe)})`);
    bulk.disabled = safe === 0;
    exportCoded.disabled = !items.some((i) => i.code);
  };
  // the pressed chip is rebuilt with new numbers, so focus has to be put back
  const focusChip = () => summary.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  const applyFilter = () => {
    visible = session!.items.flatMap((item, index) => (!filter || item.status === filter ? [index] : []));
    renderRows();
  };
  const renderRows = () => {
    const pages = Math.max(1, Math.ceil(visible.length / PAGE));
    page = Math.min(page, pages - 1);
    fill(body, visible.slice(page * PAGE, (page + 1) * PAGE).map((index) => row(session!.items[index]!, index)));
    const turn = (label: string, to: number) => h("button", { type: "button", class: "secondary small-button", disabled: to < 0 || to >= pages, onclick: () => { page = to; renderRows(); body.querySelector("button")?.focus(); } }, label);
    fill(pager, pages > 1 && [turn(t("Zurück", "Previous"), page - 1), t(`Seite ${page + 1} von ${pages}`, `Page ${page + 1} of ${pages}`), turn(t("Weiter", "Next"), page + 1)]);
  };
  bulk.addEventListener("click", () => {
    const safe = session!.items.filter((i) => isUnambiguous(s.dict, i)).length;
    if (!confirm(t(`${num(safe)} Texte annehmen? Sie stimmen buchstabengenau mit genau einem aktuellen LLT überein.`, `Accept ${num(safe)} texts? Each is identical to exactly one current LLT.`))) return;
    session = { ...session!, items: session!.items.map((i) => (isUnambiguous(s.dict, i) ? decide(s.dict, i, i.hits[0]!.term.code) : i)), savedCoded: false, savedOpen: false };
    updateSummary();
    renderRows();
    focusChip();
  });
  // names must come from the session's own dictionary, whatever is selected in the header
  const exportLang = () => (s.dict.langs.includes(app.lang) ? app.lang : s.dict.langs[0]!);
  const base = s.source.replace(/\.[^.]*$/, "");
  exportCoded.addEventListener("click", () => {
    downloadCsv(`${base}_kodiert.csv`, codedRows(session!, exportLang()));
    session = { ...session!, savedCoded: true };
  });
  const exportOpen = h("button", { type: "button", class: "secondary", onclick: () => { downloadCsv(`${base}_offen.csv`, exceptionRows(session!, exportLang())); session = { ...session!, savedOpen: true }; } }, t("Offene und abgelehnte (CSV)", "Pending and rejected (CSV)"));
  const again = h("button", { type: "button", class: "secondary", onclick: () => { if (!mayDiscard()) return; session = undefined; message = ""; pasted = ""; renderCoding(root); } }, t("Neue Liste", "New listing"));
  fill(root, h("h2", {}, s.source), h("p", { class: "muted" }, t(`Kodiert mit Wörterbuch-Version ${s.dict.version}. Vorschläge sind keine Kodierung: jede Zeile braucht eine Entscheidung.`, `Coded with dictionary version ${s.dict.version}. Suggestions are not codes: every row needs a decision.`)),
    s.dict !== app.dict && h("p", { class: "notice" }, t("Oben ist inzwischen ein anderes Wörterbuch gewählt. Diese Liste bleibt bei ihrer Version.", "Another dictionary is selected above. This listing stays with its own version.")),
    message && h("p", { class: "notice", role: "alert" }, message), summary, h("p", { class: "row" }, bulk, exportCoded, exportOpen, again),
    h("div", { class: "table-scroll" }, h("table", { id: "coding" }, h("thead", {}, h("tr", {}, [t("Originaltext", "Reported term"), t("LLT und PT", "LLT and PT"), t("Grund", "Reason"), t("Status", "Status"), t("Entscheidung", "Decision")].map((x) => h("th", { scope: "col" }, x)))), body)), pager);
  updateSummary();
  // after a language change the list and page stay as they were
  if (visible.length) renderRows();
  else applyFilter();
}

export function renderCoding(root: HTMLElement): void {
  if (progress) fill(root, progress);
  else if (session) renderReview(root);
  else if (!app.dict) fill(root, emptyState());
  else if (pending) renderColumns(root);
  else renderImport(root);
}
