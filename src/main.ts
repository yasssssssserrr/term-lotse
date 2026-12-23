import "./styles.css";
import { app, nav, type Tab } from "./app.ts";
import { demoReleases, DEMO_VERSION, isDemo } from "./demo.ts";
import { buildDictionary, type Dictionary, type Release } from "./dictionary.ts";
import { fill, h } from "./dom.ts";
import { langName, plural, setUiLang, t, uiLang, type UiLang } from "./i18n.ts";
import { readReleases } from "./import.ts";
import { labelPanes, setupPanes } from "./panes.ts";
import { setupShortcuts, showHelp } from "./shortcuts.ts";
import { deleteReleases, loadReleases, saveReleases } from "./store.ts";
import { renderCoding } from "./ui-coding.ts";
import { renderCompare } from "./ui-compare.ts";
import { renderDetail } from "./ui-detail.ts";
import { renderDictionary } from "./ui-dictionary.ts";
import { hasUnsaved } from "./ui-import.ts";
import { renderSearch, setQuery, stepHistory } from "./ui-search.ts";
import { renderStart } from "./ui-start.ts";
import { refreshTree, renderTree, revealInTree } from "./ui-tree.ts";

const $ = (id: string) => document.getElementById(id)!;
const tabs = () => [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')];

let releases: Release[] = [];
let message = "";
let isError = false;
const built = new Map<string, Dictionary>(); // one object per version, so a coding session recognises its dictionary

const versions = () => [...new Set(releases.map((r) => r.version))].sort((a, b) => Number(isDemo(a)) - Number(isDemo(b)) || b.localeCompare(a, undefined, { numeric: true })); // newest first, demo last

function dictOf(version: string | undefined): Dictionary | undefined {
  const known = version === undefined ? undefined : built.get(version);
  const parts = known || version === undefined ? [] : releases.filter((r) => r.version === version);
  if (!parts.length) return known;
  const dict = buildDictionary(parts);
  built.set(version!, dict);
  return dict;
}

function useVersion(version: string | undefined): void {
  const dict = dictOf(version);
  app.dict = dict;
  if (dict && !dict.langs.includes(app.lang)) app.lang = dict.langs.includes(uiLang()) ? uiLang() : dict.langs[0]!;
  if (app.selected && !dict?.terms.has(app.selected)) app.selected = undefined;
  if (version !== undefined) localStorage.setItem("version", version);
}

function selectTab(tab: HTMLButtonElement): void {
  for (const other of tabs()) {
    const on = other === tab;
    other.setAttribute("aria-selected", String(on));
    other.tabIndex = on ? 0 : -1;
    $(other.getAttribute("aria-controls")!).hidden = !on;
  }
  // these show what was done in the other sections
  if (tab.id === "tab-start") renderStart($("panel-start"));
  if (tab.id === "tab-compare") renderCompare($("panel-compare"));
}

/** On narrow windows only one of the three panes is visible. */
function showPane(pane: string): void {
  $("workbench").dataset.pane = pane;
  for (const b of document.querySelectorAll<HTMLElement>("[data-show]")) b.setAttribute("aria-pressed", String(b.dataset.show === pane));
}

const activeTab = () => tabs().find((x) => x.getAttribute("aria-selected") === "true")!;

const THEMES = ["system", "light", "dark"];
function useTheme(theme: string): void {
  document.documentElement.dataset.theme = THEMES.includes(theme) ? theme : "system";
}

function renderHeader(): void {
  const choice = (id: string, label: string, options: [string, string][], value: string, set: (v: string) => void) => {
    const select = h("select", { id }, options.map(([v, text]) => h("option", { value: v, selected: v === value }, text)));
    select.addEventListener("change", () => {
      set(select.value);
      render();
      $(id).focus();
    });
    return h("p", {}, h("label", { for: id }, label), select);
  };
  fill($("controls"),
    app.dict && choice("version", t("Version", "Version"), versions().map((v) => [v, v]), app.dict.version, useVersion),
    app.dict && choice("term-lang", t("Begriffe", "Terms"), app.dict.langs.map((l) => [l, langName(l)]), app.lang, (l) => {
      app.lang = l;
      localStorage.setItem("termLang", l);
    }),
    choice("ui-lang", t("Oberfläche", "Interface"), [["de", "Deutsch"], ["en", "English"]], uiLang(), (l) => {
      setUiLang(l as UiLang);
      localStorage.setItem("uiLang", l);
    }),
    choice("theme", t("Farben", "Colours"), [["system", t("wie Windows", "as Windows")], ["light", t("hell", "light")], ["dark", t("dunkel", "dark")]], document.documentElement.dataset.theme!, (v) => {
      useTheme(v);
      localStorage.setItem("termlotse.theme", v);
    }),
    h("button", { type: "button", class: "icon-button", title: t("Tastenkürzel (?)", "Keyboard shortcuts (?)"), "aria-label": t("Tastenkürzel", "Keyboard shortcuts"), onclick: showHelp }, "?"));
}

function render(): void {
  document.documentElement.lang = uiLang();
  app.versions = versions();
  $("skip").textContent = t("Zum Inhalt springen", "Skip to content");
  $("subtitle").textContent = t("Arbeitsplatz für MedDRA®-Kodierung", "Workbench for MedDRA® coding");
  $("foot").textContent = t("Unabhängiges Projekt, nicht mit ICH oder MSSO verbunden. MedDRA® ist eine eingetragene Marke der ICH. Alle Daten bleiben auf diesem Rechner.", "Independent project, not affiliated with ICH or the MSSO. MedDRA® is a registered trademark of ICH. All data stays on this computer.");
  $("tab-start").textContent = t("Start", "Start");
  $("tab-browser").textContent = t("Browser", "Browser");
  $("tab-compare").textContent = t("Versionsvergleich", "Version comparison");
  $("tab-coding").textContent = t("Kodierung", "Coding");
  $("tab-dictionary").textContent = t("Wörterbuch", "Dictionary");
  $("tabs").setAttribute("aria-label", t("Bereiche", "Sections"));
  renderHeader();
  for (const [pane, label] of [["left", t("Hierarchie", "Hierarchy")], ["center", t("Suche", "Search")], ["right", t("Details", "Details")]] as const) document.querySelector(`[data-show="${pane}"]`)!.textContent = label;
  labelPanes($("workbench"));
  $("browser-empty").hidden = !!app.dict;
  $("workbench").hidden = $("pane-switch").hidden = !app.dict;
  if (app.dict) {
    renderTree($("tree-pane"));
    renderSearch($("search-pane"));
  } else renderSearch($("browser-empty"));
  renderCoding($("panel-coding"));
  renderDictionary($("panel-dictionary"), { releases, message, isError, choose: (f) => void choose(f), demo, remove: (v) => void remove(v) });
  renderDetail($("detail"));
  selectTab(activeTab());
}

function say(text: string, error = false): void {
  message = text;
  isError = error;
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Adds releases, replacing the same version and language, and switches to `version`. */
function addReleases(list: Release[]): void {
  const keys = new Set(list.map((r) => r.key));
  releases = [...releases.filter((r) => !keys.has(r.key)), ...list];
  for (const r of list) built.delete(r.version);
}

async function choose(files: FileList): Promise<void> {
  say(t("Dateien werden gelesen …", "Reading files …"));
  render();
  try {
    const { releases: all, problems } = await readReleases(files);
    const found = [...new Map(all.map((r) => [r.key, r])).values()]; // same version and language twice: the last folder counts
    if (!found.length) {
      const detail = problems.length ? t(` Es fehlt: ${problems.join("; ")}`, ` Missing: ${problems.join("; ")}`) : "";
      say(t("In diesem Ordner liegt kein vollständiges MedDRA-ASCII-Paket.", "This folder contains no complete MedDRA ASCII release.") + detail, true);
      return render();
    }
    addReleases(found);
    useVersion(versions().find((v) => found.some((r) => r.version === v)));
    const notes = [plural(found.length, ["Sprachpaket geladen.", "Sprachpakete geladen."], ["language release loaded.", "language releases loaded."])];
    if (all.length > found.length) notes.push(t(`Doppelt vorhanden, verwendet wird: ${found.map((r) => r.folder).join("; ")}`, `Found more than once, using: ${found.map((r) => r.folder).join("; ")}`));
    if (problems.length) notes.push(t(`Unvollständig und übergangen: ${problems.join("; ")}`, `Incomplete and skipped: ${problems.join("; ")}`));
    try {
      await saveReleases(found);
    } catch (e) {
      notes.push(t(`Konnte nicht gespeichert werden (${errorText(e)}); beim nächsten Start bitte erneut laden.`, `Could not be stored (${errorText(e)}); please load it again next time.`));
    }
    say(notes.join(" "), notes.length > 1);
  } catch (e) {
    say(errorText(e), true);
  }
  render();
}

const isActive = (tab: Tab) => activeTab().id === `tab-${tab}`;

function demo(): void {
  addReleases(demoReleases());
  useVersion(DEMO_VERSION);
  say(t("Demo geladen: übliche Krankheitswörter mit erfundenen Codes und Gruppen, kein MedDRA.", "Demo loaded: ordinary medical words with invented codes and groups, not MedDRA."));
  if (isActive("dictionary")) nav.open("start");
  render();
}

async function remove(version: string): Promise<void> {
  if (!confirm(t(`Version ${version} aus TermLotse entfernen? Ihre Originaldateien bleiben erhalten.`, `Remove version ${version} from TermLotse? Your original files are kept.`))) return;
  try {
    await deleteReleases(releases.filter((r) => r.version === version).map((r) => r.key));
    releases = releases.filter((r) => r.version !== version);
    built.delete(version);
    if (app.dict?.version === version) useVersion(versions()[0]);
    say(t(`Version ${version} entfernt.`, `Version ${version} removed.`));
  } catch (e) {
    say(errorText(e), true);
  }
  render();
}

nav.dictOf = dictOf;
nav.useVersion = (version) => {
  useVersion(version);
  render();
};
nav.demo = demo;
nav.open = (tab) => selectTab($(`tab-${tab}`) as HTMLButtonElement);
nav.savedChanged = () => refreshTree($("tree-pane"), "saved");
nav.historyChanged = () => refreshTree($("tree-pane"), "history");
nav.refreshDetail = () => renderDetail($("detail"));
nav.search = (q) => {
  nav.open("browser");
  showPane("center");
  setQuery($("search-pane"), q);
  nav.historyChanged();
};
nav.reveal = (key) => {
  showPane("left");
  revealInTree($("tree-pane"), key);
};
nav.select = (key) => {
  app.selected = key;
  for (const b of document.querySelectorAll<HTMLElement>("[data-key]")) b.setAttribute("aria-pressed", String(b.dataset.key === key));
  const inDetail = $("detail").contains(document.activeElement);
  renderDetail($("detail"));
  $("detail").scrollTop = 0;
  if ($("workbench").dataset.pane !== "right") showPane("right");
  if (inDetail) $("detail-title").focus(); // the clicked link is gone after rendering
};

function setupTabs(): void {
  const all = tabs();
  all.forEach((tab, i) => {
    tab.addEventListener("click", () => selectTab(tab));
    tab.addEventListener("keydown", (e) => {
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      const target = all[(next + all.length) % all.length]!;
      selectTab(target);
      target.focus();
    });
  });
}

async function start(): Promise<void> {
  setUiLang((localStorage.getItem("uiLang") ?? (navigator.language.startsWith("de") ? "de" : "en")) === "en" ? "en" : "de");
  app.lang = localStorage.getItem("termLang") ?? uiLang();
  useTheme(localStorage.getItem("termlotse.theme") ?? "system");
  setupTabs();
  setupPanes($("workbench"));
  setupShortcuts((by) => app.dict && stepHistory($("search-pane"), by));
  for (const b of document.querySelectorAll<HTMLElement>("[data-show]")) b.addEventListener("click", () => showPane(b.dataset.show!));
  showPane("center");
  window.addEventListener("beforeunload", (e) => hasUnsaved() && e.preventDefault());
  try {
    releases = await loadReleases();
    const last = localStorage.getItem("version");
    useVersion(versions().find((v) => v === last) ?? versions()[0]);
  } catch (e) {
    say(t(`Gespeichertes Wörterbuch nicht lesbar: ${errorText(e)}`, `Stored dictionary cannot be read: ${errorText(e)}`), true);
  }
  render();
}

void start();
