// Coding, first half: choose a listing (CSV, Excel, pasted text) or a saved draft, confirm the columns, compute suggestions.
import { app, emptyState, nav } from "./app.ts";
import { groupRows, isUnsaved, suggest, type Item, type Session, type Status } from "./coding.ts";
import { DEMO_LISTING } from "./demo-data.ts";
import { fill, h } from "./dom.ts";
import { applyDraft, parseDraft, type Draft } from "./draft.ts";
import { num, plural, t } from "./i18n.ts";
import { guessIdColumn, guessTermColumn, parseCsv, type Table } from "./listing.ts";
import { decode } from "./text.ts";
import { readWorkbook, type Workbook } from "./xlsx.ts";

const SLICE_MS = 40;

interface Pending { source: string; table: Table; termCol: number; idCol: number; workbook?: Workbook; sheet?: number }

export const coding: {
  session?: Session;
  pending?: Pending; // file read, columns not confirmed yet
  pasted: string;
  progress?: HTMLElement; // shown while suggestions are computed
  message: string;
  filter: Status | "";
  page: number;
  visible: number[]; // items of the current filter; fixed until the filter changes, so deciding does not shift pages
  run: number; // cancels running work when something new starts
  render: () => void;
} = { pasted: "", message: "", filter: "", page: 0, visible: [], run: 0, render: () => {} };

export const hasUnsaved = () => !!coding.session && isUnsaved(coding.session);
export const mayDiscard = () => !hasUnsaved() || confirm(t("Es gibt Entscheidungen, die noch nicht gespeichert oder exportiert sind. Trotzdem verwerfen?", "Some decisions are not saved or exported yet. Discard them anyway?"));

const importError = (e: unknown) => {
  const text = e instanceof Error ? e.message : String(e);
  if (text.startsWith("quote:")) return t(`Anführungszeichen ab Zeile ${text.slice(6)} nicht geschlossen.`, `Quote opened in line ${text.slice(6)} is never closed.`);
  const known: Record<string, string> = {
    empty: t("Die Datei ist leer.", "The file is empty."),
    xls: t("Altes Excel-Format oder Kennwortschutz. Bitte in Excel ohne Kennwort als .xlsx speichern.", "Old Excel format or password protection. Please save it in Excel as .xlsx without a password."),
    xlsx: t("Die Excel-Datei ist beschädigt oder unvollständig.", "The Excel file is damaged or incomplete."),
    size: t("Das Tabellenblatt ist zu groß.", "The sheet is too large."),
    draft: t("Das ist kein vollständiger TermLotse-Entwurf.", "This is not a complete TermLotse draft."),
  };
  return known[text] ?? text;
};

type Row = { line: number; id: string; verbatim: string };

/** Computes suggestions in short slices so the page stays responsive. */
async function start(source: string, rows: Row[], notes: string[], draft?: Draft): Promise<void> {
  const dict = app.dict!;
  const items = groupRows(rows);
  const empty = rows.filter((r) => !r.verbatim.trim()).length;
  if (empty) notes.push(plural(empty, ["Zeile ohne Text übergangen.", "Zeilen ohne Text übergangen."], ["row without text skipped.", "rows without text skipped."]));
  coding.pending = undefined;
  if (!items.length) {
    coding.message = [t("Keine Texte gefunden.", "No texts found."), ...notes].join(" ");
    return coding.render();
  }
  const mine = ++coding.run;
  const text = h("p", { class: "status", role: "status" });
  const cancel = h("button", { type: "button", class: "secondary", onclick: () => { coding.run++; coding.progress = undefined; coding.render(); } }, t("Abbrechen", "Cancel"));
  coding.progress = h("div", { class: "page" }, text, cancel);
  coding.render();
  const done: Item[] = [];
  let sliceEnd = 0;
  for (const item of items) {
    if (performance.now() > sliceEnd) {
      text.textContent = t(`Vorschläge werden gesucht: ${num(done.length)} von ${num(items.length)}`, `Finding suggestions: ${num(done.length)} of ${num(items.length)}`);
      await new Promise((r) => setTimeout(r));
      if (mine !== coding.run) return;
      sliceEnd = performance.now() + SLICE_MS;
    }
    done.push({ ...item, hits: suggest(dict, item.verbatim) });
  }
  const restored = draft && applyDraft(dict, done, draft);
  if (restored?.reopened) notes.push(plural(restored.reopened, ["Entscheidung passt nicht mehr zum Wörterbuch und ist wieder offen.", "Entscheidungen passen nicht mehr zum Wörterbuch und sind wieder offen."], ["decision no longer matches the dictionary and is pending again.", "decisions no longer match the dictionary and are pending again."]));
  coding.progress = undefined;
  coding.session = { source, dict, items: restored?.items ?? done, savedCoded: false, savedOpen: false, savedDraft: !!restored && !restored.reopened };
  Object.assign(coding, { message: notes.join(" "), filter: "", page: 0, visible: [] });
  coding.render();
}

