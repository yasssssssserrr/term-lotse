import { buildDictionary, LEVELS, makeRelease } from "./dictionary.ts";
import { indexOf, search } from "./search.ts";

// MedDRA has about 80,000 LLTs; this uses more, in two languages, with invented words
const SYL = ["ka", "lor", "mi", "tan", "ves", "pu", "rig", "sol", "ne", "dax", "fi", "gor"];
const word = (n: number) => Array.from({ length: 4 }, (_, i) => SYL[Math.floor(n / 12 ** i) % 12]).join("");
const COUNT = 100_000;

function release(lang: "German" | "English") {
  const suffix = lang === "German" ? "itis" : "osis";
  const llt: string[] = [];
  const hier: string[] = [];
  for (let i = 0; i < COUNT; i++) {
    const pt = 20_000_000 + Math.floor(i / 4) * 4;
    const name = word(i) + suffix + " " + word(i * 7 + 3);
    llt.push([20_000_000 + i, name, pt, "", "", "", "", "", "", "Y", "", ""].join("$"));
    if (i % 4 === 0) hier.push([pt, 30_000_000 + (i % 1700), 31_000_000 + (i % 330), 32_000_000 + (i % 27), name, "hlt", "hlgt", "soc", "s", "", 1, "Y", ""].join("$"));
  }
  return makeRelease(lang, { "meddra_release.asc": "1.0$" + lang + "$", "llt.asc": llt.join("\n"), "mdhier.asc": hier.join("\n") }, "UTF-8");
}

test("stays usable at full dictionary size", () => {
  const time = <T>(label: string, run: () => T): [T, number] => {
    const start = performance.now();
    const result = run();
    const ms = performance.now() - start;
    if (process.env.SPEED) console.info(label, Math.round(ms), "ms");
    return [result, ms];
  };
  const [dict] = time("build", () => buildDictionary([release("German"), release("English")]));
  time("index", () => indexOf(dict));
  const levels = new Set(LEVELS);
  for (const q of ["kakakakaitis tankakaka", "lormi", "kakakakaitsi tankakaka", "tanvesitis und solnedax"]) {
    const [, ms] = time(q, () => search(dict, q, { levels }));
    expect(ms).toBeLessThan(3000); // generous for slow CI machines
  }
}, 60_000);
