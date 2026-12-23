import { compareVersions, relatedKeys } from "./compare.ts";
import { demoReleases, DEMO_VERSION } from "./demo.ts";
import { buildDictionary, makeRelease } from "./dictionary.ts";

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
  expect(keys.size).toBe(relatedKeys(old, llt.key).length);
  expect(changes.filter((c) => keys.has(c.key)).map((c) => c.kind)).toEqual(["primary"]);
});

/** Small dictionary: "pt hlt" per PT, "llt pt" per extra LLT, "smq pt" per member. */
function mini(version: string, pts: string[], llts: string[] = [], smqs?: string[]) {
  const row = (...f: string[]) => f.join("$") + "$";
  const split = (list: string[]) => list.map((x) => x.split(" ") as [string, string]);
  return buildDictionary([makeRelease(version, {
    "meddra_release.asc": row(version, "German"),
    "mdhier.asc": split(pts).map(([pt, hlt]) => row(pt, hlt, "200", "300", `PT${pt}`, `HLT${hlt}`, "G", "S", "", "", "300", "Y")).join("\n"),
    "llt.asc": [...split(pts).map(([pt]) => [pt, pt] as const), ...split(llts)].map(([llt, pt]) => row(llt, `T${llt}`, pt, "", "", "", "", "", "", "Y", "")).join("\n"),
    ...(smqs && {
      "smq_list.asc": [...new Set(split(smqs).map(([s]) => s))].map((s) => row(s, `Q${s}`, "1", "", "", "", version, "A", "N")).join("\n"),
      "smq_content.asc": split(smqs).map(([s, pt]) => row(s, pt, "4", "2", "A", "0", "A")).join("\n"),
    }),
  }, "UTF-8")]);
}
const kinds = (a: ReturnType<typeof mini>, b: ReturnType<typeof mini>) => compareVersions(a, b, "de").changes.map((c) => `${c.kind} ${c.key}`);

test("a coded LLT that becomes a PT is found through its own code", () => {
  const [a, b] = [mini("1", ["100 10"], ["101 100"]), mini("2", ["100 10", "101 10"])];
  expect(kinds(a, b)).toEqual(["promoted PT:101"]);
  expect(relatedKeys(a, "LLT:101")).toContain("PT:101");
});

test("missing SMQ files on one side do not report every SMQ", () => {
  const [a, b] = [mini("1", ["100 10"], [], ["500 100"]), mini("2", ["100 10"])];
  expect([kinds(a, b), kinds(b, a)]).toEqual([[], []]);
  expect(compareVersions(a, b, "de").smqCompared).toBe(false);
});

test("a new and a removed SMQ also list their members", () => {
  const [a, b] = [mini("1", ["100 10"], [], ["500 100"]), mini("2", ["100 10"], [], ["501 100"])];
  expect(kinds(a, b)).toEqual(["added SMQ:501", "removed SMQ:500", "smq PT:100", "smq PT:100"]);
});

test("a change names the groups it leaves and enters", () => {
  const moved = compareVersions(mini("1", ["100 10", "102 11"]), mini("2", ["100 11", "102 11"]), "de").changes.find((c) => c.key === "PT:100")!;
  expect(moved.groups).toEqual(expect.arrayContaining(["HLT:10", "HLT:11"]));
});
