// Reads MedDRA ASCII releases ("$"-separated .asc files). Field positions follow the MSSO Distribution File Format Document.
export type Level = "SOC" | "HLGT" | "HLT" | "PT" | "LLT" | "SMQ";
export const LEVELS: readonly Level[] = ["SOC", "HLGT", "HLT", "PT", "LLT", "SMQ"];

const REQUIRED = ["llt.asc", "mdhier.asc"];
export const WANTED = [...REQUIRED, "intl_ord.asc", "smq_list.asc", "smq_content.asc", "meddra_release.asc"];

/** One language of one version, as stored in the browser. */
export interface Release {
  key: string;
  version: string;
  lang: string;
  folder: string;
  encoding: string;
  files: Record<string, string>;
}

export interface Term {
  key: string;
  level: Level;
  code: string;
  names: Record<string, string>; // by language
  current: boolean; // LLT currency, SMQ status
  pt?: string; // parent PT code of an LLT
}

export interface Path {
  soc: string;
  hlgt: string;
  hlt: string;
  primary: boolean;
}

export interface SmqMember {
  key: string; // PT, LLT or child SMQ
  scope: "broad" | "narrow" | "child";
  category: string;
  weight: string;
  active: boolean;
}

export interface Smq {
  level: string;
  description: string;
  source: string;
  note: string;
  algorithm: string;
  members: SmqMember[];
}

export interface Dictionary {
  version: string;
  langs: string[];
  terms: Map<string, Term>;
  paths: Map<string, Path[]>; // by PT code
  children: Map<string, string[]>;
  parents: Map<string, string[]>;
  socs: string[]; // keys in international order
  smqs: Map<string, Smq>; // by SMQ code
  smqsOf: Map<string, { smq: string; member: SmqMember }[]>; // by term key
  skippedLines: number;
}

export const keyOf = (level: Level, code: string) => `${level}:${code}`;

/** The term name in the wanted language, else in any language that has it. */
export const nameOf = (term: Term, lang: string) => term.names[lang] ?? Object.values(term.names)[0] ?? "";

const LANGUAGES: [RegExp, string][] = [
  [/german|deutsch/i, "de"], [/english|englisch/i, "en"], [/french|fran[cç]ais/i, "fr"], [/spanish|espa[nñ]ol/i, "es"],
  [/italian/i, "it"], [/portuguese/i, "pt"], [/dutch|nederlands/i, "nl"], [/czech/i, "cs"], [/hungarian/i, "hu"],
  [/swedish/i, "sv"], [/finnish/i, "fi"], [/greek/i, "el"], [/polish/i, "pl"], [/croatian/i, "hr"], [/danish/i, "da"],
  [/estonian/i, "et"], [/latvian/i, "lv"], [/lithuanian/i, "lt"], [/slovak/i, "sk"], [/slovenian/i, "sl"],
  [/romanian/i, "ro"], [/bulgarian/i, "bg"], [/norwegian/i, "no"], [/icelandic/i, "is"],
  [/japanese/i, "ja"], [/chinese/i, "zh"], [/korean/i, "ko"], [/russian/i, "ru"], [/arabic/i, "ar"],
];
const languageIn = (s: string) => LANGUAGES.find(([re]) => re.test(s))?.[1];

/** Folder of one release -> Release; version and language come from meddra_release.asc, else from the folder name. */
export function makeRelease(folder: string, files: Record<string, string>, encoding: string): Release {
  const missing = REQUIRED.filter((f) => !files[f]?.trim());
  if (missing.length) throw new Error(`${folder}: ${missing.join(", ")}`);
  const [declaredVersion = "", declaredLang = ""] = (files["meddra_release.asc"] ?? "").split(/\r?\n/)[0]!.split("$").map((s) => s.trim());
  const m = /(?:^|\D)(\d{2})[._]?([01])(?:\D|$)/.exec(folder);
  const version = declaredVersion || (m ? `${m[1]}.${m[2]}` : folder);
  const lang = languageIn(declaredLang) ?? (declaredLang || (languageIn(folder) ?? folder));
  return { key: `${version}|${lang}`, version, lang, folder, encoding, files };
}

function add<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

const SCOPES: Record<string, SmqMember["scope"]> = { "0": "child", "1": "broad", "2": "narrow" };
const MEMBER_LEVELS: Record<string, Level> = { "0": "SMQ", "4": "PT", "5": "LLT" };

