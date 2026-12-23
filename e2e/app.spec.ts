import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { demoFiles } from "../src/fixture.ts";
import { zip } from "../src/zip.fixture.ts";

const APP = pathToFileURL(resolve("dist/TermLotse.html")).href;
const tab = (page: Page, name: string) => page.getByRole("tab", { name }).click();
let problems: string[] = [];

test.use({ locale: "de-DE" });

test.beforeEach(async ({ page }) => {
  problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("request", (r) => !/^(file|data|blob):/.test(r.url()) && problems.push(`network: ${r.url()}`));
  await page.goto(APP);
});
test.afterEach(() => expect(problems).toEqual([]));

async function loadDemo(page: Page) {
  await page.getByRole("button", { name: "Demo laden" }).click();
  await expect(page.getByRole("heading", { name: "Welchen Begriff suchen Sie?" })).toBeVisible();
}

/** Writes a release folder like a German MedDRA package, in the old Windows encoding. */
function releaseFolder(root: string, langs: ("de" | "en")[]): string {
  for (const lang of langs) {
    const dir = resolve(root, `MedDRA_99_1_${lang === "de" ? "German" : "English"}`, "MedAscii");
    mkdirSync(dir, { recursive: true });
    const files = { ...demoFiles(lang), "meddra_release.asc": "" };
    for (const [name, text] of Object.entries(files)) writeFileSync(resolve(dir, name.toUpperCase()), text, "latin1");
  }
  return root;
}

const loadFolder = async (page: Page, dir: string) => {
  await tab(page, "Wörterbuch");
  await page.getByLabel("MedDRA-Ordner wählen …").setInputFiles(dir);
};
const save = async (page: Page, button: string) => {
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button }).click()]);
  return { name: file.suggestedFilename(), path: await file.path(), text: readFileSync(await file.path(), "utf8") };
};
const startSample = async (page: Page) => {
  await tab(page, "Kodierung");
  await page.getByRole("button", { name: "Beispieldaten" }).click();
  await expect(page.getByLabel("Spalte mit dem Originaltext")).toHaveValue("1");
  await page.getByRole("button", { name: "Vorschläge suchen" }).click();
  await expect(page.locator("#coding tbody tr").first()).toBeVisible();
};

test("search from the start page: everyday word, details, tree, saved term, history", async ({ page }) => {
  await loadDemo(page);
  await page.getByLabel("Begriff suchen").fill("Herzinfarkt");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: /Über Alltagsbegriff/ })).toBeVisible();
  await page.locator("#results").getByRole("button", { name: /PT Myokardinfarkt/ }).click();
  const detail = page.locator("#detail");
  await expect(detail).toContainText("Englisch: Myocardial infarction");
  await expect(detail).toContainText("Primärer Pfad");
  await detail.getByRole("button", { name: "In Hierarchie zeigen" }).click();
  await expect(page.locator("#tree-pane").getByRole("button", { name: /PT Myokardinfarkt/ })).toBeFocused();
  await detail.getByRole("button", { name: "Merken" }).click();
  await page.getByLabel("Begriff oder Code").fill("Husten");
  await page.locator("#tree-pane").getByRole("button", { name: /SOC Verdauung/ }).click(); // leaving the field must not swallow the click
  await expect(detail.getByRole("heading", { level: 2 })).toHaveText("Verdauung");
  await page.getByRole("button", { name: /PT Myokardinfarkt/ }).first().click();
  await page.getByLabel("Gemerkte Begriffe").check();
  await expect(page.locator("#tree-pane")).toContainText("Myokardinfarkt");
  await page.getByLabel("Suchverlauf").check();
  await expect(page.locator("#tree-pane")).toContainText("Herzinfarkt");
  await detail.getByRole("button", { name: /Durchblutungsstörungen/ }).click();
  await expect(detail.getByRole("heading", { level: 2 })).toHaveText("Durchblutungsstörungen (Demo)");
  await expect(detail.getByRole("heading", { level: 2 })).toBeFocused();
  await page.reload();
  await expect(page.locator("#panel-start")).toContainText("Den richtigen MedDRA-Begriff"); // the demo itself is not stored
});

