// A coding draft as a file: decisions can be continued later. It contains reported texts, so it is only written where the user saves it.
import { isCodable, lltOf, type Item, type Session, type SourceRow, type Status } from "./coding.ts";
import type { Dictionary } from "./dictionary.ts";

const KIND = "termlotse-draft";
const STATUSES: readonly string[] = ["pending", "accepted", "recoded", "rejected"] satisfies Status[];

interface DraftItem { verbatim: string; rows: SourceRow[]; status: Status; code?: string; pt?: string; names?: Record<string, string>; decidedAt?: string }
export interface Draft { kind: typeof KIND; format: 1; source: string; version: string; savedAt: string; items: DraftItem[] }

export function toDraft(s: Session, now = new Date()): Draft {
  const items = s.items.map(({ verbatim, rows, status, code, decidedAt }) => {
    const llt = code ? lltOf(s.dict, code) : undefined;
    return { verbatim, rows, status, ...(llt && { code, pt: llt.pt, names: llt.names }), ...(decidedAt && { decidedAt }) };
  });
  return { kind: KIND, format: 1, source: s.source, version: s.dict.version, savedAt: now.toISOString(), items };
}

const isText = (x: unknown): x is string => typeof x === "string";

/** Throws "draft" for anything that is not a complete draft of this format. */
export function parseDraft(text: string): Draft {
  let d: Draft;
  try {
    d = JSON.parse(text) as Draft;
  } catch {
    throw new Error("draft");
  }
  const validItem = (i: DraftItem) =>
    isText(i?.verbatim) && i.verbatim.trim() !== "" && STATUSES.includes(i.status) && Array.isArray(i.rows) && i.rows.length > 0 &&
    i.rows.every((r) => Number.isInteger(r?.line) && isText(r.id)) &&
    (i.status === "pending" || (isText(i.decidedAt) && !Number.isNaN(Date.parse(i.decidedAt)))) &&
    (i.status === "accepted" || i.status === "recoded" ? isText(i.code) && isText(i.pt) && typeof i.names === "object" && i.names !== null : i.code === undefined);
  if (d?.kind !== KIND || d.format !== 1 || !isText(d.source) || !isText(d.version) || !Array.isArray(d.items) || !d.items.length || !d.items.every(validItem)) throw new Error("draft");
  return d;
}

/** Puts the saved decisions back; a code that no longer means the same becomes pending again. */
export function applyDraft(dict: Dictionary, items: Item[], draft: Draft): { items: Item[]; reopened: number } {
  const saved = new Map(draft.items.map((i) => [i.verbatim, i]));
  let reopened = 0;
  const result = items.map((item): Item => {
    const d = saved.get(item.verbatim);
    if (!d || d.status === "pending") return item;
    if (d.status === "rejected") return { ...item, status: d.status, decidedAt: d.decidedAt };
    const llt = lltOf(dict, d.code!);
    const sameName = llt && Object.entries(d.names!).every(([l, n]) => llt.names[l] === undefined || llt.names[l] === n);
    if (isCodable(dict, llt) && llt.pt === d.pt && sameName) return { ...item, status: d.status, code: d.code, decidedAt: d.decidedAt };
    reopened++;
    return item;
  });
  return { items: result, reopened };
}