/** Merges the languages of one version into a single dictionary; terms are joined by code. */
export function buildDictionary(releases: Release[]): Dictionary {
  const terms = new Map<string, Term>();
  const paths = new Map<string, Path[]>();
  const smqs = new Map<string, Smq>();
  const smqsOf: Dictionary["smqsOf"] = new Map();
  const childSets = new Map<string, Set<string>>();
  const order = new Map<string, number>();
  const seenPaths = new Set<string>();
  const seenMembers = new Set<string>();
  let skippedLines = 0;

  const rows = (r: Release, file: string, fields: number, codeFields = 1): string[][] => {
    let text = r.files[file] ?? "";
    // SMQ descriptions are free text: a line that does not start with a code continues the one before
    if (file === "smq_list.asc") text = text.replace(/(?:\r?\n)+(?!\d{8}\$|\r?\n|$)/g, " ");
    return text.split(/\r?\n/).flatMap((line) => {
      if (!line.trim()) return [];
      const f = line.split("$").map((s) => s.trim());
      if (f.length >= fields && f.slice(0, codeFields).every((c) => /^\d+$/.test(c))) return [f];
      skippedLines++;
      return [];
    });
  };
  const put = (lang: string, level: Level, code: string, name: string, extra: Partial<Term> = {}): string => {
    const key = keyOf(level, code);
    const old = terms.get(key);
    if (!old) terms.set(key, { key, level, code, current: true, ...extra, names: { [lang]: name } });
    else old.names[lang] ??= name;
    return key;
  };
  const link = (parent: string, child: string) => {
    const set = childSets.get(parent);
    if (set) set.add(child);
    else childSets.set(parent, new Set([child]));
  };

  for (const r of releases) {
    for (const f of rows(r, "mdhier.asc", 12, 4)) {
      const [pt, hlt, hlgt, soc] = f as [string, string, string, string];
      const keys = [put(r.lang, "SOC", soc, f[7]!), put(r.lang, "HLGT", hlgt, f[6]!), put(r.lang, "HLT", hlt, f[5]!), put(r.lang, "PT", pt, f[4]!)];
      keys.slice(1).forEach((k, i) => link(keys[i]!, k));
      const id = `${pt}|${hlt}|${hlgt}|${soc}`;
      if (seenPaths.has(id)) continue;
      seenPaths.add(id);
      add(paths, pt, { soc, hlgt, hlt, primary: f[11] === "Y" });
    }
    for (const f of rows(r, "llt.asc", 10)) {
      const key = put(r.lang, "LLT", f[0]!, f[1]!, { pt: f[2]!, current: f[9] === "Y" });
      link(keyOf("PT", f[2]!), key);
    }
    for (const f of rows(r, "intl_ord.asc", 2, 2)) order.set(keyOf("SOC", f[1]!), Number(f[0]));
    for (const f of rows(r, "smq_list.asc", 8)) {
      put(r.lang, "SMQ", f[0]!, f[1]!, { current: f[7] === "A" });
      if (!smqs.has(f[0]!)) smqs.set(f[0]!, { level: f[2]!, description: f[3]!, source: f[4]!, note: f[5]!, algorithm: f[8] ?? "", members: [] });
    }
    for (const f of rows(r, "smq_content.asc", 7, 3)) {
      const level = MEMBER_LEVELS[f[2]!];
      const scope = SCOPES[f[3]!];
      const smq = smqs.get(f[0]!);
      if (!level || !scope || !smq) {
        skippedLines++;
        continue;
      }
      const id = f.slice(0, 7).join("|");
      if (seenMembers.has(id)) continue;
      seenMembers.add(id);
      const member: SmqMember = { key: keyOf(level, f[1]!), scope, category: f[4]!, weight: f[5]!, active: f[6] === "A" };
      smq.members.push(member);
      add(smqsOf, member.key, { smq: f[0]!, member });
      if (level === "SMQ") link(keyOf("SMQ", f[0]!), member.key);
    }
  }

  const langs = [...new Set(releases.map((r) => r.lang))].sort();
  const byName = (a: string, b: string) => nameOf(terms.get(a)!, langs[0]!).localeCompare(nameOf(terms.get(b)!, langs[0]!), langs[0]!.length === 2 ? langs[0] : undefined);
  const children = new Map<string, string[]>();
  const parents = new Map<string, string[]>();
  for (const [parent, set] of childSets) {
    if (!terms.has(parent)) continue;
    const list = [...set].filter((k) => terms.has(k)).sort(byName);
    children.set(parent, list);
    for (const child of list) add(parents, child, parent);
  }
  const socs = [...terms.values()].filter((x) => x.level === "SOC").map((x) => x.key);
  socs.sort((a, b) => (order.get(a) ?? 999) - (order.get(b) ?? 999) || byName(a, b));
  return { version: releases[0]!.version, langs, terms, paths, children, parents, socs, smqs, smqsOf, skippedLines };
}

/** PT code of a PT or LLT. */
export const ptOf = (term: Term) => (term.level === "PT" ? term.code : term.pt);

export const primaryPath = (dict: Dictionary, ptCode: string) => dict.paths.get(ptCode)?.find((p) => p.primary);

/** SOC codes a term belongs to, over all its paths. */
export function socsOf(dict: Dictionary, term: Term): Set<string> {
  if (term.level === "SOC") return new Set([term.code]);
  const pt = ptOf(term);
  if (pt) return new Set((dict.paths.get(pt) ?? []).map((p) => p.soc));
  if (term.level === "SMQ") return new Set();
  return new Set((dict.parents.get(term.key) ?? []).flatMap((k) => [...socsOf(dict, dict.terms.get(k)!)]));
}

/** SMQs of a term; an LLT also inherits those of its PT. */
export function smqsFor(dict: Dictionary, term: Term): { smq: string; member: SmqMember; inherited: boolean }[] {
  const own = (dict.smqsOf.get(term.key) ?? []).map((x) => ({ ...x, inherited: false }));
  if (term.level !== "LLT" || !term.pt) return own;
  return [...own, ...(dict.smqsOf.get(keyOf("PT", term.pt)) ?? []).map((x) => ({ ...x, inherited: true }))];
}

/** One row per term: a term in several child SMQs counts once, as narrow if any of them says so. */
export function distinctMembers(rows: { member: SmqMember }[]): SmqMember[] {
  const byKey = new Map<string, SmqMember>();
  for (const { member } of rows) if (!byKey.has(member.key) || member.scope === "narrow") byKey.set(member.key, member);
  return [...byKey.values()];
}

/** PT/LLT members of an SMQ including those of its child SMQs; safe against cycles. */
export function expandSmq(dict: Dictionary, code: string, withInactive = false, visited = new Set<string>()): { via: string; member: SmqMember }[] {
  if (visited.has(code)) return [];
  visited.add(code);
  const members = (dict.smqs.get(code)?.members ?? []).filter((m) => m.active || withInactive);
  return members.flatMap((member) =>
    member.key.startsWith("SMQ:") ? expandSmq(dict, member.key.slice(4), withInactive, visited) : [{ via: code, member }],
  );
}