test("operators and keyboard: slash, Alt+digit, stepping through searches, help", async ({ page }) => {
  await loadDemo(page);
  await page.keyboard.press("/");
  const q = page.getByLabel("Begriff oder Code");
  await expect(q).toBeFocused();
  await q.fill("Schmerz NICHT Kopf");
  await page.keyboard.press("Enter");
  await expect(page.locator("#hit-count")).toContainText("mit Verknüpfung");
  await expect(page.locator("#results")).toContainText("Rückenschmerzen");
  await expect(page.locator("#results")).not.toContainText("Kopfschmerz");
  await q.fill("Husten");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Alt+ArrowUp");
  await expect(q).toHaveValue("Schmerz NICHT Kopf");
  await page.keyboard.press("Alt+ArrowDown");
  await expect(q).toHaveValue("Husten");
  // Enter must not wait for the typing pause: read the list in the same moment
  const now = await q.evaluate((el: HTMLInputElement) => {
    const type = (text: string) => { el.value = text; el.dispatchEvent(new Event("input")); el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" })); return document.querySelector("#results")!.textContent; };
    return [type("Lungenembolie"), type("Husten")];
  });
  expect(now[0]).toContain("Lungenembolie");
  expect(now[1]).toContain("Husten");
  expect(now[1]).not.toContain("Lungenembolie");
  await page.keyboard.press("Alt+4");
  await expect(page.getByRole("heading", { name: "Versionsvergleich" })).toBeVisible();
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog")).toContainText("Tastenkürzel");
});

test("separators move with the keyboard and keep their place", async ({ page }) => {
  await loadDemo(page);
  await tab(page, "Browser");
  const separator = page.getByRole("separator", { name: "Breite der linken Spalte" });
  await separator.press("ArrowRight");
  await expect(separator).toHaveAttribute("aria-valuenow", "354");
  await page.reload();
  await loadDemo(page);
  await tab(page, "Browser");
  await expect(separator).toHaveAttribute("aria-valuenow", "354");
  await separator.press("Home");
  await expect(separator).toHaveAttribute("aria-valuenow", "330");
});

test("hierarchy: open a branch, switch to SMQs, narrow scope", async ({ page }, info) => {
  await loadFolder(page, releaseFolder(info.outputPath("meddra"), ["de"]));
  await expect(page.locator("#panel-dictionary")).toContainText("1 Sprachpaket geladen.");
  await tab(page, "Browser");
  await page.getByRole("button", { name: "Demo-Organklasse Nerven: Unterebene" }).click();
  await page.getByRole("button", { name: "Demo-Gruppe Schmerz und Schwindel: Unterebene" }).click();
  await expect(page.getByRole("button", { name: /HLT Demo-Untergruppe Kopfschmerzen/ })).toBeVisible();
  await page.getByLabel("Suchabfragen (SMQ)").check();
  await page.getByRole("button", { name: /SMQ Demo-SMQ Herz und Kreislauf/ }).click();
  await expect(page.locator("#detail")).toContainText("3 Begriffe");
  await page.getByLabel("auch nicht aktive", { exact: true }).check();
  await expect(page.locator("#detail")).toContainText("4 Begriffe");
  await page.getByLabel("Umfang").selectOption("narrow");
  await expect(page.locator("#detail")).toContainText("2 Begriffe");
});

test("coding: bulk, choose, reject, export, draft, resume", async ({ page }) => {
  await loadDemo(page);
  await startSample(page);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: /Eindeutige annehmen/ }).click();
  await expect(page.getByRole("button", { name: "Eindeutige annehmen (0)" })).toBeDisabled();
  await expect(page.getByRole("row", { name: /^Kreislaufstörung/ })).toContainText("mehrdeutig");
  await expect(page.getByRole("button", { name: "Annehmen: Kopfweh NNB" })).toHaveCount(0); // non-current

  await page.getByRole("button", { name: "Andere …: Fahrradunfall" }).click();
  await page.getByLabel("LLT suchen").fill("sturz");
  await page.getByRole("dialog").getByRole("button", { name: /^Sturz PT/ }).click();
  await expect(page.getByRole("row", { name: /^Fahrradunfall/ })).toContainText("umkodiert");
  await page.getByRole("button", { name: "Ablehnen: Migrene" }).click();
  await expect(page.getByRole("button", { name: "Zurücksetzen: Migrene" })).toBeFocused();
  await page.getByRole("button", { name: "Annehmen: Herzinfarkt" }).focus();
  await page.keyboard.down("a");
  await page.keyboard.down("a"); // a held key repeats, but must decide only one row
  await page.keyboard.up("a");
  await expect(page.getByRole("row", { name: /^Herzinfarkt/ })).toContainText("angenommen");
  await expect(page.getByRole("button", { name: "Annehmen: starke Kopfschmerzen seit gestern" })).toBeFocused();

  const coded = await save(page, "Kodierte Liste (CSV)");
  expect(coded.name).toBe("demo_kodiert.csv");
  expect(coded.text).toContain("Fahrradunfall;");
  expect((await save(page, "Offene und abgelehnte (CSV)")).text).toContain("Migrene;rejected");
  const draft = await save(page, "Entwurf speichern");
  expect(draft.name).toBe("demo.termlotse.json");
  const summary = await page.locator("#coding-summary").innerText();

  await page.reload();
  await tab(page, "Kodierung");
  await page.getByRole("button", { name: "Demo laden" }).click();
  await page.getByLabel("Entwurf öffnen …").setInputFiles({ name: draft.name, mimeType: "application/json", buffer: readFileSync(draft.path) });
  await expect(page.locator("#coding-summary")).toHaveText(summary.replace(/\s*\n\s*/g, ""), { useInnerText: false });
  await expect(page.getByRole("row", { name: /^Fahrradunfall/ })).toContainText("umkodiert");
});

