import { demoReleases, DEMO_VERSION } from "./demo.ts";
import { buildDictionary, primaryPath } from "./dictionary.ts";

test.each([DEMO_VERSION, "Demo 2"])("%s is complete and consistent", (version) => {
  const dict = buildDictionary(demoReleases().filter((r) => r.version === version));
  const terms = [...dict.terms.values()];
  const count = (level: string) => terms.filter((t) => t.level === level).length;
  expect(dict.skippedLines).toBe(0);
  expect(terms.filter((t) => !t.names.de?.trim() || !t.names.en?.trim())).toEqual([]);
  expect(count("PT")).toBeGreaterThan(110);
  expect(count("LLT")).toBeGreaterThan(260);
  for (const t of terms) {
    if (t.level === "LLT") expect(dict.terms.has(`PT:${t.pt}`), t.key).toBe(true);
    if (t.level === "PT") {
      expect(primaryPath(dict, t.code), t.key).toBeDefined();
      expect(dict.paths.get(t.code)!.filter((p) => p.primary), t.key).toHaveLength(1);
    }
  }
  const names = terms.filter((t) => t.level === "PT").map((t) => t.names.de);
  expect(new Set(names).size).toBe(names.length);
});
