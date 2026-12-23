import "./styles.css";
import { app, nav } from "./app.ts";
import { demoReleases, DEMO_VERSION } from "./demo.ts";
import { buildDictionary, type Dictionary, type Release } from "./dictionary.ts";
import { fill, h } from "./dom.ts";
import { langName, num, setUiLang, t, uiLang, type UiLang } from "./i18n.ts";
import { readReleases } from "./import.ts";
import { deleteReleases, loadReleases, saveReleases } from "./store.ts";
import { hasUnsaved, renderCoding } from "./ui-coding.ts";
import { renderDetail } from "./ui-detail.ts";
import { renderDictionary } from "./ui-dictionary.ts";
import { renderSearch } from "./ui-search.ts";
import { renderTree } from "./ui-tree.ts";

const $ = (id: string) => document.getElementById(id)!;
const tabs = () => [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')];

let releases: Release[] = [];
let message = "";
let isError = false;
const built = new Map<string, Dictionary>(); // one object per version, so a coding session recognises its dictionary

const versions = () => [...new Set(releases.map((r) => r.version))].sort((a, b) => Number(a === DEMO_VERSION) - Number(b === DEMO_VERSION) || b.localeCompare(a, undefined, { numeric: true })); // newest first, demo last

function useVersion(version: string | undefined): void {
  let dict = version === undefined ? undefined : built.get(version);
  if (!dict && version !== undefined) {
    dict = buildDictionary(releases.filter((r) => r.version === version));
    built.set(version, dict);
  }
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
  const withDetail = tab.id === "tab-search" || tab.id === "tab-tree";
  $("detail").hidden = !withDetail || !app.dict;
  $("main").classList.toggle("split", withDetail && !!app.dict);
}

const activeTab = () => tabs().find((x) => x.getAttribute("aria-selected") === "true")!;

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
    }));
}

function render(): void {
  document.documentElement.lang = uiLang();
  $("skip").textContent = t("Zum Inhalt springen", "Skip to content");
  $("subtitle").textContent = t("MedDRA®-Begriffe finden, Hierarchie und SMQ ansehen, Meldungen kodieren", "Find MedDRA® terms, browse hierarchy and SMQs, code reported terms");
  $("foot").textContent = t("Unabhängiges Projekt, nicht mit ICH oder MSSO verbunden. MedDRA® ist eine eingetragene Marke der ICH. Alle Daten bleiben auf diesem Rechner.", "Independent project, not affiliated with ICH or the MSSO. MedDRA® is a registered trademark of ICH. All data stays on this computer.");
  $("tab-search").textContent = t("Suche", "Search");
  $("tab-tree").textContent = t("Hierarchie", "Hierarchy");
  $("tab-coding").textContent = t("Kodierung", "Coding");
  $("tab-dictionary").textContent = t("Wörterbuch", "Dictionary");
  $("tabs").setAttribute("aria-label", t("Bereiche", "Sections"));
  renderHeader();
  renderSearch($("panel-search"));
  renderTree($("panel-tree"));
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
    const notes = [t(`${num(found.length)} Sprachpakete geladen.`, `${num(found.length)} language releases loaded.`)];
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

function demo(): void {
  addReleases(demoReleases());
  useVersion(DEMO_VERSION);
  say(t("Demo geladen: übliche Krankheitswörter mit erfundenen Codes und Gruppen, kein MedDRA.", "Demo loaded: ordinary medical words with invented codes and groups, not MedDRA."));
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

nav.select = (key) => {
  app.selected = key;
  for (const b of document.querySelectorAll<HTMLElement>("[data-key]")) b.setAttribute("aria-pressed", String(b.dataset.key === key));
  const inDetail = $("detail").contains(document.activeElement);
  renderDetail($("detail"));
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
  setupTabs();
  window.addEventListener("beforeunload", (e) => hasUnsaved() && e.preventDefault());
  try {
    releases = await loadReleases();
    const last = localStorage.getItem("version");
    useVersion(versions().find((v) => v === last) ?? versions()[0]);
  } catch (e) {
    say(t(`Gespeichertes Wörterbuch nicht lesbar: ${errorText(e)}`, `Stored dictionary cannot be read: ${errorText(e)}`), true);
  }
  if (!app.dict) selectTab($("tab-dictionary") as HTMLButtonElement);
  render();
}

void start();
