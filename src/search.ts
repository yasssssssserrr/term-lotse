import { socsOf, type Dictionary, type Level, type Term } from "./dictionary.ts";
import { rewrites } from "./synonyms.ts";
import { editDistance, fold, letterSet, mayBeClose, stems } from "./text.ts";

/** How a hit was found, best first. */
export const KINDS = ["code", "exact", "variant", "synonym", "contains", "fuzzy", "partial"] as const;
export type Kind = (typeof KINDS)[number];

export interface Hit {
  term: Term;
  name: string; // the name that matched
  lang: string;
  kind: Kind;
  score: number; // 0..1, for "partial" and "fuzzy"
  via?: string; // synonym used
}

export interface Filter {
  levels: ReadonlySet<Level>;
  soc?: string;
  nonCurrent?: boolean;
  /** Skip the slower scans once a current exact match exists (for listings). */
  stopAtExact?: boolean;
  /** Turns on AND, OR and NOT, judged on the name in this language. Off for listings, where "PAIN AND NAUSEA" is just text. */
  operators?: string;
}

interface Entry {
  term: Term;
  name: string;
  lang: string;
  folded: string;
  stems: string[];
  letters: number; // see letterSet
  weight: number; // sum of its word weights
}

interface Index {
  entries: Entry[];
  byLength: Map<number, Entry[]>;
  weights: Map<string, number>; // rare words weigh more
  exact: Map<string, Entry[]>;
  sameWords: Map<string, Entry[]>;
  words: Map<string, Entry[]>;
}

const MIN_QUERY = 2;
const MAX_PARTIAL = 30;
const MIN_PARTIAL_SCORE = 0.2;
const MAX_FUZZY = 30;

const indexes = new WeakMap<Dictionary, Index>();

export function indexOf(dict: Dictionary): Index {
  const known = indexes.get(dict);
  if (known) return known;
  const index: Index = { entries: [], byLength: new Map(), weights: new Map(), exact: new Map(), sameWords: new Map(), words: new Map() };
  const push = <K>(map: Map<K, Entry[]>, key: K, e: Entry) => {
    const list = map.get(key);
    if (list) list.push(e);
    else map.set(key, [e]);
  };
  for (const term of dict.terms.values()) {
    for (const [lang, name] of Object.entries(term.names)) {
      const folded = fold(name);
      const e: Entry = { term, name, lang, folded, stems: stems(folded), letters: letterSet(folded), weight: 0 };
      index.entries.push(e);
      push(index.byLength, folded.length, e);
      push(index.exact, folded, e);
      push(index.sameWords, e.stems.join(" "), e);
      for (const w of e.stems) push(index.words, w, e);
    }
  }
  for (const [w, list] of index.words) index.weights.set(w, Math.log(1 + index.entries.length / (1 + list.length)));
  for (const e of index.entries) e.weight = e.stems.reduce((sum, w) => sum + index.weights.get(w)!, 0);
  indexes.set(dict, index);
  return index;
}

/** Terms that share words with the query, weighted so that rare words count more than frequent ones. */
function partialHits(index: Index, folded: string): { e: Entry; score: number }[] {
  const weight = (w: string) => index.weights.get(w)!;
  const query = stems(folded).filter((w) => w.length > 2 && index.words.has(w)); // unknown words say nothing about which term fits
  const shared = new Map<Entry, number>();
  for (const w of query) for (const e of index.words.get(w) ?? []) shared.set(e, (shared.get(e) ?? 0) + weight(w));
  const total = query.reduce((s, w) => s + weight(w), 0);
  return [...shared]
    .map(([e, s]) => ({ e, score: s / (total + e.weight - s) }))
    .filter((x) => x.score >= MIN_PARTIAL_SCORE)
    .sort((a, b) => b.score - a.score);
}

const allowedTypos = (length: number) => (length < 4 ? 0 : length < 8 ? 1 : 2);

const OPERATORS: Record<string, "and" | "or" | "not"> = { AND: "and", UND: "and", OR: "or", ODER: "or", NOT: "not", NICHT: "not" };

