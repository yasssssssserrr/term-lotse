// What changed between two versions of the dictionary. Reports only; codes are never carried over by themselves.
import { keyOf, nameOf, primaryPath, type Dictionary, type Level, type Path, type Term } from "./dictionary.ts";

export const CHANGE_KINDS = ["added", "removed", "renamed", "noncurrent", "current", "moved", "demoted", "promoted", "primary", "paths", "smq"] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];

export interface Change {
  kind: ChangeKind;
  key: string;
  level: Level;
  code: string;
  name: string; // in the newer version if it exists there
  before: string;
  after: string;
}

export interface Comparison {
  changes: Change[];
  sharedLangs: string[]; // names can only be compared in these
  smqCompared: boolean;
}

export function compareVersions(old: Dictionary, next: Dictionary, lang: string): Comparison {
  const changes: Change[] = [];
  const sharedLangs = old.langs.filter((l) => next.langs.includes(l));
  const shown = sharedLangs.includes(lang) ? lang : (sharedLangs[0] ?? lang);
  const label = (dict: Dictionary, level: Level, code: string) => {
    const term = dict.terms.get(keyOf(level, code));
    return term ? nameOf(term, shown) : code;
  };
  const add = (kind: ChangeKind, term: Term, before: string, after: string) =>
    changes.push({ kind, key: term.key, level: term.level, code: term.code, name: nameOf(term, shown), before, after });
  const isPt = (dict: Dictionary, code: string) => dict.terms.has(keyOf("PT", code));
  // the LLT that repeats its PT would report everything twice
  const repeatsPt = (dict: Dictionary, term: Term) => term.level === "LLT" && isPt(dict, term.code);
  const parentName = (dict: Dictionary, term: Term) => (term.pt ? label(dict, "PT", term.pt) : "");

  for (const [key, before] of old.terms) {
    const after = next.terms.get(key);
    if (!after) {
      if (before.level === "PT") {
        const llt = next.terms.get(keyOf("LLT", before.code));
        if (llt) add("demoted", llt, "PT", `LLT → ${parentName(next, llt)}`);
        else add("removed", before, nameOf(before, shown), "");
      } else if (!repeatsPt(old, before)) add("removed", before, nameOf(before, shown), "");
      continue;
    }
    if (repeatsPt(old, before) && repeatsPt(next, after)) {
      if (before.current !== after.current) add(after.current ? "current" : "noncurrent", after, after.current ? "N" : "Y", after.current ? "Y" : "N");
      continue;
    }
    const renamed = sharedLangs.filter((l) => before.names[l] !== undefined && after.names[l] !== undefined && before.names[l] !== after.names[l]);
    if (renamed.length) add("renamed", after, renamed.map((l) => before.names[l]).join(" / "), renamed.map((l) => after.names[l]).join(" / "));
    if (before.current !== after.current) add(after.current ? "current" : "noncurrent", after, after.current ? "N" : "Y", after.current ? "Y" : "N");
    if (before.level === "LLT" && before.pt !== after.pt && !isPt(old, before.code) && !isPt(next, after.code)) add("moved", after, parentName(old, before), parentName(next, after));
    if (before.level === "PT") comparePaths(before.code, after);
  }
  for (const [key, term] of next.terms) {
    if (old.terms.has(key) || repeatsPt(next, term)) continue;
    const llt = term.level === "PT" ? old.terms.get(keyOf("LLT", term.code)) : undefined;
    if (llt) add("promoted", term, `LLT → ${parentName(old, llt)}`, "PT");
    else add("added", term, "", nameOf(term, shown));
  }

  function comparePaths(code: string, after: Term): void {
    const route = (dict: Dictionary, p: Path) => [label(dict, "SOC", p.soc), label(dict, "HLGT", p.hlgt), label(dict, "HLT", p.hlt)].join(" › ");
    const id = (p: Path) => `${p.soc}|${p.hlgt}|${p.hlt}|${p.primary}`;
    const [a, b] = [old.paths.get(code) ?? [], next.paths.get(code) ?? []];
    const [oldIds, newIds] = [new Set(a.map(id)), new Set(b.map(id))];
    const [gone, fresh] = [a.filter((p) => !newIds.has(id(p))), b.filter((p) => !oldIds.has(id(p)))];
    if (!gone.length && !fresh.length) return;
    const [pa, pb] = [primaryPath(old, code), primaryPath(next, code)];
    if (pa?.soc !== pb?.soc) add("primary", after, pa ? route(old, pa) : "", pb ? route(next, pb) : "");
    else add("paths", after, gone.map((p) => route(old, p)).join("; "), fresh.map((p) => route(next, p)).join("; "));
  }

  const smqCompared = old.smqs.size > 0 && next.smqs.size > 0;
  if (smqCompared) {
    for (const [code, smq] of next.smqs) {
      const before = old.smqs.get(code);
      if (!before) continue;
      const members = (list: typeof smq.members) => {
        const map = new Map<string, string>();
        for (const m of list) if (m.active) map.set(m.key, [map.get(m.key), [m.scope, m.category, m.weight === "0" ? "" : m.weight].filter(Boolean).join(" ")].filter(Boolean).join(", "));
        return map;
      };
      const [a, b] = [members(before.members), members(smq.members)];
      for (const key of new Set([...a.keys(), ...b.keys()])) {
        const term = next.terms.get(key) ?? old.terms.get(key);
        if (term && a.get(key) !== b.get(key)) add("smq", term, a.has(key) ? `${label(old, "SMQ", code)}: ${a.get(key)}` : "", b.has(key) ? `${label(next, "SMQ", code)}: ${b.get(key)}` : "");
      }
    }
  }
  changes.sort((x, y) => CHANGE_KINDS.indexOf(x.kind) - CHANGE_KINDS.indexOf(y.kind) || x.name.localeCompare(y.name));
  return { changes, sharedLangs, smqCompared };
}

/** Everything above a term in `dict`: a change to any of these keys can matter to it. */
export function relatedKeys(dict: Dictionary, key: string): string[] {
  const term = dict.terms.get(key);
  const pt = term?.level === "LLT" ? term.pt : term?.level === "PT" ? term.code : undefined;
  const path = pt ? primaryPath(dict, pt) : undefined;
  return [key, ...(pt ? [keyOf("PT", pt), keyOf("LLT", pt)] : []), ...(path ? [keyOf("SOC", path.soc), keyOf("HLGT", path.hlgt), keyOf("HLT", path.hlt)] : [])];
}