const pendingFrom = (source: string, table: Table): Pending => ({ source, table, termCol: guessTermColumn(table.header), idCol: guessIdColumn(table.header) });

/** Opens the first sheet that looks like a listing, else the first one with content. */
async function openWorkbook(source: string, workbook: Workbook): Promise<Pending> {
  let first: Pending | undefined;
  for (const [sheet, s] of workbook.sheets.entries()) {
    const table = await s.read().catch((e: Error) => {
      if (e.message === "empty") return undefined;
      throw e;
    });
    if (!table) continue;
    const found = { ...pendingFrom(source, table), workbook, sheet };
    if (found.termCol >= 0) return found;
    first ??= found;
  }
  if (!first) throw new Error("empty");
  return first;
}

function resume(draft: Draft): void {
  if (draft.version !== app.dict?.version) {
    if (!nav.dictOf(draft.version)) throw new Error(t(`Der Entwurf gehört zu Version ${draft.version}. Bitte zuerst dieses Wörterbuch laden.`, `The draft belongs to version ${draft.version}. Please load that dictionary first.`));
    nav.useVersion(draft.version);
  }
  void start(draft.source, draft.items.flatMap((i) => i.rows.map((r) => ({ ...r, verbatim: i.verbatim }))), [], draft);
}

async function readFile(file: File): Promise<void> {
  const mine = ++coding.run;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let pending: Pending | undefined;
    let draft: Draft | undefined;
    if (/\.json$/i.test(file.name)) draft = parseDraft(decode(bytes).text);
    else if (/\.xls[xmb]?$/i.test(file.name)) pending = await openWorkbook(file.name, await readWorkbook(bytes));
    else pending = pendingFrom(file.name, parseCsv(decode(bytes).text));
    if (mine !== coding.run) return; // another file was chosen meanwhile
    coding.message = "";
    if (draft) return resume(draft);
    coding.pending = pending;
  } catch (e) {
    if (mine !== coding.run) return;
    coding.pending = undefined;
    coding.message = `${file.name}: ${importError(e)}`;
  }
  coding.render();
}

function renderColumns(root: HTMLElement): void {
  const p = coding.pending!;
  const { table } = p;
  const options = (chosen: number, none: string) => [h("option", { value: "-1", selected: chosen < 0 }, none), ...table.header.map((c, i) => h("option", { value: String(i), selected: i === chosen }, c || `(${i + 1})`))];
  const termCol = h("select", { id: "col-term" }, options(p.termCol, t("bitte wählen", "please choose")));
  const idCol = h("select", { id: "col-id" }, options(p.idCol, t("keine", "none")));
  const set = (change: Partial<Pending>, focus: string) => {
    coding.pending = { ...p, ...change };
    coding.render();
    document.getElementById(focus)?.focus();
  };
  termCol.addEventListener("change", () => set({ termCol: Number(termCol.value) }, "col-term"));
  idCol.addEventListener("change", () => set({ idCol: Number(idCol.value) }, "col-id"));
  const sheets = p.workbook?.sheets ?? [];
  const sheet = h("select", { id: "sheet" }, sheets.map((s, i) => h("option", { value: String(i), selected: i === p.sheet }, s.name)));
  sheet.addEventListener("change", async () => {
    const index = Number(sheet.value);
    const mine = ++coding.run;
    go.disabled = true; // it would still use the sheet shown before
    try {
      const next = await sheets[index]!.read();
      if (mine !== coding.run) return;
      coding.message = "";
      set({ ...pendingFrom(p.source, next), sheet: index }, "sheet");
    } catch (e) {
      if (mine !== coding.run) return;
      coding.message = `${sheets[index]!.name}: ${importError(e)}`;
      coding.render();
    }
  });
  const go = h("button", { type: "button", disabled: p.termCol < 0, onclick: () => {
    const notes = table.skipped.length ? [t(`Zeilen mit falscher Feldzahl übergangen: ${table.skipped.join(", ")}.`, `Rows with a wrong number of fields skipped: ${table.skipped.join(", ")}.`)] : [];
    void start(p.source, table.rows.map((r) => ({ line: r.line, id: p.idCol < 0 ? "" : r.values[p.idCol]!, verbatim: r.values[p.termCol]! })), notes);
  } }, t("Vorschläge suchen", "Find suggestions"));
  const cancel = h("button", { type: "button", class: "secondary", onclick: () => { coding.run++; coding.pending = undefined; coding.message = ""; coding.render(); } }, t("Abbrechen", "Cancel"));
  const shown = [p.idCol, p.termCol].filter((i, at, list) => i >= 0 && list.indexOf(i) === at);
  fill(root, h("div", { class: "page" }, h("h2", {}, p.source), h("p", { class: "muted" }, plural(table.rows.length, ["Zeile gelesen.", "Zeilen gelesen."], ["row read.", "rows read."])),
    coding.message && h("p", { class: "notice", role: "alert" }, coding.message),
    table.above && h("p", { class: "notice" }, t(`Nicht gelesen, weil oberhalb der Spaltennamen: Zeile ${table.above.join(", ")}. Bitte die Vorschau prüfen.`, `Not read because above the column names: row ${table.above.join(", ")}. Please check the preview.`)),
    h("div", { class: "filters" }, sheets.length > 1 && h("p", {}, h("label", { for: "sheet" }, t("Tabellenblatt", "Sheet")), sheet),
      h("p", {}, h("label", { for: "col-term" }, t("Spalte mit dem Originaltext", "Column with the reported term")), termCol),
      h("p", {}, h("label", { for: "col-id" }, t("Kennung für den Export", "Identifier for the export")), idCol)),
    shown.length > 0 && h("div", { class: "table-scroll" }, h("table", { class: "preview" }, h("thead", {}, h("tr", {}, h("th", { scope: "col" }, t("Zeile", "Row")), shown.map((i) => h("th", { scope: "col" }, table.header[i] || `(${i + 1})`)))),
      h("tbody", {}, table.rows.slice(0, 5).map((r) => h("tr", {}, h("td", {}, num(r.line)), shown.map((i) => h("td", {}, r.values[i]))))))),
    h("p", { class: "muted small" }, t("Nur diese beiden Spalten werden verwendet, alle anderen bleiben unberührt und erscheinen nicht im Export.", "Only these two columns are used; all others are ignored and do not appear in the export.")),
    h("p", { class: "row" }, go, cancel)));
}