/** "Schmerz AND NOT Kopf OR Migräne" -> groups joined by OR; undefined if there is no operator or an operand is missing. */
export function parseOperators(query: string): { all: string[]; none: string[] }[] | undefined {
  const groups: { all: string[]; none: string[] }[] = [{ all: [], none: [] }];
  let words: string[] = [];
  let negated = false;
  let used = false;
  const close = (): boolean => {
    const text = fold(words.join(" "));
    words = [];
    if (!text) return false;
    groups.at(-1)![negated ? "none" : "all"].push(text);
    negated = false;
    return true;
  };
  for (const word of query.trim().split(/\s+/)) {
    const op = OPERATORS[word];
    if (!op) {
      words.push(word);
      continue;
    }
    used = true;
    if (op === "not") {
      if (negated || (words.length && !close())) return undefined;
      negated = true;
    } else {
      if (!close()) return undefined;
      if (op === "or") groups.push({ all: [], none: [] });
    }
  }
  return used && close() && groups.every((g) => g.all.length) ? groups : undefined;
}

/** Searches all loaded languages. Every term appears once, under its best kind of match. */
export function search(dict: Dictionary, query: string, filter: Filter): Hit[] {
  const q = fold(query);
  if (q.length < MIN_QUERY) return [];
  const index = indexOf(dict);
  const hits = new Map<string, Hit>();
  const allowed = (term: Term) =>
    filter.levels.has(term.level) && (filter.nonCurrent || term.current) && (!filter.soc || socsOf(dict, term).has(filter.soc));
  const take = (e: Entry, kind: Kind, score = 1, via?: string) => {
    if (!hits.has(e.term.key) && allowed(e.term)) hits.set(e.term.key, { term: e.term, name: e.name, lang: e.lang, kind, score, via });
  };
  const has = (...kinds: Kind[]) => [...hits.values()].some((h) => kinds.includes(h.kind));
  const containing = (text: string) => {
    const words = text.split(" ");
    return index.entries
      .filter((e) => words.every((w) => e.folded.includes(w)))
      .sort((a, b) => Number(b.folded.startsWith(text)) - Number(a.folded.startsWith(text)) || a.folded.length - b.folded.length || (a.folded < b.folded ? -1 : 1));
  };

  const groups = filter.operators === undefined ? undefined : parseOperators(query);
  if (groups) {
    const matches = (e: Entry) => groups.some((g) => g.all.every((x) => e.folded.includes(x)) && !g.none.some((x) => e.folded.includes(x)));
    // both conditions must hold for the same name: across languages NOT would remove or keep the wrong terms
    index.entries.filter((e) => (e.lang === filter.operators || e.term.names[filter.operators!] === undefined) && matches(e)).sort((a, b) => (a.folded < b.folded ? -1 : 1)).forEach((e) => take(e, "contains"));
    return withoutRepeats(hits);
  }

  if (/^\d{3,8}$/.test(q)) for (const e of index.entries) if (e.term.code.startsWith(q)) take(e, "code");
  for (const e of index.exact.get(q) ?? []) take(e, "exact");
  if (!(filter.stopAtExact && [...hits.values()].some((h) => h.kind === "exact" && h.term.current))) {
    for (const e of index.sameWords.get(stems(q).join(" ")) ?? []) take(e, "variant");
    for (const r of rewrites(q)) {
      const direct = [...(index.exact.get(r.text) ?? []), ...(index.sameWords.get(stems(r.text).join(" ")) ?? [])];
      for (const e of direct.length ? direct : containing(r.text)) take(e, "synonym", 1, r.to);
    }
    for (const e of containing(q)) take(e, "contains");
    const typos = allowedTypos(q.length);
    if (typos && !has("code", "exact", "variant", "synonym")) {
      const letters = letterSet(q);
      Array.from({ length: 2 * typos + 1 }, (_, i) => index.byLength.get(q.length - typos + i) ?? [])
        .flat()
        .filter((e) => mayBeClose(letters, e.letters, typos))
        .map((e) => ({ e, d: editDistance(q, e.folded, typos) }))
        .filter((x) => x.d <= typos && allowed(x.e.term))
        .sort((a, b) => a.d - b.d)
        .slice(0, MAX_FUZZY)
        .forEach(({ e, d }) => take(e, "fuzzy", 1 - d / Math.max(q.length, e.folded.length)));
    }
    let left = MAX_PARTIAL;
    const candidates = [q, ...rewrites(q).map((r) => r.text)].flatMap((text) => partialHits(index, text)).sort((a, b) => b.score - a.score);
    for (const { e, score } of candidates) {
      const before = hits.size;
      take(e, "partial", score);
      if (hits.size > before && --left === 0) break;
    }
  }

  return withoutRepeats(hits);
}

/** The LLT that repeats its PT has the same code; listing both would only add noise. */
const withoutRepeats = (hits: Map<string, Hit>): Hit[] =>
  [...hits.values()]
    .filter((h) => !(h.term.level === "LLT" && hits.has(`PT:${h.term.code}`)))
    .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || Number(b.term.current) - Number(a.term.current));
