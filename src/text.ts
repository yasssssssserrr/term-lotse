export interface Decoded {
  text: string;
  encoding: "UTF-8" | "Windows-1252";
}

/** Decodes bytes as UTF-8; falls back to Windows-1252 when the bytes are not valid UTF-8. */
export function decode(bytes: Uint8Array): Decoded {
  try {
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes), encoding: "UTF-8" };
  } catch {
    return { text: new TextDecoder("windows-1252").decode(bytes), encoding: "Windows-1252" };
  }
}

const LETTERS: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss", æ: "ae", œ: "oe", ø: "oe", ł: "l", đ: "d" };

/** Search form of a text: "Übelkeit (akut)" and "uebelkeit akut" become the same string. */
export function fold(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[äöüßæœøłđ]/g, (c) => LETTERS[c]!)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// shortcut: strips one common German/English ending, no real stemmer; upgrade if inflected forms are missed too often
const stem = (word: string) => (word.length > 5 ? word.replace(/(en|er|es|em|e|n|s)$/, "") : word);

/** Distinct word stems of an already folded text, sorted, so word order does not matter. */
export const stems = (folded: string): string[] => [...new Set(folded.split(" ").filter(Boolean).map(stem))].sort();

/** The set of characters in a text as 32 bits. */
export function letterSet(s: string): number {
  let bits = 0;
  for (let i = 0; i < s.length; i++) bits |= 1 << (s.charCodeAt(i) & 31);
  return bits;
}

/** False only if more than `max` typos lie between the texts: one typo changes at most two bits of the letter set. */
export function mayBeClose(a: number, b: number, max: number): boolean {
  let diff = a ^ b;
  for (let left = 2 * max; diff && left > 0; left--) diff &= diff - 1; // drops the lowest set bit
  return diff === 0;
}

/** Edit distance where a swap of two neighbours counts as one; returns max + 1 as soon as the limit is passed. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const far = max + 1;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  let row: number[] = new Array(b.length + 1).fill(far);
  for (let i = 1; i <= a.length; i++) {
    // cells further than max from the diagonal can never get back under the limit
    const from = Math.max(1, i - max);
    const to = Math.min(b.length, i + max);
    row[from - 1] = from === 1 ? i : far;
    let best = row[from - 1]!;
    for (let j = from; j <= to; j++) {
      const same = a[i - 1] === b[j - 1];
      let d = Math.min(j === i + max ? far : prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, before[j - 2]! + 1);
      row[j] = d;
      if (d < best) best = d;
    }
    if (best > max) return far;
    const spare = before.length ? before : new Array<number>(b.length + 1).fill(far);
    before = prev;
    prev = row;
    row = spare;
  }
  return Math.min(prev[b.length]!, max + 1);
}
