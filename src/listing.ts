export interface Table {
  header: string[];
  rows: { line: number; values: string[] }[];
  skipped: number[]; // lines with a wrong number of fields
  above?: number[]; // Excel only: filled lines above the row taken as header
}

const DELIMITERS = [";", ",", "\t"];

/** Most frequent delimiter in the first line, ignoring quoted text. */
function detectDelimiter(text: string): string {
  const first = (/^(?:"(?:[^"]|"")*"|[^"\r\n])*/.exec(text)?.[0] ?? "").replace(/"(?:[^"]|"")*"/g, "");
  const count = (d: string) => first.split(d).length;
  return DELIMITERS.reduce((best, d) => (count(d) > count(best) ? d : best));
}

/** Parses CSV with a header row; ";", "," or tab, optional double quotes. Throws "empty" or "quote:<line>". */
export function parseCsv(input: string): Table {
  const text = input.replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(text);
  const records: { line: number; values: string[] }[] = [];
  let field = "";
  let values: string[] = [];
  let quoted = false;
  let line = 1;
  let start = 1;
  const endRecord = () => {
    values.push(field);
    if (values.some((v) => v !== "")) records.push({ line: start, values });
    values = [];
    field = "";
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else {
        if (ch === "\n") line++;
        field += ch;
      }
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === delimiter) {
      values.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      endRecord();
      line++;
      start = line;
    } else field += ch;
  }
  if (quoted) throw new Error(`quote:${start}`);
  endRecord();
  const head = records.shift();
  if (!head) throw new Error("empty");
  const width = head.values.length;
  return {
    header: head.values.map((h) => h.trim()),
    rows: records.filter((r) => r.values.length === width),
    skipped: records.filter((r) => r.values.length !== width).map((r) => r.line),
  };
}

const TERM_COLUMNS = /^(aeterm|mhterm|cmindc|prindc|ceterm|verbatim|(ae|mh)?.*(ereignis|diagnose|nebenwirkung|indikation|originaltext|bezeichnung).*|.*(adverse event|reported term|verbatim|diagnosis|indication).*)$/i;
const ID_COLUMNS = /^(usubjid|subjid|subject.*|pat(ient)?.*(id|nr|nummer).*|fall.*(id|nr|nummer).*|case.*(id|no|number).*)$/i;

const NOT_TEXT = /(datum|date|dtc|code|kode|kodierung|nr|nummer|id)$/i;

export const guessTermColumn = (header: string[]) => header.findIndex((h) => TERM_COLUMNS.test(h) && !NOT_TEXT.test(h));
export const guessIdColumn = (header: string[]) => header.findIndex((h) => ID_COLUMNS.test(h));

/** CSV for German Excel: BOM, semicolons, CRLF. A leading = + - @ gets an apostrophe so Excel does not run it as a formula. */
export function toCsv(rows: (string | number)[][]): string {
  const cell = (v: string | number) => {
    const s = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
    return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + rows.map((r) => r.map(cell).join(";") + "\r\n").join("");
}
