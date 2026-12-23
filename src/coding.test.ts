import { codedRows, decide, exceptionRows, groupRows, isUnambiguous, isUnsaved, reject, suggest, type Item, type Session } from "./coding.ts";
import { DEMO_LISTING, demoReleases } from "./fixture.ts";
import { buildDictionary } from "./dictionary.ts";
import { guessIdColumn, guessTermColumn, parseCsv, toCsv } from "./listing.ts";

const dict = buildDictionary(demoReleases());
const item = (verbatim: string): Item => ({ ...groupRows([{ line: 2, id: "P1", verbatim }])[0]!, hits: suggest(dict, verbatim) });

test("reads the demo listing and finds its columns", () => {
  const table = parseCsv(DEMO_LISTING);
  expect(table.rows).toHaveLength(9);
  expect([guessIdColumn(table.header), guessTermColumn(table.header)]).toEqual([0, 1]);
  expect(guessTermColumn(["Patienten-ID", "Unerwünschtes Ereignis"])).toBe(1);
  expect(guessTermColumn(["Diagnosedatum", "Diagnosekode", "Diagnose"])).toBe(2);
  expect(guessTermColumn(["x", "y"])).toBe(-1);
});

test("detects comma and tab, honours quotes, reports odd rows with their line", () => {
  expect(parseCsv('id,"a;b;c",t\n1,"x, ""y""",z\n').rows[0]!.values).toEqual(["1", 'x, "y"', "z"]);
  expect(parseCsv("a\tb\n1\t2").header).toEqual(["a", "b"]);
  const t = parseCsv('a;b\n1;"zwei\nZeilen"\n1;2;3\n4;5');
  expect(t.skipped).toEqual([4]);
  expect(t.rows.map((r) => r.line)).toEqual([2, 5]);
  expect(() => parseCsv('a;b\n1;"offen')).toThrow("quote:2");
  expect(() => parseCsv("")).toThrow("empty");
});

test("identical texts share one decision but keep all source rows", () => {
  const items = groupRows([{ line: 2, id: "A", verbatim: "Übelkeit" }, { line: 5, id: "B", verbatim: " Übelkeit " }, { line: 6, id: "C", verbatim: " " }]);
  expect(items).toHaveLength(1);
  expect(items[0]!.rows.map((r) => r.line)).toEqual([2, 5]);
  expect(items[0]!.status).toBe("pending");
});

test.each([
  ["Kopfschmerz", true],
  ["Headache", true],
  ["kopfschmerz", false], // case differs
  ["Kreislaufstörung", false], // two codes
  ["Kopfweh NNB", false], // not current
  ["Herzinfarkt", false], // synonym only
])("bulk acceptance of %s: %s", (text, expected) => expect(isUnambiguous(dict, item(text))).toBe(expected));

test("refuses a non-current LLT and a PT without LLT entry", () => {
  expect(() => decide(dict, item("Kopfweh NNB"), "90002002")).toThrow("not codable");
  expect(() => decide(dict, item("x y"), "12345678")).toThrow("not codable");
});

test("a non-current exact match still offers alternatives", () => {
  expect(item("Kopfweh NNB").hits.length).toBeGreaterThan(1);
});

test("exports decided rows and exceptions separately", () => {
  const yes = decide(dict, item("Herzinfarkt"), "90001004");
  const changed = decide(dict, item("Fahrradsturz"), "90001009");
  const no = reject(item("Migrene"));
  const s: Session = { source: "l.csv", dict, items: [yes, changed, no, item("Übelkeit")], savedCoded: false, savedOpen: false, savedDraft: false };
  expect(isUnsaved({ ...s, savedCoded: true })).toBe(true); // the rejection is only in the other file
  expect(isUnsaved({ ...s, savedCoded: true, savedOpen: true })).toBe(false);
  const coded = codedRows(s, "de");
  expect(coded).toHaveLength(3);
  expect(coded[1]).toEqual(expect.arrayContaining(["Herzinfarkt", "90001004", "Myokardinfarkt", "90000002", "Demo", "synonym", "accepted"]));
  expect(coded[2]).toEqual(expect.arrayContaining(["manual", "recoded"]));
  expect(exceptionRows(s, "de").slice(1).map((r) => r[4])).toEqual(["rejected", "pending"]);
});

test("CSV opens in German Excel and cannot carry formulas", () => {
  expect(toCsv([["ü", 'a;"b"', "=1+1", 5]])).toBe('\uFEFFü;"a;""b""";\'=1+1;5\r\n');
});
