import { decide, groupRows, isUnsaved, reject, suggest, type Session } from "./coding.ts";
import { demoReleases } from "./fixture.ts";
import { buildDictionary } from "./dictionary.ts";
import { applyDraft, parseDraft, toDraft } from "./draft.ts";

const dict = buildDictionary(demoReleases());
const open = groupRows(["Herzinfarkt", "Migrene", "Übelkeit"].map((verbatim, i) => ({ line: i + 2, id: `P${i}`, verbatim }))).map((i) => ({ ...i, hits: suggest(dict, i.verbatim) }));
const session: Session = { source: "l.csv", dict, items: [decide(dict, open[0]!, "90001004"), reject(open[1]!), open[2]!], savedCoded: false, savedOpen: false, savedDraft: false };

test("saving and resuming keeps every decision", () => {
  const draft = parseDraft(JSON.stringify(toDraft(session)));
  expect(applyDraft(dict, open, draft)).toEqual({ items: session.items, reopened: 0 });
  expect(isUnsaved(session)).toBe(true);
  expect(isUnsaved({ ...session, savedDraft: true })).toBe(false);
});

test("a code that changed its meaning is open again", () => {
  const draft = toDraft(session);
  draft.items[0]!.names = { de: "Etwas anderes" };
  const { items, reopened } = applyDraft(dict, open, draft);
  expect(reopened).toBe(1);
  expect(items[0]!.status).toBe("pending");
});

test.each(["", "{}", "[]", "null", '{"kind":"termlotse-draft","format":2}', JSON.stringify({ ...toDraft(session), items: [{ verbatim: "x", rows: [{ line: 1, id: "" }], status: "accepted", decidedAt: "2026-01-01" }] })])("refuses %s", (text) =>
  expect(() => parseDraft(text)).toThrow("draft"));
