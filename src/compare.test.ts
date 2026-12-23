import { compareVersions, relatedKeys } from "./compare.ts";
import { demoReleases, DEMO_VERSION } from "./demo.ts";
import { buildDictionary } from "./dictionary.ts";

const all = demoReleases();
const old = buildDictionary(all.filter((r) => r.version === DEMO_VERSION));
const next = buildDictionary(all.filter((r) => r.version === "Demo 2"));
const { changes } = compareVersions(old, next, "de");
const of = (kind: string) => changes.filter((c) => c.kind === kind).map((c) => c.name);

test("a version has no changes against itself", () => expect(compareVersions(old, old, "de").changes).toEqual([]));

test("finds every planned difference between the demo versions once", () => {
  expect(of("added")).toEqual(["Anhaltende Beschwerden nach COVID-19", "Long COVID"]);
  expect(of("removed")).toEqual([]);
  expect(of("renamed")).toEqual(["Rachenschmerzen"]);
  expect(of("noncurrent")).toEqual(["Kreislaufstörung"]);
  expect(of("current")).toEqual(["Kopfweh NNB"]);
  expect(of("moved")).toEqual(["Abgeschlagenheit"]);
  expect(of("demoted")).toEqual(["Clusterkopfschmerz"]);
  expect(of("primary")).toEqual(["Hirninfarkt"]);
  expect(of("paths")).toEqual(["Harnwegsinfektion"]);
  expect(of("smq")).toEqual(["Cholestase"]);
  expect(changes.find((c) => c.kind === "moved")).toMatchObject({ before: "Ermüdung", after: "Unwohlsein" });
});

test("the other direction turns a demotion into a promotion and an addition into a removal", () => {
  const back = compareVersions(next, old, "de").changes;
  expect(back.filter((c) => c.kind === "promoted").map((c) => c.name)).toEqual(["Clusterkopfschmerz"]);
  expect(back.filter((c) => c.kind === "removed")).toHaveLength(2);
});

test("names are only compared in shared languages", () => {
  const german = buildDictionary(all.filter((r) => r.key === `${DEMO_VERSION}|de`));
  const english = buildDictionary(all.filter((r) => r.key === "Demo 2|en"));
  const result = compareVersions(german, english, "de");
  expect(result.sharedLangs).toEqual([]);
  expect(result.changes.filter((c) => c.kind === "renamed")).toEqual([]);
});

test("a change of the PT concerns its LLTs", () => {
  const llt = [...old.terms.values()].find((x) => x.names.de === "Ischämischer Schlaganfall")!;
  const keys = new Set(relatedKeys(old, llt.key));
  expect(changes.filter((c) => keys.has(c.key)).map((c) => c.kind)).toEqual(["primary"]);
});
