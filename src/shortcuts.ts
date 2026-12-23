import { nav, type Tab } from "./app.ts";
import { h } from "./dom.ts";
import { t } from "./i18n.ts";
import { focusSearch } from "./ui-search.ts";

const TABS: Tab[] = ["start", "browser", "coding", "compare", "dictionary"];

export function showHelp(): void {
  if (document.querySelector("dialog[open]")) return;
  const rows: [string, string][] = [
    ["/", t("Zur Suche", "Go to search")],
    ["Alt + 1 … 5", t("Bereich wechseln", "Switch section")],
    ["Alt + ↑ / ↓", t("Frühere und spätere Suchen", "Earlier and later searches")],
    ["A  W  X", t("In einer Kodierzeile: annehmen, anderen wählen, ablehnen", "In a coding row: accept, choose another, reject")],
    ["← → " + t("Pos1", "Home"), t("Auf einer Trennlinie: Breite ändern, zurücksetzen", "On a separator: change width, reset")],
    ["?", t("Diese Übersicht", "This overview")],
  ];
  const dialog = h("dialog", { "aria-labelledby": "help-title", class: "help" }, h("h2", { id: "help-title" }, t("Tastenkürzel", "Keyboard shortcuts")),
    h("dl", {}, rows.flatMap(([keys, text]) => [h("dt", {}, h("kbd", {}, keys)), h("dd", {}, text)])),
    h("p", { class: "row" }, h("button", { type: "button", class: "secondary", onclick: () => dialog.close() }, t("Schließen", "Close"))));
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

export function setupShortcuts(step: (by: 1 | -1) => void): void {
  document.addEventListener("keydown", (e) => {
    if (document.querySelector("dialog[open]")) return;
    // AltGr arrives as Ctrl+Alt and types characters on German keyboards
    if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      const tab = /^Digit[1-5]$/.test(e.code) ? TABS[Number(e.code.slice(5)) - 1] : undefined;
      if (tab) nav.open(tab);
      else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && !(e.target as HTMLElement).closest("select")) {
        nav.open("browser");
        step(e.key === "ArrowUp" ? 1 : -1);
        focusSearch();
      } else return;
      e.preventDefault();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.target as HTMLElement).closest("input:not([type=checkbox], [type=radio]), textarea, select")) return;
    if (e.key === "/") {
      nav.open("browser");
      focusSearch();
    } else if (e.key === "?") showHelp();
    else return;
    e.preventDefault();
  });
}