test("a draft of another version and a broken draft are refused", async ({ page }, info) => {
  await loadDemo(page);
  await startSample(page);
  const draft = await save(page, "Entwurf speichern");
  await page.reload();
  await loadFolder(page, releaseFolder(info.outputPath("meddra"), ["de"]));
  await tab(page, "Kodierung");
  const input = page.getByLabel("Entwurf öffnen …");
  await input.setInputFiles({ name: "x.json", mimeType: "application/json", buffer: readFileSync(draft.path) });
  await expect(page.getByRole("alert")).toContainText("gehört zu Version Demo 1");
  await input.setInputFiles({ name: "y.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await expect(page.getByRole("alert")).toContainText("kein vollständiger TermLotse-Entwurf");
});

test("version comparison: kinds, own codes, export, open a term in the newer version", async ({ page }) => {
  await loadDemo(page);
  await startSample(page);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: /Eindeutige annehmen/ }).click();
  await tab(page, "Versionsvergleich");
  await expect(page.locator("#compare tbody tr")).toHaveCount(10);
  await page.getByLabel(/nur was meine Kodierungen/).check();
  await expect(page.locator("#compare tbody tr")).toHaveCount(4);
  await expect(page.getByRole("row", { name: /Abgeschlagenheit/ })).toContainText("kodiert: Abgeschlagenheit");
  const file = await save(page, "Als CSV speichern");
  expect(file.text.trim().split("\r\n")).toHaveLength(5);
  await page.getByLabel("Von Version").selectOption("Demo 2"); // the list was coded with the other side now
  await expect(page.getByRole("row", { name: /Abgeschlagenheit/ })).toContainText("kodiert: Abgeschlagenheit");
  await page.getByLabel("Von Version").selectOption("Demo 1");
  await page.getByRole("button", { name: /Umbenannt/ }).click();
  await page.getByRole("button", { name: /Rachenschmerzen/ }).click();
  await expect(page.locator("#detail").getByRole("heading", { level: 2 })).toHaveText("Rachenschmerzen");
  await expect(page.getByLabel("Version", { exact: true })).toHaveValue("Demo 2");
});

test("deciding under a filter does not skip items on the next page", async ({ page }) => {
  await loadDemo(page);
  await tab(page, "Kodierung");
  await page.getByLabel("Oder Begriffe einfügen").fill(Array.from({ length: 60 }, (_, i) => `Text ${i + 1}`).join("\n"));
  await page.getByLabel("Oberfläche").selectOption("en"); // must not discard the text
  await page.getByLabel("Interface").selectOption("de");
  await page.getByRole("button", { name: "Vorschläge suchen" }).click();
  await page.getByRole("button", { name: "offen 60" }).click();
  await expect(page.getByRole("button", { name: "offen 60" })).toBeFocused();
  for (const n of [1, 2, 3]) await page.getByRole("button", { name: `Ablehnen: Text ${n}`, exact: true }).click();
  await page.getByRole("button", { name: "Weiter" }).click();
  await expect(page.locator("#coding tbody tr").first()).toContainText("Text 51");
  page.once("dialog", (d) => d.dismiss()); // rejections are not exported yet
  await page.getByRole("button", { name: "Neue Liste" }).click();
  await expect(page.locator("#coding")).toBeVisible();
});

