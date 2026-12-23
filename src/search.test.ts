import { demoReleases } from "./fixture.ts";
import { buildDictionary, LEVELS, type Level } from "./dictionary.ts";
import { parseOperators, search, type Filter } from "./search.ts";
import { editDistance, fold, letterSet, mayBeClose } from "./text.ts";

const dict = buildDictionary(demoReleases());
const all: Filter = { levels: new Set(LEVELS) };
const first = (q: string, f: Filter = all) => {
  const h = search(dict, q, f)[0];
  return h && [h.term.code, h.kind];
};

test("folds umlauts, sharp s, accents and punctuation", () => {
  expect(fold("Übelkeit (große)")).toBe("uebelkeit grosse");
  expect(fold("U\u0308belkeit")).toBe("uebelkeit");
  expect(fold("Fièvre")).toBe("fievre");
});

test.each([
  ["übelkeit", "90001006", "exact"],
  ["Uebelkeit", "90001006", "exact"],
  ["nausea", "90001006", "exact"],
  ["Kopfschmerzen", "90001001", "variant"],
  ["Infarction, myocardial", "90001004", "variant"],
  ["Herzinfarkt", "90001004", "synonym"],
  ["heart attack", "90001004", "synonym"],
  ["Migrene", "90001002", "fuzzy"],
  ["Myokardinfrakt", "90001004", "fuzzy"],
  ["Morgendliche Ubelkeit", "90002007", "fuzzy"],
  ["90001007", "90001007", "code"],
  ["pochend", "90002001", "contains"],
  ["starke Kopfschmerzen seit gestern", "90001001", "partial"],
])("%s -> %s (%s)", (q, code, kind) => expect(first(q)).toEqual([code, kind]));

test("a German name on two codes gives two exact hits", () => {
  expect(search(dict, "Kreislaufstörung", all).filter((h) => h.kind === "exact")).toHaveLength(2);
});

test("filters by level, SOC and currency", () => {
  const llt: Filter = { levels: new Set<Level>(["LLT"]) };
  expect(search(dict, "Kopfweh NNB", llt).some((h) => h.term.code === "90002002")).toBe(false);
  expect(first("Kopfweh NNB", { ...llt, nonCurrent: true })).toEqual(["90002002", "exact"]);
  expect(search(dict, "Kopfschmerz", { ...all, soc: "90000004" })).toEqual([]);
});

test("does not list the LLT that repeats its PT", () => {
  expect(search(dict, "Kopfschmerz", all).filter((h) => h.term.code === "90001001").map((h) => h.term.level)).toEqual(["PT"]);
});

test("ignores queries without content", () => {
  for (const q of ["", " ", "a", "?!"]) expect(search(dict, q, all)).toEqual([]);
});

test("edit distance counts a swap once and stops at the limit", () => {
  expect(editDistance("infarkt", "infrakt", 2)).toBe(1);
  expect(editDistance("abc", "xyz", 1)).toBe(2);
  // the banded version must agree with the plain definition
  const plain = (a: string, b: string): number => {
    const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++) {
        d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + Number(a[i - 1] !== b[j - 1]));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
      }
    return d[a.length]![b.length]!;
  };
  const words = Array.from({ length: 243 }, (_, n) => n.toString(3).padStart(5, "0").slice(n % 3));
  for (const a of words) for (const b of words) for (const max of [1, 2]) {
    if (editDistance(a, b, max) !== Math.min(plain(a, b), max + 1)) throw new Error([a, b, max].join(" "));
    if (plain(a, b) <= max && !mayBeClose(letterSet(a), letterSet(b), max)) throw new Error("wrongly skipped " + a + " " + b);
  }
});

test("AND, OR and NOT are judged on one name in the chosen language", () => {
  const names = (q: string, operators: string | undefined = "de") => search(dict, q, { levels: new Set(LEVELS), nonCurrent: true, operators }).map((h) => h.term.names.de);
  expect(names("kopf NOT schmerz")).toContain("Kopfweh NNB");
  expect(names("kopf NICHT schmerz")).not.toContain("Kopfschmerz");
  expect(names("akut UND infarkt")).toEqual(["Akuter Myokardinfarkt"]);
  expect(names("migrän ODER ausschlag")).toEqual(expect.arrayContaining(["Migräne", "Ausschlag"]));
  expect(names("headache OR nausea")).toEqual([]); // English words while German is shown
  expect(parseOperators("Schmerz NICHT Kopf NICHT Bauch")).toEqual([{ all: ["schmerz"], none: ["kopf", "bauch"] }]);
  expect(parseOperators("Schmerz NOT NOT Kopf")).toBeUndefined();
  expect(parseOperators("Schmerz AND")).toBeUndefined();
  expect(parseOperators("NOT Schmerz")).toBeUndefined();
  expect(parseOperators("Schmerz and Fieber")).toBeUndefined();
});
