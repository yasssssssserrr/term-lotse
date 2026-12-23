// README screenshots from the invented demo data; run after "npm run build".
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? "chrome" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: "de-DE" });
const tab = (name: string) => page.getByRole("tab", { name }).click();
const shot = async (name: string) => {
  await page.mouse.move(0, 0);
  await page.screenshot({ path: `docs/${name}.png` });
};
await page.goto(pathToFileURL(resolve("dist/TermLotse.html")).href);
await page.getByRole("button", { name: "Demo laden" }).click();
await page.getByLabel("Begriff suchen").fill("Lungenembolie");
await page.keyboard.press("Enter");
await page.locator("#results").getByRole("button", { name: /PT Pulmonalembolie/ }).click();
await page.getByRole("button", { name: "Merken" }).click();
await page.getByLabel("Begriff oder Code").fill("Schmerz");
await page.keyboard.press("Enter");
await page.locator("#results").getByRole("button", { name: /^PT Kopfschmerz/ }).click();
await page.getByRole("button", { name: "In Hierarchie zeigen" }).click();
await shot("browser");
await page.getByLabel("Farben").selectOption("dark");
await shot("browser-dunkel");
await page.getByLabel("Farben").selectOption("light");
await tab("Kodierung");
await page.getByRole("button", { name: "Beispieldaten" }).click();
await page.getByRole("button", { name: "Vorschläge suchen" }).click();
page.once("dialog", (d) => void d.accept());
await page.getByRole("button", { name: /Eindeutige annehmen/ }).click();
await shot("kodierung");
await tab("Versionsvergleich");
await shot("vergleich");
await browser.close();