test("dictionary folder: two languages, old encoding, survives a restart, can be removed", async ({ page }, info) => {
  await loadFolder(page, releaseFolder(info.outputPath("meddra"), ["de", "en"]));
  await expect(page.getByText("2 Sprachpakete geladen.")).toBeVisible();
  await expect(page.locator("#panel-dictionary")).toContainText("Windows-1252");
  await page.reload();
  await expect(page.getByLabel("Version", { exact: true })).toHaveValue("99.1");
  await tab(page, "Browser");
  await page.getByLabel("Begriff oder Code").fill("uebelkeit");
  await expect(page.getByRole("button", { name: /PT Übelkeit/ })).toBeVisible();
  await page.getByLabel("Begriffe", { exact: true }).selectOption("en");
  await expect(page.getByRole("button", { name: /PT Nausea/ })).toBeVisible();
  await tab(page, "Wörterbuch");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Version 99.1 entfernen" }).click();
  await page.reload();
  await expect(page.locator("#panel-start").getByRole("button", { name: "Demo laden" })).toBeVisible();
});

test("a folder without MedDRA files gives a clear message", async ({ page }, info) => {
  const dir = info.outputPath("leer");
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, "llt.asc"), "x");
  await loadFolder(page, dir);
  await expect(page.getByRole("alert")).toContainText("mdhier.asc");
});

test("own files: CSV with an odd row, Excel with two sheets, old Excel refused", async ({ page }) => {
  await loadDemo(page);
  await tab(page, "Kodierung");
  const file = page.getByLabel("Excel- oder CSV-Datei wählen …");
  await file.setInputFiles({ name: "ae.xls", mimeType: "application/octet-stream", buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) });
  await expect(page.getByRole("alert")).toContainText("Altes Excel-Format");
  const sheet = (rows: string[][]) => `<worksheet><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((x) => `<c t="inlineStr"><is><t>${x}</t></is></c>`).join("")}</row>`).join("")}</sheetData></worksheet>`;
  const book = zip({
    "xl/workbook.xml": '<workbook xmlns:r="r"><sheets><sheet name="Info" r:id="a"/><sheet name="AE" r:id="b"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="a" Target="worksheets/1.xml"/><Relationship Id="b" Target="worksheets/2.xml"/></Relationships>',
    "xl/worksheets/1.xml": sheet([["Stand"], ["heute"]]),
    "xl/worksheets/2.xml": sheet([["SUBJID", "AETERM"], ["7", "Migräne"]]),
  });
  await file.setInputFiles({ name: "ae.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from(book) });
  await expect(page.getByLabel("Tabellenblatt")).toHaveValue("1"); // the sheet with a term column
  await expect(page.locator(".preview")).toContainText("Migräne");
  await page.getByLabel("Tabellenblatt").selectOption("Info");
  await expect(page.getByRole("button", { name: "Vorschläge suchen" })).toBeDisabled(); // no term column recognised
  await expect(page.locator(".preview")).toHaveCount(0);
  await page.getByLabel("Tabellenblatt").selectOption("AE");
  await expect(page.locator(".preview")).toContainText("Migräne");
  await expect(page.getByRole("button", { name: "Vorschläge suchen" })).toBeEnabled();
  await page.getByRole("button", { name: "Abbrechen" }).click();

  await file.setInputFiles({ name: "ae.csv", mimeType: "text/csv", buffer: Buffer.from("SUBJID,AETERM\n1,<img src=x onerror=alert(1)>\n2,a,b\n3,Migräne\n") });
  await page.getByRole("button", { name: "Vorschläge suchen" }).click();
  await expect(page.getByRole("alert")).toContainText("übergangen: 3");
  await expect(page.locator("#coding tbody tr")).toHaveCount(2);
  await expect(page.locator("#coding img")).toHaveCount(0);
});

test("English interface, dark colours and phone width", async ({ page }) => {
  await loadDemo(page);
  await page.getByLabel("Oberfläche").selectOption("en");
  await expect(page.getByRole("tab", { name: "Coding" })).toBeVisible();
  await page.getByLabel("Colours").selectOption("dark");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await page.setViewportSize({ width: 375, height: 800 });
  for (const name of ["Start", "Browser", "Coding", "Version comparison", "Dictionary"]) {
    await tab(page, name);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(375);
  }
  await tab(page, "Browser");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByLabel("Term or code").fill("nausea");
  await page.locator("#results .hit").first().click();
  await expect(page.locator("#detail").getByRole("heading", { level: 2 })).toBeVisible(); // jumps to the details
});
