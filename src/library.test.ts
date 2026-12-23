import { demoReleases } from "./fixture.ts";
import { buildDictionary, nameOf } from "./dictionary.ts";
import { clearSaved, history, importSaved, isSaved, remember, savedRows, savedTerms, toggleSaved, toSaved } from "./library.ts";
import { toCsv } from "./listing.ts";

const dict = buildDictionary(demoReleases());
const term = dict.terms.get("PT:90001004")!;
beforeEach(() => localStorage.clear());

test("history keeps the finished query, newest first and once", () => {
  for (const q of ["he", "herz", "herzinfarkt", "migräne", "herzinfarkt", " "]) remember(q);
  expect(history()).toEqual(["herzinfarkt", "migräne"]);
});

test("saved terms survive export and import", () => {
  toggleSaved(toSaved(dict, term, "Myokardinfarkt"));
  expect(isSaved(term.key)).toBe(true);
  const csv = toCsv([...savedRows(), ["PT", "1", "?", ""]]);
  clearSaved();
  expect(importSaved(dict, csv, (x) => nameOf(x, "de"))).toEqual({ added: 1, unknown: 1 });
  expect(savedTerms()[0]!.name).toBe("Myokardinfarkt");
  expect(() => importSaved(dict, "a;b\n1;2", () => "")).toThrow("columns");
});

test("damaged storage does not break the start", () => {
  localStorage.setItem("termlotse.saved", "{oops");
  localStorage.setItem("termlotse.history", '[1,"ok"]');
  expect(savedTerms()).toEqual([]);
  expect(history()).toEqual(["ok"]);
});
