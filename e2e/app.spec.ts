import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { demoFiles } from "../src/demo.ts";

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
  await expect(page.getByText("Demo geladen")).toBeVisible();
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

test("search: everyday word, details, path and SMQ", async ({ page }) => {
  await loadDemo(page);
  await tab(page, "Suche");
  await page.getByLabel("Begriff oder Code").fill("Herzinfarkt");
  await expect(page.getByRole("heading", { name: /Über Alltagsbegriff/ })).toBeVisible();
  await page.getByRole("button", { name: /PT Myokardinfarkt/ }).click();
  const detail = page.locator("#detail");
  await expect(detail).toContainText("Englisch: Myocardial infarction");
  await expect(detail).toContainText("Primärer Pfad");
  await detail.getByRole("button", { name: /Demo-SMQ Infarkte/ }).click();
  await expect(detail.getByRole("heading", { level: 2 })).toHaveText("Demo-SMQ Infarkte");
  await expect(detail.getByRole("heading", { level: 2 })).toBeFocused();
});

test("hierarchy: open a branch, switch to SMQs, narrow scope", async ({ page }) => {
  await loadDemo(page);
  await tab(page, "Hierarchie");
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

test("coding: import, bulk, choose, reject, export", async ({ page }) => {
  await loadDemo(page);
  await tab(page, "Kodierung");
  await page.getByRole("button", { name: "Beispieldaten" }).click();
  await expect(page.getByLabel("Spalte mit dem Originaltext")).toHaveValue("1");
  await page.getByRole("button", { name: "Vorschläge suchen" }).click();
  await expect(page.locator("#coding tbody tr")).toHaveCount(8);

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Eindeutige annehmen (2)" }).click();
  await expect(page.getByRole("button", { name: "angenommen 2" })).toBeVisible();
  await expect(page.getByRole("row", { name: /^Kreislaufstörung/ })).toContainText("mehrdeutig");
  await expect(page.getByRole("button", { name: "Annehmen: Kopfweh NNB" })).toHaveCount(0); // non-current

  await page.getByRole("button", { name: "Andere …: Fahrradsturz" }).click();
  await page.getByLabel("LLT suchen").fill("ausschlag");
  await page.getByRole("dialog").getByRole("button", { name: /^Ausschlag/ }).click();
  await expect(page.getByRole("row", { name: /^Fahrradsturz/ })).toContainText("umkodiert");
  await page.getByRole("button", { name: "Ablehnen: Migrene" }).click();
  await expect(page.getByRole("button", { name: "Zurücksetzen: Migrene" })).toBeFocused();

  const [coded] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Kodierte Liste (CSV)" }).click()]);
  expect(coded.suggestedFilename()).toBe("demo_kodiert.csv");
  const lines = readFileSync(await coded.path(), "utf8").trim().split("\r\n");
  expect(lines).toHaveLength(5); // header, Kopfschmerz, Übelkeit twice, Fahrradsturz
  expect(lines[2]).toContain("demo.csv;3;DEMO-001;Übelkeit;90001006;Übelkeit;90001006");
  const [rest] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Offene und abgelehnte (CSV)" }).click()]);
  expect(readFileSync(await rest.path(), "utf8")).toContain("Migrene;rejected");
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
  await page.getByLabel("MedDRA-Ordner wählen …").setInputFiles(releaseFolder(info.outputPath("meddra"), ["de", "en"]));
  await expect(page.getByText("2 Sprachpakete geladen.")).toBeVisible();
  await expect(page.locator("#panel-dictionary")).toContainText("Windows-1252");
  await page.reload();
  await expect(page.getByLabel("Version", { exact: true })).toHaveValue("99.1");
  await page.getByLabel("Begriff oder Code").fill("uebelkeit");
  await expect(page.getByRole("button", { name: /PT Übelkeit/ })).toBeVisible();
  await page.getByLabel("Begriffe", { exact: true }).selectOption("en");
  await expect(page.getByRole("button", { name: /PT Nausea/ })).toBeVisible();
  await tab(page, "Wörterbuch");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Version 99.1 entfernen" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Wörterbuch laden" })).toBeVisible();
});

test("a folder without MedDRA files gives a clear message", async ({ page }, info) => {
  const dir = info.outputPath("leer");
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, "llt.asc"), "x");
  await page.getByLabel("MedDRA-Ordner wählen …").setInputFiles(dir);
  await expect(page.getByRole("alert")).toContainText("mdhier.asc");
});

test("own CSV: comma separated, odd row reported, Excel file refused", async ({ page }) => {
  await loadDemo(page);
  await tab(page, "Kodierung");
  const file = page.getByLabel("CSV-Datei wählen …");
  await file.setInputFiles({ name: "ae.xlsx", mimeType: "application/octet-stream", buffer: Buffer.from("PK") });
  await expect(page.getByRole("alert")).toContainText("als CSV speichern");
  await file.setInputFiles({ name: "ae.csv", mimeType: "text/csv", buffer: Buffer.from("SUBJID,AETERM\n1,<img src=x onerror=alert(1)>\n2,a,b\n3,Migräne\n") });
  await page.getByRole("button", { name: "Vorschläge suchen" }).click();
  await expect(page.getByRole("alert")).toContainText("übergangen: 3");
  await expect(page.locator("#coding tbody tr")).toHaveCount(2);
  await expect(page.locator("#coding img")).toHaveCount(0);
});

test("English interface and phone width", async ({ page }) => {
  await loadDemo(page);
  await page.getByLabel("Oberfläche").selectOption("en");
  await expect(page.getByRole("tab", { name: "Coding" })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 800 });
  for (const name of ["Search", "Hierarchy", "Coding", "Dictionary"]) {
    await tab(page, name);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(375);
  }
});
