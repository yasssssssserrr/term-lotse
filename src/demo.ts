import { makeRelease, type Release } from "./dictionary.ts";
import { DEMO_QUERIES, DEMO_TERMS } from "./demo-data.ts";

export const DEMO_VERSION = "Demo 1";
const DEMO_NEXT = "Demo 2";
export const isDemo = (version: string) => version === DEMO_VERSION || version === DEMO_NEXT;

type Names = string; // "de|en"
interface Node { code: string; names: Names; parent?: Node }
interface DemoTerm { code: string; names: Names; paths: Node[]; llts: { code: string; names: Names; current: boolean }[] }
interface Demo { areas: Node[]; subgroups: Node[]; terms: DemoTerm[]; queries: typeof DEMO_QUERIES }

function parse(): Demo {
  const demo: Demo = { areas: [], subgroups: [], terms: [], queries: DEMO_QUERIES };
  const second: [DemoTerm, string][] = [];
  let group: Node | undefined;
  let groups = 0;
  let llts = 0;
  for (const line of DEMO_TERMS.trim().split("\n")) {
    const [, marks = "", rest = ""] = /^(#*)\s*(.*)$/.exec(line)!;
    if (marks === "#") demo.areas.push({ code: String(91_000_001 + demo.areas.length), names: rest });
    else if (marks === "##") group = { code: String(92_000_001 + groups++), names: rest, parent: demo.areas.at(-1)! };
    else if (marks === "###") demo.subgroups.push({ code: String(93_000_001 + demo.subgroups.length), names: rest, parent: group! });
    else {
      const [names = "", ...more] = rest.split("; ");
      const term: DemoTerm = { code: String(94_000_001 + demo.terms.length), names, paths: [demo.subgroups.at(-1)!], llts: [] };
      term.llts.push({ code: term.code, names, current: true });
      for (const m of more) {
        if (m.startsWith("@")) second.push([term, m.slice(1)]);
        else term.llts.push({ code: String(95_000_001 + llts++), names: m.replace(/^-/, ""), current: !m.startsWith("-") });
      }
      demo.terms.push(term);
    }
  }
  for (const [term, name] of second) term.paths.push(demo.subgroups.find((s) => s.names.startsWith(`${name}|`))!);
  return demo;
}

const named = <T extends { names: Names }>(list: T[], de: string) => list.find((x) => x.names.startsWith(`${de}|`))!;

/** The second version differs in one example of every kind of change that the comparison reports. */
function nextVersion(): Demo {
  const demo = parse();
  const term = (de: string) => named(demo.terms, de);
  const move = (from: DemoTerm, llt: string, to: DemoTerm) => {
    const found = named(from.llts, llt);
    from.llts = from.llts.filter((l) => l !== found);
    to.llts.push(found);
  };
  term("Schmerzen im Rachen").names = term("Schmerzen im Rachen").llts[0]!.names = "Rachenschmerzen|Oropharyngeal soreness"; // renamed
  named(term("Schwindelgefühl").llts, "Kreislaufstörung").current = false; // no longer current
  named(term("Kopfschmerz").llts, "Kopfweh NNB").current = true; // current again
  move(term("Ermüdung"), "Abgeschlagenheit", term("Unwohlsein")); // other PT
  term("Hirninfarkt").paths.reverse(); // other primary area
  term("Harnwegsinfektion").paths.pop(); // second path dropped
  const demoted = term("Clusterkopfschmerz"); // PT becomes an LLT
  term("Kopfschmerz").llts.push(...demoted.llts);
  demo.terms = demo.terms.filter((x) => x !== demoted);
  const added = { code: "94900001", names: "Long COVID|Long COVID", current: true }; // new PT with an LLT
  demo.terms.push({ code: added.code, names: added.names, paths: [named(demo.subgroups, "Viren")], llts: [added, { code: "95900001", names: "Anhaltende Beschwerden nach COVID-19|Lasting problems after COVID-19", current: true }] });
  demo.queries = demo.queries.map((q) => (q.name.startsWith("Leberschaden") ? { ...q, narrow: [...q.narrow, "Cholestase"], broad: q.broad.filter((b) => b !== "Cholestase") } : q));
  return demo;
}

function files(demo: Demo, version: string, n: 0 | 1): Record<string, string> {
  const pick = (names: Names) => names.split("|")[n]!;
  const lines = (rows: (string | number)[][]) => rows.map((r) => `${r.join("$")}$\r\n`).join("");
  const smq = (i: number) => String(96_000_001 + i);
  return {
    "meddra_release.asc": lines([[version, n ? "English" : "German", "", "", ""]]),
    "intl_ord.asc": lines(demo.areas.map((a, i) => [i + 1, a.code])),
    "mdhier.asc": lines(demo.terms.flatMap((t) => t.paths.map((p, i) => {
      const [group, area] = [p.parent!, p.parent!.parent!];
      return [t.code, p.code, group.code, area.code, pick(t.names), pick(p.names), pick(group.names), pick(area.names), "", "", t.paths[0]!.parent!.parent!.code, i ? "N" : "Y"];
    }))),
    "llt.asc": lines(demo.terms.flatMap((t) => t.llts.map((l) => [l.code, pick(l.names), t.code, "", "", "", "", "", "", l.current ? "Y" : "N", ""]))),
    "smq_list.asc": lines(demo.queries.map((q, i) => [smq(i), pick(q.name), q.parent === undefined ? 1 : 2, pick(q.text), "Demo", "", version, "A", "N"])),
    "smq_content.asc": lines(demo.queries.flatMap((q, i) => [
      ...(q.parent === undefined ? [] : [[smq(q.parent), smq(i), 0, 0, "", 0, "A", version, version]]),
      ...[...q.narrow.map((x) => [x, 2] as const), ...q.broad.map((x) => [x, 1] as const)].map(([de, scope]) => [smq(i), named(demo.terms, de).code, 4, scope, "A", 0, "A", version, version]),
    ])),
  };
}

export const demoReleases = (): Release[] =>
  ([[parse(), DEMO_VERSION], [nextVersion(), DEMO_NEXT]] as const).flatMap(([demo, version]) =>
    ([0, 1] as const).map((n) => makeRelease(`${version} ${n ? "en" : "de"}`, files(demo, version, n), "UTF-8")));
