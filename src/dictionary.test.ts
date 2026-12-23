import { demoFiles, demoReleases } from "./fixture.ts";
import { buildDictionary, distinctMembers, expandSmq, makeRelease, nameOf, primaryPath, smqsFor, socsOf } from "./dictionary.ts";
import { decode } from "./text.ts";

const dict = buildDictionary(demoReleases());
const term = (key: string) => dict.terms.get(key)!;

test("joins German and English of one version by code", () => {
  expect(dict.langs).toEqual(["de", "en"]);
  expect(term("PT:90001006").names).toEqual({ de: "Übelkeit", en: "Nausea" });
  expect(nameOf(term("PT:90001006"), "fr")).toBe("Übelkeit");
  expect(dict.skippedLines).toBe(0);
});

test("keeps every SOC path of a PT and marks the primary one", () => {
  expect(dict.paths.get("90001002")).toHaveLength(2);
  expect(primaryPath(dict, "90001002")!.soc).toBe("90000001");
  expect([...socsOf(dict, term("LLT:90002003"))].sort()).toEqual(["90000001", "90000002"]);
});

test("SOCs follow the international order file, not the alphabet", () => {
  const files = { ...demoFiles("en"), "intl_ord.asc": "2$90000001$\n1$90000004$\n3$90000002$\n4$90000003$\n" };
  expect(buildDictionary([makeRelease("x", files, "UTF-8")]).socs[0]).toBe("SOC:90000004");
});

test("reads LLT currency and parent", () => {
  expect(term("LLT:90002002")).toMatchObject({ current: false, pt: "90001001" });
});

test("expands child SMQs and survives a cycle", () => {
  expect(expandSmq(dict, "90009001")).toHaveLength(3); // without the inactive member
  expect(expandSmq(dict, "90009001", true).map((x) => x.member.key).sort()).toEqual(["LLT:90002002", "PT:90001003", "PT:90001004", "PT:90001005"]);
  const files = demoFiles("en");
  files["smq_content.asc"] += "90009002$90009001$0$0$A$0$A$1$1$\r\n";
  const cyclic = buildDictionary([makeRelease("x", files, "UTF-8")]);
  expect(expandSmq(cyclic, "90009001", true)).toHaveLength(4);
});

test("a term in two child SMQs counts once, as narrow", () => {
  const files = demoFiles("en");
  files["smq_content.asc"] += "90009002$90001003$4$2$A$0$A$1$1$\r\n"; // already broad in the parent
  const rows = expandSmq(buildDictionary([makeRelease("x", files, "UTF-8")]), "90009001");
  expect(rows).toHaveLength(4);
  const terms = distinctMembers(rows);
  expect(terms).toHaveLength(3);
  expect(terms.find((m) => m.key === "PT:90001003")!.scope).toBe("narrow");
});

test("an LLT inherits the SMQs of its PT", () => {
  expect(smqsFor(dict, term("LLT:90002005"))).toMatchObject([{ smq: "90009002", inherited: true, member: { scope: "narrow" } }]);
});

test("version and language fall back to the folder name", () => {
  const files = { ...demoFiles("de"), "meddra_release.asc": "" };
  expect(makeRelease("MedDRA_29_1_German/MedAscii", files, "UTF-8")).toMatchObject({ version: "29.1", lang: "de" });
  expect(makeRelease("ascii-290", files, "UTF-8").version).toBe("29.0");
});

test("a missing required file is named", () => {
  expect(() => makeRelease("ordner", { "llt.asc": "x" }, "UTF-8")).toThrow("ordner: mdhier.asc");
});

test("counts unreadable lines and joins wrapped SMQ descriptions", () => {
  const files = demoFiles("en");
  files["llt.asc"] += "broken line\r\n";
  files["smq_list.asc"] = "90009001$Demo$1$first part\r\n\r\nsecond part$$$1$A$N$\r\n90009002$Demo 2$2$x$$$1$A$N$\r\n";
  const d = buildDictionary([makeRelease("x", files, "UTF-8")]);
  expect(d.skippedLines).toBe(1);
  expect(d.smqs.get("90009001")!.description).toBe("first part second part");
});

test("decodes Windows-1252 files with umlauts", () => {
  expect(decode(new Uint8Array([0xdc, 0x62, 0x65, 0x6c]))).toEqual({ text: "Übel", encoding: "Windows-1252" });
  expect(decode(new TextEncoder().encode("Übel"))).toEqual({ text: "Übel", encoding: "UTF-8" });
});
