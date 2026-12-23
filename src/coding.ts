import { keyOf, nameOf, primaryPath, type Dictionary, type Level, type Term } from "./dictionary.ts";
import { search, type Hit, type Kind } from "./search.ts";

export interface SourceRow {
  line: number;
  id: string;
}

export type Status = "pending" | "accepted" | "recoded" | "rejected";

/** One distinct verbatim text; a decision applies to all source rows with exactly this text. */
export interface Item {
  verbatim: string;
  rows: SourceRow[];
  hits: Hit[];
  status: Status;
  code?: string; // chosen LLT
  decidedAt?: string;
}

/** The dictionary is part of the session: switching the version elsewhere cannot change codes already chosen here. */
export interface Session {
  source: string;
  dict: Dictionary;
  items: Item[];
  savedCoded: boolean; // coded list exported since the last change
  savedOpen: boolean; // pending and rejected list exported since the last change
  savedDraft: boolean; // draft saved since the last change
}

/** Decisions that would be lost: codes live in one export file, rejections in the other. */
export const isUnsaved = (s: Session) => !s.savedDraft && s.items.some((i) => (i.code ? !s.savedCoded : i.status === "rejected" && !s.savedOpen));

/** The session with new decisions, which are not saved anywhere yet. */
export const withItems = (s: Session, items: Item[]): Session => ({ ...s, items, savedCoded: false, savedOpen: false, savedDraft: false });

const LLT_ONLY: ReadonlySet<Level> = new Set(["LLT"]);
const MAX_SUGGESTIONS = 8;

export function groupRows(rows: { line: number; id: string; verbatim: string }[]): Item[] {
  const byText = new Map<string, Item>();
  for (const { line, id, verbatim } of rows) {
    const text = verbatim.trim();
    if (!text) continue;
    const item = byText.get(text);
    if (item) item.rows.push({ line, id });
    else byText.set(text, { verbatim: text, rows: [{ line, id }], hits: [], status: "pending" });
  }
  return [...byText.values()];
}

export const suggest = (dict: Dictionary, verbatim: string): Hit[] =>
  search(dict, verbatim, { levels: LLT_ONLY, nonCurrent: true, stopAtExact: true }).slice(0, MAX_SUGGESTIONS);

export const lltOf = (dict: Dictionary, code: string): Term | undefined => dict.terms.get(keyOf("LLT", code));

/** Only a current LLT whose PT has a primary SOC path may be used as a code. */
export function isCodable(dict: Dictionary, llt: Term | undefined): llt is Term {
  return !!llt && llt.level === "LLT" && llt.current && !!llt.pt && dict.terms.has(keyOf("PT", llt.pt)) && !!primaryPath(dict, llt.pt);
}

export function decide(dict: Dictionary, item: Item, code: string, now = new Date()): Item {
  if (!isCodable(dict, lltOf(dict, code))) throw new Error(`LLT ${code} is not codable`);
  return { ...item, code, status: item.hits[0]?.term.code === code ? "accepted" : "recoded", decidedAt: now.toISOString() };
}
export const reject = (item: Item, now = new Date()): Item => ({ ...item, code: undefined, status: "rejected", decidedAt: now.toISOString() });
export const reset = (item: Item): Item => ({ ...item, code: undefined, status: "pending", decidedAt: undefined });

/** Safe for bulk acceptance: identical text including case, exactly one exact candidate, and codable. */
export function isUnambiguous(dict: Dictionary, item: Item): boolean {
  const exact = item.hits.filter((h) => h.kind === "exact");
  const only = exact[0];
  return item.status === "pending" && exact.length === 1 && isCodable(dict, only!.term) && Object.values(only!.term.names).includes(item.verbatim);
}

const matchKind = (item: Item): Kind | "manual" => item.hits.find((h) => h.term.code === item.code)?.kind ?? "manual";

export const CODED_HEADER = ["source", "row", "id", "verbatim", "llt_code", "llt_name", "pt_code", "pt_name", "hlt_code", "hlt_name", "hlgt_code", "hlgt_name", "soc_code", "soc_name", "meddra_version", "language", "match", "decision", "decided_at"];
export const EXCEPTION_HEADER = ["source", "row", "id", "verbatim", "status", "suggested_llt_code", "suggested_llt_name", "suggested_llt_current", "match", "meddra_version", "language"];

const bySourceRow = (a: (string | number)[], b: (string | number)[]) => Number(a[1]) - Number(b[1]);

export function codedRows(s: Session, lang: string): (string | number)[][] {
  const rows = s.items.flatMap((item) => {
    if (!item.code) return [];
    const llt = lltOf(s.dict, item.code)!;
    const path = primaryPath(s.dict, llt.pt!)!;
    const pair = (level: Level, code: string) => [code, nameOf(s.dict.terms.get(keyOf(level, code))!, lang)];
    const coded = [...pair("LLT", llt.code), ...pair("PT", llt.pt!), ...pair("HLT", path.hlt), ...pair("HLGT", path.hlgt), ...pair("SOC", path.soc)];
    return item.rows.map((r) => [s.source, r.line, r.id, item.verbatim, ...coded, s.dict.version, lang, matchKind(item), item.status, item.decidedAt!]);
  });
  return [CODED_HEADER, ...rows.sort(bySourceRow)];
}

export function exceptionRows(s: Session, lang: string): (string | number)[][] {
  const rows = s.items
    .filter((item) => !item.code)
    .flatMap((item) => {
      const top = item.hits[0];
      return item.rows.map((r) => [s.source, r.line, r.id, item.verbatim, item.status, top?.term.code ?? "", top ? nameOf(top.term, lang) : "", top ? (top.term.current ? "Y" : "N") : "", top?.kind ?? "", s.dict.version, lang]);
    });
  return [EXCEPTION_HEADER, ...rows.sort(bySourceRow)];
}