export const openSample = () => {
  coding.run++;
  coding.pending = pendingFrom("demo.csv", parseCsv(DEMO_LISTING));
  coding.message = "";
  coding.render();
};

function renderChoice(root: HTMLElement): void {
  const input = h("input", { type: "file", id: "listing", class: "file-input", accept: ".csv,.txt,.tsv,.xlsx,.xlsm" });
  input.addEventListener("change", () => input.files?.[0] && void readFile(input.files[0]));
  const saved = h("input", { type: "file", id: "draft", class: "file-input", accept: ".json" });
  saved.addEventListener("change", () => saved.files?.[0] && void readFile(saved.files[0]));
  const drop = h("div", { class: "drop" }, input, h("label", { for: "listing", class: "button" }, t("Excel- oder CSV-Datei wählen …", "Choose Excel or CSV file …")),
    saved, h("label", { for: "draft", class: "button secondary" }, t("Entwurf öffnen …", "Open draft …")),
    h("span", { class: "drop-hint" }, t("oder hier ablegen; erste Zeile mit Spaltennamen", "or drop it here; first line with column names")));
  drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("over"); const f = e.dataTransfer?.files[0]; if (f) void readFile(f); });
  const area = h("textarea", { id: "paste", rows: "8" }, coding.pasted);
  area.addEventListener("input", () => (coding.pasted = area.value));
  const paste = () => void start(t("Eingabe", "input"), area.value.split(/\r?\n/).map((verbatim, i) => ({ line: i + 1, id: "", verbatim })), []);
  fill(root, h("div", { class: "page" }, h("h2", {}, t("Meldungen kodieren", "Code reported terms")),
    h("p", { class: "muted" }, t("Zu jedem gemeldeten Text schlägt TermLotse passende LLT vor. Sie entscheiden, exportieren die Liste oder speichern einen Entwurf für später.", "TermLotse suggests matching LLTs for every reported text. You decide, export the list or save a draft for later.")),
    coding.message && h("p", { class: "notice", role: "alert" }, coding.message), drop,
    h("label", { for: "paste" }, t("Oder Begriffe einfügen, einer pro Zeile", "Or paste terms, one per line")), area,
    h("p", { class: "row" }, h("button", { type: "button", onclick: paste }, t("Vorschläge suchen", "Find suggestions")),
      h("button", { type: "button", class: "secondary", onclick: openSample }, t("Beispieldaten", "Sample data"))),
    h("p", { class: "privacy" }, t("Alles bleibt auf diesem Rechner. Meldungen und Entscheidungen liegen im Arbeitsspeicher, bis Sie sie als Datei speichern. Entwürfe und Exporte enthalten die Originaltexte.", "Everything stays on this computer. Listings and decisions are kept in memory until you save them as a file. Drafts and exports contain the reported texts."))));
}

export function renderImport(root: HTMLElement): void {
  if (coding.progress) fill(root, coding.progress);
  else if (!app.dict) fill(root, emptyState());
  else if (coding.pending) renderColumns(root);
  else renderChoice(root);
}
