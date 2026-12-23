// Saved terms and search history, kept in this browser. Reported texts from listings never get here.
import { keyOf, LEVELS, type Dictionary, type Level, type Term } from "./dictionary.ts";
import { parseCsv } from "./listing.ts";

export interface Saved { key: string; level: Level; code: string; name: string; version: string }

const MAX_HISTORY = 50;
const SAVED = "termlotse.saved";
const HISTORY = "termlotse.history";

function read<T>(name: string, valid: (x: T) => boolean): T[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(name) ?? "[]");
    return Array.isArray(list) ? (list as T[]).filter(valid) : [];
  } catch {
    return []; // damaged entry: start empty instead of failing at every start
  }
}

export const savedTerms = () => read<Saved>(SAVED, (x) => LEVELS.includes(x?.level) && typeof x.code === "string" && x.key === keyOf(x.level, x.code) && typeof x.name === "string" && typeof x.version === "string");
export const history = () => read<string>(HISTORY, (x) => typeof x === "string");
export const isSaved = (key: string) => savedTerms().some((s) => s.key === key);

/** False if the browser refuses, e.g. because its storage is full. */
function write(name: string, list: unknown[]): boolean {
  try {
    localStorage.setItem(name, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}
const keep = (list: Saved[]) => write(SAVED, list);
export const toSaved = (dict: Dictionary, term: Term, name: string): Saved => ({ key: term.key, level: term.level, code: term.code, name, version: dict.version });

export function toggleSaved(entry: Saved): void {
  const list = savedTerms();
  keep(list.some((s) => s.key === entry.key) ? list.filter((s) => s.key !== entry.key) : [entry, ...list]);
}
export const clearSaved = () => localStorage.removeItem(SAVED);

/** Newest first, each query once. Typing on ("herz" -> "herzinfarkt") replaces the shorter query. */
export function remember(q: string): void {
  const text = q.trim();
  if (text.length < 2) return;
  const [last, ...older] = history();
  const rest = last !== undefined && text.toLowerCase().startsWith(last.toLowerCase()) ? older : [last, ...older];
  write(HISTORY, [text, ...rest.filter((x) => x !== undefined && x !== text)].slice(0, MAX_HISTORY));
}
export const clearHistory = () => localStorage.removeItem(HISTORY);

export const savedRows = (): string[][] => [["level", "code", "name", "meddra_version"], ...savedTerms().map((s) => [s.level, s.code, s.name, s.version])];

/** Adds the terms of an exported list that exist in the open dictionary; returns how many were added and how many are unknown. */
export function importSaved(dict: Dictionary, text: string, nameOf: (t: Term) => string): { added: number; unknown: number } {
  const { header, rows } = parseCsv(text);
  const [level, code] = [header.indexOf("level"), header.indexOf("code")];
  if (level < 0 || code < 0) throw new Error("columns");
  const known = savedTerms();
  const keys = new Set(known.map((s) => s.key));
  const fresh: Saved[] = [];
  let unknown = 0;
  for (const { values } of rows) {
    const term = dict.terms.get(`${values[level]}:${values[code]}`);
    if (!term) unknown++;
    else if (!keys.has(term.key)) {
      keys.add(term.key);
      fresh.push(toSaved(dict, term, nameOf(term)));
    }
  }
  if (!keep([...fresh, ...known])) throw new Error("storage");
  return { added: fresh.length, unknown };
}
