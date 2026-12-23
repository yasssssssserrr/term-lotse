// Reads the cell texts of an .xlsx workbook with what the browser already has: DecompressionStream and DOMParser.
import type { Table } from "./listing.ts";

const MAX_PART = 200 * 1024 * 1024; // unpacked size of one part; stops zip bombs
const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;
const OLD_OFFICE = 0xe011cfd0; // .xls files and password-protected .xlsx files

interface Part { method: number; packed: number; offset: number }
export interface Workbook { sheets: { name: string; read: () => Promise<Table> }[] }

function directory(view: DataView): Map<string, Part> {
  if (view.byteLength >= 4 && view.getUint32(0, true) === OLD_OFFICE) throw new Error("xls");
  let end = view.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== END_OF_DIRECTORY) end--;
  if (end < 0) throw new Error("xlsx");
  const parts = new Map<string, Part>();
  let at = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0; left--) {
    if (view.getUint32(at, true) !== DIRECTORY_ENTRY) throw new Error("xlsx");
    const nameLength = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(new Uint8Array(view.buffer, view.byteOffset + at + 46, nameLength));
    parts.set(name.replace(/^\//, "").toLowerCase(), { method: view.getUint16(at + 10, true), packed: view.getUint32(at + 20, true), offset: view.getUint32(at + 42, true) });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return parts;
}

async function inflate(data: Uint8Array<ArrayBuffer>): Promise<string> {
  const stream = new DecompressionStream("deflate-raw");
  const writer = stream.writable.getWriter();
  const written = writer.write(data).then(() => writer.close());
  written.catch(() => {}); // the reader below reports the same error
  const reader = stream.readable.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_PART) {
      void reader.cancel().catch(() => {});
      throw new Error("size");
    }
    text += decoder.decode(value, { stream: true });
  }
}

const all = (node: Document | Element, tag: string) => [...node.getElementsByTagNameNS("*", tag)];

/** Text of a string item without the phonetic hints that Asian Excel versions add. */
const textOf = (node: Element) => all(node, "t").filter((x) => x.parentElement?.localName !== "rPh").map((x) => x.textContent ?? "").join("");

/** Column name as Excel shows it: 0 is "A", 26 is "AA". */
const letters = (i: number): string => (i < 26 ? "" : letters(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));
/** "C7" -> 2 */
const columnOf = (ref: string) => [.../^[A-Z]*/i.exec(ref)![0].toUpperCase()].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

function toTable(sheet: Document, shared: string[]): Table {
  const rows: { line: number; values: string[] }[] = [];
  let line = 0;
  for (const row of all(sheet, "row")) {
    line = Number(row.getAttribute("r")) || line + 1;
    const values: string[] = [];
    let column = -1;
    for (const cell of all(row, "c")) {
      const ref = cell.getAttribute("r");
      column = ref ? columnOf(ref) : column + 1;
      const type = cell.getAttribute("t");
      const value = all(cell, "v")[0]?.textContent ?? "";
      const text = type === "s" ? (value === "" ? "" : (shared[Number(value)] ?? "")) : type === "inlineStr" ? textOf(cell) : type === "e" ? "" : value;
      if (text !== "") values[column] = text;
    }
    if (values.length) rows.push({ line, values });
  }
  if (!rows.length) throw new Error("empty");
  // a title above the table fills one cell; the header is the first row that is more than half as full as the fullest one
  const filled = (r: { values: string[] }) => r.values.filter(Boolean).length;
  const fullest = rows.reduce((n, r) => Math.max(n, filled(r)), 0);
  const at = rows.findIndex((r) => filled(r) * 2 > fullest);
  const used = new Set<number>(); // one stray cell far right must not add all the empty columns before it
  for (const r of rows.slice(at)) r.values.forEach((_, i) => used.add(i));
  const columns = [...used].sort((x, y) => x - y);
  const head = rows[at]!.values;
  return {
    header: columns.map((i) => head[i]?.trim() || `(${letters(i)})`),
    rows: rows.slice(at + 1).map((r) => ({ line: r.line, values: columns.map((i) => r.values[i] ?? "") })),
    skipped: [],
    ...(at > 0 && { above: rows.slice(0, at).map((r) => r.line) }),
  };
}

/** Throws "xls" (old or encrypted file), "xlsx" (damaged), "size" or, when a sheet is read, "empty". */
export async function readWorkbook(bytes: Uint8Array<ArrayBuffer>): Promise<Workbook> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts = directory(view);
  const xml = async (name: string): Promise<Document | undefined> => {
    const part = parts.get(name.toLowerCase());
    if (!part) return undefined;
    const start = part.offset + 30 + view.getUint16(part.offset + 26, true) + view.getUint16(part.offset + 28, true);
    const data = bytes.subarray(start, start + part.packed);
    if (part.method !== 0 && part.method !== 8) throw new Error("xlsx");
    const doc = new DOMParser().parseFromString(part.method ? await inflate(data) : new TextDecoder().decode(data), "application/xml");
    if (all(doc, "parsererror").length) throw new Error("xlsx");
    return doc;
  };
  const workbook = await xml("xl/workbook.xml");
  const links = await xml("xl/_rels/workbook.xml.rels");
  if (!workbook || !links) throw new Error("xlsx");
  const targets = new Map(all(links, "Relationship").map((r) => [r.getAttribute("Id"), r.getAttribute("Target") ?? ""]));
  let shared: Promise<string[]> | undefined;
  const sheets = all(workbook, "sheet").flatMap((s) => {
    const id = [...s.attributes].find((a) => a.localName === "id" && a.name !== "id")?.value ?? null;
    const target = targets.get(id);
    if (!target) return [];
    const path = target.startsWith("/") ? target.slice(1) : `xl/${target}`;
    if (!parts.has(path.toLowerCase()) || /chartsheets/i.test(path)) return [];
    const read = async () => {
      shared ??= xml("xl/sharedStrings.xml").then((doc) => (doc ? all(doc, "si").map(textOf) : []));
      return toTable((await xml(path))!, await shared);
    };
    return [{ name: s.getAttribute("name") ?? path, read }];
  });
  if (!sheets.length) throw new Error("xlsx");
  return { sheets };
}
